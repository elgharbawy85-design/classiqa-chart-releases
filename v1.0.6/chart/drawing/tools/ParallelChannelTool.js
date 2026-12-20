/**
 * ClassiQa Chart — Parallel Channel Tool
 * 3-anchor parallel channel with middle line and shaded background fill.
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
    id: 'parallel_channel',
    category: 'lines',
    label: 'Parallel Channel',
    icon: '<svg viewBox="0 0 24 24"><path d="M3 17l18-8M3 11l18-8" stroke="currentColor" stroke-width="2" fill="none"/><path d="M3 14l18-8" stroke="currentColor" stroke-width="1" stroke-dasharray="2 2" fill="none"/></svg>',
    anchorsCount: 3,
    createMode: 'clicks',
    shortcut: '',
    defaultStyle: {
      color: '#12D6E8',
      fillColor: 'rgba(18, 214, 232, 0.1)',
      lineWidth: 2,
      lineStyle: 'solid',
      showMidline: true,
      extendLeft: false,
      extendRight: false
    },
    settingsSchema: [
      { key: 'color', type: 'color', label: 'Border Color', tab: 'style' },
      { key: 'fillColor', type: 'color', label: 'Background Color', tab: 'style' },
      { key: 'lineWidth', type: 'number', label: 'Line Width', min: 1, max: 6, tab: 'style' },
      { key: 'showMidline', type: 'boolean', label: 'Show Middle Line', tab: 'style' },
      { key: 'extendLeft', type: 'boolean', label: 'Extend Left', tab: 'style' },
      { key: 'extendRight', type: 'boolean', label: 'Extend Right', tab: 'style' }
    ],

    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || drawing.anchors.length < 2) return;
      const p1 = view.toScreen(drawing.anchors[0]);
      const p2 = view.toScreen(drawing.anchors[1]);
      if (!p1 || !p2) return;

      const p3 = drawing.anchors[2] ? view.toScreen(drawing.anchors[2]) : p2;

      // Calculate parallel offset vector from base line (p1 -> p2) to p3
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const lenSq = dx * dx + dy * dy;

      let offX = 0, offY = 0;
      if (lenSq > 0 && p3) {
        // Project p3 onto base line to get perpendicular offset
        const t = ((p3.x - p1.x) * dx + (p3.y - p1.y) * dy) / lenSq;
        const projX = p1.x + t * dx;
        const projY = p1.y + t * dy;
        offX = p3.x - projX;
        offY = p3.y - projY;
      }

      const style = Object.assign({}, tool.defaultStyle, drawing.style);
      const strokeColor = style.color || '#12D6E8';
      const lineWidth = Number(style.lineWidth) || 2;
      const fillColor = style.fillColor || 'rgba(18, 214, 232, 0.1)';
      const bounds = view.getBounds();

      let b1 = { x: p1.x, y: p1.y };
      let b2 = { x: p2.x, y: p2.y };
      let t1 = { x: p1.x + offX, y: p1.y + offY };
      let t2 = { x: p2.x + offX, y: p2.y + offY };

      if (dx !== 0 || dy !== 0) {
        if (style.extendLeft) {
          const factor = Math.max(bounds.width, bounds.height) * 2 / Math.hypot(dx, dy);
          b1.x -= dx * factor; b1.y -= dy * factor;
          t1.x -= dx * factor; t1.y -= dy * factor;
        }
        if (style.extendRight) {
          const factor = Math.max(bounds.width, bounds.height) * 2 / Math.hypot(dx, dy);
          b2.x += dx * factor; b2.y += dy * factor;
          t2.x += dx * factor; t2.y += dy * factor;
        }
      }

      ctx.save();

      // 1. Shaded Fill between Channel Boundaries
      ctx.beginPath();
      ctx.moveTo(b1.x, b1.y);
      ctx.lineTo(b2.x, b2.y);
      ctx.lineTo(t2.x, t2.y);
      ctx.lineTo(t1.x, t1.y);
      ctx.closePath();
      ctx.fillStyle = fillColor;
      ctx.fill();

      // 2. Base Line
      ctx.beginPath();
      ctx.moveTo(b1.x, b1.y);
      ctx.lineTo(b2.x, b2.y);
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = isSelected ? lineWidth + 1 : lineWidth;
      applyDash(ctx, style.lineStyle);
      if (isSelected) {
        ctx.shadowColor = strokeColor;
        ctx.shadowBlur = 6;
      }
      ctx.stroke();

      // 3. Parallel Line
      ctx.beginPath();
      ctx.moveTo(t1.x, t1.y);
      ctx.lineTo(t2.x, t2.y);
      ctx.stroke();

      // 4. Middle Line (dashed)
      if (style.showMidline !== false) {
        const m1 = { x: (b1.x + t1.x) / 2, y: (b1.y + t1.y) / 2 };
        const m2 = { x: (b2.x + t2.x) / 2, y: (b2.y + t2.y) / 2 };
        ctx.beginPath();
        ctx.setLineDash([4, 4]);
        ctx.moveTo(m1.x, m1.y);
        ctx.lineTo(m2.x, m2.y);
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 1;
        ctx.shadowBlur = 0;
        ctx.stroke();
      }

      ctx.restore();
    },

    hitTest(drawing, pt, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return false;
      const p1 = view.toScreen(drawing.anchors[0]);
      const p2 = view.toScreen(drawing.anchors[1]);
      if (!p1 || !p2) return false;

      // Base line hit
      if (DrawingView.distToSegment(pt, p1, p2) <= 8) return true;

      if (drawing.anchors[2]) {
        const p3 = view.toScreen(drawing.anchors[2]);
        if (p3) {
          const dx = p2.x - p1.x;
          const dy = p2.y - p1.y;
          const lenSq = dx * dx + dy * dy;
          if (lenSq > 0) {
            const t = ((p3.x - p1.x) * dx + (p3.y - p1.y) * dy) / lenSq;
            const offX = p3.x - (p1.x + t * dx);
            const offY = p3.y - (p1.y + t * dy);
            const t1 = { x: p1.x + offX, y: p1.y + offY };
            const t2 = { x: p2.x + offX, y: p2.y + offY };
            if (DrawingView.distToSegment(pt, t1, t2) <= 8) return true;
          }
        }
      }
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
