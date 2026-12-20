/**
 * ClassiQa Chart — NativePaneHost
 *
 * Runs every indicator pane (EWO, RSI, MACD, Pine subpanes) as a Lightweight Charts v5 *native pane* of ONE chart,
 * so pan / zoom / crosshair are one chart by construction (no cross-chart range sync).
 *
 * What the library does not provide and this host adds (see spikes/REPORT.md, section D):
 *   - hide / show a pane without leaving a blank pane: the pane's series are "parked" on pane 0 (visible:false, on a
 *     private overlay price scale, so they never affect the price scale). Series objects, their data, options and
 *     price lines stay alive; LWC drops the empty pane. Showing moves them back into a new pane at the right index.
 *   - pane heights: a layout pass sets every pane's stretch factor to its height in px (exact), honouring a 60 px
 *     minimum per indicator pane and a price-pane minimum; heights dragged with the built-in separator are captured
 *     on release, clamped to >= 60 px and persisted per pane (`classiqa_npane_h_<id>`).
 *   - maximize / restore (stretch factors; the other panes' table rows are display:none - LWC would keep them as 2 px
 *     slivers - and their headers are hidden; restore re-shows the rows and re-applies the saved heights).
 *   - the 60 px floor is enforced LIVE while a separator is dragged (LWC itself lets a pane shrink to 30 px).
 *   - per-pane DOM headers positioned over each pane (ResizeObserver on every pane element + the host element).
 */
(function (global) {
  'use strict';

  const STORAGE_PREFIX = 'classiqa_npane_h_';
  const PARK_SCALE_PREFIX = '__cq_park_';
  const PRICE_FLOOR_KEY = 'classiqa_npane_price_floor';

  class NativePaneHost {
    /**
     * @param {object} o
     *   chart            IChartApi (the only chart)
     *   container        element the chart was created in (#priceChart)
     *   headerLayer      absolutely positioned element inside `container` that holds the pane headers
     *   minPaneHeight    floor for indicator panes (default 60)
     *   minPriceHeight   floor for the price pane while indicator panes can still shrink (default 240)
     *   onLayout(info)   called after every applied layout / header pass: { pricePaneHeight, heights }
     */
    constructor(o) {
      this.chart = o.chart;
      this.container = o.container;
      this.headerLayer = o.headerLayer;
      this.minPaneHeight = o.minPaneHeight || 60;
      this.minPriceHeight = o.minPriceHeight || 240;
      this.onLayout = typeof o.onLayout === 'function' ? o.onLayout : null;
      this.panes = new Map();          // id -> state
      this._orderSeq = 0;
      this.maximizedId = null;
      this._lastApplied = null;        // { ids:[], heights:[], total }
      this._layoutRaf = 0;
      this._headerRaf = 0;
      this._dragging = false;
      this._observed = new Set();
      // Height the PRICE pane was left at by a separator drag when that is below `minPriceHeight` (the user asked for a small
      // price pane): { h, sig }. Without it the next layout pass would take the "missing" price height back from the OTHER
      // indicator panes, so a drag would change more than the two panes next to the separator. It only applies while the set of
      // shown panes is the one it was recorded for (sig = ids joined), and it is persisted with that signature.
      this._priceFloorOverride = null;
      try { const o = JSON.parse(global.localStorage.getItem(PRICE_FLOOR_KEY) || 'null'); if (o && Number.isFinite(o.h) && o.h >= this.minPaneHeight && typeof o.sig === 'string') this._priceFloorOverride = o; } catch (e) {}
      this.stats = { layouts: 0, dragCaptures: 0, clampCorrections: 0 };

      this.ro = new ResizeObserver(() => this._onResize());
      this.ro.observe(this.container);
      // A separator drag (built into LWC) is captured when the pointer is released.
      this.container.addEventListener('pointerdown', e => {
        if (e.button !== 0) return;
        const cur = e.target && global.getComputedStyle ? global.getComputedStyle(e.target).cursor : '';
        if (cur === 'row-resize' || cur === 'ns-resize') { this._dragging = true; this._beginCascade(e); }
      }, true);
      const endDrag = () => {
        if (!this._dragging) return;
        this._dragging = false;
        this._cascade = null;
        // two frames: LWC applies the last mouse move in its own rAF
        requestAnimationFrame(() => requestAnimationFrame(() => this._captureDrag()));
      };
      global.addEventListener('pointerup', endDrag, true);
      global.addEventListener('pointercancel', endDrag, true);
      // LIVE floor: LWC's separator drag sets the two neighbouring panes' stretch factors synchronously in its own
      // (documentElement) mousemove handler and lays them out on the next animation frame. This bubble-phase window
      // listener runs right after it, so the clamp below lands BEFORE that layout: no frame ever shows a pane < floor.
      global.addEventListener('mousemove', e => { if (this._dragging) this._enforceFloorLive(e); }, false);
      // Same for a finger (Task 18a-1): a touch drag fires no mousemove. LWC's separator handles it in a `touchmove` listener on
      // documentElement, so this bubble-phase window listener again runs right after it, before LWC's animation frame.
      global.addEventListener('touchmove', e => { if (this._dragging && e.touches && e.touches.length) this._enforceFloorLive({ clientY: e.touches[0].clientY }); }, { passive: true });
      global.addEventListener('resize', () => { if (!this._dragging) this.requestLayout(); });
    }

    /**
     * Pure cascade model of a separator drag (exported through `cascadeHeights` for tests).
     * `base` = pane heights (px, top to bottom) when the drag started, `s` = the separator between pane s and s+1,
     * `dy` = pointer travel in px (> 0 down). Dragging DOWN grows pane s and takes the space from pane s+1; when that
     * pane is at the floor it keeps taking from s+2, s+3 ... Dragging UP grows pane s+1 and takes from s, s-1 ... up to the
     * price pane. Every pane keeps at least `floor` (a pane that is already below it is simply not shrunk further).
     * The total never changes.
     */
    static cascadeHeights(base, s, dy, floor) {
      const h = base.slice();
      const down = dy > 0;
      let need = Math.abs(Math.round(dy)), taken = 0;
      const grow = down ? s : s + 1;
      for (let k = down ? s + 1 : s; down ? k < h.length : k >= 0; k += down ? 1 : -1) {
        if (need <= 0) break;
        const t = Math.min(need, Math.max(0, h[k] - Math.min(floor, base[k])));
        h[k] -= t; need -= t; taken += t;
      }
      h[grow] += taken;
      return h;
    }

    /** Floor for indicator panes (60 px with a mouse, taller for a finger because the touch pane header is 44 px high). Re-lays out. */
    setMinPaneHeight(px) {
      px = Math.max(40, Math.round(px) || 60);
      if (px === this.minPaneHeight) return;
      this.minPaneHeight = px;
      this.requestLayout();
    }

    /** pointerdown on a separator handle: remember which separator (index of the pane above it) and every pane's height. */
    _beginCascade(e) {
      this._cascade = null;
      if (this.maximizedId) return;
      const shown = this._shown();
      if (shown.length < 2) return;
      let best = -1, bestD = 1e9;
      shown.forEach((x, i) => {
        if (i >= shown.length - 1) return;
        const el = x.pane.getHTMLElement(); if (!el) return;
        const d = Math.abs(e.clientY - el.getBoundingClientRect().bottom);
        if (d < bestD) { bestD = d; best = i; }
      });
      if (best < 0 || bestD > (e.pointerType === 'touch' ? 36 : 8)) return;     // a finger may hit anywhere in the (taller) touch strip
      this._cascade = { s: best, startY: e.clientY, base: shown.map(x => { try { return x.pane.getStretchFactor(); } catch (err) { return 0; } }), panes: shown.map(x => x.pane) };
    }

    /**
     * While a separator is dragged (runs right after LWC's own mousemove handler, before it lays out): replace LWC's two-pane
     * result by the cascade result, so every pane keeps >= minPaneHeight in every frame, the price pane included, and the space
     * is taken from the next panes in the drag direction when the neighbour is at its floor.
     */
    _enforceFloorLive(e) {
      const c = this._cascade;
      if (!c || this.maximizedId || !e) return;
      const shown = this._shown();
      if (shown.length !== c.panes.length || shown.some((x, i) => x.pane !== c.panes[i])) return;     // panes changed mid-drag
      const h = NativePaneHost.cascadeHeights(c.base, c.s, e.clientY - c.startY, this.minPaneHeight);
      shown.forEach((x, i) => { try { if (x.pane.getStretchFactor() !== h[i]) x.pane.setStretchFactor(h[i]); } catch (err) {} });
      this.stats.liveClamps = (this.stats.liveClamps || 0) + 1;
    }

    /* ---------------- registry ---------------- */

    /**
     * Register a logical pane. 'main' is the price pane (pane 0) and must be registered first.
     * opts: { order, header, defaultHeight, priceScale (options for this pane's 'right' scale), title, visible }
     */
    registerPane(id, opts = {}) {
      if (this.panes.has(id)) return this.panes.get(id);
      let saved = null;
      try { saved = parseInt(global.localStorage.getItem(STORAGE_PREFIX + id), 10); } catch (e) {}
      const st = {
        id,
        isMain: id === 'main',
        order: opts.order != null ? opts.order : (id === 'main' ? 0 : 1000 + (++this._orderSeq)),
        header: opts.header || null,
        title: opts.title || id,
        desiredH: Number.isFinite(saved) && saved > 0 ? saved : (opts.defaultHeight || 105),
        visible: opts.visible !== false,
        priceScale: opts.priceScale || null,
        series: [],                     // [{ series, priceScaleId }]
        parked: false
      };
      this.panes.set(id, st);
      if (st.header) this._decorateHeader(st);
      return st;
    }

    /** Remove a pane and every series in it (Pine indicator removed). */
    _dropPriceFloorOverride() {
      if (this._priceFloorOverride === null) return;
      this._priceFloorOverride = null;
      try { global.localStorage.removeItem(PRICE_FLOOR_KEY); } catch (e) {}
    }

    unregisterPane(id) {
      const st = this.panes.get(id);
      if (!st) return;
      for (const s of st.series) { try { this.chart.removeSeries(s.series); } catch (e) {} }
      st.series = [];
      if (st.header && st.header.parentNode) st.header.parentNode.removeChild(st.header);
      this.panes.delete(id);
      if (this.maximizedId === id) this._setMaximized(null);
      this.layoutNow();
    }

    has(id) { return this.panes.has(id); }

    /** Add a series to a logical pane (creates the native pane when it has none yet). */
    addSeries(id, definition, options = {}) {
      const st = this.panes.get(id);
      if (!st) throw new Error('NativePaneHost: unknown pane ' + id);
      if (st.isMain) {
        const s = this.chart.addSeries(definition, options, 0);
        st.series.push({ series: s, priceScaleId: s.options().priceScaleId });
        return s;
      }
      const existing = this.paneApi(id);
      let s;
      if (!st.visible || st.parked) {
        // hidden pane: create it parked on pane 0
        s = this.chart.addSeries(definition, { ...options, visible: false, priceScaleId: PARK_SCALE_PREFIX + id }, 0);
        st.series.push({ series: s, priceScaleId: options.priceScaleId || 'right' });
        st.parked = true;
        return s;
      }
      if (existing) {
        s = this.chart.addSeries(definition, options, existing.paneIndex());
      } else {
        s = this.chart.addSeries(definition, options, this.chart.panes().length);   // new pane at the end
        const target = this._targetIndex(st);
        const pane = s.getPane();
        if (pane.paneIndex() !== target) pane.moveTo(target);
        this._applyPaneScale(st);
      }
      st.series.push({ series: s, priceScaleId: s.options().priceScaleId });
      this.layoutNow();
      return s;
    }

    /** Swap one series inside an existing pane without collapsing the pane. */
    replaceSeries(id, oldSeries, definition, options = {}) {
      const st = this.panes.get(id);
      if (!st) throw new Error('NativePaneHost: unknown pane ' + id);
      const next = this.addSeries(id, definition, options);
      if (oldSeries) {
        st.series = st.series.filter(x => x.series !== oldSeries);
        try { this.chart.removeSeries(oldSeries); } catch (e) {}
      }
      this.layoutNow();
      return next;
    }

    /** Native pane API object of a logical pane, or null when it is hidden / has no series. */
    paneApi(id) {
      const st = this.panes.get(id);
      if (!st) return null;
      if (st.isMain) return this.chart.panes()[0] || null;
      if (st.parked || !st.series.length) return null;
      try { return st.series[0].series.getPane(); } catch (e) { return null; }
    }

    paneIndex(id) { const p = this.paneApi(id); return p ? p.paneIndex() : -1; }

    /** Price scale API of a pane's right scale (autoscale buttons etc.). */
    priceScale(id) { const i = this.paneIndex(id); return i < 0 ? null : this.chart.priceScale('right', i); }

    /* ---------------- visibility ---------------- */

    setVisible(id, visible) {
      const st = this.panes.get(id);
      if (!st || st.isMain) return;
      visible = !!visible;
      if (st.visible === visible && st.parked === !visible) { this._refreshHeaders(); return; }
      st.visible = visible;
      if (!visible) this._park(st); else this._unpark(st);
      if (!visible && this.maximizedId === id) this._setMaximized(null);
      this.layoutNow();
    }

    isVisible(id) { const st = this.panes.get(id); return !!(st && (st.isMain || (st.visible && !st.parked))); }

    _park(st) {
      if (st.parked) return;
      for (const s of st.series) {
        try {
          s.priceScaleId = s.series.options().priceScaleId || 'right';
          s.series.applyOptions({ visible: false, priceScaleId: PARK_SCALE_PREFIX + st.id });
          s.series.moveToPane(0);
        } catch (e) {}
      }
      st.parked = true;
    }

    _unpark(st) {
      if (!st.parked) return;
      st.parked = false;
      if (!st.series.length) return;
      const target = this._targetIndex(st);
      const first = st.series[0];
      first.series.moveToPane(this.chart.panes().length);          // new pane at the end
      const pane = first.series.getPane();
      if (pane.paneIndex() !== target) pane.moveTo(target);
      const idx = first.series.getPane().paneIndex();
      for (const s of st.series) {
        if (s !== first) s.series.moveToPane(idx);
        s.series.applyOptions({ visible: true, priceScaleId: s.priceScaleId || 'right' });
      }
      this._applyPaneScale(st);
    }

    _applyPaneScale(st) {
      if (!st.priceScale) return;
      const i = this.paneIndex(st.id);
      if (i >= 0) { try { this.chart.priceScale('right', i).applyOptions(st.priceScale); } catch (e) {} }
    }

    /** Index the pane must have = number of shown panes ordered before it (main counts). */
    _targetIndex(st) {
      let n = 0;
      for (const o of this.panes.values()) {
        if (o === st) continue;
        if (o.order < st.order && (o.isMain || (!o.parked && o.series.length))) n++;
      }
      return n;
    }

    /** Shown panes in pane-index order: [{ st, pane, index }] */
    _shown() {
      const out = [];
      for (const st of this.panes.values()) {
        const pane = this.paneApi(st.id);
        if (pane) out.push({ st, pane, index: pane.paneIndex() });
      }
      return out.sort((a, b) => a.index - b.index);
    }

    /* ---------------- maximize ---------------- */

    toggleMaximize(id) {
      if (this.maximizedId === id || id == null) this._setMaximized(null);
      else if (this.paneApi(id)) this._setMaximized(id);
      this.layoutNow();
      return this.maximizedId;
    }

    /** Move a shown sub-pane up (-1) or down (+1) among shown sub-panes. */
    movePane(id, delta) {
      const subs = this._shown().filter(x => !x.st.isMain);
      const pos = subs.findIndex(x => x.st.id === id);
      if (pos < 0) return false;
      const targetPos = pos + (delta < 0 ? -1 : 1);
      if (targetPos < 0 || targetPos >= subs.length) return false;
      const cur = subs[pos];
      const adj = subs[targetPos];
      const tmpOrder = cur.st.order;
      cur.st.order = adj.st.order;
      adj.st.order = tmpOrder;
      try { cur.pane.moveTo(adj.index); } catch (e) {}
      this.layoutNow();
      return true;
    }

    _setMaximized(id) {
      this.maximizedId = id;
      // separators cannot be dragged while one pane is maximized (the others are 2 px slivers)
      try { this.chart.applyOptions({ layout: { panes: { enableResize: !id } } }); } catch (e) {}
    }

    /* ---------------- layout ---------------- */

    /** Height available to panes = chart height - time axis - 1 px separators. */
    _available(nPanes) {
      const el = this.chart.chartElement ? this.chart.chartElement() : this.container;
      const h = (el && el.clientHeight) || this.container.clientHeight || 0;
      let axis = 0;
      try { axis = this.chart.timeScale().height(); } catch (e) {}
      return Math.max(0, h - axis - Math.max(0, nPanes - 1));
    }

    /** Compute the heights for the shown panes (pure; exported for tests via `plan()`). */
    plan() {
      const shown = this._shown();
      const total = this._available(shown.length);
      const heights = shown.map(x => x.st.isMain ? 0 : Math.max(this.minPaneHeight, x.st.desiredH));
      if (this.maximizedId) {
        return { shown, total, heights: shown.map(x => x.st.id === this.maximizedId ? total : 0), maximized: true };
      }
      const subIdx = shown.map((x, i) => x.st.isMain ? -1 : i).filter(i => i >= 0);
      const mainI = shown.findIndex(x => x.st.isMain);
      const ov = this._priceFloorOverride;
      const wantPriceMin = (ov && ov.sig === shown.map(x => x.st.id).join('|')) ? Math.min(this.minPriceHeight, ov.h) : this.minPriceHeight;
      const priceMin = Math.max(this.minPaneHeight, Math.min(wantPriceMin, total - subIdx.length * this.minPaneHeight));
      let subs = subIdx.reduce((a, i) => a + heights[i], 0);
      let deficit = subs + priceMin - total;
      if (deficit > 0) {
        // shrink indicator panes toward their floor, proportionally to how far above it they are
        const room = subIdx.reduce((a, i) => a + (heights[i] - this.minPaneHeight), 0);
        const k = room > 0 ? Math.min(1, deficit / room) : 0;
        for (const i of subIdx) heights[i] = Math.round(heights[i] - (heights[i] - this.minPaneHeight) * k);
        subs = subIdx.reduce((a, i) => a + heights[i], 0);
      }
      if (mainI >= 0) heights[mainI] = Math.max(1, total - subs);
      return { shown, total, heights, maximized: false };
    }

    requestLayout() {
      if (this._layoutRaf) return;
      this._layoutRaf = requestAnimationFrame(() => { this._layoutRaf = 0; this.layoutNow(); });
    }

    layoutNow() {
      const p = this.plan();
      if (!p.shown.length) return;
      p.shown.forEach((x, i) => {
        // stretch factor == height in px: LWC distributes `total` proportionally, so the result is exact
        const f = p.maximized ? (p.heights[i] > 0 ? 1 : 0) : Math.max(1, p.heights[i]);
        try { if (x.pane.getStretchFactor() !== f) x.pane.setStretchFactor(f); } catch (e) {}
      });
      this._lastApplied = { ids: p.shown.map(x => x.st.id), heights: p.heights.slice(), total: p.total, maximized: p.maximized };
      this._applyMaximizedRows();
      this.stats.layouts++;
      this._observePanes();
      this._refreshHeaders();
    }

    /**
     * Maximized: LWC cannot lay a pane out below 2 px (stretch factor 0 still gives a 2 px sliver + its 1 px separator, and the
     * table then overflows the chart by a few px). Hide every row of the chart table except the maximized pane's row and the
     * time axis (the last row). Not maximized: show all rows again. The pane objects, series and stretch factors are untouched,
     * so restoring brings back exactly the previous layout.
     */
    _applyMaximizedRows() {
      let table = null;
      try { table = this.chart.chartElement().querySelector('table'); } catch (e) {}
      if (!table) return;
      const rows = Array.from(table.rows);
      if (!rows.length) return;
      const keep = new Set();
      if (this.maximizedId) {
        const pane = this.paneApi(this.maximizedId);
        const el = pane && pane.getHTMLElement();
        const tr = el && el.closest ? el.closest('tr') : null;
        if (tr) { keep.add(tr); keep.add(rows[rows.length - 1]); }
      }
      rows.forEach(r => {
        const hide = keep.size > 0 && !keep.has(r);
        if (hide) { if (r.style.display !== 'none') r.style.display = 'none'; }
        else if (r.style.display === 'none') r.style.display = '';
      });
    }

    _onResize() {
      // while the user drags a separator LWC owns the heights; re-applying our layout would undo the drag.
      // The result is adopted on release (_captureDrag). Headers still follow every frame.
      if (!this._dragging) this.requestLayout();
      this._refreshHeaders();
    }

    /** After a separator drag: adopt the dragged heights (>= min), persist them, then re-apply the layout. */
    _captureDrag() {
      if (!this._lastApplied || this.maximizedId) return;
      const shown = this._shown();
      const changed = shown.some(x => {
        const i = this._lastApplied.ids.indexOf(x.st.id);
        return i < 0 || Math.abs(x.pane.getHeight() - this._lastApplied.heights[i]) > 1;
      });
      if (!changed) return;
      // Adopt the layout the user now sees for EVERY indicator pane (not only the two next to the separator):
      // panes that were shrunk to fit keep their visible height, so the next layout pass does not take space back
      // from the pane that was just dragged. Panes dragged below the floor snap to it.
      for (const x of shown) {
        if (x.st.isMain) continue;
        const h = x.pane.getHeight();
        if (h < this.minPaneHeight) this.stats.clampCorrections++;
        x.st.desiredH = Math.max(this.minPaneHeight, h);
        try { global.localStorage.setItem(STORAGE_PREFIX + x.st.id, String(x.st.desiredH)); } catch (e) {}
      }
      // The price pane keeps the height the user dragged it to, also below the usual 240 px minimum (never below the floor).
      const main = shown.find(x => x.st.isMain);
      if (main) {
        const mh = main.pane.getHeight();
        if (mh < this.minPriceHeight) {
          this._priceFloorOverride = { h: Math.max(this.minPaneHeight, Math.floor(mh)), sig: shown.map(x => x.st.id).join('|') };
          try { global.localStorage.setItem(PRICE_FLOOR_KEY, JSON.stringify(this._priceFloorOverride)); } catch (e) {}
        } else this._dropPriceFloorOverride();
      }
      this.stats.dragCaptures++;
      this.layoutNow();
    }

    /** Set (and persist) the desired height of an indicator pane. */
    setPaneHeight(id, h) {
      const st = this.panes.get(id);
      if (!st || st.isMain) return;
      st.desiredH = Math.max(this.minPaneHeight, Math.round(h));
      try { global.localStorage.setItem(STORAGE_PREFIX + id, String(st.desiredH)); } catch (e) {}
      this.layoutNow();
    }

    /** True when the panes have the heights the layout asks for (no resize / relayout still pending). */
    isSettled() {
      if (this._layoutRaf || this._headerRaf || this._dragging) return false;
      const p = this.plan();
      if (p.maximized) return true;
      return p.shown.every((x, i) => Math.abs(x.pane.getHeight() - p.heights[i]) <= 1);
    }

    /** Snapshot for tests / diagnostics. */
    info() {
      const cr = this.container.getBoundingClientRect();
      return this._shown().map(x => {
        const el = x.pane.getHTMLElement();
        const r = el ? el.getBoundingClientRect() : { top: cr.top, height: 0 };
        const hd = x.st.header;
        const hidden = !!(this.maximizedId && this.maximizedId !== x.st.id);   // its table row is display:none
        return {
          id: x.st.id, index: x.index, height: x.pane.getHeight(), top: hidden ? 0 : Math.round(r.top - cr.top), desiredH: x.st.desiredH,
          hidden, domHeight: hidden ? 0 : Math.round(r.height),
          headerTop: hd && hd.style.display !== 'none' ? parseFloat(hd.style.top) : null
        };
      });
    }

    /* ---------------- headers ---------------- */

    _decorateHeader(st) {
      const h = st.header;
      h.classList.add('native-pane-header');
      h.setAttribute('role', 'group');
      h.setAttribute('aria-label', st.title + ' pane');
      h.dataset.paneId = st.id;
      h.querySelectorAll('button').forEach(b => {
        if (!b.getAttribute('aria-label')) b.setAttribute('aria-label', (b.title || b.textContent || 'Action') + ' — ' + st.title);
        if (!b.getAttribute('type')) b.setAttribute('type', 'button');
      });
      if (this.headerLayer && st.visible && h.parentNode !== this.headerLayer) this.headerLayer.appendChild(h);
    }

    _observePanes() {
      for (const p of this.chart.panes()) {
        const el = p.getHTMLElement();
        if (el && !this._observed.has(el)) { this._observed.add(el); this.ro.observe(el); }
      }
      // forget elements LWC dropped
      for (const el of this._observed) if (!el.isConnected) { this.ro.unobserve(el); this._observed.delete(el); }
    }

    /** One visible grip (pill) on every separator between two shown panes; CSS shows them in touch mode only. They never take pointer events. */
    _layoutGrips(cr) {
      const layer = this.headerLayer;
      if (!layer) return;
      const shown = this.maximizedId ? [] : this._shown();
      const n = Math.max(0, shown.length - 1);
      this._grips = this._grips || [];
      while (this._grips.length < n) {
        const g = layer.ownerDocument.createElement('div');
        g.className = 'native-pane-grip'; g.setAttribute('aria-hidden', 'true');
        layer.appendChild(g); this._grips.push(g);
      }
      this._grips.forEach((g, i) => {
        const el = i < n && shown[i].pane.getHTMLElement();
        if (!el) { g.style.display = 'none'; return; }
        const r = el.getBoundingClientRect();
        let scaleW = 0; try { scaleW = this.chart.priceScale('right', shown[i].pane.paneIndex()).width(); } catch (e) {}
        g.style.display = '';
        g.style.top = Math.round(r.bottom - cr.top) + 'px';
        g.style.left = Math.round((r.width - scaleW) / 2) + 'px';
      });
    }

    _refreshHeaders() {
      if (this._headerRaf) return;
      this._headerRaf = requestAnimationFrame(() => { this._headerRaf = 0; this.layoutHeadersNow(); });
    }

    layoutHeadersNow() {
      const cr = this.container.getBoundingClientRect();
      let priceH = 0, notReady = false;
      for (const st of this.panes.values()) {
        const pane = this.paneApi(st.id);
        if (st.isMain && pane) priceH = pane.getHeight();
        if (!st.header || st.isMain) continue;
        const hide = !pane || (this.maximizedId && this.maximizedId !== st.id);
        if (hide) { st.header.style.display = 'none'; continue; }
        const el = pane.getHTMLElement();
        // a pane created in this frame has no element until LWC renders it: try again next frame
        if (!el) { notReady = true; continue; }
        const r = el.getBoundingClientRect();
        let scaleW = 0;
        try { scaleW = this.chart.priceScale('right', pane.paneIndex()).width(); } catch (e) {}
        if (this.headerLayer && st.header.parentNode !== this.headerLayer) this.headerLayer.appendChild(st.header);
        st.header.style.display = 'flex';
        st.header.style.top = Math.round(r.top - cr.top) + 'px';
        st.header.style.width = Math.max(120, Math.round(r.width - scaleW)) + 'px';
      }
      this._layoutGrips(cr);
      if (this.onLayout) {
        try { this.onLayout({ pricePaneHeight: priceH, maximizedId: this.maximizedId }); } catch (e) {}
      }
      if (notReady) { this._observePanes(); this._refreshHeaders(); }
    }
  }

  global.NativePaneHost = NativePaneHost;
})(typeof window !== 'undefined' ? window : globalThis);
