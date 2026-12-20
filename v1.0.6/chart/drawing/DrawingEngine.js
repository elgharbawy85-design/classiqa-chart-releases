/**
 * ClassiQa Chart — Generic Drawing Engine
 * Complete TradingView-style drawing system.
 * Works with ToolRegistry, DrawingModel, and DrawingView.
 */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(
      require('./ToolRegistry'),
      require('./DrawingModel'),
      require('./DrawingView')
    );
  } else {
    root.DrawingEngine = factory(
      root.ToolRegistry,
      root.DrawingModel,
      root.DrawingView
    );
  }
})(typeof self !== 'undefined' ? self : this, function(ToolRegistry, DrawingModel, DrawingView) {
  'use strict';

  const STORAGE_KEY = 'classiqa_drawings_v1';

  const STATE = {
    IDLE: 'IDLE',
    DRAWING: 'DRAWING',
    SELECTED: 'SELECTED',
    DRAGGING_HANDLE: 'DRAGGING_HANDLE',
    DRAGGING_SHAPE: 'DRAGGING_SHAPE',
    BOX_SELECTING: 'BOX_SELECTING'
  };

  class DrawingEngine {
    constructor(options = {}) {
      this.tools = options.tools || ToolRegistry;
      this.model = options.model || DrawingModel;
      this.view = null;

      this.chartContainer = options.chartContainer || (typeof document !== 'undefined' ? document.getElementById('priceChart') : null);
      this.svgOverlay = options.svgOverlay || (typeof document !== 'undefined' ? document.getElementById('drawingOverlaySvg') : null);
      this.canvasOverlay = null;
      this.canvasCtx = null;

      this.symbol = options.symbol || 'SOLUSDT';
      this.interval = options.interval || '3m';

      this.state = STATE.IDLE;
      this.activeToolId = 'crosshair';

      this.drawings = [];
      this.selectedIds = new Set();
      this.selectedHandleIndex = null;

      this.tempAnchors = [];
      this.hoverPos = null;
      this.dragState = null;
      this.boxSelectRect = null;

      this.undoStack = [];
      this.redoStack = [];
      this.clipboard = [];

      this.magnetMode = 'none'; // 'none' | 'weak' | 'strong'
      this.lockAll = false;
      this.hideAll = false;
      this.stayInDrawingMode = false;

      this.isShiftPressed = false;
      this.isCtrlPressed = false;

      this.modalTargetDrawingId = null;
      this.rafId = null;
      this._changeListeners = new Set();

      this._initialized = false;
    }

    subscribe(fn) {
      if (typeof fn === 'function') this._changeListeners.add(fn);
      return () => this._changeListeners.delete(fn);
    }

    _emitChange() {
      for (const fn of this._changeListeners) {
        try { fn(this); } catch (err) { console.warn('DrawingEngine listener error', err); }
      }
    }

    init() {
      if (this._initialized) return;
      this._initialized = true;

      if (typeof window !== 'undefined') {
        if (!this.chartContainer) this.chartContainer = document.getElementById('priceChart');
        if (!this.svgOverlay) this.svgOverlay = document.getElementById('drawingOverlaySvg');

        this.symbol = window.symbol || this.symbol;
        this.interval = window.interval || this.interval;

        this.view = new DrawingView({
          chart: window.priceChart,
          series: window.candleSeries,
          getCandles: () => window.candles || [],
          getInterval: () => window.interval || '3m',
          getTheme: () => document.body.classList.contains('theme-light') ? 'day' : 'night',
          getBounds: () => ({
            width: this.chartContainer?.clientWidth || 800,
            height: this.svgOverlay?.clientHeight || 500
          })
        });

        this._setupCanvas();
        this._setupFloatingToolbar();
        this._setupLeftRail();
        this._bindEvents();
        this._bindPropertiesModal();

        this.loadDrawings();
        this.render();

        if (window.priceChart && window.priceChart.timeScale) {
          const ts = window.priceChart.timeScale();
          ts.subscribeVisibleLogicalRangeChange(() => {
            this._pokeViewportSync(550);
            this.render();
          });
          if (typeof ts.subscribeSizeChange === 'function') {
            ts.subscribeSizeChange(() => {
              this._pokeViewportSync(400);
              this.render();
            });
          }
        }
        if (typeof ResizeObserver !== 'undefined' && this.chartContainer) {
          this._chartResizeObserver = new ResizeObserver(() => {
            this._pokeViewportSync(350);
            this.render();
          });
          this._chartResizeObserver.observe(this.chartContainer);
          if (this.svgOverlay) this._chartResizeObserver.observe(this.svgOverlay);
        }
      }
    }

    _pokeViewportSync(durationMs = 500) {
      if (typeof window === 'undefined' || typeof requestAnimationFrame !== 'function') return;
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      this._syncUntil = Math.max(this._syncUntil || 0, now + durationMs);
      if (this._syncRafId) return;
      const tick = () => {
        this._syncRafId = null;
        if (!this.view || !this.chartContainer) return;
        const t = typeof performance !== 'undefined' ? performance.now() : Date.now();
        const h = this.svgOverlay?.clientHeight || this.chartContainer.clientHeight || 500;
        const w = this.chartContainer.clientWidth || 800;
        const pTop = this.view.yToPrice(10);
        const pBot = this.view.yToPrice(Math.max(20, h - 10));
        const lr = this.view.chart?.timeScale?.()?.getVisibleLogicalRange?.();
        const sig = `${w}|${h}|${pTop ?? ''}|${pBot ?? ''}|${lr ? lr.from : ''}|${lr ? lr.to : ''}`;
        if (sig !== this._lastViewportSig) {
          this._lastViewportSig = sig;
          this._syncUntil = Math.max(this._syncUntil, t + 260);
          this.render();
        }
        if (t < this._syncUntil) {
          this._syncRafId = requestAnimationFrame(tick);
        }
      };
      this._syncRafId = requestAnimationFrame(tick);
    }

    _setupCanvas() {
      if (!this.chartContainer) return;
      let canvas = document.getElementById('drawingCanvasOverlay');
      if (!canvas) {
        canvas = document.createElement('canvas');
        canvas.id = 'drawingCanvasOverlay';
        canvas.className = 'chart-drawing-canvas';
        canvas.style.position = 'absolute';
        canvas.style.inset = '0';
        canvas.style.width = '100%';
        canvas.style.height = '100%';
        canvas.style.pointerEvents = 'none';
        canvas.style.zIndex = '4';
        this.chartContainer.insertBefore(canvas, this.svgOverlay);
      }
      this.canvasOverlay = canvas;
      this.canvasCtx = canvas.getContext('2d');
      this._resizeCanvas();
    }

    _resizeCanvas() {
      if (!this.canvasOverlay || !this.chartContainer) return;
      const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
      const w = this.chartContainer.clientWidth || 800;
      const h = this.svgOverlay?.clientHeight || this.chartContainer.clientHeight || 500;
      const targetW = Math.max(1, Math.round(w * dpr));
      const targetH = Math.max(1, Math.round(h * dpr));
      if (this.canvasOverlay.width !== targetW || this.canvasOverlay.height !== targetH) {
        this.canvasOverlay.width = targetW;
        this.canvasOverlay.height = targetH;
        this.canvasOverlay.style.width = w + 'px';
        this.canvasOverlay.style.height = h + 'px';
      }
      if (this.canvasCtx) {
        this.canvasCtx.setTransform?.(dpr, 0, 0, dpr, 0, 0);
      }
    }

    loadDrawings() {
      try {
        if (typeof localStorage === 'undefined') return [];
        const raw = localStorage.getItem(STORAGE_KEY);
        const currentSymbol = this.symbol || (typeof window !== 'undefined' ? (window.symbol || 'SOLUSDT') : 'SOLUSDT');
        this.symbol = currentSymbol;
        if (!raw) {
          this.drawings = [];
          return [];
        }
        this.drawings = this.model.deserialize(raw, currentSymbol);
        return this.drawings;
      } catch (err) {
        console.warn('ClassiQa DrawingEngine: loadDrawings error', err);
        this.drawings = [];
        return [];
      }
    }

    saveDrawings() {
      try {
        if (typeof localStorage === 'undefined') return;
        const currentSymbol = this.symbol || (typeof window !== 'undefined' ? (window.symbol || 'SOLUSDT') : 'SOLUSDT');
        this.symbol = currentSymbol;
        // Merge current symbol drawings with other symbols stored
        const raw = localStorage.getItem(STORAGE_KEY);
        let all = [];
        if (raw) {
          try {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              all = parsed.filter(d => d.symbol !== currentSymbol);
            }
          } catch (e) {}
        }
        all.push(...this.drawings.filter(d => !d.ephemeral));
        localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
      } catch (err) {
        console.warn('ClassiQa DrawingEngine: saveDrawings error', err);
      }
    }

    pushUndo() {
      const snapshot = JSON.stringify(this.drawings);
      this.undoStack.push(snapshot);
      if (this.undoStack.length > 50) this.undoStack.shift();
      this.redoStack = []; // Clear redo stack on new action
    }

    undo() {
      if (this.tempAnchors.length > 0) {
        this.tempAnchors = [];
        this.hoverPos = null;
        this.state = STATE.IDLE;
        this.setTool('crosshair');
        this.render();
        return;
      }
      if (!this.undoStack.length) return;
      const current = JSON.stringify(this.drawings);
      this.redoStack.push(current);
      const prev = this.undoStack.pop();
      this.drawings = this.model.deserialize(prev, this.symbol);
      this.selectedIds.clear();
      this.selectedHandleIndex = null;
      this.state = STATE.IDLE;
      this.saveDrawings();
      this.render();
    }

    redo() {
      if (!this.redoStack.length) return;
      const current = JSON.stringify(this.drawings);
      this.undoStack.push(current);
      const next = this.redoStack.pop();
      this.drawings = this.model.deserialize(next, this.symbol);
      this.selectedIds.clear();
      this.selectedHandleIndex = null;
      this.state = STATE.IDLE;
      this.saveDrawings();
      this.render();
    }

    setTool(toolId) {
      // Ignore ids that are not registered or not implemented: entering drawing mode for them would leave the overlay
      // swallowing clicks with no way to finish a drawing (until Esc). Returns true when the tool was activated.
      if (toolId !== 'crosshair') {
        const def = this.tools.get(toolId);
        if (!def || def.implemented === false) {
          console.warn('ClassiQa DrawingEngine: setTool(' + JSON.stringify(toolId) + ') ignored - tool is ' + (def ? 'not implemented yet' : 'not registered'));
          return false;
        }
      }
      this.activeToolId = toolId;
      this.tempAnchors = [];
      this.hoverPos = null;

      if (toolId === 'crosshair') {
        this.state = this.selectedIds.size > 0 ? STATE.SELECTED : STATE.IDLE;
        if (this.svgOverlay) {
          this.svgOverlay.classList.remove('mode-drawing');
          this.svgOverlay.classList.remove('mode-dragging');
          this.svgOverlay.classList.add('mode-inspect');
        }
      } else {
        this.state = STATE.DRAWING;
        this.selectedIds.clear();
        this.selectedHandleIndex = null;
        if (this.svgOverlay) {
          this.svgOverlay.classList.remove('mode-inspect');
          this.svgOverlay.classList.remove('mode-dragging');
          this.svgOverlay.classList.add('mode-drawing');
        }
      }

      this._updateToolUI();
      this.render();
      return true;
    }

    getActiveTool() {
      return this.activeToolId;
    }

    getDrawings() {
      return this.drawings;
    }

    getSelectedDrawingId() {
      return this.selectedIds.size > 0 ? Array.from(this.selectedIds)[0] : null;
    }

    getSelectedAnchorIndex() {
      return this.selectedHandleIndex;
    }

    getCurrentState() {
      return this.state;
    }

    deleteSelected() {
      if (this.selectedIds.size === 0) return;
      this.pushUndo();
      this.drawings = this.drawings.filter(d => !this.selectedIds.has(d.id) || d.locked);
      this.selectedIds.clear();
      this.selectedHandleIndex = null;
      this.state = STATE.IDLE;
      this.saveDrawings();
      this.render();
    }

    cloneSelected() {
      if (this.selectedIds.size === 0) return;
      this.pushUndo();
      const newSelected = new Set();
      this.drawings.forEach(d => {
        if (this.selectedIds.has(d.id)) {
          const cloned = this.model.cloneDrawing(d, 60, 0);
          this.drawings.push(cloned);
          newSelected.add(cloned.id);
        }
      });
      this.selectedIds = newSelected;
      this.saveDrawings();
      this.render();
    }

    copy() {
      if (this.selectedIds.size === 0) return;
      this.clipboard = this.drawings.filter(d => this.selectedIds.has(d.id)).map(d => JSON.parse(JSON.stringify(d)));
    }

    paste() {
      if (!this.clipboard.length) return;
      this.pushUndo();
      this.selectedIds.clear();
      this.clipboard.forEach(raw => {
        const cloned = this.model.cloneDrawing(raw, 120, 0);
        this.drawings.push(cloned);
        this.selectedIds.add(cloned.id);
      });
      this.saveDrawings();
      this.render();
    }

    duplicate() {
      this.cloneSelected();
    }

    lockSelected(locked = null) {
      if (this.selectedIds.size === 0) return;
      this.pushUndo();
      this.drawings.forEach(d => {
        if (this.selectedIds.has(d.id)) {
          d.locked = (locked !== null) ? locked : !d.locked;
        }
      });
      this.saveDrawings();
      this.render();
    }

    toggleVisibilitySelected() {
      if (this.selectedIds.size === 0) return;
      this.pushUndo();
      this.drawings.forEach(d => {
        if (this.selectedIds.has(d.id)) {
          d.visible = !d.visible;
        }
      });
      this.saveDrawings();
      this.render();
    }

    deselectAll() {
      if (this.selectedIds.size === 0 && this.selectedHandleIndex === null) return;
      this.selectedIds.clear();
      this.selectedHandleIndex = null;
      this.state = this.activeToolId === 'crosshair' ? STATE.IDLE : STATE.DRAWING;
      this.render();
    }

    _normalizeZIndices() {
      this.drawings.sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0));
      this.drawings.forEach((d, idx) => { d.zIndex = idx; });
    }

    bringToFront(id) {
      const targetId = id || this.getSelectedDrawingId();
      if (!targetId) return;
      this._normalizeZIndices();
      const idx = this.drawings.findIndex(d => d.id === targetId);
      if (idx < 0 || idx === this.drawings.length - 1) return;
      this.pushUndo();
      const [item] = this.drawings.splice(idx, 1);
      this.drawings.push(item);
      this.drawings.forEach((d, i) => { d.zIndex = i; });
      this.saveDrawings();
      this.render();
    }

    sendToBack(id) {
      const targetId = id || this.getSelectedDrawingId();
      if (!targetId) return;
      this._normalizeZIndices();
      const idx = this.drawings.findIndex(d => d.id === targetId);
      if (idx <= 0) return;
      this.pushUndo();
      const [item] = this.drawings.splice(idx, 1);
      this.drawings.unshift(item);
      this.drawings.forEach((d, i) => { d.zIndex = i; });
      this.saveDrawings();
      this.render();
    }

    bringForward(id) {
      const targetId = id || this.getSelectedDrawingId();
      if (!targetId) return;
      this._normalizeZIndices();
      const idx = this.drawings.findIndex(d => d.id === targetId);
      if (idx < 0 || idx >= this.drawings.length - 1) return;
      this.pushUndo();
      const tmp = this.drawings[idx + 1];
      this.drawings[idx + 1] = this.drawings[idx];
      this.drawings[idx] = tmp;
      this.drawings.forEach((d, i) => { d.zIndex = i; });
      this.saveDrawings();
      this.render();
    }

    sendBackward(id) {
      const targetId = id || this.getSelectedDrawingId();
      if (!targetId) return;
      this._normalizeZIndices();
      const idx = this.drawings.findIndex(d => d.id === targetId);
      if (idx <= 0) return;
      this.pushUndo();
      const tmp = this.drawings[idx - 1];
      this.drawings[idx - 1] = this.drawings[idx];
      this.drawings[idx] = tmp;
      this.drawings.forEach((d, i) => { d.zIndex = i; });
      this.saveDrawings();
      this.render();
    }

    cancel() {
      if (this.modalTargetDrawingId || (document.getElementById('drawingPropertiesModal')?.style.display !== 'none')) {
        this.closeProperties();
        return true;
      }
      if (this.state === STATE.DRAWING || this.tempAnchors.length > 0) {
        this.tempAnchors = [];
        this.hoverPos = null;
        this.setTool('crosshair');
        return true;
      }
      if (this.selectedIds.size > 0) {
        this.selectedIds.clear();
        this.selectedHandleIndex = null;
        this.state = STATE.IDLE;
        this.render();
        return true;
      }
      return false;
    }

    render() {
      if (!this.view) return;
      this._resizeCanvas();

      // Clear both Canvas and SVG
      if (this.canvasCtx) {
        this.canvasCtx.clearRect(0, 0, this.canvasOverlay.width, this.canvasOverlay.height);
      }
      if (this.svgOverlay) {
        this.svgOverlay.innerHTML = '';
      }

      if (this.hideAll) {
        this._updateFloatingToolbar();
        this._emitChange();
        return;
      }

      // Normalize any newly pushed raw drawings (e.g. from tests)
      for (let i = 0; i < this.drawings.length; i++) {
        if (!this.drawings[i].anchors) {
          this.drawings[i] = this.model.normalizeDrawing(this.drawings[i]);
        }
      }

      const currentSymbol = typeof window !== 'undefined' ? (window.symbol || this.symbol) : this.symbol;
      if (currentSymbol !== this.symbol) {
        this.symbol = currentSymbol;
        this.loadDrawings();
      }
      const visibleDrawings = this.drawings
        .filter(d => {
          if (d.symbol !== currentSymbol) return false;
          return this.view.isDrawingVisible(d);
        })
        .sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0));

      // 1. Render each drawing via tool definition
      visibleDrawings.forEach(d => {
        const isSelected = this.selectedIds.has(d.id);
        const tool = this.tools.get(d.toolId);

        // Always render on canvas context
        if (tool && typeof tool.render === 'function' && this.canvasCtx) {
          tool.render(this.canvasCtx, d, this.view, isSelected);
          this._renderDrawingDecorations(this.canvasCtx, d, isSelected);
        }

        // Project into SVG overlay for handle interactions & test compatibility
        if (this.svgOverlay) {
          if (tool && typeof tool.renderSvg === 'function') {
            tool.renderSvg(this.svgOverlay, d, this.view, isSelected, this.selectedHandleIndex, this.dragState);
          } else {
            this._renderGenericSvg(d, isSelected);
          }
        }
      });

      // 2. Render In-progress drawing
      if (this.activeToolId !== 'crosshair' && this.tempAnchors.length > 0) {
        this._renderInProgress();
      }

      // 3. Render Box Selection rect if active
      if (this.boxSelectRect && this.canvasCtx) {
        this.canvasCtx.save();
        this.canvasCtx.fillStyle = 'rgba(18, 214, 232, 0.15)';
        this.canvasCtx.strokeStyle = 'rgba(18, 214, 232, 0.8)';
        this.canvasCtx.lineWidth = 1;
        this.canvasCtx.setLineDash([4, 4]);
        const r = this.boxSelectRect;
        this.canvasCtx.fillRect(r.x, r.y, r.w, r.h);
        this.canvasCtx.strokeRect(r.x, r.y, r.w, r.h);
        this.canvasCtx.restore();
      }

      // 3b. Render Live Touch/Drag Crosshair Precision Guide (< 768px)
      if (this.canvasCtx && typeof window !== 'undefined' && window.innerWidth < 768) {
        this._renderDragGuides(this.canvasCtx);
      }

      // 4. Update Floating Properties Toolbar & notify listeners
      this._updateFloatingToolbar();
      this._emitChange();
    }

    _setChartGestureLock(locked) {
      this._chartLocked = !!locked;
      if (typeof window === 'undefined' || !window.priceChart || typeof window.priceChart.applyOptions !== 'function') return;
      try {
        if (locked) {
          window.priceChart.applyOptions({ handleScroll: false, handleScale: false });
        } else {
          window.priceChart.applyOptions({
            handleScroll: { mouseWheel: false, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: true },
            handleScale: { mouseWheel: true, pinch: true, axisPressedMouseMove: { time: true, price: true }, axisDoubleClickReset: { time: true, price: true } }
          });
        }
      } catch (_) {}
    }

    _renderDragGuides(ctx) {
      if (!ctx || !this.view) return;
      let guidePt = null;
      if (this._mobileSlidePt) {
        guidePt = this._mobileSlidePt;
      } else if (this.dragState && this.dragState.drawingId != null && this.dragState.anchorIndex != null) {
        const d = this.drawings.find(x => x.id === this.dragState.drawingId);
        const a = d && d.anchors ? d.anchors[this.dragState.anchorIndex] : null;
        if (a) guidePt = this.view.toScreen(a);
      } else if (this.dragState && this.dragState.initialAnchorsMap) {
        const firstId = Array.from(this.selectedIds)[0];
        const d = this.drawings.find(x => x.id === firstId);
        if (d && d.toolId === 'horizontal_line' && d.anchors[0]) {
          const y = this.view.priceToY(d.anchors[0].price);
          if (y != null) guidePt = { x: this.dragState.curX ?? (this.view.getBounds().width * 0.5), y, price: d.anchors[0].price, horizontalOnly: true };
        }
      }
      if (!guidePt || guidePt.y == null) return;
      const bounds = this.view.getBounds();
      const priceVal = guidePt.price != null ? guidePt.price : this.view.yToPrice(guidePt.y);
      ctx.save();
      ctx.strokeStyle = 'rgba(41, 98, 255, 0.72)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      if (!guidePt.horizontalOnly && guidePt.x != null) {
        ctx.moveTo(guidePt.x, 0);
        ctx.lineTo(guidePt.x, bounds.height);
      }
      ctx.moveTo(0, guidePt.y);
      ctx.lineTo(bounds.width, guidePt.y);
      ctx.stroke();

      if (priceVal != null && isFinite(priceVal)) {
        const txt = Math.abs(priceVal) >= 1 ? Number(priceVal).toFixed(2) : Number(priceVal).toFixed(4);
        ctx.font = '700 11px sans-serif';
        const w = ctx.measureText(txt).width + 12;
        const h = 20;
        const bx = Math.max(4, bounds.width - w - 4);
        const by = Math.max(4, Math.min(bounds.height - h - 4, guidePt.y - h / 2));
        ctx.fillStyle = '#2962ff';
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(bx, by, w, h, 4);
        else ctx.rect(bx, by, w, h);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(txt, bx + w / 2, by + h / 2);
      }
      ctx.restore();
    }

    _renderDrawingDecorations(ctx, d, isSelected) {
      if (!ctx || !this.view || !d || !d.anchors || !d.anchors.length) return;
      const style = d.style || {};
      const props = d.props || {};
      const bounds = this.view.getBounds();
      const pts = d.anchors.map(a => this.view.toScreen(a)).filter(Boolean);
      if (!pts.length) return;

      const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
      const strokeColor = style.color || '#12D6E8';
      const lineWidth = Number(style.lineWidth) || 2;
      const p1 = pts[0];
      const p2 = pts[1] || null;

      // A. Left / Right arrow endpoints (for 2-point lines)
      const isLineTool = ['trendline', 'ray', 'extended_line', 'info_line', 'trend_angle'].includes(d.toolId);
      if (isLineTool && p2 && (style.leftEnd === 'arrow' || style.rightEnd === 'arrow')) {
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const len = Math.hypot(dx, dy);
        if (len > 4) {
          const ux = dx / len;
          const uy = dy / len;
          const headLen = Math.max(10, lineWidth * 3.5);
          const headW = Math.max(5, lineWidth * 1.8);
          const drawArrow = (tip, dirX, dirY) => {
            ctx.save();
            ctx.fillStyle = strokeColor;
            ctx.beginPath();
            ctx.moveTo(tip.x, tip.y);
            ctx.lineTo(tip.x - dirX * headLen + dirY * headW, tip.y - dirY * headLen - dirX * headW);
            ctx.lineTo(tip.x - dirX * headLen - dirY * headW, tip.y - dirY * headLen + dirX * headW);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          };
          if (style.leftEnd === 'arrow') drawArrow(p1, -ux, -uy);
          if (style.rightEnd === 'arrow') drawArrow(p2, ux, uy);
        }
      }

      // B. Middle point dot
      if (style.showMiddlePoint && p2) {
        const mx = (p1.x + p2.x) / 2;
        const my = (p1.y + p2.y) / 2;
        ctx.save();
        ctx.beginPath();
        ctx.arc(mx, my, isMobile ? 5 : 4, 0, Math.PI * 2);
        ctx.fillStyle = this.view.getTheme() === 'day' ? '#ffffff' : '#131722';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = strokeColor;
        ctx.stroke();
        ctx.restore();
      }

      // C. Right-axis price labels for anchor points
      const hasOwnPriceLabel = (d.toolId === 'horizontal_line' || d.toolId === 'horizontal_ray') && style.showPriceLabel !== false;
      const showAnchorPrices = !hasOwnPriceLabel && d.toolId !== 'vertical_line' && (style.showPriceLabels || (isMobile && isSelected));
      if (showAnchorPrices) {
        const isDay = this.view.getTheme() === 'day';
        ctx.save();
        ctx.font = '600 10px sans-serif';
        const usedY = [];
        d.anchors.forEach((a, idx) => {
          if (idx > 1 && d.anchors.length > 2) return;
          const py = this.view.priceToY(a.price);
          if (py == null || py < 8 || py > bounds.height - 8) return;
          if (usedY.some(prevY => Math.abs(prevY - py) < 18)) return;
          usedY.push(py);
          const priceTxt = Number(a.price).toFixed(2);
          const tw = ctx.measureText(priceTxt).width;
          const pillW = tw + 10;
          const pillH = 18;
          const bx = Math.max(4, bounds.width - pillW - 4);
          ctx.fillStyle = strokeColor;
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(bx, py - pillH / 2, pillW, pillH, 3);
          else ctx.rect(bx, py - pillH / 2, pillW, pillH);
          ctx.fill();
          ctx.fillStyle = isDay ? '#ffffff' : '#040D18';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(priceTxt, bx + pillW / 2, py);
        });
        ctx.restore();
      }

      // D. Multi-line Text rendered directly along line/shape
      if (props.text && String(props.text).trim() !== '') {
        const lines = String(props.text).split(/\r?\n/);
        const fontSize = Math.max(10, Math.min(32, Number(style.fontSize) || 14));
        const fontWeight = style.bold ? 'bold ' : '';
        const fontStyle = style.italic ? 'italic ' : '';
        const textColor = style.textColor || strokeColor;
        const vAlign = style.textVAlign || 'top';
        const hAlign = style.textHAlign || 'center';
        const lineHeight = Math.round(fontSize * 1.25);

        ctx.save();
        ctx.font = `${fontStyle}${fontWeight}${fontSize}px sans-serif`;
        ctx.fillStyle = textColor;

        let anchorX = p1.x;
        let anchorY = p1.y;
        let angle = 0;

        if (p2) {
          let dx = p2.x - p1.x;
          let dy = p2.y - p1.y;
          // Keep text readable left-to-right
          let startPt = p1;
          let endPt = p2;
          if (dx < 0) {
            startPt = p2;
            endPt = p1;
            dx = -dx;
            dy = -dy;
          }
          angle = Math.atan2(dy, dx);
          const t = hAlign === 'left' ? 0.12 : (hAlign === 'right' ? 0.88 : 0.5);
          anchorX = startPt.x + (endPt.x - startPt.x) * t;
          anchorY = startPt.y + (endPt.y - startPt.y) * t;
        } else {
          anchorX = d.toolId === 'horizontal_line' ? bounds.width * (hAlign === 'left' ? 0.15 : (hAlign === 'right' ? 0.8 : 0.5)) : p1.x;
          anchorY = d.toolId === 'vertical_line' ? bounds.height * 0.5 : p1.y;
        }

        ctx.translate(anchorX, anchorY);
        if (p2 && isLineTool) ctx.rotate(angle);

        ctx.textAlign = hAlign;
        ctx.textBaseline = 'middle';
        const totalH = lines.length * lineHeight;
        let baseOffsetY = 0;
        if (vAlign === 'top') baseOffsetY = -totalH / 2 - 8;
        else if (vAlign === 'bottom') baseOffsetY = totalH / 2 + 8;

        lines.forEach((line, i) => {
          const yOff = baseOffsetY + (i - (lines.length - 1) / 2) * lineHeight;
          ctx.fillText(line, 0, yOff);
        });
        ctx.restore();
      }

      // E. INFO Stats (price delta, % change, bars count, angle)
      if (style.statsMode === 'show' && (style.alwaysShowStats || isSelected) && d.anchors.length >= 2 && p2) {
        const a1 = d.anchors[0];
        const a2 = d.anchors[1];
        const dPrice = a2.price - a1.price;
        const pct = a1.price !== 0 ? (dPrice / a1.price) * 100 : 0;
        const candles = this.view.getCandles();
        let bars = 0;
        if (candles && candles.length > 1) {
          const dt = (candles[candles.length - 1].time - candles[0].time) / (candles.length - 1);
          bars = Math.round((a2.time - a1.time) / (dt || 60));
        }
        const angleDeg = (-Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180 / Math.PI).toFixed(1);
        const statsText = `${dPrice >= 0 ? '+' : ''}${dPrice.toFixed(2)} (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%) · ${Math.abs(bars)} bars · ${angleDeg}°`;

        const posMode = style.statsPosition || 'right';
        let sx = (p1.x + p2.x) / 2;
        let sy = (p1.y + p2.y) / 2 + 18;
        if (posMode === 'left') { sx = p1.x; sy = p1.y + 18; }
        else if (posMode === 'right') { sx = p2.x; sy = p2.y + 18; }

        ctx.save();
        ctx.font = '600 10.5px sans-serif';
        const tw = ctx.measureText(statsText).width;
        const padX = 8;
        const boxW = tw + padX * 2;
        const boxH = 20;
        const bx = Math.max(6, Math.min(bounds.width - boxW - 6, sx - boxW / 2));
        const by = Math.max(6, Math.min(bounds.height - boxH - 6, sy - boxH / 2));
        const isDay = this.view.getTheme() === 'day';
        ctx.fillStyle = isDay ? 'rgba(255, 255, 255, 0.94)' : 'rgba(19, 23, 34, 0.92)';
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 1;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(bx, by, boxW, boxH, 5);
        else ctx.rect(bx, by, boxW, boxH);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isDay ? '#131722' : '#EAF6FF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(statsText, bx + boxW / 2, by + boxH / 2);
        ctx.restore();
      }
    }

    _renderGenericSvg(drawing, isSelected) {
      if (!this.svgOverlay || !drawing.anchors || !drawing.anchors.length) return;
      const pts = drawing.anchors.map(a => this.view.toScreen(a));
      const valid = pts.filter(Boolean);
      if (!valid.length) return;

      const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      group.setAttribute('class', 'drawing-group' + (isSelected ? ' selected' : ''));
      group.setAttribute('data-id', drawing.id);

      // Hit-testing path/area
      const bounds = this.view.getBounds();
      let hitPathD = '';
      if (pts.length === 1 && pts[0]) {
        const p0 = pts[0];
        if (drawing.toolId === 'horizontal_line') {
          hitPathD = `M 0 ${p0.y.toFixed(1)} L ${bounds.width.toFixed(1)} ${p0.y.toFixed(1)}`;
        } else if (drawing.toolId === 'horizontal_ray') {
          hitPathD = `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} L ${bounds.width.toFixed(1)} ${p0.y.toFixed(1)}`;
        } else if (drawing.toolId === 'vertical_line') {
          hitPathD = `M ${p0.x.toFixed(1)} 0 L ${p0.x.toFixed(1)} ${bounds.height.toFixed(1)}`;
        } else if (drawing.toolId === 'crossline') {
          hitPathD = `M 0 ${p0.y.toFixed(1)} L ${bounds.width.toFixed(1)} ${p0.y.toFixed(1)} M ${p0.x.toFixed(1)} 0 L ${p0.x.toFixed(1)} ${bounds.height.toFixed(1)}`;
        } else {
          hitPathD = `M ${(p0.x - 28).toFixed(1)} ${(p0.y - 20).toFixed(1)} h 56 v 40 h -56 Z`;
        }
      } else if (pts.length >= 2) {
        const p1 = pts[0];
        const p2 = pts[1];
        const style = drawing.style || {};
        const extL = drawing.toolId === 'extended_line' || (drawing.toolId === 'trendline' && style.extendLeft);
        const extR = drawing.toolId === 'ray' || drawing.toolId === 'extended_line' || (drawing.toolId === 'trendline' && style.extendRight);
        const isBoxLike = ['rectangle', 'ellipse', 'fib_retracement', 'gann_box', 'price_range', 'date_range', 'date_price_range', 'measure_ruler', 'long_position', 'short_position'].includes(drawing.toolId);
        if (pts.length === 2 && p1 && p2 && (extL || extR)) {
          const dx = p2.x - p1.x;
          const dy = p2.y - p1.y;
          const len = Math.hypot(dx, dy);
          let sx = p1.x, sy = p1.y, ex = p2.x, ey = p2.y;
          if (len > 0) {
            const factor = Math.max(bounds.width, bounds.height) * 2 / len;
            if (extL) { sx = p1.x - dx * factor; sy = p1.y - dy * factor; }
            if (extR) { ex = p1.x + dx * factor; ey = p1.y + dy * factor; }
          }
          hitPathD = `M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${ex.toFixed(1)} ${ey.toFixed(1)}`;
        } else if (isBoxLike && valid.length >= 2) {
          const xs = valid.map(v => v.x);
          const ys = valid.map(v => v.y);
          const minX = Math.min(...xs), maxX = Math.max(...xs);
          const minY = Math.min(...ys), maxY = Math.max(...ys);
          hitPathD = `M ${minX.toFixed(1)} ${minY.toFixed(1)} H ${maxX.toFixed(1)} V ${maxY.toFixed(1)} H ${minX.toFixed(1)} Z`;
        } else {
          pts.forEach(p => {
            if (!p) return;
            hitPathD += (hitPathD === '' ? 'M ' : ' L ') + p.x.toFixed(1) + ' ' + p.y.toFixed(1);
          });
        }
      }
      if (hitPathD) {
        const hitPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        hitPath.setAttribute('d', hitPathD);
        hitPath.setAttribute('class', 'drawing-hit-path');
        group.appendChild(hitPath);
      }

      const isMobileViewport = typeof window !== 'undefined' && window.innerWidth < 768;

      // Anchors / handles (cap multi-point freehand paths to start/end handles)
      // Hide handles completely when locked
      if (!drawing.locked) {
        const isFreehand = pts.length > 6 && (drawing.toolId === 'brush' || drawing.toolId === 'highlighter');
        pts.forEach((p, idx) => {
          if (!p) return;
          if (isFreehand && idx !== 0 && idx !== pts.length - 1) return;
        let hx = p.x;
        const hy = p.y;
        if (isMobileViewport && drawing.toolId === 'horizontal_line') {
          const minVisX = 56;
          const maxVisX = Math.max(minVisX, (bounds.width || 390) - 86);
          if (hx < minVisX || hx > maxVisX) {
            hx = Math.round((minVisX + maxVisX) * 0.5);
          }
        }
        const isDraggingThisAnchor = this.dragState && this.dragState.drawingId === drawing.id && this.dragState.anchorIndex === idx;
        const isThisAnchorSelected = isSelected && this.selectedHandleIndex === idx;

        const anchorG = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        anchorG.setAttribute('class', 'drawing-anchor-group');

        const hitCircle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        hitCircle.setAttribute('cx', hx.toFixed(1));
        hitCircle.setAttribute('cy', hy.toFixed(1));
        hitCircle.setAttribute('r', isMobileViewport ? '28' : '18');
        hitCircle.setAttribute('class', 'drawing-anchor-hit');
        hitCircle.setAttribute('data-id', drawing.id);
        hitCircle.setAttribute('data-index', idx);

        const anchor = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        anchor.setAttribute('cx', hx.toFixed(1));
        anchor.setAttribute('cy', hy.toFixed(1));
        let anchorClass = 'drawing-anchor';
        if (isSelected) anchorClass += ' selected';
        if (isThisAnchorSelected) anchorClass += ' active-anchor';
        if (isDraggingThisAnchor) anchorClass += ' active-drag-anchor';
        anchor.setAttribute('class', anchorClass);
        anchor.setAttribute('data-id', drawing.id);
        anchor.setAttribute('data-index', idx);
        anchor.style.stroke = drawing.style?.color || '#12D6E8';
        if (isSelected) {
          anchor.style.filter = isMobileViewport ? 'none' : `drop-shadow(0 0 5px ${drawing.style?.color || '#12D6E8'})`;
        }
        if (!isSelected || drawing.style?.showHandles === false) {
          anchor.style.display = 'none';
        }

        anchorG.appendChild(hitCircle);
        anchorG.appendChild(anchor);
        group.appendChild(anchorG);
        });
      }

      this.svgOverlay.appendChild(group);
    }

    _renderInProgress() {
      const tool = this.tools.get(this.activeToolId);
      if (!tool) return;
      const pts = this.tempAnchors.map(a => this.view.toScreen(a)).filter(Boolean);

      // Canvas preview
      if (this.canvasCtx && pts.length > 0) {
        this.canvasCtx.save();
        this.canvasCtx.strokeStyle = tool.defaultStyle?.color || '#12D6E8';
        this.canvasCtx.lineWidth = 2;
        this.canvasCtx.beginPath();
        pts.forEach((p, i) => {
          if (i === 0) this.canvasCtx.moveTo(p.x, p.y);
          else this.canvasCtx.lineTo(p.x, p.y);
        });
        if (this.hoverPos) {
          this.canvasCtx.lineTo(this.hoverPos.x, this.hoverPos.y);
        }
        this.canvasCtx.stroke();
        this.canvasCtx.restore();
      }

      // SVG preview elements (for tests expecting #drawingOverlaySvg path/labels)
      if (this.svgOverlay && pts.length > 0) {
        const isImpulse = this.activeToolId === 'elliott_impulse';
        const labels = isImpulse ? ['1', '2', '3', '4', '5'] : ['A', 'B', 'C'];
        const themeClass = isImpulse ? 'impulse' : 'correction';

        let pathD = '';
        pts.forEach(pt => {
          pathD += (pathD === '' ? 'M ' : ' L ') + pt.x.toFixed(1) + ' ' + pt.y.toFixed(1);
        });

        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', pathD);
        path.setAttribute('class', `drawing-path ${themeClass}`);
        this.svgOverlay.appendChild(path);

        const lastPt = pts[pts.length - 1];
        if (lastPt && this.hoverPos) {
          const previewLine = document.createElementNS('http://www.w3.org/2000/svg', 'line');
          previewLine.setAttribute('x1', lastPt.x.toFixed(1));
          previewLine.setAttribute('y1', lastPt.y.toFixed(1));
          previewLine.setAttribute('x2', this.hoverPos.x.toFixed(1));
          previewLine.setAttribute('y2', this.hoverPos.y.toFixed(1));
          previewLine.setAttribute('class', `drawing-path preview ${themeClass}`);
          this.svgOverlay.appendChild(previewLine);
        }

        pts.forEach((pt, idx) => {
          const anchor = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
          anchor.setAttribute('cx', pt.x.toFixed(1));
          anchor.setAttribute('cy', pt.y.toFixed(1));
          anchor.setAttribute('class', `drawing-anchor ${themeClass}`);
          this.svgOverlay.appendChild(anchor);

          if (isImpulse || this.activeToolId === 'elliott_correction') {
            const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            rect.setAttribute('x', (pt.x - 9).toFixed(1));
            rect.setAttribute('y', (pt.y - 25).toFixed(1));
            rect.setAttribute('width', '18');
            rect.setAttribute('height', '18');
            rect.setAttribute('class', `drawing-label-rect ${themeClass}`);
            this.svgOverlay.appendChild(rect);

            const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            text.setAttribute('x', pt.x.toFixed(1));
            text.setAttribute('y', (pt.y - 16).toFixed(1));
            text.setAttribute('class', `drawing-label-text ${themeClass}`);
            text.textContent = labels[idx];
            this.svgOverlay.appendChild(text);
          }
        });

        // Ghost label
        const maxPts = tool.anchorsCount || 5;
        if (this.hoverPos && pts.length < maxPts && (isImpulse || this.activeToolId === 'elliott_correction')) {
          const nextLabel = labels[pts.length];
          const ghostRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
          ghostRect.setAttribute('x', (this.hoverPos.x - 9).toFixed(1));
          ghostRect.setAttribute('y', (this.hoverPos.y - 25).toFixed(1));
          ghostRect.setAttribute('width', '18');
          ghostRect.setAttribute('height', '18');
          ghostRect.setAttribute('class', `drawing-label-rect ${themeClass}`);
          ghostRect.setAttribute('opacity', '0.7');
          this.svgOverlay.appendChild(ghostRect);

          const ghostText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
          ghostText.setAttribute('x', this.hoverPos.x.toFixed(1));
          ghostText.setAttribute('y', (this.hoverPos.y - 16).toFixed(1));
          ghostText.setAttribute('class', `drawing-label-text ${themeClass}`);
          ghostText.setAttribute('opacity', '0.9');
          ghostText.textContent = nextLabel;
          this.svgOverlay.appendChild(ghostText);
        }
      }
    }

    _clampToPlotArea(pos) {
      const w = this.chartContainer?.clientWidth || 800;
      const h = this.svgOverlay?.clientHeight || 500;
      const minX = 8;
      const maxX = Math.max(minX, w - 58);
      const minY = 8;
      const maxY = Math.max(minY, h - 8);
      return {
        x: Math.max(minX, Math.min(maxX, pos.x)),
        y: Math.max(minY, Math.min(maxY, pos.y))
      };
    }

    _getRelativePointer(e) {
      if (!this.chartContainer) return { x: e.clientX, y: e.clientY };
      const rect = this.chartContainer.getBoundingClientRect();
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      };
    }

    _hitTestDrawingAtScreenPos(clamped) {
      for (let i = this.drawings.length - 1; i >= 0; i--) {
        const d = this.drawings[i];
        if (!d.visible || d.symbol !== (window.symbol || this.symbol)) continue;
        const t = this.tools.get(d.toolId);
        if (t && t.hitTest && t.hitTest(d, clamped, this.view)) {
          return d;
        }
      }
      return null;
    }

    _bindEvents() {
      if (!this.svgOverlay) return;

      // Mobile touch shield: stop Lightweight Charts from hijacking touch drags on handles/lines or active placement
      if (this.chartContainer) {
        const isTouchInsideDrawing = (target, touch) => {
          if (this.state === STATE.DRAGGING_HANDLE || this.state === STATE.DRAGGING_SHAPE || this._chartLocked) return true;
          if (this.activeToolId !== 'crosshair') return true;
          if (target?.closest?.('.drawing-anchor-hit, .drawing-anchor')) return true;
          const hitGroup = target?.closest?.('.drawing-group');
          if (hitGroup) {
            const d = this.drawings.find(x => x.id === hitGroup.getAttribute('data-id'));
            if (d && !d.locked && !this.lockAll) return true;
            return false;
          }
          if (touch && typeof window !== 'undefined' && window.innerWidth < 768) {
            if (target?.closest?.('#mobileDrawingToolbar, .mobile-indicator-pill, #mobileLegendToggleBtn, .native-pane-header, #mobileDrawingPopover')) return false;
            const rect = this.chartContainer.getBoundingClientRect();
            const pos = this._clampToPlotArea({ x: touch.clientX - rect.left, y: touch.clientY - rect.top });
            if (pos.y > (this.svgOverlay?.clientHeight || rect.height)) return false;
            const hitD = this._hitTestDrawingAtScreenPos(pos);
            if (hitD && !hitD.locked && !this.lockAll) return true;
          }
          return false;
        };
        this.chartContainer.addEventListener('touchstart', (e) => {
          this._pokeViewportSync(700);
          if (typeof window === 'undefined' || window.innerWidth >= 768) return;
          if (e.touches && e.touches.length > 1) {
            this._touchOwnsGesture = false;
            return;
          }
          const t0 = e.touches && e.touches[0];
          if (isTouchInsideDrawing(e.target, t0)) {
            this._touchOwnsGesture = true;
            e.stopPropagation();
          } else {
            this._touchOwnsGesture = false;
          }
        }, { capture: true, passive: true });
        this.chartContainer.addEventListener('touchmove', (e) => {
          this._pokeViewportSync(700);
          if (typeof window === 'undefined' || window.innerWidth >= 768) return;
          if (this._touchOwnsGesture || this._chartLocked || this.state === STATE.DRAGGING_HANDLE || this.state === STATE.DRAGGING_SHAPE) {
            e.stopPropagation();
          }
        }, { capture: true, passive: true });
        this.chartContainer.addEventListener('touchend', (e) => {
          this._touchOwnsGesture = false;
          this._pokeViewportSync(700);
          if (e.changedTouches && e.changedTouches.length === 1 && (!e.touches || e.touches.length === 0)) {
            const t = e.changedTouches[0];
            const now = Date.now();
            const prev = this._lastTapInfo;
            if (prev && (now - prev.time) <= 320 && Math.hypot(t.clientX - prev.x, t.clientY - prev.y) <= 24) {
              this._lastTapInfo = null;
              handleDoubleActivate(t.clientX, t.clientY, e.target);
            } else {
              this._lastTapInfo = { time: now, x: t.clientX, y: t.clientY };
            }
          }
        }, { capture: true, passive: true });
        const handleDoubleActivate = (clientX, clientY, target) => {
          if (target?.closest?.('button, input, select, textarea, .drawing-floating-toolbar, #mobileDrawingToolbar, #mobileDrawingPopover, .mobile-indicator-pill, #mobileLegendToggleBtn, .native-pane-header, .cq-bt-drawer, .cq-strat-modal, .modal, .watchlist-panel')) return false;
          const rect = this.chartContainer.getBoundingClientRect();
          const rawPos = { x: clientX - rect.left, y: clientY - rect.top };
          const clamped = this._clampToPlotArea(rawPos);
          let hit = this._hitTestDrawingAtScreenPos(clamped);
          if (!hit) {
            const hitGroup = target?.closest?.('.drawing-group');
            if (hitGroup) {
              const gid = hitGroup.getAttribute('data-id');
              hit = this.drawings.find(x => x.id === gid) || null;
            }
          }
          if (hit && hit.locked) {
            this.pushUndo();
            hit.locked = false;
            this.selectedIds.clear();
            this.selectedIds.add(hit.id);
            this.selectedHandleIndex = null;
            this.state = STATE.SELECTED;
            this.saveDrawings();
            this.render();
            return true;
          }
          if (!hit && this.selectedIds.size > 0) {
            let changed = false;
            this.drawings.forEach(d => {
              if (this.selectedIds.has(d.id) && !d.locked) {
                if (!changed) this.pushUndo();
                d.locked = true;
                changed = true;
              }
            });
            if (changed) {
              this.selectedIds.clear();
              this.selectedHandleIndex = null;
              this.state = this.activeToolId === 'crosshair' ? STATE.IDLE : STATE.DRAWING;
              this.saveDrawings();
              this.render();
              return true;
            }
          }
          return false;
        };
        this.chartContainer.addEventListener('dblclick', (e) => {
          if (handleDoubleActivate(e.clientX, e.clientY, e.target)) {
            e.preventDefault();
            e.stopPropagation();
          }
        }, { capture: true });
        this.chartContainer.addEventListener('touchcancel', () => {
          this._touchOwnsGesture = false;
          this._pokeViewportSync(400);
        }, { capture: true, passive: true });
        this.chartContainer.addEventListener('wheel', () => this._pokeViewportSync(650), { passive: true });
        this.chartContainer.addEventListener('pointermove', (ev) => {
          if (ev.buttons) this._pokeViewportSync(650);
        }, { passive: true });

        // Mobile capture fallback: if mode-inspect pointer-events:none passes a pointerdown to chart near a line, intercept cleanly
        this.chartContainer.addEventListener('pointerdown', (e) => {
          if (typeof window === 'undefined' || window.innerWidth >= 768) return;
          if (this.activeToolId !== 'crosshair') return;
          if (this.state === STATE.DRAGGING_HANDLE || this.state === STATE.DRAGGING_SHAPE) return;
          if (e.target.closest?.('.drawing-anchor-hit, .drawing-anchor, .drawing-hit-path, #mobileDrawingToolbar, .mobile-indicator-pill, #mobileLegendToggleBtn, .native-pane-header, #mobileDrawingPopover, .drawing-floating-toolbar')) return;
          const rawPos = this._getRelativePointer(e);
          if (rawPos.y > (this.svgOverlay?.clientHeight || 9999) || rawPos.x > (this.chartContainer.clientWidth - 62)) return;
          const clamped = this._clampToPlotArea(rawPos);
          const hit = this._hitTestDrawingAtScreenPos(clamped);
          if (hit) {
            e.stopPropagation();
            if (!this.selectedIds.has(hit.id)) {
              this.selectedIds.clear();
              this.selectedIds.add(hit.id);
            }
            this.selectedHandleIndex = null;
            this.state = STATE.SELECTED;
            this.render();
            if (!hit.locked && !this.lockAll) {
              this._startShapeDrag(e, hit);
            }
          }
        }, true);
      }

      this.svgOverlay.addEventListener('pointermove', (e) => {
        const rawPos = this._getRelativePointer(e);
        const clamped = this._clampToPlotArea(rawPos);

        // Apply magnet snap if enabled
        const snapped = this.view.snap(clamped.x, clamped.y, this.magnetMode);
        this.hoverPos = snapped;

        if (this.state === STATE.DRAWING) {
          if (this.isShiftPressed && this.tempAnchors.length > 0) {
            const lastScreen = this.view.toScreen(this.tempAnchors[this.tempAnchors.length - 1]);
            if (lastScreen) {
              this.hoverPos = DrawingView.snapAngle(lastScreen, this.hoverPos, 15);
            }
          }
          this._scheduleRender();
        }
      });

      this.svgOverlay.addEventListener('pointerdown', (e) => {
        if (this.state === STATE.DRAGGING_HANDLE || this.state === STATE.DRAGGING_SHAPE) return;

        const rawPos = this._getRelativePointer(e);
        const clamped = this._clampToPlotArea(rawPos);
        let snapped = this.view.snap(clamped.x, clamped.y, this.magnetMode);

        if (this.activeToolId !== 'crosshair') {
          e.stopPropagation();
          const tool = this.tools.get(this.activeToolId);
          if (!tool) return;

          // Eraser tool: delete whichever drawing is tapped
          if (tool.createMode === 'eraser' || this.activeToolId === 'eraser') {
            let hitDrawing = null;
            const grp = e.target.closest?.('.drawing-group');
            if (grp) {
              const id = grp.getAttribute('data-id');
              hitDrawing = this.drawings.find(x => x.id === id);
            }
            if (!hitDrawing) {
              for (let i = this.drawings.length - 1; i >= 0; i--) {
                const d = this.drawings[i];
                const t = this.tools.get(d.toolId);
                if (t && t.hitTest && t.hitTest(d, clamped, this.view)) {
                  hitDrawing = d;
                  break;
                }
              }
            }
            if (hitDrawing) {
              this.pushUndo();
              this.drawings = this.drawings.filter(x => x.id !== hitDrawing.id);
              this.selectedIds.delete(hitDrawing.id);
              this.saveDrawings();
              this.render();
            }
            return;
          }

          // Clear previous ephemeral ruler drawings when placing a new one
          if (tool.ephemeral) {
            this.drawings = this.drawings.filter(d => !d.ephemeral);
          }

          // Freehand stroke tool (Brush / Highlighter)
          if (tool.createMode === 'freehand') {
            if (snapped.time == null || snapped.price == null) return;
            const strokeAnchors = [{ time: snapped.time, price: snapped.price }];
            let lastScreenPt = { x: snapped.x, y: snapped.y };
            this.tempAnchors = strokeAnchors;
            const pid = e.pointerId;
            const onFreeMove = (ev) => {
              if (ev.pointerId !== pid) return;
              ev.preventDefault();
              const rp = this._getRelativePointer(ev);
              const cp = this._clampToPlotArea(rp);
              if (Math.hypot(cp.x - lastScreenPt.x, cp.y - lastScreenPt.y) < 5) return;
              const tVal = this.view.xToTime(cp.x);
              const pVal = this.view.yToPrice(cp.y);
              if (tVal != null && pVal != null) {
                lastScreenPt = { x: cp.x, y: cp.y };
                strokeAnchors.push({ time: tVal, price: pVal });
                this._scheduleRender();
              }
            };
            const onFreeEnd = (ev) => {
              if (ev.pointerId !== pid) return;
              window.removeEventListener('pointermove', onFreeMove);
              window.removeEventListener('pointerup', onFreeEnd);
              window.removeEventListener('pointercancel', onFreeEnd);
              if (strokeAnchors.length === 1) {
                const t2 = this.view.xToTime(lastScreenPt.x + 2) ?? strokeAnchors[0].time;
                strokeAnchors.push({ time: t2, price: strokeAnchors[0].price });
              }
              this.pushUndo();
              const currentSymbol = typeof window !== 'undefined' ? (window.symbol || this.symbol) : this.symbol;
              const currentInterval = typeof window !== 'undefined' ? (window.interval || this.interval) : this.interval;
              const newDrawing = this.model.createDrawing({
                toolId: this.activeToolId,
                symbol: currentSymbol,
                anchors: strokeAnchors.slice(),
                style: Object.assign({}, tool.defaultStyle),
                props: { originInterval: currentInterval }
              });
              this.drawings.push(newDrawing);
              this.saveDrawings();
              this.selectedIds.clear();
              this.selectedIds.add(newDrawing.id);
              this.selectedHandleIndex = null;
              this.tempAnchors = [];
              this.hoverPos = null;
              if (this.stayInDrawingMode) this.state = STATE.DRAWING;
              else this.setTool('crosshair');
              this.render();
            };
            window.addEventListener('pointermove', onFreeMove, { passive: false });
            window.addEventListener('pointerup', onFreeEnd, { passive: false });
            window.addEventListener('pointercancel', onFreeEnd, { passive: false });
            this.render();
            return;
          }

          if (this.isShiftPressed && this.tempAnchors.length > 0) {
            const lastScreen = this.view.toScreen(this.tempAnchors[this.tempAnchors.length - 1]);
            if (lastScreen) {
              const angSnapped = DrawingView.snapAngle(lastScreen, snapped, 15);
              snapped.x = angSnapped.x;
              snapped.y = angSnapped.y;
              snapped.time = this.view.xToTime(snapped.x);
              snapped.price = this.view.yToPrice(snapped.y);
            }
          }

          if (snapped.time == null || snapped.price == null) return;

          const finalizeNewDrawing = (anchorsArr) => {
            if (!tool.ephemeral) this.pushUndo();
            const currentSymbol = typeof window !== 'undefined' ? (window.symbol || this.symbol) : this.symbol;
            const currentInterval = typeof window !== 'undefined' ? (window.interval || this.interval) : this.interval;

            const newDrawing = this.model.createDrawing({
              toolId: this.activeToolId,
              symbol: currentSymbol,
              anchors: anchorsArr,
              style: Object.assign({}, tool.defaultStyle),
              props: Object.assign({ originInterval: currentInterval }, tool.defaultProps || {})
            });
            if (tool.ephemeral) newDrawing.ephemeral = true;
            if (typeof tool.onFinalize === 'function') {
              try { tool.onFinalize(newDrawing, this.view); } catch (err) {}
            }
            if (tool.category === 'fib') {
              newDrawing.locked = true;
            }

            this.drawings.push(newDrawing);
            if (!tool.ephemeral) this.saveDrawings();

            this.selectedIds.clear();
            this.selectedIds.add(newDrawing.id);
            this.selectedHandleIndex = null;
            this.tempAnchors = [];
            this.hoverPos = null;
            this._mobileSlidePt = null;

            if (this.stayInDrawingMode && !tool.ephemeral) {
              this.state = STATE.DRAWING;
            } else {
              this.setTool('crosshair');
            }
            this.render();
            if (newDrawing.locked && tool.category === 'fib' && typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('classiqa:drawing-autolocked', { detail: { id: newDrawing.id, label: tool.label } }));
            }
            if (tool.openTextOnCreate && typeof window !== 'undefined' && window.innerWidth < 768 && window.cqMobileDrawing?.openSettings) {
              setTimeout(() => window.cqMobileDrawing.openSettings(newDrawing.id, 'text'), 40);
            }
          };

          const targetCount = typeof tool.anchorsCount === 'function' ? tool.anchorsCount() : tool.anchorsCount;
          const isMobileTouch = typeof window !== 'undefined' && window.innerWidth < 768;
          const isInfinite1Pt = targetCount === 1 && ['horizontal_line', 'horizontal_ray', 'vertical_line', 'crossline'].includes(this.activeToolId);
          const isDrag2Pt = targetCount === 2 && this.tempAnchors.length === 0;

          if (isMobileTouch && (isInfinite1Pt || isDrag2Pt)) {
            const pid = e.pointerId;
            const startRaw = clamped;
            const firstAnchor = { time: snapped.time, price: snapped.price };
            let movedFar = false;
            let lastAnchor = firstAnchor;
            if (isDrag2Pt) {
              this.tempAnchors = [firstAnchor];
              this.hoverPos = snapped;
            }
            this._mobileSlidePt = { x: snapped.x, y: snapped.y, price: snapped.price, horizontalOnly: this.activeToolId === 'horizontal_line' };
            this._setChartGestureLock(true);
            try { this.svgOverlay.setPointerCapture?.(pid); } catch (_) {}
            this.render();

            const onSlideMove = (ev) => {
              if (ev.pointerId !== pid) return;
              ev.preventDefault();
              const rp = this._getRelativePointer(ev);
              const cp = this._clampToPlotArea(rp);
              if (Math.hypot(cp.x - startRaw.x, cp.y - startRaw.y) >= 14) movedFar = true;
              const sp = this.view.snap(cp.x, cp.y, this.magnetMode);
              if (sp.time == null || sp.price == null) return;
              lastAnchor = { time: sp.time, price: sp.price };
              this.hoverPos = sp;
              this._mobileSlidePt = { x: sp.x, y: sp.y, price: sp.price, horizontalOnly: this.activeToolId === 'horizontal_line' };
              if (isInfinite1Pt) {
                this.tempAnchors = [lastAnchor];
              }
              this._scheduleRender();
            };
            const onSlideEnd = (ev) => {
              if (ev.pointerId !== pid) return;
              window.removeEventListener('pointermove', onSlideMove);
              window.removeEventListener('pointerup', onSlideEnd);
              window.removeEventListener('pointercancel', onSlideEnd);
              try { this.svgOverlay.releasePointerCapture?.(pid); } catch (_) {}
              this._setChartGestureLock(false);
              this._mobileSlidePt = null;
              if (isInfinite1Pt) {
                finalizeNewDrawing([lastAnchor]);
              } else if (movedFar) {
                finalizeNewDrawing([firstAnchor, lastAnchor]);
              } else {
                this.hoverPos = null;
                this.render();
              }
            };
            window.addEventListener('pointermove', onSlideMove, { passive: false });
            window.addEventListener('pointerup', onSlideEnd, { passive: false });
            window.addEventListener('pointercancel', onSlideEnd, { passive: false });
            return;
          }

          this.tempAnchors.push({ time: snapped.time, price: snapped.price });
          if (this.tempAnchors.length >= targetCount) {
            finalizeNewDrawing(this.tempAnchors);
          } else {
            this.render();
          }
          return;
        }

        // Crosshair inspection mode: check handles & shapes
        const target = e.target;
        const anchorEl = target.closest?.('.drawing-anchor-hit') || target.closest?.('.drawing-anchor');
        if (anchorEl) {
          const id = anchorEl.getAttribute('data-id');
          const idx = parseInt(anchorEl.getAttribute('data-index'), 10);
          const d = this.drawings.find(x => x.id === id);
          if (d) {
            if (!d.locked && !this.lockAll) {
              this._startHandleDrag(e, d, idx);
              return;
            }
            // Locked drawing: still allow selecting it so user can unlock or open settings
            e.stopPropagation();
            this.selectedIds.clear();
            this.selectedIds.add(d.id);
            this.selectedHandleIndex = idx;
            this.state = STATE.SELECTED;
            this.render();
            return;
          }
        }

        // Check if drawing path or shape hit
        const groupEl = target.closest?.('.drawing-group');
        let hitDrawing = null;
        if (groupEl) {
          const id = groupEl.getAttribute('data-id');
          hitDrawing = this.drawings.find(x => x.id === id);
        } else {
          // Manual hit-test across drawings
          for (let i = this.drawings.length - 1; i >= 0; i--) {
            const d = this.drawings[i];
            const t = this.tools.get(d.toolId);
            if (t && t.hitTest && t.hitTest(d, clamped, this.view)) {
              hitDrawing = d;
              break;
            }
          }
        }

        if (hitDrawing) {
          e.stopPropagation();
          if (e.ctrlKey || e.metaKey || e.shiftKey) {
            if (this.selectedIds.has(hitDrawing.id)) {
              this.selectedIds.delete(hitDrawing.id);
            } else {
              this.selectedIds.add(hitDrawing.id);
            }
          } else {
            if (!this.selectedIds.has(hitDrawing.id)) {
              this.selectedIds.clear();
              this.selectedIds.add(hitDrawing.id);
            }
          }
          this.selectedHandleIndex = null;
          this.state = STATE.SELECTED;
          this.render();

          if (!hitDrawing.locked && !this.lockAll) {
            this._startShapeDrag(e, hitDrawing);
          }
        } else {
          // Clicked empty area
          if (!e.target.closest?.('.drawing-action-pill') && !e.target.closest?.('.drawing-floating-toolbar')) {
            const hadEph = this.drawings.some(d => d.ephemeral);
            if (hadEph) this.drawings = this.drawings.filter(d => !d.ephemeral);
            if (this.selectedIds.size > 0 || hadEph) {
              this.selectedIds.clear();
              this.selectedHandleIndex = null;
              this.state = STATE.IDLE;
              this.render();
            }
          }
        }
      });

      // Desktop Double-click to open properties (>= 768px only)
      this.svgOverlay.addEventListener('dblclick', (e) => {
        if (typeof window !== 'undefined' && window.innerWidth < 768) return;
        const groupEl = e.target.closest?.('.drawing-group') || e.target.closest?.('.drawing-anchor-group');
        if (groupEl) {
          e.stopPropagation();
          const id = groupEl.getAttribute('data-id') || (this.selectedIds.size > 0 ? Array.from(this.selectedIds)[0] : null);
          if (id) this.openProperties(id);
        }
      });

      // Mobile (< 768px): double-tap drawing to toggle Lock/Unlock; single tap on empty area deselects
      if (this.chartContainer) {
        let tapStart = null;
        let lastTapDrawing = { id: null, time: 0 };
        this.chartContainer.addEventListener('pointerdown', (e) => {
          if (typeof window === 'undefined' || window.innerWidth >= 768) return;
          if (this.activeToolId !== 'crosshair') {
            tapStart = null;
            return;
          }
          if (e.target.closest?.('.drawing-floating-toolbar, #mobileDrawingToolbar, #mobileDrawingContextSheet, #mobileDrawingQuickDock, #mobileDrawingSettingsModal, #mobileObjectTreeSheet, #mobileDrawingPopover, .mobile-indicator-pill, #mobileLegendToggleBtn, .native-pane-header')) {
            tapStart = null;
            return;
          }
          const rawPos = this._getRelativePointer(e);
          if (rawPos.y > (this.svgOverlay?.clientHeight || 9999)) {
            tapStart = null;
            return;
          }
          const clamped = this._clampToPlotArea(rawPos);
          const groupEl = e.target.closest?.('.drawing-group, .drawing-anchor-group');
          const hitId = groupEl?.getAttribute('data-id') || e.target.getAttribute?.('data-id') || this._hitTestDrawingAtScreenPos(clamped)?.id || null;
          tapStart = { x: e.clientX, y: e.clientY, pointerId: e.pointerId, hitId };
        }, true);
        window.addEventListener('pointerup', (e) => {
          if (!tapStart || e.pointerId !== tapStart.pointerId) return;
          const info = tapStart;
          tapStart = null;
          if (this.activeToolId !== 'crosshair') return;
          const dist = Math.hypot(e.clientX - info.x, e.clientY - info.y);
          if (dist > 16) return;

          const rawPos = this._getRelativePointer(e);
          const clamped = this._clampToPlotArea(rawPos);
          const groupEl = e.target.closest?.('.drawing-group, .drawing-anchor-group');
          const id = info.hitId || groupEl?.getAttribute('data-id') || e.target.getAttribute?.('data-id') || this._hitTestDrawingAtScreenPos(clamped)?.id || null;

          if (id) {
            const now = Date.now();
            if (lastTapDrawing.id === id && (now - lastTapDrawing.time) < 420) {
              lastTapDrawing = { id: null, time: 0 };
              const d = this.drawings.find(x => x.id === id);
              if (d) {
                if (this.dragState) {
                  this._lockToggledOnUp = true;
                } else {
                  this.pushUndo();
                }
                d.locked = !d.locked;
                this.selectedIds.clear();
                this.selectedIds.add(d.id);
                this.state = STATE.SELECTED;
                this.saveDrawings();
                this.render();
                const tool = this.tools.get(d.toolId);
                if (typeof window !== 'undefined') {
                  window.dispatchEvent(new CustomEvent('classiqa:drawing-lock-toggled', {
                    detail: { id: d.id, locked: d.locked, label: tool?.label || 'Drawing' }
                  }));
                }
              }
            } else {
              lastTapDrawing = { id, time: now };
            }
          } else if (dist <= 8 && this.selectedIds.size > 0) {
            lastTapDrawing = { id: null, time: 0 };
            this.deselectAll();
          }
        }, true);
        window.addEventListener('pointercancel', (e) => {
          if (tapStart && e.pointerId === tapStart.pointerId) tapStart = null;
        }, true);
      }

      // Window keyboard listeners
      window.addEventListener('keydown', (e) => {
        if (e.key === 'Shift') this.isShiftPressed = true;
        if (e.key === 'Control' || e.key === 'Meta') this.isCtrlPressed = true;

        const tag = document.activeElement ? document.activeElement.tagName.toLowerCase() : '';
        const inInput = tag === 'input' || tag === 'select' || tag === 'textarea';
        const modalOpen = document.getElementById('drawingPropertiesModal')?.style.display !== 'none';

        if (e.key === 'Escape') {
          if (this.cancel()) {
            e.preventDefault();
          }
        } else if ((e.key === 'Delete' || e.key === 'Backspace') && !inInput && !modalOpen) {
          if (this.selectedIds.size > 0) {
            e.preventDefault();
            this.deleteSelected();
          }
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !inInput && !modalOpen) {
          e.preventDefault();
          if (e.shiftKey) this.redo();
          else this.undo();
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !inInput && !modalOpen) {
          e.preventDefault();
          this.redo();
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c' && !inInput && !modalOpen) {
          this.copy();
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v' && !inInput && !modalOpen) {
          this.paste();
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd' && !inInput && !modalOpen) {
          e.preventDefault();
          this.duplicate();
        } else if (e.altKey && !inInput && !modalOpen) {
          const key = e.key.toLowerCase();
          if (key === 't') { e.preventDefault(); this.setTool('trendline'); }
          else if (key === 'h') { e.preventDefault(); this.setTool('horizontal_line'); }
          else if (key === 'j') { e.preventDefault(); this.setTool('horizontal_ray'); }
          else if (key === 'v') { e.preventDefault(); this.setTool('vertical_line'); }
          else if (key === 'c') { e.preventDefault(); this.setTool('crossline'); }
        }
      });

      window.addEventListener('keyup', (e) => {
        if (e.key === 'Shift') this.isShiftPressed = false;
        if (e.key === 'Control' || e.key === 'Meta') this.isCtrlPressed = false;
      });
    }

    _startHandleDrag(e, drawing, anchorIndex) {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.stopPropagation();
      e.preventDefault();

      this.selectedIds.clear();
      this.selectedIds.add(drawing.id);
      this.selectedHandleIndex = anchorIndex;
      this.state = STATE.DRAGGING_HANDLE;

      this.svgOverlay.classList.remove('mode-inspect');
      this.svgOverlay.classList.add('mode-dragging');
      this._setChartGestureLock(true);
      try { this.svgOverlay.setPointerCapture?.(e.pointerId); } catch (_) {}

      const startPos = this._getRelativePointer(e);
      const initialAnchor = { ...drawing.anchors[anchorIndex] };

      this.dragState = {
        drawingId: drawing.id,
        anchorIndex: anchorIndex,
        pointerId: e.pointerId,
        startPos,
        initialAnchor,
        hasMoved: false
      };

      this.pushUndo();

      const onMove = (ev) => {
        if (!this.dragState || ev.pointerId !== this.dragState.pointerId) return;
        ev.preventDefault();

        const raw = this._getRelativePointer(ev);
        const dist = Math.hypot(raw.x - this.dragState.startPos.x, raw.y - this.dragState.startPos.y);
        if (dist > 3) this.dragState.hasMoved = true;

        const clamped = this._clampToPlotArea(raw);
        let snapped = this.view.snap(clamped.x, clamped.y, this.magnetMode);

        if (this.isShiftPressed) {
          const otherIdx = anchorIndex === 0 ? 1 : anchorIndex - 1;
          const otherScreen = this.view.toScreen(drawing.anchors[otherIdx]);
          if (otherScreen) {
            snapped = DrawingView.snapAngle(otherScreen, snapped, 15);
            snapped.time = this.view.xToTime(snapped.x);
            snapped.price = this.view.yToPrice(snapped.y);
          }
        }

        if (snapped.time != null && snapped.price != null) {
          drawing.anchors[anchorIndex] = { time: snapped.time, price: snapped.price };
          this._scheduleRender();
        }
      };

      const onUp = (ev) => {
        if (!this.dragState || ev.pointerId !== this.dragState.pointerId) return;
        cleanup();
        const didMove = this.dragState.hasMoved;
        this.dragState = null;
        this.state = STATE.SELECTED;

        this.svgOverlay.classList.remove('mode-dragging');
        if (this.activeToolId === 'crosshair') {
          this.svgOverlay.classList.add('mode-inspect');
        }
        try { this.svgOverlay.releasePointerCapture?.(ev.pointerId); } catch (_) {}
        this._setChartGestureLock(false);

        if (this._lockToggledOnUp) {
          this._lockToggledOnUp = false;
          this.saveDrawings();
        } else if (didMove) {
          this.saveDrawings();
        } else {
          this.undoStack.pop(); // Revert undo snapshot if just selected
        }
        this.render();
      };

      const cleanup = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
      };

      window.addEventListener('pointermove', onMove, { passive: false });
      window.addEventListener('pointerup', onUp, { passive: false });
      window.addEventListener('pointercancel', onUp, { passive: false });
    }

    _startShapeDrag(e, drawing) {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.stopPropagation();

      this.state = STATE.DRAGGING_SHAPE;
      this.svgOverlay.classList.remove('mode-inspect');
      this.svgOverlay.classList.add('mode-dragging');
      this._setChartGestureLock(true);
      try { this.svgOverlay.setPointerCapture?.(e.pointerId); } catch (_) {}

      const startPos = this._getRelativePointer(e);
      const startTime = this.view.xToTime(startPos.x);
      const startPrice = this.view.yToPrice(startPos.y);

      // Snapshot all selected drawings initial anchors
      const initialAnchorsMap = new Map();
      this.drawings.forEach(d => {
        if (this.selectedIds.has(d.id)) {
          initialAnchorsMap.set(d.id, d.anchors.map(a => ({ ...a })));
        }
      });

      this.dragState = {
        pointerId: e.pointerId,
        startPos,
        startTime,
        startPrice,
        initialAnchorsMap,
        hasMoved: false
      };

      this.pushUndo();

      const onMove = (ev) => {
        if (!this.dragState || ev.pointerId !== this.dragState.pointerId) return;
        ev.preventDefault();

        const curPos = this._getRelativePointer(ev);
        const dist = Math.hypot(curPos.x - this.dragState.startPos.x, curPos.y - this.dragState.startPos.y);
        if (dist > 3) this.dragState.hasMoved = true;

        this.dragState.curX = curPos.x;
        this.dragState.curY = curPos.y;
        const curTime = this.view.xToTime(curPos.x);
        const curPrice = this.view.yToPrice(curPos.y);
        if (curPrice == null || startPrice == null) return;

        let deltaTime = (curTime != null && startTime != null) ? (curTime - startTime) : 0;
        let deltaPrice = curPrice - startPrice;

        if (this.isShiftPressed) {
          const dx = Math.abs(curPos.x - this.dragState.startPos.x);
          const dy = Math.abs(curPos.y - this.dragState.startPos.y);
          if (dx >= dy) deltaPrice = 0;
          else deltaTime = 0;
        }

        this.drawings.forEach(d => {
          if (this.selectedIds.has(d.id)) {
            const initial = this.dragState.initialAnchorsMap.get(d.id);
            if (initial) {
              const dt = d.toolId === 'horizontal_line' ? 0 : deltaTime;
              const dp = d.toolId === 'vertical_line' ? 0 : deltaPrice;
              d.anchors = initial.map(a => ({
                time: a.time + dt,
                price: a.price + dp
              }));
            }
          }
        });

        this._scheduleRender();
      };

      const onUp = (ev) => {
        if (!this.dragState || ev.pointerId !== this.dragState.pointerId) return;
        cleanup();
        const didMove = this.dragState.hasMoved;
        this.dragState = null;
        this.state = STATE.SELECTED;

        this.svgOverlay.classList.remove('mode-dragging');
        if (this.activeToolId === 'crosshair') {
          this.svgOverlay.classList.add('mode-inspect');
        }
        try { this.svgOverlay.releasePointerCapture?.(ev.pointerId); } catch (_) {}
        this._setChartGestureLock(false);

        if (this._lockToggledOnUp) {
          this._lockToggledOnUp = false;
          this.saveDrawings();
        } else if (didMove) {
          this.saveDrawings();
        } else {
          this.undoStack.pop();
        }
        this.render();
      };

      const cleanup = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
      };

      window.addEventListener('pointermove', onMove, { passive: false });
      window.addEventListener('pointerup', onUp, { passive: false });
      window.addEventListener('pointercancel', onUp, { passive: false });
    }

    _scheduleRender() {
      if (!this.rafId) {
        this.rafId = requestAnimationFrame(() => {
          this.rafId = null;
          this.render();
        });
      }
    }

    _setupFloatingToolbar() {
      if (typeof document === 'undefined') return;
      let bar = document.getElementById('drawingFloatingToolbar');
      if (!bar) {
        bar = document.createElement('div');
        bar.id = 'drawingFloatingToolbar';
        bar.className = 'drawing-floating-toolbar';
        bar.innerHTML = `
          <div class="fl-item fl-color" title="Color">
            <input type="color" id="flColorInput" class="floating-color-btn" value="#12D6E8" aria-label="Drawing color">
          </div>
          <div class="fl-item" title="Line Width">
            <select id="flLineWidthSelect" class="fl-select floating-width-select" aria-label="Line width">
              <option value="1">1px</option>
              <option value="2">2px</option>
              <option value="3">3px</option>
              <option value="4">4px</option>
            </select>
          </div>
          <div class="fl-item" title="Line Style">
            <select id="flLineStyleSelect" class="fl-select floating-style-select" aria-label="Line style">
              <option value="solid">Solid</option>
              <option value="dashed">Dashed</option>
              <option value="dotted">Dotted</option>
            </select>
          </div>
          <button type="button" class="fl-btn" id="flLockBtn" title="Lock / Unlock" aria-label="Lock drawing">🔒</button>
          <button type="button" class="fl-btn" id="flVisibilityBtn" title="Hide / Show" aria-label="Toggle visibility">👁</button>
          <button type="button" class="fl-btn" id="flCloneBtn" title="Clone (Ctrl+D)" aria-label="Clone drawing">⧉</button>
          <button type="button" class="fl-btn fl-delete floating-delete-btn" id="flDeleteBtn" title="Delete (Del)" aria-label="Delete drawing">✕</button>
          <button type="button" class="fl-btn fl-settings floating-settings-btn" id="flSettingsBtn" title="Properties (Double-click)" aria-label="Drawing settings">⚙</button>
        `;
        this.chartContainer?.appendChild(bar);

        // Bind events
        document.getElementById('flColorInput')?.addEventListener('input', (e) => {
          this.pushUndo();
          const col = e.target.value;
          this.drawings.forEach(d => {
            if (this.selectedIds.has(d.id)) d.style.color = col;
          });
          this.saveDrawings();
          this.render();
        });

        document.getElementById('flLineWidthSelect')?.addEventListener('change', (e) => {
          this.pushUndo();
          const w = parseInt(e.target.value, 10) || 2;
          this.drawings.forEach(d => {
            if (this.selectedIds.has(d.id)) d.style.lineWidth = w;
          });
          this.saveDrawings();
          this.render();
        });

        document.getElementById('flLineStyleSelect')?.addEventListener('change', (e) => {
          this.pushUndo();
          const s = e.target.value;
          this.drawings.forEach(d => {
            if (this.selectedIds.has(d.id)) d.style.lineStyle = s;
          });
          this.saveDrawings();
          this.render();
        });

        document.getElementById('flLockBtn')?.addEventListener('click', () => this.lockSelected());
        document.getElementById('flVisibilityBtn')?.addEventListener('click', () => this.toggleVisibilitySelected());
        document.getElementById('flCloneBtn')?.addEventListener('click', () => this.cloneSelected());
        document.getElementById('flDeleteBtn')?.addEventListener('click', () => this.deleteSelected());
        document.getElementById('flSettingsBtn')?.addEventListener('click', () => {
          const firstId = this.getSelectedDrawingId();
          if (firstId) this.openProperties(firstId);
        });
      }
    }

    _updateFloatingToolbar() {
      const bar = document.getElementById('drawingFloatingToolbar');
      if (!bar) return;

      if (this.selectedIds.size === 0) {
        bar.style.display = 'none';
        return;
      }

      const selectedDrawings = this.drawings.filter(d => this.selectedIds.has(d.id));
      if (!selectedDrawings.length) {
        bar.style.display = 'none';
        return;
      }

      // Compute bounding box of selection
      let minX = Infinity, minY = Infinity;
      selectedDrawings.forEach(d => {
        d.anchors.forEach(a => {
          const pt = this.view.toScreen(a);
          if (pt) {
            if (pt.x < minX) minX = pt.x;
            if (pt.y < minY) minY = pt.y;
          }
        });
      });

      if (minX === Infinity || minY === Infinity) {
        bar.style.display = 'none';
        return;
      }

      const barW = bar.offsetWidth || 280;
      const barH = bar.offsetHeight || 36;
      const posX = Math.max(12, Math.min(minX - 20, (this.chartContainer?.clientWidth || 800) - barW - 20));
      const posY = Math.max(12, minY - barH - 12);

      bar.style.left = posX + 'px';
      bar.style.top = posY + 'px';
      bar.style.display = 'flex';

      // Update control values from first selected drawing
      const first = selectedDrawings[0];
      const colInput = document.getElementById('flColorInput');
      if (colInput && first.style?.color) colInput.value = first.style.color;
      const wSelect = document.getElementById('flLineWidthSelect');
      if (wSelect && first.style?.lineWidth) wSelect.value = String(first.style.lineWidth);
      const sSelect = document.getElementById('flLineStyleSelect');
      if (sSelect && first.style?.lineStyle) sSelect.value = first.style.lineStyle;
      const lockBtn = document.getElementById('flLockBtn');
      if (lockBtn) lockBtn.textContent = first.locked ? '🔒' : '🔓';
    }

    _setupLeftRail() {
      // Setup favorites bar & category flyout triggers
      this.tools.subscribe(() => {
        this._updateFavoritesBar();
        this._updateToolUI();
      });
      this._updateFavoritesBar();
      this._bindRailUtilityButtons();
    }

    toggleHideAll() {
      this.hideAll = !this.hideAll;
      if (typeof document !== 'undefined') {
        document.getElementById('toolHideAll')?.classList.toggle('active', this.hideAll);
      }
      this.render();
    }

    toggleStayInDrawingMode() {
      this.stayInDrawingMode = !this.stayInDrawingMode;
      if (typeof document !== 'undefined') {
        document.getElementById('toolStayInMode')?.classList.toggle('active', this.stayInDrawingMode);
      }
      this._emitChange();
    }

    cycleMagnetMode() {
      const btn = typeof document !== 'undefined' ? document.getElementById('toolMagnet') : null;
      if (this.magnetMode === 'none') {
        this.magnetMode = 'weak';
        btn?.classList.add('active');
        btn?.setAttribute('title', 'Magnet Mode: Weak (near OHLC)');
      } else if (this.magnetMode === 'weak') {
        this.magnetMode = 'strong';
        btn?.classList.add('active');
        btn?.setAttribute('title', 'Magnet Mode: Strong (always OHLC)');
      } else {
        this.magnetMode = 'none';
        btn?.classList.remove('active');
        btn?.setAttribute('title', 'Magnet Mode: Off');
      }
      this._emitChange();
    }

    _bindRailUtilityButtons() {
      document.getElementById('toolMagnet')?.addEventListener('click', () => {
        const btn = document.getElementById('toolMagnet');
        if (this.magnetMode === 'none') {
          this.magnetMode = 'weak';
          btn?.classList.add('active');
          btn?.setAttribute('title', 'Magnet Mode: Weak (snaps to OHLC within range)');
        } else if (this.magnetMode === 'weak') {
          this.magnetMode = 'strong';
          btn?.classList.add('active');
          btn?.setAttribute('title', 'Magnet Mode: Strong (always snaps to nearest OHLC)');
        } else {
          this.magnetMode = 'none';
          btn?.classList.remove('active');
          btn?.setAttribute('title', 'Magnet Mode: Off');
        }
        this._emitChange();
      });

      document.getElementById('toolLock')?.addEventListener('click', () => {
        this.lockAll = !this.lockAll;
        const btn = document.getElementById('toolLock');
        btn?.classList.toggle('active', this.lockAll);
        btn?.setAttribute('title', this.lockAll ? 'All drawings locked' : 'Lock drawings');
        this._emitChange();
      });

      document.getElementById('toolUndoDrawing')?.addEventListener('click', () => this.undo());
    }

    _updateFavoritesBar() {
      if (typeof document === 'undefined') return;
      const favs = this.tools.getFavorites();
      let favBar = document.getElementById('drawingFavoritesBar');
      if (!favs.length) {
        if (favBar) favBar.style.display = 'none';
        return;
      }
      if (!favBar) {
        favBar = document.createElement('div');
        favBar.id = 'drawingFavoritesBar';
        favBar.className = 'drawing-favorites-bar';
        this.chartContainer?.appendChild(favBar);
      }
      favBar.innerHTML = '';
      favs.forEach(t => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'fav-tool-btn' + (this.activeToolId === t.id ? ' active' : '');
        btn.title = `${t.label}${t.shortcut ? ' (' + t.shortcut + ')' : ''}`;
        btn.innerHTML = t.icon || t.label.slice(0, 2);
        btn.addEventListener('click', () => this.setTool(t.id));
        favBar.appendChild(btn);
      });
      favBar.style.display = 'flex';
    }

    _updateToolUI() {
      if (typeof document === 'undefined') return;
      document.getElementById('toolCrosshair')?.classList.toggle('active', this.activeToolId === 'crosshair');
      document.getElementById('toolElliottImpulse')?.classList.toggle('active', this.activeToolId === 'elliott_impulse');
      document.getElementById('toolElliottCorrection')?.classList.toggle('active', this.activeToolId === 'elliott_correction');

      // Update favorites bar active state
      document.querySelectorAll('#drawingFavoritesBar .fav-tool-btn').forEach(btn => {
        const t = this.tools.getFavorites().find(f => btn.title.startsWith(f.label));
        if (t) btn.classList.toggle('active', this.activeToolId === t.id);
      });
    }

    openProperties(drawingId) {
      const d = this.drawings.find(x => x.id === (drawingId || this.getSelectedDrawingId()));
      if (!d) return;

      if (typeof window !== 'undefined' && window.innerWidth < 768 && window.cqMobileDrawing && typeof window.cqMobileDrawing.openSettings === 'function') {
        window.cqMobileDrawing.openSettings(d.id);
        return;
      }

      this.modalTargetDrawingId = d.id;
      const tool = this.tools.get(d.toolId);
      const isImpulse = d.toolId === 'elliott_impulse' || d.type === 'impulse';
      const isCorrection = d.toolId === 'elliott_correction' || d.type === 'correction';

      const titleEl = document.getElementById('drawingModalTitle');
      if (titleEl) {
        if (isImpulse || isCorrection) {
          titleEl.innerHTML = `Elliott <span>${isImpulse ? 'Impulse' : 'Correction'} Wave</span> (${d.style?.degree || 'Minor'})`;
        } else if (tool && tool.label) {
          titleEl.innerHTML = `${tool.label} <span>Properties</span>`;
        } else {
          titleEl.innerHTML = `Drawing <span>Properties</span>`;
        }
      }

      this._clearModalErrors();

      // Style tab values
      const stylePane = document.getElementById('tabPaneStyle');
      if (stylePane) {
        let dynamicContainer = document.getElementById('dynamicSchemaContainer');
        if (!dynamicContainer) {
          dynamicContainer = document.createElement('div');
          dynamicContainer.id = 'dynamicSchemaContainer';
          dynamicContainer.className = 'dynamic-schema-container';
          stylePane.appendChild(dynamicContainer);
        }

        const isElliott = isImpulse || isCorrection;
        const legacyRows = stylePane.querySelectorAll('.prop-form-row:not(.dynamic-schema-row)');
        legacyRows.forEach(row => {
          row.style.display = isElliott ? 'flex' : 'none';
        });

        dynamicContainer.innerHTML = '';
        if (!isElliott && tool && tool.settingsSchema && tool.settingsSchema.length > 0) {
          dynamicContainer.style.display = 'block';
          tool.settingsSchema.forEach(field => {
            const row = document.createElement('div');
            row.className = 'prop-form-row dynamic-schema-row';
            const val = d.style?.[field.key] !== undefined ? d.style[field.key] : (tool.defaultStyle?.[field.key] ?? '');

            if (field.type === 'color') {
              row.innerHTML = `
                <label for="dynField_${field.key}">${field.label}</label>
                <div class="color-picker-row">
                  <input type="color" id="dynField_${field.key}" data-key="${field.key}" value="${val}" aria-label="${field.label}">
                </div>
              `;
            } else if (field.type === 'boolean') {
              row.innerHTML = `
                <label class="checkbox-label" for="dynField_${field.key}">
                  <input type="checkbox" id="dynField_${field.key}" data-key="${field.key}" ${val ? 'checked' : ''}>
                  <span>${field.label}</span>
                </label>
              `;
            } else if (field.type === 'select') {
              const options = (field.options || []).map(opt => `<option value="${opt}" ${opt === val ? 'selected' : ''}>${opt}</option>`).join('');
              row.innerHTML = `
                <label for="dynField_${field.key}">${field.label}</label>
                <div class="color-picker-row">
                  <select id="dynField_${field.key}" data-key="${field.key}" class="prop-select" aria-label="${field.label}">
                    ${options}
                  </select>
                </div>
              `;
            } else if (field.type === 'number') {
              row.innerHTML = `
                <label for="dynField_${field.key}">${field.label}</label>
                <div class="color-picker-row">
                  <input type="number" id="dynField_${field.key}" data-key="${field.key}" min="${field.min || 1}" max="${field.max || 100}" value="${val}" class="ew-input-field" aria-label="${field.label}">
                </div>
              `;
            }

            const input = row.querySelector('input, select');
            if (input) {
              input.addEventListener('input', (e) => {
                if (field.type === 'boolean') d.style[field.key] = e.target.checked;
                else if (field.type === 'number') d.style[field.key] = Number(e.target.value);
                else d.style[field.key] = e.target.value;
                this.render();
              });
            }
            dynamicContainer.appendChild(row);
          });
        } else {
          dynamicContainer.style.display = 'none';
        }
      }

      const colEl = document.getElementById('ewPropColor');
      if (colEl) colEl.value = d.style?.color || (isImpulse ? '#12D6E8' : '#26B8FF');
      const linesEl = document.getElementById('ewPropShowLines');
      if (linesEl) linesEl.checked = d.style?.showWaveLines !== false;
      const widthEl = document.getElementById('ewPropLineWidth');
      if (widthEl) widthEl.value = String(d.style?.lineWidth || 2);
      const degEl = document.getElementById('ewPropDegree');
      if (degEl) degEl.value = d.style?.degree || 'Minor';
      const lblStyleEl = document.getElementById('ewPropLabelStyle');
      if (lblStyleEl) lblStyleEl.value = d.style?.labelStyle || 'numbers';
      const lblsEl = document.getElementById('ewPropShowLabels');
      if (lblsEl) lblsEl.checked = d.style?.showLabels !== false;
      const hndlEl = document.getElementById('ewPropShowHandles');
      if (hndlEl) hndlEl.checked = d.style?.showHandles !== false;

      // Coordinates tab
      this._renderCoordinatesTable(d);

      // Visibility tab
      const vis = d.visibility || this.model.defaultVisibility();
      const setVis = (cat, chkId, minId, maxId) => {
        const chk = document.getElementById(chkId);
        const min = document.getElementById(minId);
        const max = document.getElementById(maxId);
        if (chk) chk.checked = vis[cat]?.enabled !== false;
        if (min) { min.value = vis[cat]?.min ?? 1; min.disabled = !chk?.checked; }
        if (max) { max.value = vis[cat]?.max ?? 59; max.disabled = !chk?.checked; }
      };

      setVis('minutes', 'ewVisMinutes', 'ewVisMinutesMin', 'ewVisMinutesMax');
      setVis('hours', 'ewVisHours', 'ewVisHoursMin', 'ewVisHoursMax');
      setVis('days', 'ewVisDays', 'ewVisDaysMin', 'ewVisDaysMax');
      setVis('weeks', 'ewVisWeeks', 'ewVisWeeksMin', 'ewVisWeeksMax');
      setVis('months', 'ewVisMonths', 'ewVisMonthsMin', 'ewVisMonthsMax');

      this._switchModalTab('style');

      const modal = document.getElementById('drawingPropertiesModal');
      if (modal) {
        modal.style.display = 'flex';
        setTimeout(() => document.getElementById('drawingModalCloseBtn')?.focus(), 40);
      }
    }

    closeProperties() {
      const modal = document.getElementById('drawingPropertiesModal');
      if (modal) modal.style.display = 'none';
      this._clearModalErrors();
      this.modalTargetDrawingId = null;
    }

    _switchModalTab(tabName) {
      const tabs = ['style', 'coordinates', 'visibility'];
      tabs.forEach(t => {
        const btn = document.getElementById(`tabBtn${t.charAt(0).toUpperCase() + t.slice(1)}`);
        const pane = document.getElementById(`tabPane${t.charAt(0).toUpperCase() + t.slice(1)}`);
        const isActive = t === tabName;
        if (btn) {
          btn.classList.toggle('active', isActive);
          btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
        }
        if (pane) {
          pane.style.display = isActive ? 'flex' : 'none';
        }
      });
      if (tabName === 'coordinates') {
        this._updateCoordinateLabels();
      }
    }

    _renderCoordinatesTable(d) {
      const list = document.getElementById('ewCoordinatesList');
      if (!list) return;
      list.innerHTML = '';
      const isImpulse = d.toolId === 'elliott_impulse' || d.type === 'impulse';
      const isRoman = document.getElementById('ewPropLabelStyle')?.value === 'roman';
      let labels = isImpulse ? (isRoman ? ['I', 'II', 'III', 'IV', 'V'] : ['1', '2', '3', '4', '5']) : ['A', 'B', 'C', 'D', 'E'];

      d.anchors.forEach((pt, idx) => {
        const waveLabel = labels[idx] != null ? labels[idx] : (idx + 1);
        const bar = this._timeToBar(pt.time);
        const timeHint = this._formatTimeHint(pt.time);

        const row = document.createElement('div');
        row.className = 'ew-coord-row';
        row.setAttribute('data-idx', idx);
        row.innerHTML = `
          <div class="ew-coord-header">
            <span class="ew-coord-index">#${idx + 1} (${waveLabel})</span>
            <span class="ew-coord-sublabel">(price, bar)</span>
          </div>
          <div class="ew-coord-inputs">
            <div class="ew-input-box">
              <label for="ewCoordPrice_${idx}">Price</label>
              <input type="number" step="any" id="ewCoordPrice_${idx}" class="ew-input-field ew-price-input" data-idx="${idx}" value="${pt.price}" aria-label="Anchor #${idx + 1} price">
            </div>
            <div class="ew-input-box">
              <label for="ewCoordBar_${idx}">Bar</label>
              <input type="number" step="1" id="ewCoordBar_${idx}" class="ew-input-field ew-bar-input" data-idx="${idx}" value="${bar}" aria-label="Anchor #${idx + 1} bar index">
              <div class="ew-time-preview" id="ewTimePreview_${idx}" title="Converted timestamp">${timeHint}</div>
            </div>
          </div>
        `;

        const barInput = row.querySelector('.ew-bar-input');
        const previewEl = row.querySelector('.ew-time-preview');
        barInput.addEventListener('input', () => {
          const b = parseInt(barInput.value, 10);
          if (!isNaN(b) && isFinite(b)) {
            const t = this._barToTime(b);
            previewEl.textContent = this._formatTimeHint(t);
            previewEl.style.color = 'var(--muted)';
            barInput.classList.remove('invalid');
          } else {
            previewEl.textContent = 'Invalid bar';
            previewEl.style.color = 'var(--red)';
            barInput.classList.add('invalid');
          }
        });

        const priceInput = row.querySelector('.ew-price-input');
        priceInput.addEventListener('input', () => {
          const p = parseFloat(priceInput.value);
          if (!isNaN(p) && isFinite(p) && p > 0) {
            priceInput.classList.remove('invalid');
          } else {
            priceInput.classList.add('invalid');
          }
        });

        list.appendChild(row);
      });
    }

    _updateCoordinateLabels() {
      const d = this.drawings.find(x => x.id === this.modalTargetDrawingId);
      if (!d) return;
      const isRoman = document.getElementById('ewPropLabelStyle')?.value === 'roman';
      const isImpulse = d.toolId === 'elliott_impulse' || d.type === 'impulse';
      const labels = isImpulse ? (isRoman ? ['I', 'II', 'III', 'IV', 'V'] : ['1', '2', '3', '4', '5']) : ['A', 'B', 'C', 'D', 'E'];

      const rows = document.querySelectorAll('#ewCoordinatesList .ew-coord-row');
      rows.forEach((row, idx) => {
        const lbl = labels[idx] != null ? labels[idx] : (idx + 1);
        const indexEl = row.querySelector('.ew-coord-index');
        if (indexEl) indexEl.textContent = `#${idx + 1} (${lbl})`;
      });
    }

    _clearModalErrors() {
      const cErr = document.getElementById('ewCoordError');
      if (cErr) cErr.style.display = 'none';
      const vErr = document.getElementById('ewVisError');
      if (vErr) vErr.style.display = 'none';
      document.querySelectorAll('#drawingPropertiesModal .invalid').forEach(el => el.classList.remove('invalid'));
    }

    _onModalOk() {
      const d = this.drawings.find(x => x.id === this.modalTargetDrawingId);
      if (!d) {
        this.closeProperties();
        return;
      }

      this._clearModalErrors();

      // Commit coordinates
      const priceInputs = document.querySelectorAll('#ewCoordinatesList .ew-price-input');
      const barInputs = document.querySelectorAll('#ewCoordinatesList .ew-bar-input');
      let coordErrors = false;
      const newAnchors = [];

      for (let i = 0; i < d.anchors.length; i++) {
        const pVal = parseFloat(priceInputs[i]?.value);
        const bVal = parseInt(barInputs[i]?.value, 10);

        if (isNaN(pVal) || !isFinite(pVal) || pVal <= 0) {
          priceInputs[i]?.classList.add('invalid');
          coordErrors = true;
        } else {
          priceInputs[i]?.classList.remove('invalid');
        }

        if (isNaN(bVal) || !isFinite(bVal)) {
          barInputs[i]?.classList.add('invalid');
          coordErrors = true;
        } else {
          barInputs[i]?.classList.remove('invalid');
        }

        if (!coordErrors) {
          const orig = d.anchors[i];
          const origBar = this._timeToBar(orig.time);
          const t = (bVal === origBar) ? orig.time : this._barToTime(bVal);
          newAnchors.push({ time: t, price: pVal });
        }
      }

      if (coordErrors) {
        const err = document.getElementById('ewCoordError');
        if (err) {
          err.textContent = 'Please enter valid, positive numeric prices and integer bar coordinates.';
          err.style.display = 'block';
        }
        this._switchModalTab('coordinates');
        return;
      }

      // Commit Visibility
      const minMin = parseInt(document.getElementById('ewVisMinutesMin')?.value, 10);
      const minMax = parseInt(document.getElementById('ewVisMinutesMax')?.value, 10);
      const hrMin = parseInt(document.getElementById('ewVisHoursMin')?.value, 10);
      const hrMax = parseInt(document.getElementById('ewVisHoursMax')?.value, 10);
      const minEn = document.getElementById('ewVisMinutes')?.checked ?? true;
      const hrEn = document.getElementById('ewVisHours')?.checked ?? true;

      if (minEn && (isNaN(minMin) || isNaN(minMax) || minMin < 1 || minMax > 59 || minMin > minMax)) {
        const err = document.getElementById('ewVisError');
        if (err) { err.textContent = 'Minutes range must be between 1 and 59, with Min ≤ Max.'; err.style.display = 'block'; }
        this._switchModalTab('visibility');
        return;
      }

      this.pushUndo();

      // Apply Style
      const dynInputs = document.querySelectorAll('#dynamicSchemaContainer [data-key]');
      if (dynInputs.length > 0) {
        dynInputs.forEach(input => {
          const key = input.getAttribute('data-key');
          if (input.type === 'checkbox') d.style[key] = input.checked;
          else if (input.type === 'number') d.style[key] = Number(input.value);
          else d.style[key] = input.value;
        });
      } else {
        d.style.color = document.getElementById('ewPropColor')?.value || d.style.color;
        d.style.showWaveLines = document.getElementById('ewPropShowLines')?.checked ?? true;
        d.style.lineWidth = parseInt(document.getElementById('ewPropLineWidth')?.value, 10) || 2;
        d.style.degree = document.getElementById('ewPropDegree')?.value || 'Minor';
        d.style.labelStyle = document.getElementById('ewPropLabelStyle')?.value || 'numbers';
        d.style.showLabels = document.getElementById('ewPropShowLabels')?.checked ?? true;
        d.style.showHandles = document.getElementById('ewPropShowHandles')?.checked ?? true;
      }

      // Apply Anchors
      d.anchors = newAnchors;

      // Apply Visibility
      d.visibility = {
        minutes: { enabled: minEn, min: minMin, max: minMax },
        hours:   { enabled: hrEn,  min: hrMin,  max: hrMax },
        days:    { enabled: document.getElementById('ewVisDays')?.checked ?? true, min: parseInt(document.getElementById('ewVisDaysMin')?.value, 10) || 1, max: parseInt(document.getElementById('ewVisDaysMax')?.value, 10) || 366 },
        weeks:   { enabled: document.getElementById('ewVisWeeks')?.checked ?? true, min: parseInt(document.getElementById('ewVisWeeksMin')?.value, 10) || 1, max: parseInt(document.getElementById('ewVisWeeksMax')?.value, 10) || 52 },
        months:  { enabled: document.getElementById('ewVisMonths')?.checked ?? true, min: parseInt(document.getElementById('ewVisMonthsMin')?.value, 10) || 1, max: parseInt(document.getElementById('ewVisMonthsMax')?.value, 10) || 12 },
        ranges:  { enabled: false }
      };

      this.saveDrawings();
      this.render();
      this.closeProperties();
    }

    _bindPropertiesModal() {
      document.querySelectorAll('.drawing-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => this._switchModalTab(btn.dataset.tab));
      });

      document.getElementById('drawingModalCloseBtn')?.addEventListener('click', () => this.closeProperties());
      document.getElementById('ewPropCancelBtn')?.addEventListener('click', () => this.closeProperties());
      document.getElementById('ewPropOkBtn')?.addEventListener('click', () => this._onModalOk());

      document.getElementById('ewPropLabelStyle')?.addEventListener('change', () => this._updateCoordinateLabels());
    }

    _timeToBar(time) {
      const candles = typeof window !== 'undefined' ? window.candles : [];
      if (!candles || !candles.length || time == null) return 0;
      let low = 0, high = candles.length - 1;
      while (low <= high) {
        const mid = (low + high) >> 1;
        if (candles[mid].time === time) return mid;
        if (candles[mid].time < time) low = mid + 1;
        else high = mid - 1;
      }
      const dt = candles.length > 1 ? (candles[candles.length - 1].time - candles[0].time) / (candles.length - 1) : 60;
      if (time < candles[0].time) {
        return Math.round((time - candles[0].time) / (dt || 1));
      }
      if (time > candles[candles.length - 1].time) {
        return (candles.length - 1) + Math.round((time - candles[candles.length - 1].time) / (dt || 1));
      }
      const t0 = candles[high].time, t1 = candles[low].time;
      const frac = (time - t0) / ((t1 - t0) || 1);
      return Math.round(high + frac);
    }

    _barToTime(bar) {
      const candles = typeof window !== 'undefined' ? window.candles : [];
      if (!candles || !candles.length) return Math.floor(Date.now() / 1000);
      const intBar = Math.round(bar);
      if (intBar >= 0 && intBar < candles.length) {
        return candles[intBar].time;
      }
      const dt = candles.length > 1 ? (candles[candles.length - 1].time - candles[0].time) / (candles.length - 1) : 60;
      if (intBar < 0) {
        return candles[0].time + intBar * dt;
      }
      return candles[candles.length - 1].time + (intBar - (candles.length - 1)) * dt;
    }

    _formatTimeHint(time) {
      if (!time) return '';
      const d = new Date(time * 1000);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const h = String(d.getHours()).padStart(2, '0');
      const min = String(d.getMinutes()).padStart(2, '0');
      return `${y}-${m}-${day} ${h}:${min}`;
    }
  }

  return DrawingEngine;
});
