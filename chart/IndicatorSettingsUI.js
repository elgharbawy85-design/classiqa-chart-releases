/**
 * ClassiQa Chart — Shared TradingView-style Indicator Settings UI & Plot Primitive
 * Universal browser module (window.ClassiQaIndicatorSettingsUI) shared by Mobile & Desktop.
 */
(function (root) {
  'use strict';

  const TV_COLOR_PALETTE = [
    ['#ffffff', '#d1d4dc', '#b2b5be', '#9598a1', '#787b86', '#5d606b', '#434651', '#2a2e39', '#131722', '#000000'],
    ['#f23645', '#ff9800', '#ffeb3b', '#4caf50', '#089981', '#00bcd4', '#2962ff', '#673ab7', '#9c27b0', '#e91e63'],
    ['#fccbcd', '#ffe0b2', '#fff9c4', '#c8e6c9', '#ace5dc', '#b2ebf2', '#bbd9fb', '#d1c4e9', '#e1bee7', '#f8bbd0'],
    ['#faa1a4', '#ffcc80', '#fff59d', '#a5d6a7', '#70ccbd', '#80deea', '#90bff9', '#b39ddb', '#ce93d8', '#f48fb1'],
    ['#f77c80', '#ffb74d', '#fff176', '#81c784', '#42bda8', '#4dd0e1', '#5b9cf6', '#9575cd', '#ba68c8', '#f06292'],
    ['#f7525f', '#ffa726', '#ffee58', '#66bb6a', '#22ab94', '#26c6da', '#3179f5', '#7e57c2', '#ab47bc', '#ec407a'],
    ['#b22833', '#f57c00', '#fbc02d', '#388e3c', '#066654', '#0097a7', '#1848cc', '#512da8', '#7b1fa2', '#c2185b'],
    ['#801922', '#e65100', '#f57f17', '#1b5e20', '#054035', '#006064', '#0c3299', '#311b92', '#4a148c', '#880e4f']
  ];

  const PLOT_TYPE_DEFS = [
    {
      id: 'line',
      label: 'Line',
      svg: '<svg viewBox="0 0 24 18" aria-hidden="true"><path d="M2 13L8 7L14 11L22 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    },
    {
      id: 'line_breaks',
      label: 'Line with breaks',
      svg: '<svg viewBox="0 0 24 18" aria-hidden="true"><path d="M2 13L8 7M14 11L22 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><line x1="11" y1="2" x2="11" y2="16" stroke="currentColor" stroke-width="1.2" stroke-dasharray="2.5 2.5"/></svg>'
    },
    {
      id: 'step_line',
      label: 'Step line',
      svg: '<svg viewBox="0 0 24 18" aria-hidden="true"><path d="M2 13H7V6H12V13H17V5H22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="miter"/></svg>'
    },
    {
      id: 'step_line_breaks',
      label: 'Step line with breaks',
      svg: '<svg viewBox="0 0 24 18" aria-hidden="true"><path d="M2 13H7V6H9M14 13H17V5H22" fill="none" stroke="currentColor" stroke-width="1.7"/><line x1="11.5" y1="2" x2="11.5" y2="16" stroke="currentColor" stroke-width="1.2" stroke-dasharray="2.5 2.5"/></svg>'
    },
    {
      id: 'step_line_diamonds',
      label: 'Step line with diamonds',
      svg: '<svg viewBox="0 0 24 18" aria-hidden="true"><path d="M3 13H8V6H16V12H21" fill="none" stroke="currentColor" stroke-width="1.5"/><polygon points="8,3.5 10.5,6 8,8.5 5.5,6" fill="currentColor"/><polygon points="16,9.5 18.5,12 16,14.5 13.5,12" fill="currentColor"/></svg>'
    },
    {
      id: 'histogram',
      label: 'Histogram',
      svg: '<svg viewBox="0 0 24 18" aria-hidden="true"><line x1="3" y1="15" x2="3" y2="9" stroke="currentColor" stroke-width="1.8"/><line x1="7" y1="15" x2="7" y2="5" stroke="currentColor" stroke-width="1.8"/><line x1="11" y1="15" x2="11" y2="10" stroke="currentColor" stroke-width="1.8"/><line x1="15" y1="15" x2="15" y2="3" stroke="currentColor" stroke-width="1.8"/><line x1="19" y1="15" x2="19" y2="7" stroke="currentColor" stroke-width="1.8"/></svg>'
    },
    {
      id: 'cross',
      label: 'Cross',
      svg: '<svg viewBox="0 0 24 18" aria-hidden="true"><path d="M6 10V16M3 13H9M13 3V9M10 6H16M18 9V15M15 12H21" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'
    },
    {
      id: 'area',
      label: 'Area',
      svg: '<svg viewBox="0 0 24 18" aria-hidden="true"><path d="M2 14L8 7L14 10L22 4V15H2Z" fill="currentColor" fill-opacity="0.22"/><path d="M2 14L8 7L14 10L22 4V15H2Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>'
    },
    {
      id: 'area_breaks',
      label: 'Area with breaks',
      svg: '<svg viewBox="0 0 24 18" aria-hidden="true"><path d="M2 14L8 7V15H2Z" fill="currentColor" fill-opacity="0.2"/><path d="M14 10L22 4V15H14Z" fill="currentColor" fill-opacity="0.2"/><path d="M2 14L8 7M14 10L22 4" fill="none" stroke="currentColor" stroke-width="1.5"/><line x1="11" y1="2" x2="11" y2="16" stroke="currentColor" stroke-width="1.2" stroke-dasharray="2.5 2.5"/></svg>'
    },
    {
      id: 'columns',
      label: 'Columns',
      svg: '<svg viewBox="0 0 24 18" aria-hidden="true"><rect x="3" y="8" width="4" height="7" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="10" y="3" width="4" height="12" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="17" y="10" width="4" height="5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>'
    },
    {
      id: 'circles',
      label: 'Circles',
      svg: '<svg viewBox="0 0 24 18" aria-hidden="true"><circle cx="6" cy="12" r="2.2" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="6" r="2.2" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="18" cy="11" r="2.2" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>'
    }
  ];

  function getPlotTypeDef(id) {
    return PLOT_TYPE_DEFS.find(p => p.id === id) || PLOT_TYPE_DEFS[0];
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function normalizeHex(color, fallback = '#2962ff') {
    if (typeof color !== 'string') return fallback;
    const s = color.trim();
    if (/^#[0-9a-f]{6}$/i.test(s)) return s.toLowerCase();
    let m = /^#([0-9a-f]{3})$/i.exec(s);
    if (m) return ('#' + m[1][0] + m[1][0] + m[1][1] + m[1][1] + m[1][2] + m[1][2]).toLowerCase();
    m = /^rgba?\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)/i.exec(s);
    if (m) {
      const h = n => Math.max(0, Math.min(255, Math.round(Number(n)))).toString(16).padStart(2, '0');
      return `#${h(m[1])}${h(m[2])}${h(m[3])}`;
    }
    return fallback;
  }

  function hexToRgbaCss(hex, opacityPct) {
    const clean = normalizeHex(hex, '#2962ff');
    const r = parseInt(clean.slice(1, 3), 16);
    const g = parseInt(clean.slice(3, 5), 16);
    const b = parseInt(clean.slice(5, 7), 16);
    const a = Math.max(0, Math.min(1, (Number(opacityPct) || 0) / 100));
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  }

  // --- Lightweight Charts v5 Canvas Series Primitive for custom Plot Types ---
  class IndicatorPlotPrimitive {
    constructor() {
      this._chart = null;
      this._series = null;
      this._request = null;
      this._mode = null; // 'step_line_diamonds' | 'cross' | 'circles' | 'histogram' | null
      this._color = '#FFB547';
      this._lineWidth = 2;
      this._points = [];
      this._visible = true;
      this._basePrice = null;
      const self = this;
      this._view = {
        zOrder: () => 'top',
        renderer: () => ({
          draw: target => {
            if (!self._chart || !self._series || !self._visible || !self._mode || !self._points.length) return;
            target.useMediaCoordinateSpace(scope => self._draw(scope.context, scope.mediaSize));
          }
        })
      };
    }

    attached(param) {
      this._chart = param.chart;
      this._series = param.series;
      this._request = param.requestUpdate;
    }

    detached() {
      this._chart = null;
      this._series = null;
      this._request = null;
    }

    updateAllViews() {}

    paneViews() {
      return (this._visible && this._mode && this._points.length) ? [this._view] : [];
    }

    setConfig(cfg) {
      const c = cfg || {};
      if (c.mode !== undefined) this._mode = c.mode;
      if (c.color !== undefined) this._color = c.color;
      if (c.lineWidth !== undefined) this._lineWidth = Math.max(1, Number(c.lineWidth) || 2);
      if (c.points !== undefined) this._points = Array.isArray(c.points) ? c.points : [];
      if (c.visible !== undefined) this._visible = Boolean(c.visible);
      if (c.basePrice !== undefined) this._basePrice = c.basePrice;
      this.redraw();
    }

    getState() {
      return {
        mode: this._mode,
        color: this._color,
        lineWidth: this._lineWidth,
        visible: this._visible,
        pointCount: this._points.length
      };
    }

    redraw() {
      if (this._request) {
        try { this._request(); } catch (_) {}
      }
    }

    _draw(ctx, size) {
      const ts = this._chart.timeScale();
      const s = this._series;
      const pts = this._points;
      const mode = this._mode;
      const color = this._color || '#FFB547';
      const lw = Math.max(1, this._lineWidth || 2);

      let yBase = size.height;
      if (mode === 'histogram' && this._basePrice !== null && this._basePrice !== undefined) {
        const bp = s.priceToCoordinate(this._basePrice);
        if (bp !== null && Number.isFinite(bp)) yBase = bp;
      }

      ctx.save();
      ctx.fillStyle = color;
      ctx.strokeStyle = color;

      if (mode === 'cross') {
        ctx.lineWidth = Math.max(1.4, lw * 0.85);
        ctx.lineCap = 'round';
        const arm = Math.max(3.5, lw + 2);
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          const pt = pts[i];
          if (!pt || pt.value === undefined || pt.value === null || !Number.isFinite(pt.value)) continue;
          const x = ts.timeToCoordinate(pt.time);
          if (x === null || x < -20 || x > size.width + 20) continue;
          const y = s.priceToCoordinate(pt.value);
          if (y === null || !Number.isFinite(y)) continue;
          ctx.moveTo(x - arm, y);
          ctx.lineTo(x + arm, y);
          ctx.moveTo(x, y - arm);
          ctx.lineTo(x, y + arm);
        }
        ctx.stroke();
      } else if (mode === 'circles') {
        const r = Math.max(2.4, lw + 0.8);
        for (let i = 0; i < pts.length; i++) {
          const pt = pts[i];
          if (!pt || pt.value === undefined || pt.value === null || !Number.isFinite(pt.value)) continue;
          const x = ts.timeToCoordinate(pt.time);
          if (x === null || x < -20 || x > size.width + 20) continue;
          const y = s.priceToCoordinate(pt.value);
          if (y === null || !Number.isFinite(y)) continue;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (mode === 'step_line_diamonds') {
        const r = Math.max(3, lw + 1.5);
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          const pt = pts[i];
          if (!pt || pt.value === undefined || pt.value === null || !Number.isFinite(pt.value)) continue;
          const x = ts.timeToCoordinate(pt.time);
          if (x === null || x < -20 || x > size.width + 20) continue;
          const y = s.priceToCoordinate(pt.value);
          if (y === null || !Number.isFinite(y)) continue;
          ctx.moveTo(x, y - r);
          ctx.lineTo(x + r, y);
          ctx.lineTo(x, y + r);
          ctx.lineTo(x - r, y);
          ctx.closePath();
        }
        ctx.fill();
      } else if (mode === 'histogram') {
        const barW = Math.max(1.5, lw);
        const half = barW * 0.5;
        for (let i = 0; i < pts.length; i++) {
          const pt = pts[i];
          if (!pt || pt.value === undefined || pt.value === null || !Number.isFinite(pt.value)) continue;
          const x = ts.timeToCoordinate(pt.time);
          if (x === null || x < -20 || x > size.width + 20) continue;
          const y = s.priceToCoordinate(pt.value);
          if (y === null || !Number.isFinite(y)) continue;
          const top = Math.min(y, yBase);
          const h = Math.max(1, Math.abs(yBase - y));
          ctx.fillRect(x - half, top, barW, h);
        }
      }
      ctx.restore();
    }
  }

  // --- Floating Popover Manager ---
  let activePopoverEl = null;
  let activeAnchorEl = null;
  let cleanupFns = [];

  function closePopovers() {
    if (activePopoverEl && activePopoverEl.parentNode) {
      activePopoverEl.parentNode.removeChild(activePopoverEl);
    }
    if (activeAnchorEl) {
      activeAnchorEl.classList.remove('is-popover-open');
    }
    activePopoverEl = null;
    activeAnchorEl = null;
    while (cleanupFns.length) {
      const fn = cleanupFns.pop();
      try { fn(); } catch (_) {}
    }
  }

  function positionPopover(pop, anchorEl) {
    const margin = 8;
    const vw = window.innerWidth || 360;
    const vh = window.innerHeight || 800;
    const rect = anchorEl.getBoundingClientRect();
    const popW = pop.offsetWidth || 260;
    const popH = pop.offsetHeight || 280;

    let left = rect.right - popW;
    if (left < margin) left = Math.max(margin, rect.left);
    if (left + popW > vw - margin) left = Math.max(margin, vw - popW - margin);

    let top = rect.bottom + 6;
    if (top + popH > vh - margin) {
      const above = rect.top - popH - 6;
      if (above >= margin) {
        top = above;
      } else {
        top = Math.max(margin, vh - popH - margin);
      }
    }
    pop.style.left = Math.round(left) + 'px';
    pop.style.top = Math.round(top) + 'px';
  }

  function registerDismissHandlers(pop, anchorEl) {
    const onDocDown = e => {
      if (!pop.contains(e.target) && !anchorEl.contains(e.target)) {
        closePopovers();
      }
    };
    const onKey = e => {
      if (e.key === 'Escape') closePopovers();
    };
    // Defer listener binding to next tick so the opening click doesn't close it immediately
    const timer = setTimeout(() => {
      document.addEventListener('pointerdown', onDocDown, true);
      document.addEventListener('keydown', onKey, true);
    }, 0);
    cleanupFns.push(() => {
      clearTimeout(timer);
      document.removeEventListener('pointerdown', onDocDown, true);
      document.removeEventListener('keydown', onKey, true);
    });
  }

  function buildLineSvgPreview(colorCss, thickness, lineStyle) {
    const h = Math.max(1, Math.min(4, Number(thickness) || 2));
    const dash = lineStyle === 'dashed' ? 'stroke-dasharray="5 3"' : (lineStyle === 'dotted' ? 'stroke-dasharray="1.8 2.6" stroke-linecap="round"' : '');
    return `<svg viewBox="0 0 36 12" aria-hidden="true"><line x1="2" y1="6" x2="34" y2="6" stroke="${esc(colorCss)}" stroke-width="${h}" ${dash}/></svg>`;
  }

  function openColorPickerPopover(anchorEl, opts) {
    const wasSame = activeAnchorEl === anchorEl && activePopoverEl;
    closePopovers();
    if (wasSame) return;

    const showThickness = opts.showThickness !== false;
    const showLineStyle = opts.showLineStyle !== false;
    let curColor = normalizeHex(opts.color, '#f23645');
    let curOpacity = Math.max(0, Math.min(100, parseInt(opts.opacity ?? 100, 10) || 0));
    let curThickness = Math.max(1, Math.min(4, parseInt(opts.thickness ?? 2, 10) || 2));
    let curLineStyle = opts.lineStyle || 'solid';

    const pop = document.createElement('div');
    pop.className = 'cq-tv-popover cq-color-popover';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', 'Color and line style');

    const gridHtml = TV_COLOR_PALETTE.map(row =>
      row.map(hex => `<button type="button" class="cq-color-cell${hex === curColor ? ' is-selected' : ''}" data-color="${hex}" style="background:${hex}" aria-label="Color ${hex}"></button>`).join('')
    ).join('');

    const thickHtml = showThickness ? `
      <div class="cq-pop-section">
        <div class="cq-pop-label">Thickness</div>
        <div class="cq-seg-group cq-thick-group">
          ${[1, 2, 3, 4].map(w => `
            <button type="button" class="cq-seg-btn${curThickness === w ? ' is-active' : ''}" data-thickness="${w}" aria-label="Thickness ${w}px">
              <span class="cq-thick-bar" style="height:${w}px"></span>
            </button>`).join('')}
        </div>
      </div>` : '';

    const styleHtml = showLineStyle ? `
      <div class="cq-pop-section">
        <div class="cq-pop-label">Line style</div>
        <div class="cq-seg-group cq-style-group">
          <button type="button" class="cq-seg-btn${curLineStyle === 'solid' ? ' is-active' : ''}" data-line-style="solid" aria-label="Solid line">
            <svg viewBox="0 0 36 12" aria-hidden="true"><line x1="4" y1="6" x2="32" y2="6" stroke="currentColor" stroke-width="1.8"/></svg>
          </button>
          <button type="button" class="cq-seg-btn${curLineStyle === 'dashed' ? ' is-active' : ''}" data-line-style="dashed" aria-label="Dashed line">
            <svg viewBox="0 0 36 12" aria-hidden="true"><line x1="4" y1="6" x2="32" y2="6" stroke="currentColor" stroke-width="1.8" stroke-dasharray="4 3"/></svg>
          </button>
          <button type="button" class="cq-seg-btn${curLineStyle === 'dotted' ? ' is-active' : ''}" data-line-style="dotted" aria-label="Dotted line">
            <svg viewBox="0 0 36 12" aria-hidden="true"><line x1="4" y1="6" x2="32" y2="6" stroke="currentColor" stroke-width="1.8" stroke-dasharray="1.6 3" stroke-linecap="round"/></svg>
          </button>
        </div>
      </div>` : '';

    pop.innerHTML = `
      <div class="cq-color-grid">${gridHtml}</div>
      <div class="cq-pop-divider"></div>
      <div class="cq-custom-color-row">
        <label class="cq-custom-color-btn" title="Custom color" aria-label="Custom color">
          <span>+</span>
          <input type="color" class="cq-custom-color-input" data-custom-color-input value="${esc(curColor)}" />
        </label>
      </div>
      <div class="cq-pop-section">
        <div class="cq-pop-label">Opacity</div>
        <div class="cq-opacity-row">
          <div class="cq-opacity-track">
            <div class="cq-opacity-grad" style="background:linear-gradient(to right, rgba(0,0,0,0), ${esc(curColor)})"></div>
            <input type="range" class="cq-opacity-slider" data-opacity-slider min="0" max="100" step="1" value="${curOpacity}" aria-label="Opacity" />
          </div>
          <span class="cq-opacity-val" data-opacity-val>${curOpacity}%</span>
        </div>
      </div>
      ${thickHtml}
      ${styleHtml}
    `;

    document.body.appendChild(pop);
    activePopoverEl = pop;
    activeAnchorEl = anchorEl;
    anchorEl.classList.add('is-popover-open');
    positionPopover(pop, anchorEl);
    registerDismissHandlers(pop, anchorEl);

    const gradEl = pop.querySelector('.cq-opacity-grad');
    const syncColorSelection = nextHex => {
      curColor = normalizeHex(nextHex, curColor);
      pop.querySelectorAll('.cq-color-cell').forEach(btn => {
        btn.classList.toggle('is-selected', btn.dataset.color === curColor);
      });
      const customInp = pop.querySelector('.cq-custom-color-input');
      if (customInp) customInp.value = curColor;
      if (gradEl) gradEl.style.background = `linear-gradient(to right, rgba(0,0,0,0), ${curColor})`;
      opts.onColor?.(curColor);
    };

    pop.querySelectorAll('.cq-color-cell').forEach(btn => {
      btn.addEventListener('click', () => syncColorSelection(btn.dataset.color));
    });

    const customInp = pop.querySelector('.cq-custom-color-input');
    if (customInp) {
      customInp.addEventListener('input', e => syncColorSelection(e.target.value));
      customInp.addEventListener('change', e => syncColorSelection(e.target.value));
    }

    const opSlider = pop.querySelector('.cq-opacity-slider');
    const opValEl = pop.querySelector('[data-opacity-val]');
    if (opSlider) {
      const onOp = e => {
        curOpacity = Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0));
        if (opValEl) opValEl.textContent = `${curOpacity}%`;
        opts.onOpacity?.(curOpacity);
      };
      opSlider.addEventListener('input', onOp);
      opSlider.addEventListener('change', onOp);
    }

    pop.querySelectorAll('[data-thickness]').forEach(btn => {
      btn.addEventListener('click', () => {
        curThickness = parseInt(btn.dataset.thickness, 10) || 1;
        pop.querySelectorAll('[data-thickness]').forEach(b => b.classList.toggle('is-active', b === btn));
        opts.onThickness?.(curThickness);
      });
    });

    pop.querySelectorAll('[data-line-style]').forEach(btn => {
      btn.addEventListener('click', () => {
        curLineStyle = btn.dataset.lineStyle || 'solid';
        pop.querySelectorAll('[data-line-style]').forEach(b => b.classList.toggle('is-active', b === btn));
        opts.onLineStyle?.(curLineStyle);
      });
    });
  }

  function openPlotTypePopover(anchorEl, opts) {
    const wasSame = activeAnchorEl === anchorEl && activePopoverEl;
    closePopovers();
    if (wasSame) return;

    let curPlotType = opts.plotType || 'line';
    let curPriceLine = Boolean(opts.priceLineVisible);

    const pop = document.createElement('div');
    pop.className = 'cq-tv-popover cq-plottype-popover';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', 'Plot type and price line');

    const itemsHtml = PLOT_TYPE_DEFS.map(pt => `
      <button type="button" class="cq-plottype-item${pt.id === curPlotType ? ' is-active' : ''}" data-plot-type="${pt.id}">
        <span class="cq-plottype-ico">${pt.svg}</span>
        <span class="cq-plottype-lbl">${esc(pt.label)}</span>
      </button>
    `).join('');

    pop.innerHTML = `
      <div class="cq-priceline-row">
        <span class="cq-priceline-lbl">Price line</span>
        <button type="button" role="switch" aria-checked="${curPriceLine ? 'true' : 'false'}" class="cq-tv-switch${curPriceLine ? ' is-on' : ''}" data-price-line-toggle aria-label="Price line">
          <span class="cq-tv-switch-thumb"></span>
        </button>
      </div>
      <div class="cq-pop-divider"></div>
      <div class="cq-plottype-list">${itemsHtml}</div>
    `;

    document.body.appendChild(pop);
    activePopoverEl = pop;
    activeAnchorEl = anchorEl;
    anchorEl.classList.add('is-popover-open');
    positionPopover(pop, anchorEl);
    registerDismissHandlers(pop, anchorEl);

    const sw = pop.querySelector('[data-price-line-toggle]');
    if (sw) {
      sw.addEventListener('click', () => {
        curPriceLine = !curPriceLine;
        sw.classList.toggle('is-on', curPriceLine);
        sw.setAttribute('aria-checked', curPriceLine ? 'true' : 'false');
        opts.onPriceLine?.(curPriceLine);
      });
    }

    pop.querySelectorAll('[data-plot-type]').forEach(btn => {
      btn.addEventListener('click', () => {
        curPlotType = btn.dataset.plotType || 'line';
        pop.querySelectorAll('[data-plot-type]').forEach(b => b.classList.toggle('is-active', b === btn));
        opts.onPlotType?.(curPlotType);
        closePopovers();
      });
    });
  }

  function openTooltipPopover(anchorEl, text) {
    const wasSame = activeAnchorEl === anchorEl && activePopoverEl;
    closePopovers();
    if (wasSame || !text) return;

    const pop = document.createElement('div');
    pop.className = 'cq-tv-popover cq-tooltip-popover';
    pop.setAttribute('role', 'tooltip');
    pop.textContent = text;
    document.body.appendChild(pop);
    activePopoverEl = pop;
    activeAnchorEl = anchorEl;
    anchorEl.classList.add('is-popover-open');
    positionPopover(pop, anchorEl);
    registerDismissHandlers(pop, anchorEl);
  }

  // --- Shared Inputs & Style Tab Renderers ---

  function evalCondition(cond, cfg) {
    if (!cond) return false;
    const smType = String(cfg.smoothingType || 'none').toLowerCase();
    switch (cond) {
      case 'smoothingNone': return smType === 'none';
      case 'notSmaBb': return smType !== 'sma_bb';
      case 'hasSmoothing': return smType !== 'none';
      case 'isSmaBb': return smType === 'sma_bb';
      default: return false;
    }
  }

  function renderInputsTab(container, meta, cfg, hooks) {
    if (!container || !meta || !cfg) return;
    const { idPrefix = '', onChange, onRerenderStyle } = hooks || {};
    container.innerHTML = '';

    const disabledRefs = [];
    const syncDisabledStates = () => {
      disabledRefs.forEach(({ rule, input, row }) => {
        const dis = evalCondition(rule, cfg);
        input.disabled = dis;
        row.classList.toggle('is-disabled', dis);
      });
    };

    const inputsSchema = Array.isArray(meta.inputsSchema) ? meta.inputsSchema : [];
    if (!inputsSchema.length) {
      const note = document.createElement('div');
      note.className = 'cq-empty-note';
      note.textContent = 'This indicator has no configurable inputs.';
      container.appendChild(note);
      return;
    }

    inputsSchema.forEach(inp => {
      if (inp.type === 'section') {
        const sec = document.createElement('div');
        sec.className = 'mob-set-section-label cq-tv-section-label';
        sec.textContent = inp.label;
        container.appendChild(sec);
        return;
      }

      const fid = idPrefix ? `${idPrefix}in_${inp.key}` : '';

      if (inp.type === 'checkbox') {
        const lbl = document.createElement('label');
        lbl.className = 'mob-set-check-row cq-tv-check-row';
        lbl.innerHTML = `<input type="checkbox" ${fid ? `id="${esc(fid)}"` : ''} data-input-key="${esc(inp.key)}" ${cfg[inp.key] !== false ? 'checked' : ''} /><span>${esc(inp.label)}</span>`;
        lbl.querySelector('input').addEventListener('change', e => {
          cfg[inp.key] = e.target.checked;
          onChange?.();
        });
        container.appendChild(lbl);
        return;
      }

      const row = document.createElement('div');
      row.className = 'mob-set-row cq-tv-row';
      row.setAttribute('data-input-row', inp.key);

      const infoBtnHtml = inp.tooltip
        ? `<button type="button" class="cq-tv-info-btn" data-tooltip-for="${esc(inp.key)}" aria-label="${esc(inp.label)} info" title="${esc(inp.tooltip)}">${inp.tooltipIcon === 'help' ? '?' : 'i'}</button>`
        : '';

      if (inp.type === 'select') {
        const optsHtml = (inp.options || []).map(o => {
          const val = o.value ?? o;
          const lbl = o.label ?? o;
          return `<option value="${esc(val)}"${String(val) === String(cfg[inp.key]) ? ' selected' : ''}>${esc(lbl)}</option>`;
        }).join('');
        row.innerHTML = `
          <span class="mob-set-label">${esc(inp.label)}</span>
          <div class="cq-tv-control-wrap">
            <select class="mob-set-select cq-tv-select" ${fid ? `id="${esc(fid)}"` : ''} data-input-key="${esc(inp.key)}">${optsHtml}</select>
            ${infoBtnHtml}
          </div>`;
        const sel = row.querySelector('select');
        sel.addEventListener('change', e => {
          cfg[inp.key] = e.target.value;
          syncDisabledStates();
          onRerenderStyle?.();
          onChange?.();
        });
      } else {
        const step = inp.step || (inp.type === 'float' ? 0.1 : 1);
        row.innerHTML = `
          <span class="mob-set-label">${esc(inp.label)}</span>
          <div class="cq-tv-control-wrap">
            <input type="number" class="tv-mob-set-input cq-tv-num-input" ${fid ? `id="${esc(fid)}"` : ''} data-input-key="${esc(inp.key)}" value="${esc(cfg[inp.key])}" ${inp.min != null ? `min="${inp.min}"` : ''} ${inp.max != null ? `max="${inp.max}"` : ''} step="${step}" />
            ${infoBtnHtml}
          </div>`;
        const numEl = row.querySelector('input');
        numEl.addEventListener('input', () => {
          const v = inp.type === 'float' ? parseFloat(numEl.value) : parseInt(numEl.value, 10);
          if (!isNaN(v) && (inp.min == null || v >= inp.min) && (inp.max == null || v <= inp.max)) {
            numEl.classList.remove('invalid');
            cfg[inp.key] = v;
            onChange?.();
          } else {
            numEl.classList.add('invalid');
          }
        });
        if (inp.disabledWhen) {
          disabledRefs.push({ rule: inp.disabledWhen, input: numEl, row });
        }
      }

      const infoBtn = row.querySelector('.cq-tv-info-btn');
      if (infoBtn) {
        infoBtn.addEventListener('click', e => {
          e.stopPropagation();
          openTooltipPopover(infoBtn, inp.tooltip);
        });
      }

      container.appendChild(row);
    });

    syncDisabledStates();
  }

  function renderStyleTab(container, meta, cfg, hooks) {
    if (!container || !meta || !cfg) return;
    const { idPrefix = '', onChange } = hooks || {};
    const bi = root.ClassiQaBuiltinIndicators;
    container.innerHTML = '';

    const styleSchema = Array.isArray(meta.styleSchema) ? meta.styleSchema : [];
    const usesTvPlots = styleSchema.some(st => st.type === 'tvPlot' || st.type === 'tvFill');

    if (!usesTvPlots) {
      // Legacy built-in style layout fallback
      const visChk = document.createElement('label');
      visChk.className = 'mob-set-check-row';
      visChk.innerHTML = `<input type="checkbox" ${cfg.enabled ? 'checked' : ''} /><span>Show ${esc(meta.short || meta.id)}</span>`;
      visChk.querySelector('input').addEventListener('change', e => { cfg.enabled = e.target.checked; onChange?.(); });
      container.appendChild(visChk);
    }

    styleSchema.forEach(st => {
      if (st.showWhen && !evalCondition(st.showWhen, cfg)) {
        return;
      }

      if (st.type === 'tvPlot') {
        const row = document.createElement('div');
        row.className = 'mob-set-row cq-tv-plot-row';
        row.setAttribute('data-plot-key', st.colorKey);

        const hex = normalizeHex(cfg[st.colorKey], '#2962ff');
        const op = cfg[st.opacityKey] ?? 100;
        const lw = cfg[st.widthKey] ?? 2;
        const ls = cfg[st.lineStyleKey] || 'solid';
        const pt = st.plotTypeKey ? (cfg[st.plotTypeKey] || 'line') : null;
        const rgba = hexToRgbaCss(hex, op);
        const visChecked = st.visibleKey ? (cfg[st.visibleKey] !== false) : (cfg.enabled !== false);
        const fid = idPrefix ? `${idPrefix}st_${st.colorKey}` : '';

        row.innerHTML = `
          <label class="mob-set-check-row cq-tv-plot-check">
            <input type="checkbox" data-plot-vis-key="${esc(st.visibleKey || 'enabled')}" ${visChecked ? 'checked' : ''} />
            <span class="mob-set-label">${esc(st.label)}</span>
          </label>
          <div class="mob-set-line-controls">
            <button type="button" class="cq-swatch-line-btn" data-color-trigger="${esc(st.colorKey)}" aria-label="${esc(st.label)} color and line settings">
              <span class="cq-swatch-checker"><span class="mob-swatch-fill" style="background:${esc(rgba)}"></span></span>
              <span class="cq-line-preview">${buildLineSvgPreview(rgba, lw, ls)}</span>
            </button>
            <input type="color" ${fid ? `id="${esc(fid)}"` : ''} class="cq-hidden-color-input" data-color-hidden="${esc(st.colorKey)}" value="${esc(hex)}" tabindex="-1" aria-hidden="true" />
            ${st.plotTypeKey ? `<button type="button" class="cq-plot-type-btn" data-plot-type-trigger="${esc(st.plotTypeKey)}" aria-label="${esc(st.label)} plot type">${getPlotTypeDef(pt).svg}</button>` : ''}
          </div>`;

        const visInput = row.querySelector('[data-plot-vis-key]');
        visInput.addEventListener('change', e => {
          if (st.visibleKey) cfg[st.visibleKey] = e.target.checked;
          else cfg.enabled = e.target.checked;
          onChange?.();
        });

        const swatchBtn = row.querySelector('[data-color-trigger]');
        const fillEl = row.querySelector('.mob-swatch-fill');
        const previewEl = row.querySelector('.cq-line-preview');
        const hiddenColor = row.querySelector('.cq-hidden-color-input');
        const refreshSwatchPreview = () => {
          const nextRgba = hexToRgbaCss(cfg[st.colorKey], cfg[st.opacityKey] ?? 100);
          if (fillEl) fillEl.style.background = nextRgba;
          if (previewEl) previewEl.innerHTML = buildLineSvgPreview(nextRgba, cfg[st.widthKey] ?? 2, cfg[st.lineStyleKey] || 'solid');
          if (hiddenColor) hiddenColor.value = normalizeHex(cfg[st.colorKey], '#2962ff');
        };

        hiddenColor.addEventListener('input', e => {
          cfg[st.colorKey] = normalizeHex(e.target.value, hex);
          refreshSwatchPreview();
          onChange?.();
        });

        swatchBtn.addEventListener('click', e => {
          e.stopPropagation();
          openColorPickerPopover(swatchBtn, {
            color: cfg[st.colorKey],
            opacity: cfg[st.opacityKey] ?? 100,
            thickness: cfg[st.widthKey] ?? 2,
            lineStyle: cfg[st.lineStyleKey] || 'solid',
            showThickness: Boolean(st.widthKey),
            showLineStyle: Boolean(st.lineStyleKey),
            onColor: nextHex => {
              cfg[st.colorKey] = nextHex;
              refreshSwatchPreview();
              onChange?.();
            },
            onOpacity: nextOp => {
              if (st.opacityKey) cfg[st.opacityKey] = nextOp;
              refreshSwatchPreview();
              onChange?.();
            },
            onThickness: nextW => {
              if (st.widthKey) cfg[st.widthKey] = nextW;
              refreshSwatchPreview();
              onChange?.();
            },
            onLineStyle: nextLs => {
              if (st.lineStyleKey) cfg[st.lineStyleKey] = nextLs;
              refreshSwatchPreview();
              onChange?.();
            }
          });
        });

        const plotBtn = row.querySelector('[data-plot-type-trigger]');
        if (plotBtn && st.plotTypeKey) {
          plotBtn.addEventListener('click', e => {
            e.stopPropagation();
            openPlotTypePopover(plotBtn, {
              plotType: cfg[st.plotTypeKey] || 'line',
              priceLineVisible: st.priceLineKey ? Boolean(cfg[st.priceLineKey]) : false,
              onPlotType: nextPt => {
                cfg[st.plotTypeKey] = nextPt;
                plotBtn.innerHTML = getPlotTypeDef(nextPt).svg;
                onChange?.();
              },
              onPriceLine: nextPl => {
                if (st.priceLineKey) cfg[st.priceLineKey] = nextPl;
                onChange?.();
              }
            });
          });
        }

        container.appendChild(row);
        return;
      }

      if (st.type === 'tvFill') {
        const row = document.createElement('div');
        row.className = 'mob-set-row cq-tv-plot-row';
        row.setAttribute('data-plot-key', st.colorKey);
        const hex = normalizeHex(cfg[st.colorKey], '#08d7b0');
        const op = cfg[st.opacityKey] ?? 10;
        const rgba = hexToRgbaCss(hex, op);
        const visChecked = cfg[st.visibleKey] !== false;

        row.innerHTML = `
          <label class="mob-set-check-row cq-tv-plot-check">
            <input type="checkbox" data-plot-vis-key="${esc(st.visibleKey)}" ${visChecked ? 'checked' : ''} />
            <span class="mob-set-label">${esc(st.label)}</span>
          </label>
          <div class="mob-set-line-controls">
            <button type="button" class="cq-swatch-line-btn cq-swatch-only" data-color-trigger="${esc(st.colorKey)}" aria-label="${esc(st.label)} color and opacity">
              <span class="cq-swatch-checker"><span class="mob-swatch-fill" style="background:${esc(rgba)}"></span></span>
            </button>
          </div>`;

        row.querySelector('input[type="checkbox"]').addEventListener('change', e => {
          cfg[st.visibleKey] = e.target.checked;
          onChange?.();
        });
        const swatchBtn = row.querySelector('[data-color-trigger]');
        const fillEl = row.querySelector('.mob-swatch-fill');
        swatchBtn.addEventListener('click', e => {
          e.stopPropagation();
          openColorPickerPopover(swatchBtn, {
            color: cfg[st.colorKey],
            opacity: cfg[st.opacityKey] ?? 10,
            showThickness: false,
            showLineStyle: false,
            onColor: nextHex => {
              cfg[st.colorKey] = nextHex;
              fillEl.style.background = hexToRgbaCss(cfg[st.colorKey], cfg[st.opacityKey] ?? 10);
              onChange?.();
            },
            onOpacity: nextOp => {
              cfg[st.opacityKey] = nextOp;
              fillEl.style.background = hexToRgbaCss(cfg[st.colorKey], cfg[st.opacityKey] ?? 10);
              onChange?.();
            }
          });
        });
        container.appendChild(row);
        return;
      }

      if (st.type === 'checkbox') {
        const lbl = document.createElement('label');
        lbl.className = 'mob-set-check-row';
        lbl.innerHTML = `<input type="checkbox" ${cfg[st.key] !== false ? 'checked' : ''} /><span>${esc(st.label)}</span>`;
        lbl.querySelector('input').addEventListener('change', e => { cfg[st.key] = e.target.checked; onChange?.(); });
        container.appendChild(lbl);
      } else if (st.type === 'num') {
        const row = document.createElement('div');
        row.className = 'mob-set-row';
        row.innerHTML = `<span class="mob-set-label">${esc(st.label)}</span><input type="number" class="tv-mob-set-input" value="${esc(cfg[st.key])}" min="${st.min}" max="${st.max}" step="${st.step || 1}" />`;
        const inp = row.querySelector('input');
        inp.addEventListener('input', () => {
          const v = parseInt(inp.value, 10);
          if (!isNaN(v) && (st.min == null || v >= st.min) && (st.max == null || v <= st.max)) {
            inp.classList.remove('invalid');
            cfg[st.key] = v;
            onChange?.();
          } else {
            inp.classList.add('invalid');
          }
        });
        container.appendChild(row);
      }
    });

    if (meta.hasOutputInputSections) {
      const precOpts = (bi && bi.PRECISION_OPTIONS) || [
        { value: 'default', label: 'Default' },
        { value: '0', label: '1/1' },
        { value: '1', label: '1/10' },
        { value: '2', label: '1/100' },
        { value: '3', label: '1/1000' },
        { value: '4', label: '1/10000' },
        { value: '5', label: '1/100000' },
        { value: '6', label: '1/1000000' },
        { value: '7', label: '1/10000000' },
        { value: '8', label: '1/100000000' }
      ];

      const secOut = document.createElement('div');
      secOut.className = 'mob-set-section-label cq-tv-section-label';
      secOut.textContent = 'OUTPUT VALUES';
      container.appendChild(secOut);

      const precRow = document.createElement('div');
      precRow.className = 'mob-set-row cq-tv-row';
      precRow.innerHTML = `
        <span class="mob-set-label">Precision</span>
        <select class="mob-set-select cq-tv-select" data-style-key="precision">
          ${precOpts.map(o => `<option value="${esc(o.value)}"${String(o.value) === String(cfg.precision || 'default') ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}
        </select>`;
      precRow.querySelector('select').addEventListener('change', e => {
        cfg.precision = e.target.value;
        onChange?.();
      });
      container.appendChild(precRow);

      const lblScale = document.createElement('label');
      lblScale.className = 'mob-set-check-row cq-tv-check-row';
      lblScale.innerHTML = `<input type="checkbox" data-style-key="labelsOnPriceScale" ${cfg.labelsOnPriceScale !== false ? 'checked' : ''} /><span>Labels on price scale</span>`;
      lblScale.querySelector('input').addEventListener('change', e => {
        cfg.labelsOnPriceScale = e.target.checked;
        onChange?.();
      });
      container.appendChild(lblScale);

      const valStatus = document.createElement('label');
      valStatus.className = 'mob-set-check-row cq-tv-check-row';
      valStatus.innerHTML = `<input type="checkbox" data-style-key="valuesInStatusLine" ${cfg.valuesInStatusLine !== false ? 'checked' : ''} /><span>Values in status line</span>`;
      valStatus.querySelector('input').addEventListener('change', e => {
        cfg.valuesInStatusLine = e.target.checked;
        onChange?.();
      });
      container.appendChild(valStatus);

      const secInVal = document.createElement('div');
      secInVal.className = 'mob-set-section-label cq-tv-section-label';
      secInVal.textContent = 'INPUT VALUES';
      container.appendChild(secInVal);

      const inStatus = document.createElement('label');
      inStatus.className = 'mob-set-check-row cq-tv-check-row';
      inStatus.innerHTML = `<input type="checkbox" data-style-key="inputsInStatusLine" ${cfg.inputsInStatusLine !== false ? 'checked' : ''} /><span>Inputs in status line</span>`;
      inStatus.querySelector('input').addEventListener('change', e => {
        cfg.inputsInStatusLine = e.target.checked;
        onChange?.();
      });
      container.appendChild(inStatus);
    }
  }

  root.ClassiQaIndicatorSettingsUI = {
    TV_COLOR_PALETTE,
    PLOT_TYPE_DEFS,
    IndicatorPlotPrimitive,
    getPlotTypeDef,
    openColorPickerPopover,
    openPlotTypePopover,
    openTooltipPopover,
    closePopovers,
    renderInputsTab,
    renderStyleTab
  };
})(typeof window !== 'undefined' ? window : globalThis);
