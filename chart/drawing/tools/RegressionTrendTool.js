/**
 * ClassiQa Chart — Regression Trend Tool
 * Computes linear regression over candles in selected range with +/- N std dev bands.
 */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../ToolRegistry'), require('../DrawingView'));
  } else {
    factory(root.ToolRegistry, root.DrawingView);
  }
})(typeof self !== 'undefined' ? self : this, function(ToolRegistry, DrawingView) {
  'use strict';

  function computeLinearRegression(candles, startTime, endTime, mult = 2.0) {
    if (!candles || candles.length < 2) return null;

    const minT = Math.min(startTime, endTime);
    const maxT = Math.max(startTime, endTime);

    const rangeCandles = candles.filter(c => c.time >= minT && c.time <= maxT);
    const n = rangeCandles.length;
    if (n < 2) return null;

    let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
    for (let i = 0; i < n; i++) {
      const x = i;
      const y = rangeCandles[i].close;
      sumX += x;
      sumY += y;
      sumXY += x * y;
      sumXX += x * x;
    }

    const denom = n * sumXX - sumX * sumX;
    if (denom === 0) return null;

    const slope = (n * sumXY - sumX * sumY) / denom;
    const intercept = (sumY - slope * sumX) / n;

    // Standard deviation of residuals
    let sumResSq = 0;
    for (let i = 0; i < n; i++) {
      const pred = slope * i + intercept;
      const res = rangeCandles[i].close - pred;
      sumResSq += res * res;
    }
    const stdDev = Math.sqrt(sumResSq / n);

    const firstCandle = rangeCandles[0];
    const lastCandle = rangeCandles[n - 1];

    const yStart = intercept;
    const yEnd = slope * (n - 1) + intercept;
    const offset = mult * stdDev;

    return {
      t1: firstCandle.time,
      t2: lastCandle.time,
      mid1: yStart,
      mid2: yEnd,
      up1: yStart + offset,
      up2: yEnd + offset,
      low1: yStart - offset,
      low2: yEnd - offset
    };
  }

  const tool = {
    id: 'regression_trend',
    category: 'lines',
    label: 'Regression Trend',
    icon: '<svg viewBox="0 0 24 24"><path d="M3 19l18-12M3 14l18-12M3 24l18-12" stroke="currentColor" stroke-width="1.5" fill="none"/><circle cx="5" cy="18" r="2" fill="currentColor"/><circle cx="19" cy="8" r="2" fill="currentColor"/></svg>',
    anchorsCount: 2,
    createMode: 'clicks',
    shortcut: '',
    defaultStyle: {
      color: '#12D6E8',
      fillColor: 'rgba(18, 214, 232, 0.08)',
      lineWidth: 2,
      mult: 2.0
    },
    settingsSchema: [
      { key: 'color', type: 'color', label: 'Color', tab: 'style' },
      { key: 'fillColor', type: 'color', label: 'Fill Color', tab: 'style' },
      { key: 'lineWidth', type: 'number', label: 'Line Width', min: 1, max: 6, tab: 'style' },
      { key: 'mult', type: 'number', label: 'Standard Deviation Multiplier', min: 0.5, max: 5.0, step: 0.5, tab: 'style' }
    ],

    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || drawing.anchors.length < 2) return;
      const a1 = drawing.anchors[0];
      const a2 = drawing.anchors[1];

      const candles = view.getCandles();
      const style = Object.assign({}, tool.defaultStyle, drawing.style);
      const mult = Number(style.mult) || 2.0;

      const reg = computeLinearRegression(candles, a1.time, a2.time, mult);
      if (!reg) return;

      const pMid1 = { x: view.timeToX(reg.t1), y: view.priceToY(reg.mid1) };
      const pMid2 = { x: view.timeToX(reg.t2), y: view.priceToY(reg.mid2) };
      const pUp1 = { x: view.timeToX(reg.t1), y: view.priceToY(reg.up1) };
      const pUp2 = { x: view.timeToX(reg.t2), y: view.priceToY(reg.up2) };
      const pLow1 = { x: view.timeToX(reg.t1), y: view.priceToY(reg.low1) };
      const pLow2 = { x: view.timeToX(reg.t2), y: view.priceToY(reg.low2) };

      if (!pMid1.x || !pMid1.y || !pMid2.x || !pMid2.y) return;

      const strokeColor = style.color || '#12D6E8';
      const lineWidth = Number(style.lineWidth) || 2;
      const fillColor = style.fillColor || 'rgba(18, 214, 232, 0.08)';

      ctx.save();

      // 1. Shaded Fill between Bands
      ctx.beginPath();
      ctx.moveTo(pUp1.x, pUp1.y);
      ctx.lineTo(pUp2.x, pUp2.y);
      ctx.lineTo(pLow2.x, pLow2.y);
      ctx.lineTo(pLow1.x, pLow1.y);
      ctx.closePath();
      ctx.fillStyle = fillColor;
      ctx.fill();

      // 2. Upper and Lower Bands
      ctx.beginPath();
      ctx.moveTo(pUp1.x, pUp1.y);
      ctx.lineTo(pUp2.x, pUp2.y);
      ctx.moveTo(pLow1.x, pLow1.y);
      ctx.lineTo(pLow2.x, pLow2.y);
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = isSelected ? lineWidth + 1 : lineWidth;
      if (isSelected) {
        ctx.shadowColor = strokeColor;
        ctx.shadowBlur = 6;
      }
      ctx.stroke();

      // 3. Center Linear Regression Line (dashed)
      ctx.beginPath();
      ctx.setLineDash([4, 4]);
      ctx.moveTo(pMid1.x, pMid1.y);
      ctx.lineTo(pMid2.x, pMid2.y);
      ctx.stroke();

      ctx.restore();
    },

    hitTest(drawing, pt, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return false;
      const p1 = view.toScreen(drawing.anchors[0]);
      const p2 = view.toScreen(drawing.anchors[1]);
      if (!p1 || !p2) return false;
      return DrawingView.distToSegment(pt, p1, p2) <= 12;
    },

    getHandles(drawing, view) {
      if (!drawing.anchors) return [];
      return drawing.anchors.map((a, i) => {
        const pt = view.toScreen(a);
        return pt ? { x: pt.x, y: pt.y, index: i } : null;
      }).filter(Boolean);
    }
  };

  if (ToolRegistry) {
    ToolRegistry.register(tool);
  }
  return tool;
});
