/**
 * ClassiQa Script — Lightweight Charts v5 Canvas Primitives
 * Renders zone fills (`band()` / `fill()`) and background columns (`bg()` / `bgcolor()`)
 * inside the target series' own pane (price pane for overlays, sub-pane for oscillators).
 */
(function (root) {
  'use strict';

  class BasePrimitive {
    constructor() {
      this._chart = null;
      this._series = null;
      this._request = null;
      this._visible = true;
      this._view = null;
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
      return this._visible && this._view ? [this._view] : [];
    }
    setVisible(v) {
      const nv = !!v;
      if (nv !== this._visible) {
        this._visible = nv;
        this.redraw();
      }
    }
    isVisible() { return this._visible; }
    redraw() {
      if (this._request) {
        try { this._request(); } catch (_) {}
      }
    }
    _makeView(drawFn) {
      const self = this;
      this._view = {
        zOrder: () => 'bottom',
        renderer: () => ({
          draw: target => {
            if (self._chart && self._series) {
              target.useMediaCoordinateSpace(scope => drawFn.call(self, scope.context, scope.mediaSize));
            }
          }
        })
      };
    }
  }

  class FillPrimitive extends BasePrimitive {
    constructor() {
      super();
      this.pairs = [];
      this._makeView(this._draw);
    }
    setPairs(pairs) {
      this.pairs = pairs || [];
      this.redraw();
    }
    _draw(ctx, size) {
      const ts = this._chart.timeScale();
      const s = this._series;
      const P = this.pairs;
      if (P.length < 2) return;
      const X = new Array(P.length);
      const YA = new Array(P.length);
      const YB = new Array(P.length);
      for (let i = 0; i < P.length; i++) {
        const x = ts.timeToCoordinate(P[i].time);
        X[i] = x;
        YA[i] = (x === null || P[i].a === null || P[i].a === undefined || !Number.isFinite(P[i].a)) ? null : s.priceToCoordinate(P[i].a);
        YB[i] = (x === null || P[i].b === null || P[i].b === undefined || !Number.isFinite(P[i].b)) ? null : s.priceToCoordinate(P[i].b);
      }
      let i = 1;
      while (i < P.length) {
        const ok = k => X[k] !== null && YA[k] !== null && YB[k] !== null;
        if (!(ok(i - 1) && ok(i)) || !P[i].color) { i++; continue; }
        const color = P[i].color;
        let j = i;
        while (j + 1 < P.length && ok(j + 1) && P[j + 1].color === color) j++;
        if (!(X[j] < -50 || X[i - 1] > size.width + 50)) {
          ctx.beginPath();
          ctx.moveTo(X[i - 1], YA[i - 1]);
          for (let k = i; k <= j; k++) ctx.lineTo(X[k], YA[k]);
          for (let k = j; k >= i - 1; k--) ctx.lineTo(X[k], YB[k]);
          ctx.closePath();
          ctx.fillStyle = color;
          ctx.fill();
        }
        i = j + 1;
      }
    }
  }

  class BgPrimitive extends BasePrimitive {
    constructor(getSpacing) {
      super();
      this.items = [];
      this.getSpacing = getSpacing;
      this._makeView(this._draw);
    }
    setItems(items) {
      this.items = items || [];
      this.redraw();
    }
    _draw(ctx, size) {
      const ts = this._chart.timeScale();
      const items = this.items;
      if (!items.length) return;
      const spacing = Math.max(1, (this.getSpacing ? this.getSpacing() : 6) || 6);
      const half = spacing * 0.5;
      let i = 0;
      while (i < items.length) {
        const it = items[i];
        if (!it || !it.color) { i++; continue; }
        const x0 = ts.timeToCoordinate(it.time);
        if (x0 === null) { i++; continue; }
        const col = it.color;
        let j = i;
        let x1 = x0;
        while (j + 1 < items.length && items[j + 1] && items[j + 1].color === col) {
          const nx = ts.timeToCoordinate(items[j + 1].time);
          if (nx === null) break;
          x1 = nx;
          j++;
        }
        const left = x0 - half;
        const width = Math.max(1, (x1 + half) - left);
        if (!(left + width < -20 || left > size.width + 20)) {
          ctx.fillStyle = col;
          ctx.fillRect(left, 0, width, size.height);
        }
        i = j + 1;
      }
    }
  }

  const Primitives = { FillPrimitive, BgPrimitive };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Primitives;
  }
  root.ClassiQaScript = root.ClassiQaScript || {};
  root.ClassiQaScript.Primitives = Primitives;
})(typeof window !== 'undefined' ? window : globalThis);
