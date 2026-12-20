/**
 * ClassiQa Chart — Trendline Tool (Alt+T)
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
    id: 'trendline',
    category: 'lines',
    label: 'Trendline',
    icon: '<svg viewBox="0 0 24 24"><path d="M3.5 18.5l17-13" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="3.5" cy="18.5" r="2.5" fill="currentColor"/><circle cx="20.5" cy="5.5" r="2.5" fill="currentColor"/></svg>',
    anchorsCount: 2,
    createMode: 'clicks',
    shortcut: 'Alt+T',
    defaultStyle: {
      color: '#12D6E8',
      lineWidth: 2,
      lineStyle: 'solid',
      extendLeft: false,
      extendRight: false
    },
    settingsSchema: [
      { key: 'color', type: 'color', label: 'Color', tab: 'style' },
      { key: 'lineWidth', type: 'number', label: 'Line Width', min: 1, max: 6, tab: 'style' },
      { key: 'lineStyle', type: 'select', label: 'Line Style', options: ['solid', 'dashed', 'dotted'], tab: 'style' },
      { key: 'extendLeft', type: 'boolean', label: 'Extend Left', tab: 'style' },
      { key: 'extendRight', type: 'boolean', label: 'Extend Right', tab: 'style' }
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

      let startX = p1.x;
      let startY = p1.y;
      let endX = p2.x;
      let endY = p2.y;

      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;

      if (dx !== 0 || dy !== 0) {
        if (style.extendLeft) {
          const tLeft = -p1.x / dx;
          const tRight = (bounds.width - p1.x) / dx;
          const tMin = Math.min(tLeft, tRight, -100);
          startX = p1.x + tMin * dx;
          startY = p1.y + tMin * dy;
        }
        if (style.extendRight) {
          const tLeft = -p1.x / dx;
          const tRight = (bounds.width - p1.x) / dx;
          const tMax = Math.max(tLeft, tRight, 100);
          endX = p1.x + tMax * dx;
          endY = p1.y + tMax * dy;
        }
      }

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = isSelected ? lineWidth + 1 : lineWidth;
      ctx.lineCap = 'round';
      applyDash(ctx, style.lineStyle);

      if (isSelected && !(typeof window !== 'undefined' && window.innerWidth < 768)) {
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

      const tol = (typeof window !== 'undefined' && window.innerWidth < 768) ? 18 : 8;
      const style = Object.assign({}, tool.defaultStyle, drawing.style);
      if (style.extendLeft && style.extendRight) {
        return DrawingView.distToLine(pt, p1, p2) <= tol;
      } else if (style.extendRight) {
        return DrawingView.distToRay(pt, p1, p2) <= tol;
      } else if (style.extendLeft) {
        return DrawingView.distToRay(pt, p2, p1) <= tol;
      }
      return DrawingView.distToSegment(pt, p1, p2) <= tol;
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
