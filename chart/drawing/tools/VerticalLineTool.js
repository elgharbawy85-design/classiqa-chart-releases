/**
 * ClassiQa Chart — Vertical Line Tool (Alt+V)
 * Full-height vertical line at specified time with time pill.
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

  function formatTime(time) {
    if (!time) return '';
    const d = new Date(time * 1000);
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const h = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${m}-${day} ${h}:${min}`;
  }

  const tool = {
    id: 'vertical_line',
    category: 'lines',
    label: 'Vertical Line',
    icon: '<svg viewBox="0 0 24 24"><path d="M12 2v20" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/></svg>',
    anchorsCount: 1,
    createMode: 'clicks',
    shortcut: 'Alt+V',
    defaultStyle: {
      color: '#12D6E8',
      lineWidth: 2,
      lineStyle: 'solid',
      showTimeLabel: true
    },
    settingsSchema: [
      { key: 'color', type: 'color', label: 'Color', tab: 'style' },
      { key: 'lineWidth', type: 'number', label: 'Line Width', min: 1, max: 6, tab: 'style' },
      { key: 'lineStyle', type: 'select', label: 'Line Style', options: ['solid', 'dashed', 'dotted'], tab: 'style' },
      { key: 'showTimeLabel', type: 'boolean', label: 'Show Time Label', tab: 'style' }
    ],

    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || !drawing.anchors.length) return;
      const anchor = drawing.anchors[0];
      const x = view.timeToX(anchor.time);
      if (x === null) return;

      const style = Object.assign({}, tool.defaultStyle, drawing.style);
      const strokeColor = style.color || '#12D6E8';
      const lineWidth = Number(style.lineWidth) || 2;
      const bounds = view.getBounds();

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, bounds.height);
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = isSelected ? lineWidth + 1 : lineWidth;
      applyDash(ctx, style.lineStyle);

      if (isSelected) {
        ctx.shadowColor = strokeColor;
        ctx.shadowBlur = 6;
      }
      ctx.stroke();

      // Bottom time badge
      if (style.showTimeLabel !== false) {
        const text = formatTime(anchor.time);
        ctx.font = 'bold 10px sans-serif';
        const tw = ctx.measureText(text).width;
        const by = bounds.height - 20;

        ctx.shadowBlur = 0;
        ctx.fillStyle = strokeColor;
        ctx.fillRect(x - tw / 2 - 6, by, tw + 12, 18);

        ctx.fillStyle = '#040D18';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, x, by + 9);
      }

      ctx.restore();
    },

    hitTest(drawing, pt, view) {
      if (!drawing.anchors || !drawing.anchors.length) return false;
      const x = view.timeToX(drawing.anchors[0].time);
      if (x === null) return false;
      return Math.abs(pt.x - x) <= 8;
    },

    getHandles(drawing, view) {
      if (!drawing.anchors || !drawing.anchors.length) return [];
      const x = view.timeToX(drawing.anchors[0].time);
      if (x === null) return [];
      const y = view.priceToY(drawing.anchors[0].price) || (view.getBounds().height / 2);
      return [{ x, y, index: 0 }];
    }
  };

  if (ToolRegistry) {
    ToolRegistry.register(tool);
  }
  return tool;
});
