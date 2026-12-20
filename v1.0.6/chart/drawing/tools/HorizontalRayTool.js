/**
 * ClassiQa Chart — Horizontal Ray Tool (Alt+J)
 * Horizontal ray starting from anchor time to the right.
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
    id: 'horizontal_ray',
    category: 'lines',
    label: 'Horizontal Ray',
    icon: '<svg viewBox="0 0 24 24"><path d="M6 12h16" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="6" cy="12" r="2.5" fill="currentColor"/></svg>',
    anchorsCount: 1,
    createMode: 'clicks',
    shortcut: 'Alt+J',
    defaultStyle: {
      color: '#12D6E8',
      lineWidth: 2,
      lineStyle: 'solid',
      showPriceLabel: true
    },
    settingsSchema: [
      { key: 'color', type: 'color', label: 'Color', tab: 'style' },
      { key: 'lineWidth', type: 'number', label: 'Line Width', min: 1, max: 6, tab: 'style' },
      { key: 'lineStyle', type: 'select', label: 'Line Style', options: ['solid', 'dashed', 'dotted'], tab: 'style' },
      { key: 'showPriceLabel', type: 'boolean', label: 'Show Price Label', tab: 'style' }
    ],

    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || !drawing.anchors.length) return;
      const anchor = drawing.anchors[0];
      const startX = view.timeToX(anchor.time);
      const y = view.priceToY(anchor.price);
      if (startX === null || y === null) return;

      const style = Object.assign({}, tool.defaultStyle, drawing.style);
      const strokeColor = style.color || '#12D6E8';
      const lineWidth = Number(style.lineWidth) || 2;
      const bounds = view.getBounds();

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(startX, y);
      ctx.lineTo(bounds.width, y);
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = isSelected ? lineWidth + 1 : lineWidth;
      applyDash(ctx, style.lineStyle);

      if (isSelected) {
        ctx.shadowColor = strokeColor;
        ctx.shadowBlur = 6;
      }
      ctx.stroke();

      // Right axis price badge
      if (style.showPriceLabel !== false) {
        const text = Number(anchor.price).toFixed(2);
        ctx.font = 'bold 10px sans-serif';
        const tw = ctx.measureText(text).width;
        const bx = bounds.width - tw - 12;

        ctx.shadowBlur = 0;
        ctx.fillStyle = strokeColor;
        ctx.fillRect(bx, y - 9, tw + 10, 18);

        ctx.fillStyle = '#040D18';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, bx + (tw + 10) / 2, y);
      }

      ctx.restore();
    },

    hitTest(drawing, pt, view) {
      if (!drawing.anchors || !drawing.anchors.length) return false;
      const startX = view.timeToX(drawing.anchors[0].time);
      const y = view.priceToY(drawing.anchors[0].price);
      if (startX === null || y === null) return false;
      return pt.x >= startX - 4 && Math.abs(pt.y - y) <= 8;
    },

    getHandles(drawing, view) {
      if (!drawing.anchors || !drawing.anchors.length) return [];
      const pt = view.toScreen(drawing.anchors[0]);
      return pt ? [{ x: pt.x, y: pt.y, index: 0 }] : [];
    }
  };

  if (ToolRegistry) {
    ToolRegistry.register(tool);
  }
  return tool;
});
