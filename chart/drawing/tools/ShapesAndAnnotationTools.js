/**
 * ClassiQa Chart — Shapes, Brush/Highlighter, Annotations & Eraser Tools
 * TradingView-parity Rectangle, Circle, Ellipse, Triangle, Arrow, Arrow Marks,
 * Brush, Highlighter, Text, Callout, Price Label, and interactive Eraser.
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

  function pointInPolygon(pt, pts) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const xi = pts[i].x, yi = pts[i].y;
      const xj = pts[j].x, yj = pts[j].y;
      const intersect = ((yi > pt.y) !== (yj > pt.y))
        && (pt.x < (xj - xi) * (pt.y - yi) / ((yj - yi) || 1e-9) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  /* =========================================================
     1. RECTANGLE
     ========================================================= */
  const rectangleTool = {
    id: 'rectangle',
    category: 'shapes',
    section: 'SHAPES',
    label: 'Rectangle',
    icon: '<svg viewBox="0 0 24 24"><rect x="4" y="6" width="16" height="12" rx="1" stroke="currentColor" stroke-width="1.8" fill="none"/></svg>',
    anchorsCount: 2,
    createMode: 'clicks',
    implemented: true,
    desktopSoon: true,
    defaultStyle: {
      color: '#2962ff',
      fillColor: 'rgba(41, 98, 255, 0.14)',
      lineWidth: 2,
      lineStyle: 'solid',
      showMiddleLine: false,
      extendLeft: false,
      extendRight: false
    },
    settingsSchema: [
      { key: 'color', type: 'color', label: 'Border Color', tab: 'style' },
      { key: 'lineWidth', type: 'number', label: 'Line Width', min: 1, max: 6, tab: 'style' },
      { key: 'showMiddleLine', type: 'boolean', label: 'Middle Line', tab: 'style' },
      { key: 'extendLeft', type: 'boolean', label: 'Extend Left', tab: 'style' },
      { key: 'extendRight', type: 'boolean', label: 'Extend Right', tab: 'style' }
    ],

    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || drawing.anchors.length < 2) return;
      const p0 = view.toScreen(drawing.anchors[0]);
      const p1 = view.toScreen(drawing.anchors[1]);
      if (!p0 || !p1) return;
      const style = Object.assign({}, rectangleTool.defaultStyle, drawing.style);
      const bounds = view.getBounds();
      const x0 = style.extendLeft ? 0 : Math.min(p0.x, p1.x);
      const x1 = style.extendRight ? bounds.width : Math.max(p0.x, p1.x);
      const y0 = Math.min(p0.y, p1.y), y1 = Math.max(p0.y, p1.y);
      const w = Math.max(2, x1 - x0), h = Math.max(2, y1 - y0);

      ctx.save();
      ctx.fillStyle = style.fillColor || 'rgba(41, 98, 255, 0.14)';
      ctx.fillRect(x0, y0, w, h);
      ctx.strokeStyle = style.color || '#2962ff';
      ctx.lineWidth = isSelected ? (Number(style.lineWidth) || 2) + 0.5 : (Number(style.lineWidth) || 2);
      applyDash(ctx, style.lineStyle);
      ctx.strokeRect(x0, y0, w, h);

      if (style.showMiddleLine) {
        const my = y0 + h / 2;
        ctx.beginPath();
        ctx.setLineDash([4, 4]);
        ctx.moveTo(x0, my);
        ctx.lineTo(x1, my);
        ctx.stroke();
      }
      ctx.restore();
    },

    hitTest(drawing, pt, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return false;
      const p0 = view.toScreen(drawing.anchors[0]);
      const p1 = view.toScreen(drawing.anchors[1]);
      if (!p0 || !p1) return false;
      return pt.x >= Math.min(p0.x, p1.x) - 8 && pt.x <= Math.max(p0.x, p1.x) + 8
        && pt.y >= Math.min(p0.y, p1.y) - 8 && pt.y <= Math.max(p0.y, p1.y) + 8;
    }
  };

  /* =========================================================
     2. CIRCLE
     ========================================================= */
  const circleTool = {
    id: 'circle',
    category: 'shapes',
    section: 'SHAPES',
    label: 'Circle',
    icon: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" stroke="currentColor" stroke-width="1.8" fill="none"/></svg>',
    anchorsCount: 2,
    createMode: 'clicks',
    implemented: true,
    desktopSoon: true,
    defaultStyle: {
      color: '#2962ff',
      fillColor: 'rgba(41, 98, 255, 0.14)',
      lineWidth: 2,
      lineStyle: 'solid'
    },
    settingsSchema: [
      { key: 'color', type: 'color', label: 'Border Color', tab: 'style' },
      { key: 'lineWidth', type: 'number', label: 'Line Width', min: 1, max: 6, tab: 'style' }
    ],

    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || drawing.anchors.length < 2) return;
      const c = view.toScreen(drawing.anchors[0]);
      const e = view.toScreen(drawing.anchors[1]);
      if (!c || !e) return;
      const r = Math.max(4, Math.hypot(e.x - c.x, e.y - c.y));
      const style = Object.assign({}, circleTool.defaultStyle, drawing.style);

      ctx.save();
      ctx.beginPath();
      ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
      ctx.fillStyle = style.fillColor || 'rgba(41, 98, 255, 0.14)';
      ctx.fill();
      ctx.strokeStyle = style.color || '#2962ff';
      ctx.lineWidth = isSelected ? (Number(style.lineWidth) || 2) + 0.5 : (Number(style.lineWidth) || 2);
      applyDash(ctx, style.lineStyle);
      ctx.stroke();
      ctx.restore();
    },

    hitTest(drawing, pt, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return false;
      const c = view.toScreen(drawing.anchors[0]);
      const e = view.toScreen(drawing.anchors[1]);
      if (!c || !e) return false;
      const r = Math.max(4, Math.hypot(e.x - c.x, e.y - c.y));
      return Math.hypot(pt.x - c.x, pt.y - c.y) <= r + 10;
    }
  };

  /* =========================================================
     3. ELLIPSE (2 bounding corners)
     ========================================================= */
  const ellipseTool = {
    id: 'ellipse',
    category: 'shapes',
    section: 'SHAPES',
    label: 'Ellipse',
    icon: '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="12" rx="9" ry="5.5" stroke="currentColor" stroke-width="1.8" fill="none"/></svg>',
    anchorsCount: 2,
    createMode: 'clicks',
    implemented: true,
    desktopSoon: true,
    defaultStyle: {
      color: '#2962ff',
      fillColor: 'rgba(41, 98, 255, 0.14)',
      lineWidth: 2,
      lineStyle: 'solid'
    },
    settingsSchema: [
      { key: 'color', type: 'color', label: 'Border Color', tab: 'style' },
      { key: 'lineWidth', type: 'number', label: 'Line Width', min: 1, max: 6, tab: 'style' }
    ],

    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || drawing.anchors.length < 2) return;
      const p0 = view.toScreen(drawing.anchors[0]);
      const p1 = view.toScreen(drawing.anchors[1]);
      if (!p0 || !p1) return;
      const cx = (p0.x + p1.x) / 2, cy = (p0.y + p1.y) / 2;
      const rx = Math.max(4, Math.abs(p1.x - p0.x) / 2);
      const ry = Math.max(4, Math.abs(p1.y - p0.y) / 2);
      const style = Object.assign({}, ellipseTool.defaultStyle, drawing.style);

      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = style.fillColor || 'rgba(41, 98, 255, 0.14)';
      ctx.fill();
      ctx.strokeStyle = style.color || '#2962ff';
      ctx.lineWidth = isSelected ? (Number(style.lineWidth) || 2) + 0.5 : (Number(style.lineWidth) || 2);
      applyDash(ctx, style.lineStyle);
      ctx.stroke();
      ctx.restore();
    },

    hitTest(drawing, pt, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return false;
      const p0 = view.toScreen(drawing.anchors[0]);
      const p1 = view.toScreen(drawing.anchors[1]);
      if (!p0 || !p1) return false;
      const cx = (p0.x + p1.x) / 2, cy = (p0.y + p1.y) / 2;
      const rx = Math.max(10, Math.abs(p1.x - p0.x) / 2) + 8;
      const ry = Math.max(10, Math.abs(p1.y - p0.y) / 2) + 8;
      const norm = ((pt.x - cx) ** 2) / (rx ** 2) + ((pt.y - cy) ** 2) / (ry ** 2);
      return norm <= 1;
    }
  };

  /* =========================================================
     4. TRIANGLE (3 anchors)
     ========================================================= */
  const triangleTool = {
    id: 'triangle',
    category: 'shapes',
    section: 'SHAPES',
    label: 'Triangle',
    icon: '<svg viewBox="0 0 24 24"><path d="M12 4l9 15H3z" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linejoin="round"/></svg>',
    anchorsCount: 3,
    createMode: 'clicks',
    implemented: true,
    desktopSoon: true,
    defaultStyle: {
      color: '#2962ff',
      fillColor: 'rgba(41, 98, 255, 0.14)',
      lineWidth: 2,
      lineStyle: 'solid'
    },
    settingsSchema: [
      { key: 'color', type: 'color', label: 'Border Color', tab: 'style' },
      { key: 'lineWidth', type: 'number', label: 'Line Width', min: 1, max: 6, tab: 'style' }
    ],

    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || drawing.anchors.length < 2) return;
      const pts = drawing.anchors.map(a => view.toScreen(a)).filter(Boolean);
      if (pts.length < 2) return;
      const style = Object.assign({}, triangleTool.defaultStyle, drawing.style);

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      ctx.fillStyle = style.fillColor || 'rgba(41, 98, 255, 0.14)';
      ctx.fill();
      ctx.strokeStyle = style.color || '#2962ff';
      ctx.lineWidth = isSelected ? (Number(style.lineWidth) || 2) + 0.5 : (Number(style.lineWidth) || 2);
      applyDash(ctx, style.lineStyle);
      ctx.stroke();
      ctx.restore();
    },

    hitTest(drawing, pt, view) {
      if (!drawing.anchors || drawing.anchors.length < 3) return false;
      const pts = drawing.anchors.map(a => view.toScreen(a)).filter(Boolean);
      if (pts.length < 3) return false;
      if (pointInPolygon(pt, pts)) return true;
      for (let i = 0; i < pts.length; i++) {
        if (DrawingView.distToSegment(pt, pts[i], pts[(i + 1) % pts.length]) <= 10) return true;
      }
      return false;
    }
  };

  /* =========================================================
     5. ARROW & ARROW MARK UP / DOWN
     ========================================================= */
  const arrowTool = {
    id: 'arrow',
    category: 'shapes',
    section: 'SHAPES',
    label: 'Arrow',
    icon: '<svg viewBox="0 0 24 24"><path d="M5 19L19 5M12 5h7v7" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    anchorsCount: 2,
    createMode: 'clicks',
    implemented: true,
    desktopSoon: true,
    defaultStyle: { color: '#2962ff', lineWidth: 2, lineStyle: 'solid' },
    settingsSchema: [
      { key: 'color', type: 'color', label: 'Color', tab: 'style' },
      { key: 'lineWidth', type: 'number', label: 'Line Width', min: 1, max: 6, tab: 'style' }
    ],

    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || drawing.anchors.length < 2) return;
      const p0 = view.toScreen(drawing.anchors[0]);
      const p1 = view.toScreen(drawing.anchors[1]);
      if (!p0 || !p1) return;
      const style = Object.assign({}, arrowTool.defaultStyle, drawing.style);
      const col = style.color || '#2962ff';
      const lw = isSelected ? (Number(style.lineWidth) || 2) + 0.5 : (Number(style.lineWidth) || 2);

      ctx.save();
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      ctx.lineWidth = lw;
      applyDash(ctx, style.lineStyle);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();

      const dx = p1.x - p0.x, dy = p1.y - p0.y;
      const len = Math.hypot(dx, dy);
      if (len > 4) {
        const ux = dx / len, uy = dy / len;
        const headLen = Math.max(11, lw * 4);
        const headW = Math.max(5.5, lw * 2);
        ctx.beginPath();
        ctx.setLineDash([]);
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p1.x - ux * headLen + uy * headW, p1.y - uy * headLen - ux * headW);
        ctx.lineTo(p1.x - ux * headLen - uy * headW, p1.y - uy * headLen + ux * headW);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    },

    hitTest(drawing, pt, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return false;
      const p0 = view.toScreen(drawing.anchors[0]);
      const p1 = view.toScreen(drawing.anchors[1]);
      if (!p0 || !p1) return false;
      return DrawingView.distToSegment(pt, p0, p1) <= 12;
    }
  };

  function makeArrowMark(id, label, isUp) {
    const defColor = isUp ? '#089981' : '#f23645';
    return {
      id,
      category: 'shapes',
      section: 'SHAPES',
      label,
      icon: isUp
        ? '<svg viewBox="0 0 24 24"><path d="M12 4l7 8h-4.5v8h-5v-8H5z" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linejoin="round"/></svg>'
        : '<svg viewBox="0 0 24 24"><path d="M12 20l7-8h-4.5V4h-5v8H5z" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linejoin="round"/></svg>',
      anchorsCount: 1,
      createMode: 'clicks',
      implemented: true,
      desktopSoon: true,
      defaultStyle: { color: defColor, lineWidth: 2 },
      settingsSchema: [{ key: 'color', type: 'color', label: 'Color', tab: 'style' }],
      render(ctx, drawing, view, isSelected) {
        if (!drawing.anchors || !drawing.anchors.length) return;
        const p = view.toScreen(drawing.anchors[0]);
        if (!p) return;
        const col = drawing.style?.color || defColor;
        const dir = isUp ? -1 : 1;
        ctx.save();
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - 8, p.y - dir * 10);
        ctx.lineTo(p.x - 3, p.y - dir * 10);
        ctx.lineTo(p.x - 3, p.y - dir * 20);
        ctx.lineTo(p.x + 3, p.y - dir * 20);
        ctx.lineTo(p.x + 3, p.y - dir * 10);
        ctx.lineTo(p.x + 8, p.y - dir * 10);
        ctx.closePath();
        ctx.fill();
        if (isSelected) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
        ctx.restore();
      },
      hitTest(drawing, pt, view) {
        if (!drawing.anchors || !drawing.anchors.length) return false;
        const p = view.toScreen(drawing.anchors[0]);
        return !!p && Math.hypot(pt.x - p.x, pt.y - (p.y + (isUp ? 8 : -8))) <= 20;
      }
    };
  }

  /* =========================================================
     6. FREEHAND BRUSH & HIGHLIGHTER
     ========================================================= */
  function makeFreehandTool(cfg) {
    const tool = {
      id: cfg.id,
      category: 'shapes',
      section: 'SHAPES',
      label: cfg.label,
      icon: cfg.icon,
      anchorsCount: 2,
      createMode: 'freehand',
      implemented: true,
      desktopSoon: true,
      defaultStyle: {
        color: cfg.color,
        lineWidth: cfg.lineWidth,
        alpha: cfg.alpha
      },
      settingsSchema: [
        { key: 'color', type: 'color', label: 'Color', tab: 'style' },
        { key: 'lineWidth', type: 'number', label: 'Thickness', min: 1, max: 20, tab: 'style' }
      ],
      render(ctx, drawing, view, isSelected) {
        if (!drawing.anchors || drawing.anchors.length < 2) return;
        const pts = drawing.anchors.map(a => view.toScreen(a)).filter(Boolean);
        if (pts.length < 2) return;
        const style = Object.assign({}, tool.defaultStyle, drawing.style);

        ctx.save();
        ctx.globalAlpha = Number(style.alpha) || 1;
        ctx.strokeStyle = style.color || cfg.color;
        ctx.lineWidth = (Number(style.lineWidth) || cfg.lineWidth) + (isSelected ? 1 : 0);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length - 1; i++) {
          const midX = (pts[i].x + pts[i + 1].x) / 2;
          const midY = (pts[i].y + pts[i + 1].y) / 2;
          ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
        }
        ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
        ctx.stroke();
        ctx.restore();
      },
      hitTest(drawing, pt, view) {
        if (!drawing.anchors || drawing.anchors.length < 2) return false;
        const pts = drawing.anchors.map(a => view.toScreen(a)).filter(Boolean);
        const tol = Math.max(12, (Number(drawing.style?.lineWidth) || cfg.lineWidth) / 2 + 8);
        for (let i = 0; i < pts.length - 1; i++) {
          if (DrawingView.distToSegment(pt, pts[i], pts[i + 1]) <= tol) return true;
        }
        return false;
      }
    };
    return tool;
  }

  const brushTool = makeFreehandTool({
    id: 'brush',
    label: 'Brush',
    color: '#2962ff',
    lineWidth: 3,
    alpha: 1,
    icon: '<svg viewBox="0 0 24 24"><path d="M7 14c-2 1.8-3 3.5-3 4.5 0 1 .8 1.5 1.8 1.5 1 0 2.8-1 4.5-2.8L19 8.5 15.5 5 7 14z" stroke="currentColor" stroke-width="1.7" fill="none"/></svg>'
  });

  const highlighterTool = makeFreehandTool({
    id: 'highlighter',
    label: 'Highlighter',
    color: '#ff9800',
    lineWidth: 14,
    alpha: 0.38,
    icon: '<svg viewBox="0 0 24 24"><path d="M14 3l7 7-9.5 9.5H5v-6.5z" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>'
  });

  /* =========================================================
     7. ANNOTATIONS: TEXT, CALLOUT, PRICE LABEL
     ========================================================= */
  const textTool = {
    id: 'text',
    category: 'annotation',
    section: 'ANNOTATION',
    label: 'Text',
    icon: '<svg viewBox="0 0 24 24"><path d="M5 6h14M12 6v13M9 19h6" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>',
    anchorsCount: 1,
    createMode: 'clicks',
    implemented: true,
    desktopSoon: true,
    openTextOnCreate: true,
    defaultStyle: {
      color: '#2962ff',
      textColor: '#2962ff',
      fontSize: 14,
      bold: false,
      italic: false
    },
    defaultProps: { text: 'Note' },
    settingsSchema: [{ key: 'textColor', type: 'color', label: 'Text Color', tab: 'style' }],

    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || !drawing.anchors.length) return;
      const p = view.toScreen(drawing.anchors[0]);
      if (!p) return;
      const style = Object.assign({}, textTool.defaultStyle, drawing.style);
      const rawText = (drawing.props && drawing.props.text) || 'Note';
      const lines = String(rawText).split(/\r?\n/);
      const fs = Math.max(11, Math.min(32, Number(style.fontSize) || 14));
      const fw = style.bold ? '700 ' : '500 ';
      const fi = style.italic ? 'italic ' : '';
      const isDay = view.getTheme() === 'day';

      ctx.save();
      ctx.font = `${fi}${fw}${fs}px sans-serif`;
      const maxW = Math.max(32, ...lines.map(l => ctx.measureText(l).width));
      const lh = Math.round(fs * 1.28);
      const padX = 8, padY = 5;
      const boxW = maxW + padX * 2;
      const boxH = lines.length * lh + padY * 2;

      if (isSelected) {
        ctx.fillStyle = isDay ? 'rgba(255,255,255,0.9)' : 'rgba(19,23,34,0.88)';
        ctx.strokeStyle = style.color || '#2962ff';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(p.x - padX, p.y - boxH / 2, boxW, boxH, 4);
        else ctx.rect(p.x - padX, p.y - boxH / 2, boxW, boxH);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = style.textColor || style.color || (isDay ? '#131722' : '#EAF6FF');
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const startY = p.y - ((lines.length - 1) * lh) / 2;
      lines.forEach((line, idx) => {
        ctx.fillText(line, p.x, startY + idx * lh);
      });
      ctx.restore();
    },

    hitTest(drawing, pt, view) {
      if (!drawing.anchors || !drawing.anchors.length) return false;
      const p = view.toScreen(drawing.anchors[0]);
      if (!p) return false;
      return pt.x >= p.x - 16 && pt.x <= p.x + 120 && Math.abs(pt.y - p.y) <= 24;
    }
  };

  const calloutTool = {
    id: 'callout',
    category: 'annotation',
    section: 'ANNOTATION',
    label: 'Callout',
    icon: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="11" rx="2" stroke="currentColor" stroke-width="1.6" fill="none"/><path d="M8 15l-3 4 5-4" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>',
    anchorsCount: 2,
    createMode: 'clicks',
    implemented: true,
    desktopSoon: true,
    openTextOnCreate: true,
    defaultStyle: { color: '#2962ff', textColor: '#ffffff', fontSize: 13 },
    defaultProps: { text: 'Callout' },
    settingsSchema: [{ key: 'color', type: 'color', label: 'Bubble Color', tab: 'style' }],

    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || drawing.anchors.length < 2) return;
      const tip = view.toScreen(drawing.anchors[0]);
      const boxPt = view.toScreen(drawing.anchors[1]);
      if (!tip || !boxPt) return;
      const style = Object.assign({}, calloutTool.defaultStyle, drawing.style);
      const rawText = (drawing.props && drawing.props.text) || 'Callout';
      const lines = String(rawText).split(/\r?\n/);
      const fs = Math.max(11, Math.min(28, Number(style.fontSize) || 13));
      const lh = Math.round(fs * 1.25);

      ctx.save();
      ctx.font = `600 ${fs}px sans-serif`;
      const maxW = Math.max(52, ...lines.map(l => ctx.measureText(l).width));
      const boxW = maxW + 18;
      const boxH = lines.length * lh + 12;
      const bx = boxPt.x - boxW / 2;
      const by = boxPt.y - boxH / 2;
      const bg = style.color || '#2962ff';

      // Tail line + bubble
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.lineTo(boxPt.x, boxPt.y);
      ctx.strokeStyle = bg;
      ctx.lineWidth = isSelected ? 2.5 : 1.8;
      ctx.stroke();

      ctx.fillStyle = bg;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(bx, by, boxW, boxH, 6);
      else ctx.rect(bx, by, boxW, boxH);
      ctx.fill();

      ctx.fillStyle = style.textColor || '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const startY = boxPt.y - ((lines.length - 1) * lh) / 2;
      lines.forEach((line, i) => ctx.fillText(line, boxPt.x, startY + i * lh));
      ctx.restore();
    },

    hitTest(drawing, pt, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return false;
      const p0 = view.toScreen(drawing.anchors[0]);
      const p1 = view.toScreen(drawing.anchors[1]);
      if (!p0 || !p1) return false;
      return DrawingView.distToSegment(pt, p0, p1) <= 12 || Math.hypot(pt.x - p1.x, pt.y - p1.y) <= 44;
    }
  };

  const priceLabelTool = {
    id: 'price_label',
    category: 'annotation',
    section: 'ANNOTATION',
    label: 'Price label',
    icon: '<svg viewBox="0 0 24 24"><path d="M4 12l5-5h11v10H9z" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>',
    anchorsCount: 1,
    createMode: 'clicks',
    implemented: true,
    desktopSoon: true,
    defaultStyle: { color: '#2962ff', textColor: '#ffffff' },
    settingsSchema: [{ key: 'color', type: 'color', label: 'Tag Color', tab: 'style' }],

    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || !drawing.anchors.length) return;
      const a0 = drawing.anchors[0];
      const p = view.toScreen(a0);
      if (!p) return;
      const style = Object.assign({}, priceLabelTool.defaultStyle, drawing.style);
      const col = style.color || '#2962ff';
      const txt = Number(a0.price).toFixed(2);
      ctx.save();
      ctx.font = '700 11px sans-serif';
      const w = ctx.measureText(txt).width + 16;
      const h = 22;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + 8, p.y - h / 2);
      ctx.lineTo(p.x + 8 + w, p.y - h / 2);
      ctx.lineTo(p.x + 8 + w, p.y + h / 2);
      ctx.lineTo(p.x + 8, p.y + h / 2);
      ctx.closePath();
      ctx.fill();
      if (isSelected) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.fillStyle = style.textColor || '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, p.x + 8 + w / 2, p.y);
      ctx.restore();
    },

    hitTest(drawing, pt, view) {
      if (!drawing.anchors || !drawing.anchors.length) return false;
      const p = view.toScreen(drawing.anchors[0]);
      return !!p && pt.x >= p.x - 8 && pt.x <= p.x + 90 && Math.abs(pt.y - p.y) <= 18;
    }
  };

  /* =========================================================
     7b. EXTRA SHAPES (Arrow Marker, Rotated Rect, Arc, Curve, Path, Polyline)
     ========================================================= */
  const arrowMarkerTool = {
    id: 'arrow_marker',
    category: 'shapes',
    section: 'SHAPES',
    label: 'Arrow marker',
    icon: '<svg viewBox="0 0 24 24"><path d="M4 18l14-12M11 6h7v7" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>',
    anchorsCount: 2,
    createMode: 'clicks',
    implemented: true,
    desktopSoon: true,
    defaultStyle: { color: '#2962ff', lineWidth: 5 },
    settingsSchema: [{ key: 'color', type: 'color', label: 'Color', tab: 'style' }],
    render(ctx, drawing, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return;
      const p0 = view.toScreen(drawing.anchors[0]), p1 = view.toScreen(drawing.anchors[1]);
      if (!p0 || !p1) return;
      const col = drawing.style?.color || '#2962ff';
      const dx = p1.x - p0.x, dy = p1.y - p0.y, len = Math.hypot(dx, dy) || 1;
      const ux = dx / len, uy = dy / len;
      ctx.save();
      ctx.fillStyle = col;
      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(4, Number(drawing.style?.lineWidth) || 5);
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x - ux * 10, p1.y - uy * 10); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p1.x - ux * 18 + uy * 9, p1.y - uy * 18 - ux * 9);
      ctx.lineTo(p1.x - ux * 18 - uy * 9, p1.y - uy * 18 + ux * 9);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    },
    hitTest(drawing, pt, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return false;
      const p0 = view.toScreen(drawing.anchors[0]), p1 = view.toScreen(drawing.anchors[1]);
      return !!p0 && !!p1 && DrawingView.distToSegment(pt, p0, p1) <= 16;
    }
  };

  const rotatedRectangleTool = {
    id: 'rotated_rectangle',
    category: 'shapes',
    section: 'SHAPES',
    label: 'Rotated rectangle',
    icon: '<svg viewBox="0 0 24 24"><path d="M5 14L13 5l6 6-8 9z" stroke="currentColor" stroke-width="1.7" fill="none"/></svg>',
    anchorsCount: 3,
    createMode: 'clicks',
    implemented: true,
    desktopSoon: true,
    defaultStyle: { color: '#2962ff', fillColor: 'rgba(41, 98, 255, 0.14)', lineWidth: 2 },
    settingsSchema: [{ key: 'color', type: 'color', label: 'Border Color', tab: 'style' }],
    _corners(p0, p1, p2) {
      const dx = p1.x - p0.x, dy = p1.y - p0.y, lenSq = dx * dx + dy * dy;
      let offX = 0, offY = 36;
      if (lenSq > 0) {
        const t = ((p2.x - p0.x) * dx + (p2.y - p0.y) * dy) / lenSq;
        offX = p2.x - (p0.x + t * dx);
        offY = p2.y - (p0.y + t * dy);
      }
      return [p0, p1, { x: p1.x + offX, y: p1.y + offY }, { x: p0.x + offX, y: p0.y + offY }];
    },
    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || drawing.anchors.length < 2) return;
      const p0 = view.toScreen(drawing.anchors[0]), p1 = view.toScreen(drawing.anchors[1]);
      const p2 = view.toScreen(drawing.anchors[2] || drawing.anchors[1]);
      if (!p0 || !p1 || !p2) return;
      const cs = rotatedRectangleTool._corners(p0, p1, p2);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cs[0].x, cs[0].y); cs.slice(1).forEach(c => ctx.lineTo(c.x, c.y)); ctx.closePath();
      ctx.fillStyle = drawing.style?.fillColor || 'rgba(41, 98, 255, 0.14)';
      ctx.fill();
      ctx.strokeStyle = drawing.style?.color || '#2962ff';
      ctx.lineWidth = isSelected ? 2.5 : (Number(drawing.style?.lineWidth) || 2);
      ctx.stroke();
      ctx.restore();
    },
    hitTest(drawing, pt, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return false;
      const p0 = view.toScreen(drawing.anchors[0]), p1 = view.toScreen(drawing.anchors[1]);
      const p2 = view.toScreen(drawing.anchors[2] || drawing.anchors[1]);
      if (!p0 || !p1 || !p2) return false;
      return pointInPolygon(pt, rotatedRectangleTool._corners(p0, p1, p2));
    }
  };

  function makeCurveOrArc(id, label, filled) {
    return {
      id,
      category: 'shapes',
      section: 'SHAPES',
      label,
      icon: filled
        ? '<svg viewBox="0 0 24 24"><path d="M4 17a10 10 0 0 1 16 0" stroke="currentColor" stroke-width="1.8" fill="none"/></svg>'
        : '<svg viewBox="0 0 24 24"><path d="M4 17c4-11 12-11 16-3" stroke="currentColor" stroke-width="1.8" fill="none"/></svg>',
      anchorsCount: 3,
      createMode: 'clicks',
      implemented: true,
      desktopSoon: true,
      defaultStyle: { color: '#2962ff', fillColor: 'rgba(41, 98, 255, 0.14)', lineWidth: 2 },
      settingsSchema: [{ key: 'color', type: 'color', label: 'Color', tab: 'style' }],
      render(ctx, drawing, view, isSelected) {
        if (!drawing.anchors || drawing.anchors.length < 2) return;
        const p0 = view.toScreen(drawing.anchors[0]), p1 = view.toScreen(drawing.anchors[1]), p2 = view.toScreen(drawing.anchors[2] || drawing.anchors[1]);
        if (!p0 || !p1 || !p2) return;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.quadraticCurveTo(p2.x, p2.y, p1.x, p1.y);
        if (filled) {
          ctx.closePath();
          ctx.fillStyle = drawing.style?.fillColor || 'rgba(41, 98, 255, 0.14)';
          ctx.fill();
        }
        ctx.strokeStyle = drawing.style?.color || '#2962ff';
        ctx.lineWidth = isSelected ? 2.6 : 2;
        ctx.stroke();
        ctx.restore();
      },
      hitTest(drawing, pt, view) {
        if (!drawing.anchors || drawing.anchors.length < 2) return false;
        const p0 = view.toScreen(drawing.anchors[0]), p1 = view.toScreen(drawing.anchors[1]);
        return !!p0 && !!p1 && DrawingView.distToSegment(pt, p0, p1) <= 22;
      }
    };
  }

  function makeMultiSegmentShape(id, label, closedFill, withArrowTip) {
    return {
      id,
      category: 'shapes',
      section: 'SHAPES',
      label,
      icon: withArrowTip
        ? '<svg viewBox="0 0 24 24"><path d="M4 17l5-9 5 5 5-8M16 5h3v3" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linejoin="round"/></svg>'
        : '<svg viewBox="0 0 24 24"><path d="M5 17l4-9 6 3 4 7z" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linejoin="round"/></svg>',
      anchorsCount: 4,
      createMode: 'clicks',
      implemented: true,
      desktopSoon: true,
      defaultStyle: { color: '#2962ff', fillColor: 'rgba(41, 98, 255, 0.14)', lineWidth: 2 },
      settingsSchema: [{ key: 'color', type: 'color', label: 'Color', tab: 'style' }],
      render(ctx, drawing, view, isSelected) {
        if (!drawing.anchors || drawing.anchors.length < 2) return;
        const pts = drawing.anchors.map(a => view.toScreen(a)).filter(Boolean);
        if (pts.length < 2) return;
        const col = drawing.style?.color || '#2962ff';
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        pts.slice(1).forEach(p => ctx.lineTo(p.x, p.y));
        if (closedFill && pts.length >= 3) {
          ctx.closePath();
          ctx.fillStyle = drawing.style?.fillColor || 'rgba(41, 98, 255, 0.14)';
          ctx.fill();
        }
        ctx.strokeStyle = col;
        ctx.lineWidth = isSelected ? 2.6 : 2;
        ctx.stroke();
        if (withArrowTip && pts.length >= 2) {
          const a = pts[pts.length - 2], b = pts[pts.length - 1];
          const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
          if (len > 4) {
            const ux = dx / len, uy = dy / len;
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.moveTo(b.x, b.y);
            ctx.lineTo(b.x - ux * 11 + uy * 5.5, b.y - uy * 11 - ux * 5.5);
            ctx.lineTo(b.x - ux * 11 - uy * 5.5, b.y - uy * 11 + ux * 5.5);
            ctx.closePath();
            ctx.fill();
          }
        }
        ctx.restore();
      },
      hitTest(drawing, pt, view) {
        if (!drawing.anchors || drawing.anchors.length < 2) return false;
        const pts = drawing.anchors.map(a => view.toScreen(a)).filter(Boolean);
        if (closedFill && pts.length >= 3 && pointInPolygon(pt, pts)) return true;
        for (let i = 0; i < pts.length - 1; i++) {
          if (DrawingView.distToSegment(pt, pts[i], pts[i + 1]) <= 14) return true;
        }
        return false;
      }
    };
  }

  /* =========================================================
     8. EXTRA ANNOTATIONS & VISUAL STAMPS
     ========================================================= */
  function makeBadgeAnnotation(id, label, kind) {
    const defText = kind === 'table' ? 'Row 1 | Value\nRow 2 | Value' : label;
    return {
      id,
      category: 'annotation',
      section: 'ANNOTATION',
      label,
      icon: kind === 'pin'
        ? '<svg viewBox="0 0 24 24"><path d="M12 21s-6-5.7-6-10a6 6 0 1 1 12 0c0 4.3-6 10-6 10z" stroke="currentColor" stroke-width="1.6" fill="none"/><circle cx="12" cy="11" r="2" fill="currentColor"/></svg>'
        : (kind === 'flag'
          ? '<svg viewBox="0 0 24 24"><path d="M6 3v18M6 4h12l-3 5 3 5H6" stroke="currentColor" stroke-width="1.7" fill="none"/></svg>'
          : '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="12" rx="2" stroke="currentColor" stroke-width="1.6" fill="none"/><path d="M8 10h8M8 14h5" stroke="currentColor" stroke-width="1.5"/></svg>'),
      anchorsCount: 1,
      createMode: 'clicks',
      implemented: true,
      desktopSoon: true,
      openTextOnCreate: kind !== 'pin' && kind !== 'flag',
      defaultStyle: { color: '#2962ff', textColor: '#ffffff', fontSize: 12 },
      defaultProps: { text: defText },
      settingsSchema: [{ key: 'color', type: 'color', label: 'Color', tab: 'style' }],
      render(ctx, drawing, view, isSelected) {
        if (!drawing.anchors || !drawing.anchors.length) return;
        const a0 = drawing.anchors[0], p = view.toScreen(a0);
        if (!p) return;
        const col = drawing.style?.color || '#2962ff';
        const txt = (drawing.props && drawing.props.text) || defText;
        ctx.save();
        if (kind === 'pin') {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(p.x, p.y - 10, 8, Math.PI, 0, false);
          ctx.lineTo(p.x, p.y);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(p.x, p.y - 10, 3, 0, Math.PI * 2); ctx.fill();
        } else if (kind === 'flag') {
          ctx.strokeStyle = col; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - 24); ctx.stroke();
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - 24); ctx.lineTo(p.x + 18, p.y - 19); ctx.lineTo(p.x, p.y - 14);
          ctx.closePath(); ctx.fill();
        } else if (kind === 'table') {
          const rows = String(txt).split(/\r?\n/).slice(0, 4);
          const cw = 132, rh = 20;
          const th = rows.length * rh;
          ctx.fillStyle = view.getTheme() === 'day' ? 'rgba(255,255,255,0.95)' : 'rgba(19,23,34,0.92)';
          ctx.strokeStyle = col; ctx.lineWidth = isSelected ? 2 : 1.2;
          ctx.fillRect(p.x, p.y, cw, th);
          ctx.strokeRect(p.x, p.y, cw, th);
          ctx.font = '600 11px sans-serif';
          ctx.textBaseline = 'middle';
          rows.forEach((r, i) => {
            if (i > 0) {
              ctx.beginPath(); ctx.moveTo(p.x, p.y + i * rh); ctx.lineTo(p.x + cw, p.y + i * rh); ctx.stroke();
            }
            ctx.fillStyle = view.getTheme() === 'day' ? '#131722' : '#EAF6FF';
            ctx.fillText(r.slice(0, 20), p.x + 8, p.y + i * rh + rh / 2);
          });
        } else {
          const labelTxt = kind === 'price_note' ? `${Number(a0.price).toFixed(2)} · ${txt}` : txt;
          ctx.font = '600 12px sans-serif';
          const tw = Math.max(40, ctx.measureText(labelTxt).width + 16);
          const bh = 24;
          ctx.fillStyle = col;
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(p.x + 6, p.y - bh / 2, tw, bh, 5);
          else ctx.rect(p.x + 6, p.y - bh / 2, tw, bh);
          ctx.fill();
          ctx.fillStyle = drawing.style?.textColor || '#ffffff';
          ctx.textBaseline = 'middle';
          ctx.fillText(labelTxt, p.x + 14, p.y);
        }
        ctx.restore();
      },
      hitTest(drawing, pt, view) {
        if (!drawing.anchors || !drawing.anchors.length) return false;
        const p = view.toScreen(drawing.anchors[0]);
        return !!p && Math.hypot(pt.x - p.x, pt.y - p.y) <= 44;
      }
    };
  }

  function makeEmojiStamp(id, label, emoji) {
    return {
      id,
      category: 'icons',
      section: 'ICONS',
      label,
      icon: `<svg viewBox="0 0 24 24"><text x="12" y="17" text-anchor="middle" font-size="16">${emoji}</text></svg>`,
      anchorsCount: 1,
      createMode: 'clicks',
      implemented: true,
      desktopSoon: true,
      defaultStyle: { color: '#2962ff', fontSize: 22 },
      settingsSchema: [],
      render(ctx, drawing, view, isSelected) {
        if (!drawing.anchors || !drawing.anchors.length) return;
        const p = view.toScreen(drawing.anchors[0]);
        if (!p) return;
        ctx.save();
        ctx.font = '22px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(emoji, p.x, p.y);
        if (isSelected) {
          ctx.strokeStyle = '#2962ff';
          ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(p.x, p.y, 16, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
      },
      hitTest(drawing, pt, view) {
        if (!drawing.anchors || !drawing.anchors.length) return false;
        const p = view.toScreen(drawing.anchors[0]);
        return !!p && Math.hypot(pt.x - p.x, pt.y - p.y) <= 22;
      }
    };
  }

  /* =========================================================
     9. ERASER (tap to delete drawings)
     ========================================================= */
  const eraserTool = {
    id: 'eraser',
    category: 'cursor',
    section: 'CURSOR',
    label: 'Eraser',
    icon: '<svg viewBox="0 0 24 24"><path d="M16 4l4 4-9 9H6l-2-2 12-11zM6 17h12" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linejoin="round"/></svg>',
    anchorsCount: 1,
    createMode: 'eraser',
    implemented: true,
    desktopSoon: true,
    defaultStyle: {},
    render() {},
    hitTest() { return false; }
  };

  [
    rectangleTool,
    circleTool,
    ellipseTool,
    triangleTool,
    arrowTool,
    makeArrowMark('arrow_mark_up', 'Arrow mark up', true),
    makeArrowMark('arrow_mark_down', 'Arrow mark down', false),
    brushTool,
    highlighterTool,
    arrowMarkerTool,
    rotatedRectangleTool,
    makeCurveOrArc('arc', 'Arc', true),
    makeCurveOrArc('curve', 'Curve', false),
    makeMultiSegmentShape('path', 'Path', false, true),
    makeMultiSegmentShape('polyline', 'Polyline', true, false),
    textTool,
    calloutTool,
    priceLabelTool,
    makeBadgeAnnotation('anchored_text', 'Anchored text', 'badge'),
    makeBadgeAnnotation('note', 'Note', 'badge'),
    makeBadgeAnnotation('price_note', 'Price note', 'price_note'),
    makeBadgeAnnotation('pin', 'Pin', 'pin'),
    makeBadgeAnnotation('table', 'Table', 'table'),
    makeBadgeAnnotation('comment', 'Comment', 'badge'),
    makeBadgeAnnotation('signpost', 'Signpost', 'badge'),
    makeBadgeAnnotation('flag_mark', 'Flag mark', 'flag'),
    makeEmojiStamp('emoji_picker', 'Bull / Rocket', '🚀'),
    makeEmojiStamp('icon_target', 'Target', '🎯'),
    makeEmojiStamp('icon_fire', 'Hot / Fire', '🔥'),
    makeEmojiStamp('icon_star', 'Star', '⭐'),
    makeEmojiStamp('icon_warn', 'Alert', '⚠️'),
    makeEmojiStamp('icon_check', 'Confirmed', '✅'),
    eraserTool
  ].forEach(t => ToolRegistry.register(t));

  return { rectangleTool, circleTool, ellipseTool, triangleTool, arrowTool, brushTool, highlighterTool, textTool, calloutTool, priceLabelTool, eraserTool };
});
