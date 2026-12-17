/**
 * ClassiQa Chart — Info Line Tool
 * Displays price delta, %, bar count, time duration, and angle.
 */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../ToolRegistry'), require('../DrawingView'));
  } else {
    factory(root.ToolRegistry, root.DrawingView);
  }
})(typeof self !== 'undefined' ? self : this, function(ToolRegistry, DrawingView) {
  'use strict';

  function formatDuration(seconds) {
    const s = Math.abs(seconds);
    const days = Math.floor(s / 86400);
    const hours = Math.floor((s % 86400) / 3600);
    const mins = Math.floor((s % 3600) / 60);
    if (days > 0) return `${days}d ${hours}h`;
    if (hours > 0) return `${hours}h ${mins}m`;
    return `${mins}m`;
  }

  const tool = {
    id: 'info_line',
    category: 'lines',
    label: 'Info Line',
    icon: '<svg viewBox="0 0 24 24"><path d="M4 18l16-12" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="4" cy="18" r="2.5" fill="currentColor"/><circle cx="20" cy="6" r="2.5" fill="currentColor"/><circle cx="12" cy="12" r="3" fill="var(--cyan,#12D6E8)"/></svg>',
    anchorsCount: 2,
    createMode: 'clicks',
    shortcut: '',
    defaultStyle: {
      color: '#12D6E8',
      lineWidth: 2,
      lineStyle: 'solid',
      showPriceChange: true,
      showPercent: true,
      showBars: true,
      showTime: true,
      showAngle: true
    },
    settingsSchema: [
      { key: 'color', type: 'color', label: 'Color', tab: 'style' },
      { key: 'lineWidth', type: 'number', label: 'Line Width', min: 1, max: 6, tab: 'style' },
      { key: 'showPriceChange', type: 'boolean', label: 'Show Price Change', tab: 'style' },
      { key: 'showPercent', type: 'boolean', label: 'Show Percent', tab: 'style' },
      { key: 'showBars', type: 'boolean', label: 'Show Bars', tab: 'style' },
      { key: 'showTime', type: 'boolean', label: 'Show Time', tab: 'style' },
      { key: 'showAngle', type: 'boolean', label: 'Show Angle', tab: 'style' }
    ],

    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || drawing.anchors.length < 2) return;
      const a1 = drawing.anchors[0];
      const a2 = drawing.anchors[1];
      const p1 = view.toScreen(a1);
      const p2 = view.toScreen(a2);
      if (!p1 || !p2) return;

      const style = Object.assign({}, tool.defaultStyle, drawing.style);
      const strokeColor = style.color || '#12D6E8';
      const lineWidth = Number(style.lineWidth) || 2;

      ctx.save();

      // 1. Line
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = isSelected ? lineWidth + 1 : lineWidth;
      if (isSelected) {
        ctx.shadowColor = strokeColor;
        ctx.shadowBlur = 6;
      }
      ctx.stroke();

      // 2. Info Badge Calculations
      const dPrice = a2.price - a1.price;
      const pct = a1.price !== 0 ? (dPrice / a1.price) * 100 : 0;
      const dTime = a2.time - a1.time;

      // Estimate bar count from time and candles
      const candles = view.getCandles();
      let barCount = 0;
      if (candles && candles.length > 1) {
        const dt = (candles[candles.length - 1].time - candles[0].time) / (candles.length - 1);
        barCount = Math.round(dTime / (dt || 60));
      }

      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const angleDeg = (-Math.atan2(dy, dx) * 180 / Math.PI).toFixed(1);

      const parts = [];
      if (style.showPriceChange) {
        parts.push((dPrice >= 0 ? '+' : '') + dPrice.toFixed(2));
      }
      if (style.showPercent) {
        parts.push((pct >= 0 ? '+' : '') + pct.toFixed(2) + '%');
      }
      if (style.showBars) {
        parts.push(`${Math.abs(barCount)} bars`);
      }
      if (style.showTime) {
        parts.push(formatDuration(dTime));
      }
      if (style.showAngle) {
        parts.push(`${angleDeg}°`);
      }

      if (parts.length > 0) {
        const text = parts.join(' · ');
        ctx.font = '600 11px sans-serif';
        const textWidth = ctx.measureText(text).width;
        const midX = (p1.x + p2.x) / 2;
        const midY = (p1.y + p2.y) / 2 - 16;

        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(6, 19, 33, 0.9)';
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 1;

        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(midX - textWidth / 2 - 8, midY - 10, textWidth + 16, 20, 4)
                      : ctx.rect(midX - textWidth / 2 - 8, midY - 10, textWidth + 16, 20);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = dPrice >= 0 ? '#08D7B0' : '#FF5268';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, midX, midY);
      }

      ctx.restore();
    },

    hitTest(drawing, pt, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return false;
      const p1 = view.toScreen(drawing.anchors[0]);
      const p2 = view.toScreen(drawing.anchors[1]);
      if (!p1 || !p2) return false;
      return DrawingView.distToSegment(pt, p1, p2) <= 8;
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
