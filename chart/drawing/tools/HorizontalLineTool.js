/**
 * ClassiQa Chart — Horizontal Line Tool (Alt+H)
 * Infinite horizontal line at specified price with price pill.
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
    id: 'horizontal_line',
    category: 'lines',
    label: 'Horizontal Line',
    icon: '<svg viewBox="0 0 24 24"><path d="M2 12h20" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/></svg>',
    anchorsCount: 1,
    createMode: 'clicks',
    shortcut: 'Alt+H',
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
      const y = view.priceToY(anchor.price);
      if (y === null) return;

      const style = Object.assign({}, tool.defaultStyle, drawing.style);
      const strokeColor = style.color || '#12D6E8';
      const lineWidth = Number(style.lineWidth) || 2;
      const bounds = view.getBounds();

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(bounds.width, y);
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = isSelected ? lineWidth + 1 : lineWidth;
      applyDash(ctx, style.lineStyle);

      if (isSelected && !(typeof window !== 'undefined' && window.innerWidth < 768)) {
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
      const y = view.priceToY(drawing.anchors[0].price);
      if (y === null) return false;
      const tol = (typeof window !== 'undefined' && window.innerWidth < 768) ? 20 : 8;
      return Math.abs(pt.y - y) <= tol;
    },

    getHandles(drawing, view) {
      if (!drawing.anchors || !drawing.anchors.length) return [];
      const y = view.priceToY(drawing.anchors[0].price);
      if (y === null) return [];
      const x = view.timeToX(drawing.anchors[0].time) || (view.getBounds().width / 2);
      return [{ x, y, index: 0 }];
    }
  };

  if (ToolRegistry) {
    ToolRegistry.register(tool);
  }
  return tool;
});
