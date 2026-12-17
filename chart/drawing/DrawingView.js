/**
 * ClassiQa Chart — DrawingView
 * Coordinates conversion, geometry math, magnet mode, and frustum culling.
 * Works in browser (window.DrawingView) and Node.js (module.exports).
 */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.DrawingView = factory();
  }
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';

  class DrawingView {
    constructor(options = {}) {
      this.chart = options.chart || (typeof window !== 'undefined' ? window.priceChart : null);
      this.series = options.series || (typeof window !== 'undefined' ? window.candleSeries : null);
      this.getCandles = options.getCandles || (() => (typeof window !== 'undefined' ? window.candles : []));
      this.getInterval = options.getInterval || (() => {
        if (typeof window !== 'undefined') {
          if (window.interval) return window.interval;
          const activeBtn = document.querySelector('.tf-btn.active') || document.querySelector('.tf-btn[aria-pressed="true"]');
          if (activeBtn && activeBtn.dataset && activeBtn.dataset.tf) return activeBtn.dataset.tf;
        }
        return '3m';
      });
      this.getTheme = options.getTheme || (() => (typeof window !== 'undefined' && document.body.classList.contains('theme-light') ? 'day' : 'night'));
      this.getBounds = options.getBounds || (() => ({ width: 800, height: 500 }));
    }

    timeToX(time) {
      if (time == null) return null;
      if (this.chart && this.chart.timeScale) {
        const ts = this.chart.timeScale();
        const coord = ts.timeToCoordinate(time);
        if (coord !== null) return coord;
      }

      // Interpolation / extrapolation fallback
      const candles = this.getCandles();
      if (!candles || !candles.length) return null;

      let low = 0, high = candles.length - 1;
      const ts = this.chart ? this.chart.timeScale() : null;
      if (!ts) return null;

      if (time <= candles[0].time) {
        const x0 = ts.timeToCoordinate(candles[0].time);
        if (x0 === null) return null;
        if (candles.length > 1) {
          const x1 = ts.timeToCoordinate(candles[1].time);
          if (x1 !== null) {
            const dt = candles[1].time - candles[0].time;
            const dx = x1 - x0;
            return x0 + ((time - candles[0].time) / (dt || 1)) * dx;
          }
        }
        return x0;
      }

      if (time >= candles[high].time) {
        const xLast = ts.timeToCoordinate(candles[high].time);
        if (xLast === null) return null;
        if (high > 0) {
          const xPrev = ts.timeToCoordinate(candles[high - 1].time);
          if (xPrev !== null) {
            const dt = candles[high].time - candles[high - 1].time;
            const dx = xLast - xPrev;
            return xLast + ((time - candles[high].time) / (dt || 1)) * dx;
          }
        }
        return xLast;
      }

      while (low <= high) {
        const mid = (low + high) >> 1;
        if (candles[mid].time === time) {
          return ts.timeToCoordinate(candles[mid].time);
        }
        if (candles[mid].time < time) low = mid + 1;
        else high = mid - 1;
      }

      const tPrev = candles[high].time;
      const tNext = candles[low].time;
      const xPrev = ts.timeToCoordinate(tPrev);
      const xNext = ts.timeToCoordinate(tNext);
      if (xPrev !== null && xNext !== null) {
        const frac = (time - tPrev) / (tNext - tPrev);
        return xPrev + frac * (xNext - xPrev);
      }
      return xPrev !== null ? xPrev : xNext;
    }

    priceToY(price) {
      if (price == null || !this.series) return null;
      return this.series.priceToCoordinate(price);
    }

    xToTime(x) {
      if (x == null) return null;
      const candles = this.getCandles();
      const ts = this.chart && this.chart.timeScale ? this.chart.timeScale() : null;
      if (ts && typeof ts.coordinateToLogical === 'function' && candles && candles.length >= 2) {
        const logical = ts.coordinateToLogical(x);
        if (logical !== null && isFinite(logical)) {
          const lastIdx = candles.length - 1;
          const step = Math.max(1, candles[lastIdx].time - candles[lastIdx - 1].time);
          if (logical <= 0) return Math.round(candles[0].time + logical * step);
          if (logical >= lastIdx) return Math.round(candles[lastIdx].time + (logical - lastIdx) * step);
          const lo = Math.floor(logical);
          const hi = Math.min(lastIdx, lo + 1);
          const frac = logical - lo;
          return Math.round(candles[lo].time + frac * (candles[hi].time - candles[lo].time));
        }
      }
      if (ts && typeof ts.coordinateToTime === 'function') {
        const t = ts.coordinateToTime(x);
        if (t !== null && typeof t === 'number') return t;
      }

      if (!candles || !candles.length) return null;
      if (!ts) return candles[0].time;

      let bestTime = candles[0].time;
      let bestDist = Infinity;
      for (let i = 0; i < candles.length; i++) {
        const cx = ts.timeToCoordinate(candles[i].time);
        if (cx !== null) {
          const dist = Math.abs(cx - x);
          if (dist < bestDist) {
            bestDist = dist;
            bestTime = candles[i].time;
          }
        }
      }
      return bestTime;
    }

    yToPrice(y) {
      if (y == null || !this.series) return null;
      return this.series.coordinateToPrice(y);
    }

    toScreen(anchor) {
      if (!anchor) return null;
      const x = this.timeToX(anchor.time);
      const y = this.priceToY(anchor.price);
      if (x === null || y === null) return null;
      return { x, y };
    }

    toChart(point) {
      if (!point) return null;
      const time = this.xToTime(point.x);
      const price = this.yToPrice(point.y);
      if (time === null || price === null) return null;
      return { time, price };
    }

    // Magnet mode: snap to OHLC of nearest bar
    snap(x, y, magnetMode = 'none') {
      const defaultPt = {
        x,
        y,
        time: this.xToTime(x),
        price: this.yToPrice(y),
        snapped: false
      };

      if (!magnetMode || magnetMode === 'none') {
        return defaultPt;
      }

      const candles = this.getCandles();
      if (!candles || !candles.length) return defaultPt;

      const cursorTime = defaultPt.time;
      const cursorPrice = defaultPt.price;
      if (cursorTime == null || cursorPrice == null) return defaultPt;

      // Binary search to find nearest candle
      let low = 0, high = candles.length - 1;
      while (low <= high) {
        const mid = (low + high) >> 1;
        if (candles[mid].time === cursorTime) {
          low = mid;
          break;
        }
        if (candles[mid].time < cursorTime) low = mid + 1;
        else high = mid - 1;
      }

      let nearestIdx = Math.max(0, Math.min(candles.length - 1, low));
      if (high >= 0 && high < candles.length) {
        if (Math.abs(candles[high].time - cursorTime) < Math.abs(candles[nearestIdx].time - cursorTime)) {
          nearestIdx = high;
        }
      }

      const candle = candles[nearestIdx];
      if (!candle) return defaultPt;

      const ohlc = [
        { key: 'open', price: candle.open },
        { key: 'high', price: candle.high },
        { key: 'low', price: candle.low },
        { key: 'close', price: candle.close }
      ];

      // Find closest price among OHLC
      let closest = ohlc[0];
      let minDist = Math.abs(closest.price - cursorPrice);
      for (let i = 1; i < ohlc.length; i++) {
        const d = Math.abs(ohlc[i].price - cursorPrice);
        if (d < minDist) {
          minDist = d;
          closest = ohlc[i];
        }
      }

      const snapX = this.timeToX(candle.time);
      const snapY = this.priceToY(closest.price);
      if (snapX === null || snapY === null) return defaultPt;

      if (magnetMode === 'weak') {
        // Weak magnet: only snap if within 25 screen pixels
        const pixelDist = Math.hypot(snapX - x, snapY - y);
        if (pixelDist > 25) {
          return defaultPt;
        }
      }

      return {
        x: snapX,
        y: snapY,
        time: candle.time,
        price: closest.price,
        snapped: true,
        source: closest.key
      };
    }

    // Geometry Helpers
    static dist(p1, p2) {
      return Math.hypot(p2.x - p1.x, p2.y - p1.y);
    }

    static distToSegment(p, a, b) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const lenSq = dx * dx + dy * dy;
      if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
      const projX = a.x + t * dx;
      const projY = a.y + t * dy;
      return Math.hypot(p.x - projX, p.y - projY);
    }

    static distToRay(p, a, b) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const lenSq = dx * dx + dy * dy;
      if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
      const t = Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq);
      const projX = a.x + t * dx;
      const projY = a.y + t * dy;
      return Math.hypot(p.x - projX, p.y - projY);
    }

    static distToLine(p, a, b) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const lenSq = dx * dx + dy * dy;
      if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
      const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
      const projX = a.x + t * dx;
      const projY = a.y + t * dy;
      return Math.hypot(p.x - projX, p.y - projY);
    }

    // Shift key angle snapping (15 degree steps)
    static snapAngle(startPt, curPt, stepDeg = 15) {
      const dx = curPt.x - startPt.x;
      const dy = curPt.y - startPt.y;
      const r = Math.hypot(dx, dy);
      if (r === 0) return { ...curPt };

      let angle = Math.atan2(dy, dx); // radians [-pi, pi]
      const stepRad = (stepDeg * Math.PI) / 180;
      const snappedAngle = Math.round(angle / stepRad) * stepRad;

      return {
        x: startPt.x + r * Math.cos(snappedAngle),
        y: startPt.y + r * Math.sin(snappedAngle)
      };
    }

    // Constrain to axis (Horizontal or Vertical)
    static constrainAxis(startPt, curPt) {
      const dx = Math.abs(curPt.x - startPt.x);
      const dy = Math.abs(curPt.y - startPt.y);
      if (dx >= dy) {
        return { x: curPt.x, y: startPt.y };
      } else {
        return { x: startPt.x, y: curPt.y };
      }
    }

    // Frustum culling / visible range check
    isDrawingVisible(drawing) {
      if (!drawing || !drawing.visible) return false;
      if (!this.isIntervalVisible(drawing, this.getInterval())) return false;

      // Infinite lines (horizontal/vertical) are always visible if their coordinate is in range
      if (drawing.toolId === 'horizontal_line') {
        const y = this.priceToY(drawing.anchors[0]?.price);
        return y !== null && y >= -50 && y <= this.getBounds().height + 50;
      }
      if (drawing.toolId === 'vertical_line') {
        const x = this.timeToX(drawing.anchors[0]?.time);
        return x !== null && x >= -50 && x <= this.getBounds().width + 50;
      }

      if (!drawing.anchors || !drawing.anchors.length) return false;

      // Check time bounding box
      let minTime = Infinity, maxTime = -Infinity;
      for (let i = 0; i < drawing.anchors.length; i++) {
        const t = drawing.anchors[i].time;
        if (t < minTime) minTime = t;
        if (t > maxTime) maxTime = t;
      }

      const candles = this.getCandles();
      if (!candles || !candles.length) return true;

      const chartStartTime = candles[0].time;
      const chartEndTime = candles[candles.length - 1].time;
      const margin = (chartEndTime - chartStartTime) * 0.5;

      if (maxTime < chartStartTime - margin || minTime > chartEndTime + margin) {
        return false;
      }

      return true;
    }

    parseInterval(str) {
      if (!str) return null;
      const raw = String(str).trim();
      if (/^t(ick)?s?$/i.test(raw) || /^\d+t$/i.test(raw)) return { category: 'ticks', value: 1 };
      const match = raw.match(/^(\d+)([a-zA-Z]+)$/);
      if (!match) return null;
      const val = parseInt(match[1], 10);
      const unit = match[2];
      if (unit === 's') return { category: 'seconds', value: val };
      if (unit === 'm') return { category: 'minutes', value: val };
      if (unit === 'h') return { category: 'hours', value: val };
      if (unit.toLowerCase() === 'd') return { category: 'days', value: val };
      if (unit.toLowerCase() === 'w') return { category: 'weeks', value: val };
      if (unit === 'M') return { category: 'months', value: val };
      return null;
    }

    isIntervalVisible(d, currentInterval) {
      if (!d || !currentInterval) return true;
      const vis = d.visibility;
      if (!vis) return true;
      const parsed = this.parseInterval(currentInterval);
      if (!parsed) return true;

      const { category, value } = parsed;
      if (category === 'ticks') {
        if (vis.ticks && vis.ticks.enabled === false) return false;
        return true;
      }
      if (category === 'seconds') {
        if (vis.seconds && !vis.seconds.enabled) return false;
        return value >= (vis.seconds?.min ?? 1) && value <= (vis.seconds?.max ?? 59);
      }
      if (category === 'minutes') {
        if (vis.minutes && !vis.minutes.enabled) return false;
        return value >= (vis.minutes?.min ?? 1) && value <= (vis.minutes?.max ?? 59);
      }
      if (category === 'hours') {
        if (vis.hours && !vis.hours.enabled) return false;
        return value >= (vis.hours?.min ?? 1) && value <= (vis.hours?.max ?? 24);
      }
      if (category === 'days') {
        if (vis.days && !vis.days.enabled) return false;
        return value >= (vis.days?.min ?? 1) && value <= (vis.days?.max ?? 366);
      }
      if (category === 'weeks') {
        if (vis.weeks && !vis.weeks.enabled) return false;
        return value >= (vis.weeks?.min ?? 1) && value <= (vis.weeks?.max ?? 52);
      }
      if (category === 'months') {
        if (vis.months && !vis.months.enabled) return false;
        return value >= (vis.months?.min ?? 1) && value <= (vis.months?.max ?? 12);
      }
      return true;
    }
  }

  return DrawingView;
});
