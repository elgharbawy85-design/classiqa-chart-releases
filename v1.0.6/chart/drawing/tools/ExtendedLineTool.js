/**
 * ClassiQa Chart — Extended Line Tool
 * Infinite line extending in both directions.
 */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../ToolRegistry'), require('../DrawingView'));
  } else {
    factory(root.ToolRegistry, root.DrawingView);
  }
})(typeof self !== 'undefined' ? self : this, function(ToolRegistry, DrawingView) {
  'use strict';

  function applyDash(ctx, style) {
    if (style === 'dashed') ctx.setLineDash([6, 4]);
    else if (style === 'dotted') ctx.setLineDash([2, 3]);
    else ctx.setLineDash([]);
  }

  const tool = {
    id: 'extended_line',
    category: 'lines',
    label: 'Extended Line',
    icon: '<svg viewBox="0 0 24 24"><path d="M2 19l20-14" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="7" cy="15.5" r="2.5" fill="currentColor"/><circle cx="17" cy="8.5" r="2.5" fill="currentColor"/></svg>',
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
      { key: 'lineWidth', type: 'number', label: 'Line Width', min: 1, max: 6, tab: 'style' },
      { key: 'lineStyle', type: 'select', label: 'Line Style', options: ['solid', 'dashed', 'dotted'], tab: 'style' }
    ],

    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || drawing.anchors.length < 2) return;
      const p1 = view.toScreen(drawing.anchors[0]);
      const p2 = view.toScreen(drawing.anchors[1]);
      if (!p1 || !p2) return;

      const style = Object.assign({}, tool.defaultStyle, drawing.style);
      const strokeColor = style.color || '#12D6E8';
      const lineWidth = Number(style.lineWidth) || 2;
      const bounds = view.getBounds();

      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;

      let startX = p1.x;
      let startY = p1.y;
      let endX = p2.x;
      let endY = p2.y;

      if (dx !== 0 || dy !== 0) {
        const factor = Math.max(bounds.width, bounds.height) * 2 / Math.hypot(dx, dy);
        startX = p1.x - dx * factor;
        startY = p1.y - dy * factor;
        endX = p1.x + dx * factor;
        endY = p1.y + dy * factor;
      }

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = isSelected ? lineWidth + 1 : lineWidth;
      ctx.lineCap = 'round';
      applyDash(ctx, style.lineStyle);

      if (isSelected) {
        ctx.shadowColor = strokeColor;
        ctx.shadowBlur = 6;
      }
      ctx.stroke();
      ctx.restore();
    },

    hitTest(drawing, pt, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return false;
      const p1 = view.toScreen(drawing.anchors[0]);
      const p2 = view.toScreen(drawing.anchors[1]);
      if (!p1 || !p2) return false;
      return DrawingView.distToLine(pt, p1, p2) <= 8;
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
