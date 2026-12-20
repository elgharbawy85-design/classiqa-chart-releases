/**
 * ClassiQa Chart — Pattern & Cycle Drawing Tools
 * TradingView-parity XABCD, Cypher, Head & Shoulders, ABCD, Triangle Pattern,
 * Three Drives, Elliott Triangle/Combos, Cyclic Lines, Time Cycles, Sine Line.
 */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../ToolRegistry'), require('../DrawingView'));
  } else {
    factory(root.ToolRegistry, root.DrawingView);
  }
})(typeof self !== 'undefined' ? self : this, function(ToolRegistry, DrawingView) {
  'use strict';

  function drawNodeBadges(ctx, pts, labels, color, bg) {
    ctx.save();
    ctx.font = '700 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    pts.forEach((p, idx) => {
      const txt = labels[idx];
      if (!txt) return;
      const w = Math.max(16, ctx.measureText(txt).width + 8);
      const h = 16;
      const bx = p.x - w / 2;
      const by = p.y - 18;
      ctx.fillStyle = bg || '#1e222d';
      ctx.strokeStyle = color || '#2962ff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(bx, by, w, h, 3);
      else ctx.rect(bx, by, w, h);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(txt, p.x, by + h / 2);
    });
    ctx.restore();
  }

  function makeWavePatternTool(cfg) {
    return {
      id: cfg.id,
      category: 'patterns',
      section: 'PATTERNS',
      label: cfg.label,
      icon: cfg.icon,
      anchorsCount: cfg.anchorsCount,
      createMode: 'clicks',
      implemented: true,
      desktopSoon: true,
      defaultStyle: { color: cfg.color || '#2962ff', fillColor: cfg.fillColor || 'rgba(41, 98, 255, 0.14)', lineWidth: 2 },
      settingsSchema: [
        { key: 'color', type: 'color', label: 'Color', tab: 'style' },
        { key: 'lineWidth', type: 'number', label: 'Line Width', min: 1, max: 5, tab: 'style' }
      ],
      render(ctx, drawing, view, isSelected) {
        if (!drawing.anchors || drawing.anchors.length < 2) return;
        const pts = drawing.anchors.map(a => view.toScreen(a)).filter(Boolean);
        if (pts.length < 2) return;
        const col = drawing.style?.color || cfg.color || '#2962ff';
        const fillCol = drawing.style?.fillColor || cfg.fillColor || 'rgba(41, 98, 255, 0.14)';

        ctx.save();
        // Optional shaded triangles / polygons
        if (cfg.shadedTris) {
          cfg.shadedTris.forEach(([i0, i1, i2]) => {
            if (pts[i0] && pts[i1] && pts[i2]) {
              ctx.beginPath();
              ctx.moveTo(pts[i0].x, pts[i0].y);
              ctx.lineTo(pts[i1].x, pts[i1].y);
              ctx.lineTo(pts[i2].x, pts[i2].y);
              ctx.closePath();
              ctx.fillStyle = fillCol;
              ctx.fill();
            }
          });
        }
        if (cfg.closePolygon && pts.length >= 3) {
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          pts.slice(1).forEach(p => ctx.lineTo(p.x, p.y));
          ctx.closePath();
          ctx.fillStyle = fillCol;
          ctx.fill();
        }

        // Main polyline
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        if (cfg.closePolygon && pts.length >= 3) ctx.closePath();
        ctx.strokeStyle = col;
        ctx.lineWidth = (Number(drawing.style?.lineWidth) || 2) + (isSelected ? 0.8 : 0);
        ctx.stroke();

        // Optional dashed diagonals / neckline
        if (cfg.dashedLinks) {
          ctx.beginPath();
          ctx.setLineDash([4, 4]);
          cfg.dashedLinks.forEach(([a, b]) => {
            if (pts[a] && pts[b]) {
              ctx.moveTo(pts[a].x, pts[a].y);
              ctx.lineTo(pts[b].x, pts[b].y);
            }
          });
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.restore();

        if (cfg.labels) drawNodeBadges(ctx, pts, cfg.labels, col, '#1e222d');
      },
      hitTest(drawing, pt, view) {
        if (!drawing.anchors || drawing.anchors.length < 2) return false;
        const pts = drawing.anchors.map(a => view.toScreen(a)).filter(Boolean);
        for (let i = 0; i < pts.length - 1; i++) {
          if (DrawingView.distToSegment(pt, pts[i], pts[i + 1]) <= 14) return true;
        }
        return false;
      }
    };
  }

  const cyclicLines = {
    id: 'cyclic_lines',
    category: 'patterns',
    section: 'PATTERNS',
    label: 'Cyclic lines',
    icon: '<svg viewBox="0 0 24 24"><path d="M5 3v18M10 3v18M15 3v18M20 3v18" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>',
    anchorsCount: 2,
    createMode: 'clicks',
    implemented: true,
    desktopSoon: true,
    defaultStyle: { color: '#2962ff', lineWidth: 1.5 },
    settingsSchema: [{ key: 'color', type: 'color', label: 'Color', tab: 'style' }],
    _xs(drawing, view) {
      const p0 = view.toScreen(drawing.anchors[0]), p1 = view.toScreen(drawing.anchors[1]);
      if (!p0 || !p1) return [];
      const dx = Math.max(8, Math.abs(p1.x - p0.x));
      const bounds = view.getBounds();
      const start = Math.min(p0.x, p1.x);
      const out = [];
      for (let x = start; x <= bounds.width + 20 && out.length < 40; x += dx) {
        if (x >= -20) out.push(x);
      }
      return out;
    },
    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || drawing.anchors.length < 2) return;
      const bounds = view.getBounds();
      const xs = cyclicLines._xs(drawing, view);
      ctx.save();
      ctx.strokeStyle = drawing.style?.color || '#2962ff';
      ctx.lineWidth = isSelected ? 2 : 1.3;
      xs.forEach(x => {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, bounds.height); ctx.stroke();
      });
      ctx.restore();
    },
    hitTest(drawing, pt, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return false;
      return cyclicLines._xs(drawing, view).some(x => Math.abs(pt.x - x) <= 14);
    }
  };

  const timeCycles = {
    id: 'time_cycles',
    category: 'patterns',
    section: 'PATTERNS',
    label: 'Time cycles',
    icon: '<svg viewBox="0 0 24 24"><path d="M3 18a4.5 4.5 0 0 1 9 0M12 18a4.5 4.5 0 0 1 9 0" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>',
    anchorsCount: 2,
    createMode: 'clicks',
    implemented: true,
    desktopSoon: true,
    defaultStyle: { color: '#2962ff', lineWidth: 1.5 },
    settingsSchema: [{ key: 'color', type: 'color', label: 'Color', tab: 'style' }],
    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || drawing.anchors.length < 2) return;
      const p0 = view.toScreen(drawing.anchors[0]), p1 = view.toScreen(drawing.anchors[1]);
      if (!p0 || !p1) return;
      const dx = Math.max(12, Math.abs(p1.x - p0.x));
      const r = dx / 2;
      const baseY = view.getBounds().height - 6;
      const startX = Math.min(p0.x, p1.x);
      ctx.save();
      ctx.strokeStyle = drawing.style?.color || '#2962ff';
      ctx.lineWidth = isSelected ? 2.2 : 1.5;
      for (let k = 0; k < 20; k++) {
        const cx = startX + r + k * dx;
        if (cx - r > view.getBounds().width) break;
        ctx.beginPath();
        ctx.arc(cx, baseY, r, Math.PI, 0, false);
        ctx.stroke();
      }
      ctx.restore();
    },
    hitTest(drawing, pt, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return false;
      const p0 = view.toScreen(drawing.anchors[0]), p1 = view.toScreen(drawing.anchors[1]);
      return !!p0 && !!p1 && (Math.hypot(pt.x - p0.x, pt.y - p0.y) <= 20 || Math.hypot(pt.x - p1.x, pt.y - p1.y) <= 20 || pt.y >= view.getBounds().height - Math.max(20, Math.abs(p1.x - p0.x) / 2 + 12));
    }
  };

  const sineLine = {
    id: 'sine_line',
    category: 'patterns',
    section: 'PATTERNS',
    label: 'Sine line',
    icon: '<svg viewBox="0 0 24 24"><path d="M2 12c3-8 7-8 10 0s7 8 10 0" stroke="currentColor" stroke-width="1.8" fill="none"/></svg>',
    anchorsCount: 2,
    createMode: 'clicks',
    implemented: true,
    desktopSoon: true,
    defaultStyle: { color: '#2962ff', lineWidth: 2 },
    settingsSchema: [{ key: 'color', type: 'color', label: 'Color', tab: 'style' }],
    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || drawing.anchors.length < 2) return;
      const p0 = view.toScreen(drawing.anchors[0]), p1 = view.toScreen(drawing.anchors[1]);
      if (!p0 || !p1) return;
      const dx = p1.x - p0.x || 40;
      const amp = Math.max(8, Math.abs(p1.y - p0.y));
      const midY = (p0.y + p1.y) / 2;
      const sign = p1.y >= p0.y ? 1 : -1;
      const bounds = view.getBounds();
      ctx.save();
      ctx.strokeStyle = drawing.style?.color || '#2962ff';
      ctx.lineWidth = isSelected ? 2.6 : 2;
      ctx.beginPath();
      const maxX = bounds.width;
      const startX = Math.min(p0.x, p1.x);
      const step = 4;
      for (let x = startX; x <= maxX; x += step) {
        const phase = ((x - p0.x) / dx) * Math.PI;
        const y = midY - sign * (amp / 2) * Math.cos(phase);
        if (x === startX) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    },
    hitTest(drawing, pt, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return false;
      const p0 = view.toScreen(drawing.anchors[0]), p1 = view.toScreen(drawing.anchors[1]);
      return !!p0 && !!p1 && DrawingView.distToSegment(pt, p0, p1) <= 20;
    }
  };

  [
    makeWavePatternTool({ id: 'xabcd_pattern', label: 'XABCD pattern', anchorsCount: 5, labels: ['X', 'A', 'B', 'C', 'D'], shadedTris: [[0, 1, 2], [2, 3, 4]], dashedLinks: [[0, 2], [2, 4], [1, 3]], icon: '<svg viewBox="0 0 24 24"><path d="M3 17l4-10 5 6 4-7 5 9" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>' }),
    makeWavePatternTool({ id: 'cypher_pattern', label: 'Cypher pattern', anchorsCount: 5, labels: ['X', 'A', 'B', 'C', 'D'], shadedTris: [[0, 1, 2], [0, 3, 4]], dashedLinks: [[0, 2], [0, 4], [1, 3]], icon: '<svg viewBox="0 0 24 24"><path d="M3 18l5-12 5 7 4-9 4 10" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>' }),
    makeWavePatternTool({ id: 'head_shoulders', label: 'Head and shoulders', anchorsCount: 7, labels: ['1', '2', '3', '4', '5', '6', '7'], shadedTris: [[0, 1, 2], [2, 3, 4], [4, 5, 6]], dashedLinks: [[0, 2], [2, 4], [4, 6]], icon: '<svg viewBox="0 0 24 24"><path d="M2 17l4-6 3 4 3-9 3 9 3-4 4 6" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>' }),
    makeWavePatternTool({ id: 'abcd_pattern', label: 'ABCD pattern', anchorsCount: 4, labels: ['A', 'B', 'C', 'D'], dashedLinks: [[0, 2], [1, 3]], icon: '<svg viewBox="0 0 24 24"><path d="M3 16l6-10 6 7 6-9" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>' }),
    makeWavePatternTool({ id: 'triangle_pattern', label: 'Triangle pattern', anchorsCount: 4, labels: ['A', 'B', 'C', 'D'], closePolygon: true, icon: '<svg viewBox="0 0 24 24"><path d="M4 7l16 5L4 17z" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>' }),
    makeWavePatternTool({ id: 'three_drives', label: 'Three drives pattern', anchorsCount: 6, labels: ['1', 'A', '2', 'B', '3', 'C'], dashedLinks: [[0, 2], [2, 4]], icon: '<svg viewBox="0 0 24 24"><path d="M2 18l4-5 3 2 4-5 3 2 4-5" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>' }),
    makeWavePatternTool({ id: 'elliott_triangle', label: 'Elliott triangle wave (A-B-C-D-E)', anchorsCount: 5, labels: ['A', 'B', 'C', 'D', 'E'], dashedLinks: [[0, 2], [2, 4], [1, 3]], icon: '<svg viewBox="0 0 24 24"><path d="M3 15l4-7 4 6 5-5 4 4" stroke="currentColor" stroke-width="1.7" fill="none"/></svg>' }),
    makeWavePatternTool({ id: 'elliott_double_combo', label: 'Elliott double combo wave (W-X-Y)', anchorsCount: 3, labels: ['W', 'X', 'Y'], icon: '<svg viewBox="0 0 24 24"><path d="M4 16l5-8 5 5 6-7" stroke="currentColor" stroke-width="1.7" fill="none"/></svg>' }),
    makeWavePatternTool({ id: 'elliott_triple_combo', label: 'Elliott triple combo wave (W-X-Y-X-Z)', anchorsCount: 5, labels: ['W', 'X', 'Y', 'X', 'Z'], icon: '<svg viewBox="0 0 24 24"><path d="M3 16l4-7 4 5 4-6 5 5" stroke="currentColor" stroke-width="1.7" fill="none"/></svg>' }),
    cyclicLines,
    timeCycles,
    sineLine
  ].forEach(t => ToolRegistry.register(t));

  return { cyclicLines, timeCycles, sineLine };
});
