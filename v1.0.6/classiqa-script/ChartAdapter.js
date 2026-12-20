/**
 * ClassiQa Script — Chart Renderer Adapter (Lightweight Charts v5 + NativePaneHost)
 * Renders overlays on pane 0 and auto-detected/explicit sub-panes via NativePaneHost.
 * Handles plots, horizontal levels, zone bands/fills, background columns, buy/sell/label
 * markers, live input tweaking, symbol/timeframe recalculation, ticks, and persistence.
 */
(function (root) {
  'use strict';

  class ClassiQaChartAdapter {
    constructor(options = {}) {
      this.priceChart = options.priceChart || null;
      this.candleSeries = options.candleSeries || null;
      this.paneHost = options.paneHost || null;
      this.onActiveListChange = typeof options.onActiveListChange === 'function' ? options.onActiveListChange : null;
      this.onEditInstance = typeof options.onEditInstance === 'function' ? options.onEditInstance : null;
      this.onOpenInputs = typeof options.onOpenInputs === 'function' ? options.onOpenInputs : null;
      this.getChartContext = typeof options.getChartContext === 'function' ? options.getChartContext : (() => ({}));

      this.instances = new Map(); // instanceId -> InstanceState
      this.STORAGE_KEY = 'classiqa_script_active_v1';
      this.LEGACY_STORAGE_KEY = 'classiqa_active_indicators_v2';
      this.DEFAULTS_STORAGE_KEY = 'classiqa_script_defaults_v1';
      this.CONTRAST_KEY = 'classiqa_script_contrast_safety';
      this.contrastSafety = true;
      try {
        this.contrastSafety = typeof localStorage === 'undefined' || localStorage.getItem(this.CONTRAST_KEY) !== '0';
      } catch (_) {}

      this._overlayMarkersCtrl = null;
      this._tickTimer = null;
      this._candlesRef = null;
    }

    _notify() {
      if (this.onActiveListChange) {
        try { this.onActiveListChange(this.getAllActive()); } catch (_) {}
      }
    }

    _isLightTheme() {
      return typeof document !== 'undefined' && (
        document.documentElement.getAttribute('data-theme') === 'light' ||
        (document.body && document.body.classList.contains('theme-light'))
      );
    }

    _themeInfo() {
      const light = this._isLightTheme();
      let bg = light ? '#FFFFFF' : '#040D18';
      try {
        const o = this.priceChart && this.priceChart.options();
        const c = o && o.layout && o.layout.background && o.layout.background.color;
        if (typeof c === 'string' && c) bg = c;
      } catch (_) {}
      return { light, bg, fg: light ? '#0F172A' : '#EAF6FF' };
    }

    _safeColor(css) {
      const TA = root.ClassiQaScript && root.ClassiQaScript.TA;
      if (!TA || !this.contrastSafety || typeof css !== 'string') return css;
      const th = this._themeInfo();
      return TA.safeColor(css, th.bg, th.fg, 2).css;
    }

    setContrastSafety(on) {
      this.contrastSafety = !!on;
      try { localStorage.setItem(this.CONTRAST_KEY, on ? '1' : '0'); } catch (_) {}
      this.onThemeChanged();
    }

    _getCandles() {
      if (Array.isArray(this._candlesRef) && this._candlesRef.length) return this._candlesRef;
      if (typeof window !== 'undefined' && Array.isArray(window.candles)) return window.candles;
      return [];
    }

    _headerTitle(inst) {
      const m = inst.meta || {};
      const parts = [m.shorttitle || m.title || inst.title];
      for (const d of (inst.inputDefs || [])) {
        if (d.type === 'bool' || d.type === 'color') continue;
        const v = (inst.inputs && inst.inputs[d.varName] !== undefined) ? inst.inputs[d.varName] : d.defval;
        if (v !== undefined && v !== null && v !== '') parts.push(String(v));
      }
      return parts.join(' ');
    }

    _barSpacing() {
      try {
        const c = this._getCandles();
        const ts = this.priceChart.timeScale();
        if (c.length > 1) {
          const a = ts.timeToCoordinate(c[c.length - 1].time);
          const b = ts.timeToCoordinate(c[c.length - 2].time);
          if (a !== null && b !== null) return Math.abs(a - b);
        }
        return ts.options().barSpacing || 6;
      } catch (_) {
        return 6;
      }
    }

    /**
     * Compile, run, and mount/update an indicator script on the chart.
     */
    applyScript(source, customInputs = {}, options = {}) {
      const Engine = root.ClassiQaScript && root.ClassiQaScript.Engine;
      if (!Engine) return { success: false, errors: ['ClassiQaScript.Engine not loaded.'] };

      const candles = this._getCandles();
      const ctx = this.getChartContext() || {};
      const hasCustomInputs = customInputs && Object.keys(customInputs).length > 0;
      let savedDef = (!options.ignoreSavedDefaults && options.scriptId)
        ? this.getIndicatorDefault(options.scriptId, options.titleOverride)
        : null;
      let effectiveInputs = (!hasCustomInputs && savedDef && savedDef.inputs)
        ? Object.assign({}, savedDef.inputs)
        : customInputs;
      let result = Engine.run(source, candles, effectiveInputs, ctx);
      if (!result.success) {
        return {
          success: false,
          diagnostics: result.diagnostics,
          errors: result.diagnostics.filter(d => d.severity === 'error').map(d => `Line ${d.line}: ${d.message}`)
        };
      }

      const title = options.titleOverride || result.meta.title || 'Custom Indicator';
      if (!savedDef && !options.ignoreSavedDefaults) {
        savedDef = this.getIndicatorDefault(options.scriptId, title);
        if (!hasCustomInputs && savedDef && savedDef.inputs && Object.keys(savedDef.inputs).length > 0) {
          const rerun = Engine.run(source, candles, Object.assign({}, savedDef.inputs), ctx);
          if (rerun && rerun.success) result = rerun;
        }
      }
      let instanceId = options.instanceId || null;

      // Prevent duplicate stacking when re-applying same scriptId or title+source
      if (!instanceId) {
        for (const [eid, einst] of this.instances) {
          if ((options.scriptId && einst.scriptId === options.scriptId) ||
              (einst.title === title && einst.source === source)) {
            instanceId = eid;
            break;
          }
        }
      }

      const prevInst = (instanceId && this.instances.has(instanceId))
        ? this.instances.get(instanceId)
        : null;

      let plotStyles = {};
      if (options.plotStyles && typeof options.plotStyles === 'object') {
        plotStyles = JSON.parse(JSON.stringify(options.plotStyles));
      } else if (!options.resetPlotStyles && prevInst && prevInst.source === source && prevInst.plotStyles) {
        plotStyles = JSON.parse(JSON.stringify(prevInst.plotStyles));
      } else if (!options.resetPlotStyles && !prevInst && savedDef && savedDef.plotStyles && typeof savedDef.plotStyles === 'object') {
        plotStyles = JSON.parse(JSON.stringify(savedDef.plotStyles));
      }

      let visibility = null;
      if (options.visibility !== undefined) {
        visibility = options.visibility ? JSON.parse(JSON.stringify(options.visibility)) : null;
      } else if (prevInst && prevInst.visibility) {
        visibility = JSON.parse(JSON.stringify(prevInst.visibility));
      } else if (!prevInst && savedDef && savedDef.visibility !== undefined) {
        visibility = savedDef.visibility ? JSON.parse(JSON.stringify(savedDef.visibility)) : null;
      }

      if (prevInst) {
        this._disposeInstance(prevInst);
        this.instances.delete(instanceId);
      }

      instanceId = instanceId || ('cqs_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6));

      const instance = {
        id: instanceId,
        scriptId: options.scriptId || null,
        title,
        source,
        dialect: result.dialect,
        version: result.version,
        overlay: result.placement.overlay,
        placement: result.placement,
        enabled: options.enabled !== undefined ? Boolean(options.enabled) : true,
        meta: result.meta,
        inputs: result.inputs,
        inputDefs: result.inputDefs,
        plotStyles,
        visibility,
        lastResult: result,
        seriesList: [],
        levels: [],
        extras: null,
        helperSeries: null,
        subpane: null,
        subpaneMarkersCtrl: null,
        stats: result.stats
      };

      try {
        if (instance.overlay) {
          this._mountOverlay(instance, result);
        } else {
          this._mountSubpane(instance, result);
        }
        this._applyResultData(instance, result, candles);
      } catch (err) {
        this._disposeInstance(instance);
        return { success: false, errors: [err.message || String(err)] };
      }

      this.instances.set(instanceId, instance);
      this._syncOverlayMarkers();
      this._notify();
      if (!options.skipSave) this.saveState();

      return {
        success: true,
        instanceId,
        title: instance.title,
        dialect: instance.dialect,
        overlay: instance.overlay,
        placement: instance.placement,
        inputDefs: instance.inputDefs,
        inputs: instance.inputs,
        plotsCount: instance.seriesList.length,
        levelsCount: instance.levels.length,
        signalsCount: result.signals.length,
        diagnostics: result.diagnostics,
        stats: result.stats
      };
    }

    _resolvePlotStyle(instance, plot) {
      const ov = (instance && instance.plotStyles && plot && plot.id) ? instance.plotStyles[plot.id] : null;
      const defaultColor = (plot && plot.color) || '#12D6E8';
      const defaultWidth = Math.max(1, Math.min(5, Number(plot && plot.linewidth) || 2));
      const defaultVisible = !plot || plot.display !== 'none';
      const baseColor = (ov && typeof ov.color === 'string' && ov.color) ? ov.color : defaultColor;
      const linewidth = Math.max(1, Math.min(5, Number((ov && ov.linewidth !== undefined) ? ov.linewidth : defaultWidth) || 2));
      const plotVisible = (ov && ov.visible !== undefined) ? Boolean(ov.visible) : defaultVisible;
      return {
        baseColor,
        safeColor: this._safeColor(baseColor),
        linewidth,
        plotVisible,
        defaultColor,
        defaultWidth,
        hasColorOverride: Boolean(ov && typeof ov.color === 'string' && ov.color)
      };
    }

    _buildPlotPoints(plotDef, hasColorOverride) {
      const baseDefCol = (plotDef && plotDef.color) || '#12D6E8';
      const rawData = (plotDef && plotDef.data) || [];
      let hasDynamicPointColors = false;
      if (!hasColorOverride) {
        for (let i = 0; i < rawData.length; i++) {
          const pt = rawData[i];
          if (pt && pt.color && pt.color !== baseDefCol) {
            hasDynamicPointColors = true;
            break;
          }
        }
      }
      const pts = rawData.map(pt => {
        if (pt.value === null || pt.value === undefined || !Number.isFinite(pt.value)) {
          return { time: pt.time };
        }
        const out = { time: pt.time, value: pt.value };
        if (hasDynamicPointColors && pt.color) out.color = this._safeColor(pt.color);
        return out;
      });
      return { pts, hasDynamicPointColors };
    }

    _applySeriesStyleOptions(item, eff, instanceEnabled) {
      const visible = Boolean(instanceEnabled) && eff.plotVisible;
      if (item.style === 'histogram') {
        item.series.applyOptions({ visible, color: eff.safeColor });
      } else if (item.style === 'area') {
        item.series.applyOptions({
          visible,
          lineColor: eff.safeColor,
          topColor: eff.safeColor,
          lineWidth: eff.linewidth
        });
      } else {
        item.series.applyOptions({
          visible,
          color: eff.safeColor,
          lineWidth: eff.linewidth
        });
      }
    }

    _createSeriesOn(targetHostOrChart, isSubpane, paneId, plot, effStyle) {
      const LWC = root.LightweightCharts;
      const col = effStyle ? effStyle.safeColor : this._safeColor(plot.color || '#12D6E8');
      const lw = effStyle ? effStyle.linewidth : Math.max(1, Math.min(5, Number(plot.linewidth) || 2));
      const vis = effStyle ? effStyle.plotVisible : (plot.display !== 'none');

      let type = LWC.LineSeries;
      let opts = {
        visible: vis,
        color: col,
        lineWidth: lw,
        priceLineVisible: false,
        lastValueVisible: true,
        crosshairMarkerVisible: true,
        title: plot.title || ''
      };

      if (plot.style === 'histogram') {
        type = LWC.HistogramSeries;
        opts = {
          visible: vis,
          color: col,
          priceLineVisible: false,
          lastValueVisible: true,
          base: 0,
          title: plot.title || ''
        };
      } else if (plot.style === 'area') {
        type = LWC.AreaSeries;
        opts = {
          visible: vis,
          lineColor: col,
          topColor: col,
          bottomColor: 'rgba(18, 214, 232, 0.04)',
          lineWidth: lw,
          priceLineVisible: false,
          lastValueVisible: true,
          title: plot.title || ''
        };
      } else if (plot.style === 'stepline') {
        opts.lineType = LWC.LineType ? LWC.LineType.WithSteps : 1;
      }

      if (isSubpane) {
        return this.paneHost.addSeries(paneId, type, opts);
      }
      return this.priceChart.addSeries(type, opts);
    }

    _createLevelSeriesOn(isSubpane, paneId, lv) {
      const LWC = root.LightweightCharts;
      const LS = LWC.LineStyle;
      const lineStyle = lv.linestyle === 'solid' ? LS.Solid : (lv.linestyle === 'dotted' ? LS.Dotted : LS.Dashed);
      const opts = {
        color: this._safeColor(lv.color || '#787B86'),
        lineWidth: Math.max(1, Math.min(4, Number(lv.linewidth) || 1)),
        lineStyle,
        priceLineVisible: false,
        lastValueVisible: false,
        crosshairMarkerVisible: false,
        title: lv.title || ''
      };
      return isSubpane
        ? this.paneHost.addSeries(paneId, LWC.LineSeries, opts)
        : this.priceChart.addSeries(LWC.LineSeries, opts);
    }

    _mountOverlay(instance, result) {
      if (!this.priceChart) throw new Error('Price chart is not ready.');
      instance.seriesList = [];
      for (const p of result.plots) {
        const eff = this._resolvePlotStyle(instance, p);
        const series = this._createSeriesOn(this.priceChart, false, null, p, eff);
        instance.seriesList.push({
          id: p.id,
          title: p.title,
          series,
          baseColor: eff.baseColor,
          defaultColor: eff.defaultColor,
          defaultLinewidth: eff.defaultWidth,
          hasDynamicPointColors: false,
          style: p.style,
          def: Object.assign({}, p, { linewidth: eff.linewidth })
        });
      }
      instance.levels = [];
      for (const lv of result.levels) {
        const series = this._createLevelSeriesOn(false, null, lv);
        instance.levels.push({ id: lv.id, price: lv.price, color: lv.color, def: lv, series });
      }
      if (!instance.seriesList.length && !instance.levels.length && (result.bands.length || result.backgrounds.length)) {
        instance.helperSeries = this.priceChart.addSeries(root.LightweightCharts.LineSeries, {
          priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, lineVisible: false
        });
      }
    }

    _mountSubpane(instance, result) {
      if (!this.paneHost) throw new Error('NativePaneHost is not ready.');
      const host = this.paneHost;
      const headEl = document.createElement('div');
      headEl.className = 'subpane-header dynamic-pine-header cqs-subpane-header';
      headEl.id = 'subpane_' + instance.id + '_head';

      const titleEl = document.createElement('div');
      titleEl.className = 'subpane-title';
      titleEl.textContent = this._headerTitle(instance);
      titleEl.title = instance.title;

      const pillEl = document.createElement('span');
      pillEl.className = 'cqs-pane-badge';
      pillEl.textContent = instance.dialect === 'pine' ? 'Pine' : 'CQ';

      const valEl = document.createElement('div');
      valEl.className = 'subpane-value';
      valEl.id = 'subpane_' + instance.id + '_val';
      valEl.textContent = '';

      const actionsEl = document.createElement('div');
      actionsEl.className = 'subpane-actions';
      actionsEl.style.display = 'flex';
      actionsEl.style.gap = '4px';
      actionsEl.style.alignItems = 'center';

      const mk = (title, glyph, cls, fn) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'subpane-action-btn' + (cls ? ' ' + cls : '');
        b.title = title;
        b.innerHTML = glyph;
        b.onclick = fn;
        actionsEl.appendChild(b);
        return b;
      };

      mk('Show / Hide', '👁', '', () => this.toggleInstance(instance.id));
      mk('Inputs & Settings', '⚙', '', () => {
        if (this.onOpenInputs) this.onOpenInputs(instance.id);
      });
      mk('Edit Script', '✎', '', () => {
        if (this.onEditInstance) this.onEditInstance(instance.id);
      });
      mk('Reset Price Scale', '⟲', '', () => {
        const ps = host.priceScale(instance.id);
        if (ps) ps.applyOptions({ autoScale: true });
      });
      const maxBtn = mk('Maximize Pane', '⤢', '', () => {
        if (typeof window.toggleMaximizePane === 'function') window.toggleMaximizePane(instance.id, maxBtn);
      });
      maxBtn.setAttribute('data-pane', instance.id);
      maxBtn.setAttribute('data-role', 'maximize');
      mk('Remove', '✕', 'remove-btn', () => this.removeInstance(instance.id));

      headEl.appendChild(titleEl);
      headEl.appendChild(pillEl);
      headEl.appendChild(valEl);
      headEl.appendChild(actionsEl);

      host.registerPane(instance.id, {
        title: instance.title,
        header: headEl,
        defaultHeight: 150,
        priceScale: { borderColor: '#15334A', scaleMargins: { top: 0.12, bottom: 0.12 } }
      });

      instance.subpane = { header: headEl, titleEl, valEl, paneId: instance.id };

      instance.seriesList = [];
      for (const p of result.plots) {
        const eff = this._resolvePlotStyle(instance, p);
        const series = this._createSeriesOn(null, true, instance.id, p, eff);
        instance.seriesList.push({
          id: p.id,
          title: p.title,
          series,
          baseColor: eff.baseColor,
          defaultColor: eff.defaultColor,
          defaultLinewidth: eff.defaultWidth,
          hasDynamicPointColors: false,
          style: p.style,
          def: Object.assign({}, p, { linewidth: eff.linewidth })
        });
      }
      instance.levels = [];
      for (const lv of result.levels) {
        const series = this._createLevelSeriesOn(true, instance.id, lv);
        instance.levels.push({ id: lv.id, price: lv.price, color: lv.color, def: lv, series });
      }
      if (!instance.seriesList.length && !instance.levels.length) {
        instance.helperSeries = host.addSeries(instance.id, root.LightweightCharts.LineSeries, {
          priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, lineVisible: false
        });
      }
    }

    _anchorSeries(instance) {
      if (instance.seriesList.length) return instance.seriesList[0].series;
      if (instance.levels.length) return instance.levels[0].series;
      if (instance.helperSeries) return instance.helperSeries;
      return instance.overlay ? this.candleSeries : null;
    }

    _applyResultData(instance, result, candles) {
      const enabled = instance.enabled;

      // 1. Plots
      result.plots.forEach((p, idx) => {
        const item = instance.seriesList[idx];
        if (!item) return;
        const eff = this._resolvePlotStyle(instance, p);
        const built = this._buildPlotPoints(p, eff.hasColorOverride);
        item.baseColor = eff.baseColor;
        item.defaultColor = eff.defaultColor;
        item.defaultLinewidth = eff.defaultWidth;
        item.hasDynamicPointColors = built.hasDynamicPointColors;
        if (item.def) item.def.linewidth = eff.linewidth;
        item.series.setData(built.pts);
        this._applySeriesStyleOptions(item, eff, enabled);
      });

      // 2. Horizontal levels across candle range
      const firstTime = candles.length ? candles[0].time : null;
      const lastTime = candles.length ? candles[candles.length - 1].time : null;
      result.levels.forEach((lv, idx) => {
        const item = instance.levels[idx];
        if (!item) return;
        if (firstTime !== null && lastTime !== null && Number.isFinite(lv.price)) {
          item.series.setData(
            firstTime === lastTime
              ? [{ time: firstTime, value: lv.price }]
              : [{ time: firstTime, value: lv.price }, { time: lastTime, value: lv.price }]
          );
        } else {
          item.series.setData([]);
        }
        item.series.applyOptions({
          visible: enabled,
          color: this._safeColor(lv.color || '#787B86')
        });
      });

      // 3. Bands & Backgrounds via LWC primitives
      this._detachExtras(instance);
      const Prim = root.ClassiQaScript && root.ClassiQaScript.Primitives;
      const anchor = this._anchorSeries(instance);
      if (Prim && anchor && (result.bands.length || result.backgrounds.length)) {
        instance.extras = { anchor, fills: [], bgs: [] };
        for (const b of result.bands) {
          const prim = new Prim.FillPrimitive();
          anchor.attachPrimitive(prim);
          let pairs = [];
          if (b.kind === 'level' && firstTime !== null && lastTime !== null && Number.isFinite(b.aPrice) && Number.isFinite(b.bPrice)) {
            pairs = [
              { time: firstTime, a: b.aPrice, b: b.bPrice, color: b.color },
              { time: lastTime, a: b.aPrice, b: b.bPrice, color: b.color }
            ];
          } else if (b.pairs) {
            pairs = b.pairs;
          }
          prim.setPairs(pairs);
          prim.setVisible(enabled);
          instance.extras.fills.push(prim);
        }
        for (const bg of result.backgrounds) {
          const prim = new Prim.BgPrimitive(() => this._barSpacing());
          anchor.attachPrimitive(prim);
          prim.setItems(bg.data || []);
          prim.setVisible(enabled);
          instance.extras.bgs.push(prim);
        }
      }

      // 4. Sub-pane markers & header value readout
      if (!instance.overlay) {
        this._syncSubpaneMarkers(instance);
        if (instance.subpane) {
          instance.subpane.titleEl.textContent = this._headerTitle(instance);
          const lastVals = result.plots.map(p => {
            const d = p.data || [];
            for (let i = d.length - 1; i >= 0; i--) {
              if (Number.isFinite(d[i].value)) return `${p.title}: ${d[i].value.toFixed(2)}`;
            }
            return null;
          }).filter(Boolean).slice(0, 3);
          instance.subpane.valEl.textContent = lastVals.join(' · ');
        }
        if (this.paneHost && this.paneHost.isVisible(instance.id) !== enabled) {
          this.paneHost.setVisible(instance.id, enabled);
        }
      }
    }

    _syncSubpaneMarkers(instance) {
      if (instance.overlay) return;
      const LWC = root.LightweightCharts;
      const anchor = this._anchorSeries(instance);
      if (!anchor || !LWC || typeof LWC.createSeriesMarkers !== 'function') return;
      const markers = (instance.enabled && instance.lastResult && instance.lastResult.signals)
        ? instance.lastResult.signals.map(s => ({
          time: s.time,
          position: s.position,
          shape: s.shape,
          color: this._safeColor(s.color),
          text: s.text || ''
        }))
        : [];
      if (!instance.subpaneMarkersCtrl) {
        instance.subpaneMarkersCtrl = LWC.createSeriesMarkers(anchor, markers);
      } else {
        instance.subpaneMarkersCtrl.setMarkers(markers);
      }
    }

    _syncOverlayMarkers() {
      const LWC = root.LightweightCharts;
      if (!this.candleSeries || !LWC || typeof LWC.createSeriesMarkers !== 'function') return;
      const all = [];
      for (const inst of this.instances.values()) {
        if (!inst.overlay || !inst.enabled || !inst.lastResult || !inst.lastResult.signals) continue;
        for (const s of inst.lastResult.signals) {
          all.push({
            time: s.time,
            position: s.position,
            shape: s.shape,
            color: this._safeColor(s.color),
            text: s.text || ''
          });
        }
      }
      all.sort((a, b) => a.time - b.time);
      if (!this._overlayMarkersCtrl) {
        if (all.length > 0) {
          this._overlayMarkersCtrl = LWC.createSeriesMarkers(this.candleSeries, all);
        }
      } else {
        this._overlayMarkersCtrl.setMarkers(all);
      }
    }

    _detachExtras(instance) {
      const ex = instance.extras;
      if (!ex) return;
      for (const prim of ex.fills.concat(ex.bgs)) {
        try { ex.anchor.detachPrimitive(prim); } catch (_) {}
      }
      instance.extras = null;
    }

    _disposeInstance(instance) {
      if (!instance) return;
      this._detachExtras(instance);
      if (instance.subpaneMarkersCtrl) {
        try { instance.subpaneMarkersCtrl.setMarkers([]); } catch (_) {}
        instance.subpaneMarkersCtrl = null;
      }
      if (instance.overlay && this.priceChart) {
        for (const s of instance.seriesList) { try { this.priceChart.removeSeries(s.series); } catch (_) {} }
        for (const l of instance.levels) { try { this.priceChart.removeSeries(l.series); } catch (_) {} }
        if (instance.helperSeries) { try { this.priceChart.removeSeries(instance.helperSeries); } catch (_) {} }
      } else if (instance.subpane && this.paneHost) {
        this.paneHost.unregisterPane(instance.id);
      }
    }

    _syncPlotItem(instance, item, plotDef) {
      const p = plotDef || item.def;
      const eff = this._resolvePlotStyle(instance, p);
      item.baseColor = eff.baseColor;
      if (item.def) item.def.linewidth = eff.linewidth;
      if (plotDef && Array.isArray(plotDef.data)) {
        const built = this._buildPlotPoints(plotDef, eff.hasColorOverride);
        if (built.hasDynamicPointColors !== item.hasDynamicPointColors) {
          item.hasDynamicPointColors = built.hasDynamicPointColors;
          item.series.setData(built.pts);
        }
      }
      this._applySeriesStyleOptions(item, eff, instance.enabled);
    }

    setPlotStyle(instanceId, plotId, patch = {}, options = {}) {
      const inst = this.instances.get(instanceId);
      if (!inst) return false;
      const idx = inst.seriesList.findIndex(s => s.id === plotId);
      if (idx < 0) return false;
      const item = inst.seriesList[idx];
      const plotDef = (inst.lastResult && inst.lastResult.plots && inst.lastResult.plots[idx]) || item.def;
      inst.plotStyles = inst.plotStyles || {};
      const next = Object.assign({}, inst.plotStyles[plotId] || {}, patch || {});
      if (next.color === undefined || next.color === null || next.color === '') delete next.color;
      if (next.linewidth === undefined || next.linewidth === null) delete next.linewidth;
      else next.linewidth = Math.max(1, Math.min(5, Number(next.linewidth) || 2));
      if (next.visible === undefined) delete next.visible;
      else next.visible = Boolean(next.visible);
      if (Object.keys(next).length) inst.plotStyles[plotId] = next;
      else delete inst.plotStyles[plotId];
      this._syncPlotItem(inst, item, plotDef);
      if (options.save) this.saveState();
      return true;
    }

    setPlotStyles(instanceId, nextPlotStyles = {}, options = {}) {
      const inst = this.instances.get(instanceId);
      if (!inst) return false;
      inst.plotStyles = (nextPlotStyles && typeof nextPlotStyles === 'object')
        ? JSON.parse(JSON.stringify(nextPlotStyles))
        : {};
      const plots = (inst.lastResult && inst.lastResult.plots) || [];
      inst.seriesList.forEach((item, idx) => {
        this._syncPlotItem(inst, item, plots[idx] || item.def);
      });
      if (options.save) this.saveState();
      return true;
    }

    resetPlotStyles(instanceId, options = {}) {
      return this.setPlotStyles(instanceId, {}, options);
    }

    updateInputs(instanceId, updatedInputs, options = {}) {
      const inst = this.instances.get(instanceId);
      if (!inst) return null;
      const merged = Object.assign({}, inst.inputs, updatedInputs);
      return this.applyScript(inst.source, merged, {
        instanceId: inst.id,
        scriptId: inst.scriptId,
        titleOverride: inst.title,
        enabled: inst.enabled,
        plotStyles: inst.plotStyles || {},
        visibility: inst.visibility || null,
        skipSave: options.skipSave
      });
    }

    toggleInstance(instanceId) {
      const inst = this.instances.get(instanceId);
      if (!inst) return false;
      inst.enabled = !inst.enabled;
      if (inst.overlay) {
        for (const s of inst.seriesList) {
          const eff = this._resolvePlotStyle(inst, s.def);
          this._applySeriesStyleOptions(s, eff, inst.enabled);
        }
        for (const l of inst.levels) l.series.applyOptions({ visible: inst.enabled });
        if (inst.extras) {
          for (const p of inst.extras.fills.concat(inst.extras.bgs)) p.setVisible(inst.enabled);
        }
        this._syncOverlayMarkers();
      } else if (this.paneHost) {
        this.paneHost.setVisible(inst.id, inst.enabled);
        if (inst.extras) {
          for (const p of inst.extras.fills.concat(inst.extras.bgs)) p.setVisible(inst.enabled);
        }
        this._syncSubpaneMarkers(inst);
      }
      this._notify();
      this.saveState();
      return inst.enabled;
    }

    removeInstance(instanceId) {
      const inst = this.instances.get(instanceId);
      if (!inst) return false;
      this._disposeInstance(inst);
      this.instances.delete(instanceId);
      this._syncOverlayMarkers();
      this._notify();
      this.saveState();
      return true;
    }

    cloneInstance(instanceId) {
      const inst = this.instances.get(instanceId);
      if (!inst) return null;
      let newId = '';
      do {
        newId = 'cqs_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      } while (this.instances.has(newId));
      const res = this.applyScript(inst.source, JSON.parse(JSON.stringify(inst.inputs || {})), {
        instanceId: newId,
        scriptId: inst.scriptId,
        titleOverride: inst.title,
        enabled: true,
        plotStyles: inst.plotStyles ? JSON.parse(JSON.stringify(inst.plotStyles)) : {},
        visibility: inst.visibility ? JSON.parse(JSON.stringify(inst.visibility)) : null
      });
      return res && res.success ? this.instances.get(res.instanceId) : null;
    }

    recalculateAll(candles) {
      if (Array.isArray(candles)) this._candlesRef = candles;
      const list = this._getCandles();
      if (!list.length) return;
      for (const inst of Array.from(this.instances.values())) {
        this.applyScript(inst.source, inst.inputs, {
          instanceId: inst.id,
          scriptId: inst.scriptId,
          titleOverride: inst.title,
          enabled: inst.enabled,
          plotStyles: inst.plotStyles || {},
          visibility: inst.visibility || null,
          skipSave: true
        });
      }
      this._syncOverlayMarkers();
      this._notify();
    }

    onTick(candle, isNewBar) {
      if (!this.instances.size) return;
      // Fast throttle: recompute immediately on new bar, else coalesce within 120 ms
      if (isNewBar) {
        if (this._tickTimer) { clearTimeout(this._tickTimer); this._tickTimer = null; }
        this.recalculateAll();
        return;
      }
      if (this._tickTimer) return;
      this._tickTimer = setTimeout(() => {
        this._tickTimer = null;
        this.recalculateAll();
      }, 120);
    }

    onThemeChanged() {
      const candles = this._getCandles();
      for (const inst of this.instances.values()) {
        if (inst.lastResult) {
          this._applyResultData(inst, inst.lastResult, candles);
        }
      }
      this._syncOverlayMarkers();
    }

    getInstance(id) {
      return this.instances.get(id) || null;
    }

    getAllActive() {
      return Array.from(this.instances.values());
    }

    _getDefaultsKey(scriptId, title) {
      if (scriptId) return String(scriptId);
      const t = String(title || '').trim();
      return t ? ('title:' + t) : '';
    }

    _readDefaultsMap() {
      try {
        if (typeof localStorage === 'undefined') return {};
        const raw = localStorage.getItem(this.DEFAULTS_STORAGE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
      } catch (_) {
        return {};
      }
    }

    getIndicatorDefault(scriptId, title) {
      const key = this._getDefaultsKey(scriptId, title);
      if (!key) return null;
      const map = this._readDefaultsMap();
      return map[key] || null;
    }

    saveIndicatorDefault(instanceId) {
      const inst = this.instances.get(instanceId);
      if (!inst) return false;
      const key = this._getDefaultsKey(inst.scriptId, inst.title);
      if (!key) return false;
      try {
        if (typeof localStorage === 'undefined') return false;
        const map = this._readDefaultsMap();
        map[key] = {
          inputs: inst.inputs ? JSON.parse(JSON.stringify(inst.inputs)) : {},
          plotStyles: inst.plotStyles ? JSON.parse(JSON.stringify(inst.plotStyles)) : {},
          visibility: inst.visibility ? JSON.parse(JSON.stringify(inst.visibility)) : null
        };
        localStorage.setItem(this.DEFAULTS_STORAGE_KEY, JSON.stringify(map));
        this.saveState();
        return true;
      } catch (_) {
        return false;
      }
    }

    clearIndicatorDefault(scriptId, title) {
      const key = this._getDefaultsKey(scriptId, title);
      if (!key) return false;
      try {
        if (typeof localStorage === 'undefined') return false;
        const map = this._readDefaultsMap();
        if (Object.prototype.hasOwnProperty.call(map, key)) {
          delete map[key];
          localStorage.setItem(this.DEFAULTS_STORAGE_KEY, JSON.stringify(map));
        }
        return true;
      } catch (_) {
        return false;
      }
    }

    saveState() {
      try {
        if (typeof localStorage === 'undefined') return;
        const payload = this.getAllActive().map(inst => ({
          id: inst.id,
          scriptId: inst.scriptId,
          title: inst.title,
          source: inst.source,
          inputs: inst.inputs,
          enabled: inst.enabled,
          plotStyles: inst.plotStyles && Object.keys(inst.plotStyles).length ? inst.plotStyles : undefined,
          visibility: inst.visibility || undefined
        }));
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(payload));
      } catch (_) {}
    }

    restoreState() {
      try {
        if (typeof localStorage === 'undefined') return;
        let raw = localStorage.getItem(this.STORAGE_KEY);
        // Auto-migrate any saved active Pine indicators from legacy storage key
        if (!raw) {
          const legacyRaw = localStorage.getItem(this.LEGACY_STORAGE_KEY);
          if (legacyRaw) {
            const legacy = JSON.parse(legacyRaw);
            if (Array.isArray(legacy) && legacy.length) {
              const migrated = legacy.filter(x => x && x.source).map(x => ({
                id: x.id,
                title: x.title,
                source: x.source,
                inputs: x.inputs || {},
                enabled: x.enabled !== false
              }));
              if (migrated.length) {
                localStorage.setItem(this.STORAGE_KEY, JSON.stringify(migrated));
                raw = JSON.stringify(migrated);
              }
            }
          }
        }
        if (!raw) return;
        const saved = JSON.parse(raw);
        if (!Array.isArray(saved)) return;
        for (const item of saved) {
          if (!item || !item.source) continue;
          this.applyScript(item.source, item.inputs || {}, {
            instanceId: item.id,
            scriptId: item.scriptId,
            titleOverride: item.title,
            enabled: item.enabled !== false,
            plotStyles: item.plotStyles || {},
            visibility: item.visibility !== undefined ? item.visibility : null,
            skipSave: true
          });
        }
      } catch (_) {}
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = ClassiQaChartAdapter;
  }
  root.ClassiQaScript = root.ClassiQaScript || {};
  root.ClassiQaScript.ChartAdapter = ClassiQaChartAdapter;
})(typeof window !== 'undefined' ? window : globalThis);
