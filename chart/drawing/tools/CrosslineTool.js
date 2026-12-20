/**
 * ClassiQa Chart — Crossline Tool (Alt+C)
 * Intersecting horizontal and vertical lines at anchor.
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
    id: 'crossline',
    category: 'lines',
    label: 'Cross Line',
    icon: '<svg viewBox="0 0 24 24"><path d="M12 2v20M2 12h20" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/></svg>',
    anchorsCount: 1,
    createMode: 'clicks',
    shortcut: 'Alt+C',
    defaultStyle: {
      color: '#12D6E8',
      lineWidth: 2,
      lineStyle: 'solid',
      showLabels: true
    },
    settingsSchema: [
      { key: 'color', type: 'color', label: 'Color', tab: 'style' },
      { key: 'lineWidth', type: 'number', label: 'Line Width', min: 1, max: 6, tab: 'style' },
      { key: 'lineStyle', type: 'select', label: 'Line Style', options: ['solid', 'dashed', 'dotted'], tab: 'style' }
    ],

    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || !drawing.anchors.length) return;
      const anchor = drawing.anchors[0];
      const x = view.timeToX(anchor.time);
      const y = view.priceToY(anchor.price);
      if (x === null || y === null) return;

      const style = Object.assign({}, tool.defaultStyle, drawing.style);
      const strokeColor = style.color || '#12D6E8';
      const lineWidth = Number(style.lineWidth) || 2;
      const bounds = view.getBounds();

      ctx.save();
      ctx.beginPath();
      // Horizontal
      ctx.moveTo(0, y);
      ctx.lineTo(bounds.width, y);
      // Vertical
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

      if (style.showLabels !== false) {
        ctx.shadowBlur = 0;
        ctx.font = 'bold 10px sans-serif';

        // Price badge
        const priceText = Number(anchor.price).toFixed(2);
        const ptw = ctx.measureText(priceText).width;
        const pbx = bounds.width - ptw - 12;
        ctx.fillStyle = strokeColor;
        ctx.fillRect(pbx, y - 9, ptw + 10, 18);
        ctx.fillStyle = '#040D18';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(priceText, pbx + (ptw + 10) / 2, y);

        // Time badge
        const timeText = formatTime(anchor.time);
        const ttw = ctx.measureText(timeText).width;
        const tby = bounds.height - 20;
        ctx.fillStyle = strokeColor;
        ctx.fillRect(x - ttw / 2 - 6, tby, ttw + 12, 18);
        ctx.fillStyle = '#040D18';
        ctx.fillText(timeText, x, tby + 9);
      }

      ctx.restore();
    },

    hitTest(drawing, pt, view) {
      if (!drawing.anchors || !drawing.anchors.length) return false;
      const x = view.timeToX(drawing.anchors[0].time);
      const y = view.priceToY(drawing.anchors[0].price);
      if (x === null || y === null) return false;
      return Math.abs(pt.x - x) <= 8 || Math.abs(pt.y - y) <= 8;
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
