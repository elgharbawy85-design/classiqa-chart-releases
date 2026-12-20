/**
 * ClassiQa Chart — Disjoint Channel Tool
 * Two independent line segments (4 anchors) sharing a filled quadrilateral area.
 * Features background fill, extension, handles on all 4 endpoints, and price labels.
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

  function extendLine(p1, p2, bounds, extendLeft, extendRight) {
    let sX = p1.x, sY = p1.y, eX = p2.x, eY = p2.y;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    if (dx !== 0 || dy !== 0) {
      if (extendLeft) {
        const t = -p1.x / (dx || 1);
        sX = p1.x + t * dx;
        sY = p1.y + t * dy;
      }
      if (extendRight) {
        const t = (bounds.width - p1.x) / (dx || 1);
        eX = p1.x + t * dx;
        eY = p1.y + t * dy;
      }
    }
    return { sX, sY, eX, eY };
  }

  const tool = {
    id: 'disjoint_channel',
    category: 'lines',
    section: 'CHANNELS',
    label: 'Disjoint channel',
    icon: '<svg viewBox="0 0 24 24"><path d="M3 16l18-8M3 20l18-4" stroke="currentColor" stroke-width="1.8" fill="none"/><circle cx="3" cy="16" r="2" fill="currentColor"/><circle cx="21" cy="8" r="2" fill="currentColor"/><circle cx="3" cy="20" r="2" fill="currentColor"/><circle cx="21" cy="16" r="2" fill="currentColor"/></svg>',
    anchorsCount: 4,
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
      const a2 = drawing.anchors[2] || a0;
      const a3 = drawing.anchors[3] || a1;

      const p0 = view.toScreen(a0);
      const p1 = view.toScreen(a1);
      const p2 = view.toScreen(a2);
      const p3 = view.toScreen(a3);
      if (!p0 || !p1 || !p2 || !p3) return;

      const style = Object.assign({}, tool.defaultStyle, drawing.style);
      const strokeColor = style.color || '#12D6E8';
      const lineWidth = Number(style.lineWidth) || 2;
      const bounds = view.getBounds();

      const line1 = extendLine(p0, p1, bounds, style.extendLeft, style.extendRight);
      const line2 = extendLine(p2, p3, bounds, style.extendLeft, style.extendRight);

      ctx.save();

      // 1. Shaded Fill between the two lines
      if (style.fillColor && style.fillColor !== 'transparent') {
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.lineTo(p2.x, p2.y);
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

      // Line 1
      ctx.beginPath();
      ctx.moveTo(line1.sX, line1.sY);
      ctx.lineTo(line1.eX, line1.eY);
      ctx.stroke();

      // Line 2
      ctx.beginPath();
      ctx.moveTo(line2.sX, line2.sY);
      ctx.lineTo(line2.eX, line2.eY);
      ctx.stroke();

      // 3. Price Labels
      if (style.showPrices) {
        ctx.font = '10px monospace';
        ctx.fillStyle = strokeColor;
        ctx.textBaseline = 'middle';
        ctx.fillText((a1.price).toFixed(2), p1.x + 6, p1.y);
        ctx.fillText((a3.price).toFixed(2), p3.x + 6, p3.y);
      }

      ctx.restore();
    },

    hitTest(drawing, pt, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return false;
      const p0 = view.toScreen(drawing.anchors[0]);
      const p1 = view.toScreen(drawing.anchors[1]);
      if (!p0 || !p1) return false;

      const p2 = drawing.anchors[2] ? view.toScreen(drawing.anchors[2]) : p0;
      const p3 = drawing.anchors[3] ? view.toScreen(drawing.anchors[3]) : p1;
      if (!p2 || !p3) return false;

      // Distance to line 1
      if (DrawingView.distToSegment(pt, p0, p1) <= 8) return true;
      // Distance to line 2
      if (DrawingView.distToSegment(pt, p2, p3) <= 8) return true;
      // Inside polygon
      const poly = [p0, p1, p3, p2];
      if (pointInPolygon(pt, poly)) return true;

      return false;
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
