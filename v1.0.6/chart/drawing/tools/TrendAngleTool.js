/**
 * ClassiQa Chart — Trend Angle Tool
 * Line with angle arc and degree readout.
 */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../ToolRegistry'), require('../DrawingView'));
  } else {
    factory(root.ToolRegistry, root.DrawingView);
  }
})(typeof self !== 'undefined' ? self : this, function(ToolRegistry, DrawingView) {
  'use strict';

  const tool = {
    id: 'trend_angle',
    category: 'lines',
    label: 'Trend Angle',
    icon: '<svg viewBox="0 0 24 24"><path d="M4 18h16M4 18l14-10" stroke="currentColor" stroke-width="2" fill="none"/><path d="M10 18a6 6 0 0 0-1-3" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>',
    anchorsCount: 2,
    createMode: 'clicks',
    shortcut: '',
    defaultStyle: {
      color: '#12D6E8',
      lineWidth: 2,
      lineStyle: 'solid'
    },
    settingsSchema: [
      { key: 'color', type: 'color', label: 'Color', tab: 'style' },
      { key: 'lineWidth', type: 'number', label: 'Line Width', min: 1, max: 6, tab: 'style' }
    ],

    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || drawing.anchors.length < 2) return;
      const p1 = view.toScreen(drawing.anchors[0]);
      const p2 = view.toScreen(drawing.anchors[1]);
      if (!p1 || !p2) return;

      const style = Object.assign({}, tool.defaultStyle, drawing.style);
      const strokeColor = style.color || '#12D6E8';
      const lineWidth = Number(style.lineWidth) || 2;

      ctx.save();

      // 1. Base horizontal reference line
      ctx.beginPath();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = 'rgba(138, 165, 186, 0.5)';
      ctx.lineWidth = 1;
      const refLen = Math.max(60, Math.abs(p2.x - p1.x));
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p1.x + (p2.x >= p1.x ? refLen : -refLen), p1.y);
      ctx.stroke();

      // 2. Trend line
      ctx.beginPath();
      ctx.setLineDash([]);
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = isSelected ? lineWidth + 1 : lineWidth;
      if (isSelected) {
        ctx.shadowColor = strokeColor;
        ctx.shadowBlur = 6;
      }
      ctx.stroke();

      // 3. Angle arc
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const angleRad = Math.atan2(dy, dx);
      const angleDeg = (-angleRad * 180 / Math.PI).toFixed(1);

      const arcRadius = 32;
      ctx.beginPath();
      ctx.setLineDash([]);
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 1.5;
      const startAngle = p2.x >= p1.x ? 0 : Math.PI;
      ctx.arc(p1.x, p1.y, arcRadius, startAngle, angleRad, dy < 0);
      ctx.stroke();

      // 4. Degree text badge
      const midAngle = (startAngle + angleRad) / 2;
      const textX = p1.x + (arcRadius + 16) * Math.cos(midAngle);
      const textY = p1.y + (arcRadius + 16) * Math.sin(midAngle);

      ctx.shadowBlur = 0;
      ctx.font = 'bold 11px sans-serif';
      ctx.fillStyle = strokeColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${angleDeg}°`, textX, textY);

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
