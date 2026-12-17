/**
 * ClassiQa Chart — Flat Top/Bottom Channel Tool
 * Two anchors define a sloped trendline; the third anchor sets the flat (horizontal) price level.
 * Features background fill between lines, line extension, and price labels.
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

  function pointInPolygon(pt, vs) {
    let inside = false;
    for (let i = 0, j = vs.length - 1; i < vs.length; j = i++) {
      const xi = vs[i].x, yi = vs[i].y;
      const xj = vs[j].x, yj = vs[j].y;
      const intersect = ((yi > pt.y) !== (yj > pt.y)) &&
        (pt.x < (xj - xi) * (pt.y - yi) / (yj - yi) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  const tool = {
    id: 'flat_top_bottom',
    category: 'lines',
    section: 'CHANNELS',
    label: 'Flat top/bottom',
    icon: '<svg viewBox="0 0 24 24"><path d="M3 6h18M3 18l18-8" stroke="currentColor" stroke-width="1.8" fill="none"/><circle cx="3" cy="6" r="2" fill="currentColor"/><circle cx="3" cy="18" r="2" fill="currentColor"/><circle cx="21" cy="10" r="2" fill="currentColor"/></svg>',
    anchorsCount: 3,
    createMode: 'clicks',
    implemented: true,
    shortcut: '',
    defaultStyle: {
      color: '#12D6E8',
      fillColor: 'rgba(18, 214, 232, 0.1)',
      lineWidth: 2,
      lineStyle: 'solid',
      extendLeft: false,
      extendRight: false,
      showPrices: true
    },
    settingsSchema: [
      { key: 'color', type: 'color', label: 'Border Color', tab: 'style' },
      { key: 'fillColor', type: 'color', label: 'Background Fill', tab: 'style' },
      { key: 'lineWidth', type: 'number', label: 'Line Width', min: 1, max: 6, tab: 'style' },
      { key: 'lineStyle', type: 'select', label: 'Line Style', options: ['solid', 'dashed', 'dotted'], tab: 'style' },
      { key: 'extendLeft', type: 'boolean', label: 'Extend Left', tab: 'style' },
      { key: 'extendRight', type: 'boolean', label: 'Extend Right', tab: 'style' },
      { key: 'showPrices', type: 'boolean', label: 'Show Price Labels', tab: 'style' }
    ],

    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || drawing.anchors.length < 2) return;
      const a0 = drawing.anchors[0];
      const a1 = drawing.anchors[1];
      const a2 = drawing.anchors[2] || a1;

      const p0 = view.toScreen(a0);
      const p1 = view.toScreen(a1);
      if (!p0 || !p1) return;

      const yFlat = view.priceToY(a2.price);
      if (yFlat == null || isNaN(yFlat)) return;

      const style = Object.assign({}, tool.defaultStyle, drawing.style);
      const strokeColor = style.color || '#12D6E8';
      const lineWidth = Number(style.lineWidth) || 2;
      const bounds = view.getBounds();

      // Sloped line endpoints
      let sX0 = p0.x, sY0 = p0.y, sX1 = p1.x, sY1 = p1.y;
      const dxS = p1.x - p0.x;
      const dyS = p1.y - p0.y;

      if (dxS !== 0 || dyS !== 0) {
        if (style.extendLeft) {
          const t = -p0.x / (dxS || 1);
          sX0 = p0.x + t * dxS;
          sY0 = p0.y + t * dyS;
        }
        if (style.extendRight) {
          const t = (bounds.width - p0.x) / (dxS || 1);
          sX1 = p0.x + t * dxS;
          sY1 = p0.y + t * dyS;
        }
      }

      // Flat line endpoints (horizontal at yFlat)
      let fX0 = Math.min(p0.x, p1.x);
      let fX1 = Math.max(p0.x, p1.x);
      if (style.extendLeft) fX0 = 0;
      if (style.extendRight) fX1 = bounds.width;

      ctx.save();

      // 1. Shaded Fill between sloped line and flat line
      if (style.fillColor && style.fillColor !== 'transparent') {
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.lineTo(p1.x, yFlat);
        ctx.lineTo(p0.x, yFlat);
        ctx.closePath();
        ctx.fillStyle = style.fillColor;
        ctx.fill();
      }

      // 2. Stroke lines
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = isSelected ? lineWidth + 1 : lineWidth;
      applyDash(ctx, style.lineStyle);

      if (isSelected) {
        ctx.shadowColor = strokeColor;
        ctx.shadowBlur = 6;
      }

      // Draw sloped line
      ctx.beginPath();
      ctx.moveTo(sX0, sY0);
      ctx.lineTo(sX1, sY1);
      ctx.stroke();

      // Draw flat horizontal line
      ctx.beginPath();
      ctx.moveTo(fX0, yFlat);
      ctx.lineTo(fX1, yFlat);
      ctx.stroke();

      // 3. Price Labels
      if (style.showPrices) {
        ctx.font = '10px monospace';
        ctx.fillStyle = strokeColor;
        ctx.textBaseline = 'middle';
        const labelFlat = (a2.price).toFixed(2);
        ctx.fillText(labelFlat, Math.max(p0.x, p1.x) + 6, yFlat);
      }

      ctx.restore();
    },

    hitTest(drawing, pt, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return false;
      const p0 = view.toScreen(drawing.anchors[0]);
      const p1 = view.toScreen(drawing.anchors[1]);
      if (!p0 || !p1) return false;

      const a2 = drawing.anchors[2] || drawing.anchors[1];
      const yFlat = view.priceToY(a2.price);
      if (yFlat == null || isNaN(yFlat)) return false;

      const pFlat0 = { x: p0.x, y: yFlat };
      const pFlat1 = { x: p1.x, y: yFlat };

      // Distance to sloped line
      if (DrawingView.distToSegment(pt, p0, p1) <= 8) return true;
      // Distance to flat line
      if (DrawingView.distToSegment(pt, pFlat0, pFlat1) <= 8) return true;
      // Inside polygon
      const poly = [p0, p1, pFlat1, pFlat0];
      if (pointInPolygon(pt, poly)) return true;

      return false;
    },

    getHandles(drawing, view) {
      if (!drawing.anchors) return [];
      const handles = [];
      const p0 = view.toScreen(drawing.anchors[0]);
      const p1 = view.toScreen(drawing.anchors[1]);
      if (p0) handles.push({ x: p0.x, y: p0.y, index: 0 });
      if (p1) handles.push({ x: p1.x, y: p1.y, index: 1 });

      if (drawing.anchors.length >= 3) {
        const a2 = drawing.anchors[2];
        const p2 = view.toScreen(a2);
        if (p2) handles.push({ x: p2.x, y: p2.y, index: 2 });
      }
      return handles;
    }
  };

  if (ToolRegistry) {
    ToolRegistry.register(tool);
  }
  return tool;
});
