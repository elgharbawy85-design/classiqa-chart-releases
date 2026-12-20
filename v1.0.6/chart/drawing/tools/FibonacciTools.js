/**
 * ClassiQa Chart — Fibonacci, Pitchfork & Gann Drawing Tools
 * Implements TradingView-parity Fib Retracement, Trend-Based Fib Extension,
 * Fib Channel, Fib Time Zone, Gann Box, and Pitchfork.
 */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../ToolRegistry'), require('../DrawingView'));
  } else {
    factory(root.ToolRegistry, root.DrawingView);
  }
})(typeof self !== 'undefined' ? self : this, function(ToolRegistry, DrawingView) {
  'use strict';

  const FIB_COLORS = {
    0: '#787b86',
    0.236: '#f44336',
    0.382: '#ff9800',
    0.5: '#4caf50',
    0.618: '#009688',
    0.786: '#00bcd4',
    1: '#787b86',
    1.272: '#2196f3',
    1.414: '#9c27b0',
    1.618: '#2962ff',
    2.618: '#e91e63'
  };

  function toRgba(color, alpha) {
    if (!color) return `rgba(41, 98, 255, ${alpha})`;
    if (color.startsWith('rgba(') || color.startsWith('rgb(')) {
      const m = color.match(/\d+(\.\d+)?/g);
      if (m && m.length >= 3) return `rgba(${m[0]}, ${m[1]}, ${m[2]}, ${alpha})`;
    }
    const hex = color.replace('#', '');
    if (hex.length === 3) {
      const r = parseInt(hex[0] + hex[0], 16);
      const g = parseInt(hex[1] + hex[1], 16);
      const b = parseInt(hex[2] + hex[2], 16);
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
    if (hex.length >= 6) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
    return `rgba(41, 98, 255, ${alpha})`;
  }

  function applyDash(ctx, style) {
    if (style === 'dashed') ctx.setLineDash([5, 4]);
    else if (style === 'dotted') ctx.setLineDash([2, 3]);
    else ctx.setLineDash([]);
  }

  function levelColor(ratio, fallback) {
    return FIB_COLORS[ratio] || fallback || '#2962ff';
  }

  function fmtPrice(price) {
    const abs = Math.abs(Number(price) || 0);
    if (abs >= 1000) return Number(price).toFixed(2);
    if (abs >= 1) return Number(price).toFixed(2);
    return Number(price).toFixed(4);
  }

  function drawFibBandSet(ctx, view, levels, priceFn, xStart, xEnd, style, isSelected) {
    const bounds = view.getBounds();
    const isDay = view.getTheme() === 'day';
    const leftX = style.extendLeft ? 0 : Math.min(xStart, xEnd);
    const rightX = style.extendRight ? bounds.width : Math.max(xStart, xEnd);
    const useUniformColor = style.colorMode === 'single';
    const baseColor = style.color || '#2962ff';
    const lw = Number(style.lineWidth) || 1;
    const rows = levels
      .map(r => {
        const price = priceFn(r);
        const y = view.priceToY(price);
        return y == null ? null : { ratio: r, price, y, col: useUniformColor ? baseColor : levelColor(r, baseColor) };
      })
      .filter(Boolean);

    ctx.save();
    if (style.fillBackground !== false && rows.length > 1) {
      for (let i = 0; i < rows.length - 1; i++) {
        const a = rows[i], b = rows[i + 1];
        const top = Math.min(a.y, b.y);
        const h = Math.abs(b.y - a.y);
        if (h < 0.5) continue;
        ctx.fillStyle = toRgba(b.col, 0.085);
        ctx.fillRect(leftX, top, Math.max(2, rightX - leftX), h);
      }
    }

    ctx.font = '600 10.5px sans-serif';
    ctx.textBaseline = 'bottom';
    ctx.textAlign = 'left';

    rows.forEach(row => {
      ctx.beginPath();
      ctx.moveTo(leftX, row.y);
      ctx.lineTo(rightX, row.y);
      ctx.strokeStyle = row.col;
      ctx.lineWidth = isSelected ? lw + 0.5 : lw;
      applyDash(ctx, style.lineStyle);
      ctx.stroke();

      if (style.showLabels !== false) {
        const txt = style.showPrices !== false
          ? `${row.ratio} (${fmtPrice(row.price)})`
          : `${row.ratio}`;
        const labelX = Math.max(4, Math.min(bounds.width - 96, leftX + 4));
        const labelY = row.y - 2;
        ctx.fillStyle = isDay ? row.col : row.col;
        ctx.fillText(txt, labelX, Math.max(12, labelY));
      }
    });
    ctx.restore();
    return { leftX, rightX, rows };
  }

  /* =========================================================
     1. FIB RETRACEMENT
     ========================================================= */
  const fibRetracement = {
    id: 'fib_retracement',
    category: 'fib',
    section: 'FIBONACCI',
    label: 'Fib retracement',
    icon: '<svg viewBox="0 0 24 24"><path d="M3 5h18M3 10h18M3 14h18M3 19h18" stroke="currentColor" stroke-width="1.7" fill="none"/><circle cx="7" cy="19" r="2" fill="currentColor"/><circle cx="17" cy="5" r="2" fill="currentColor"/></svg>',
    anchorsCount: 2,
    createMode: 'clicks',
    implemented: true,
    desktopSoon: true,
    defaultStyle: {
      color: '#2962ff',
      lineWidth: 1,
      lineStyle: 'solid',
      extendLeft: false,
      extendRight: false,
      reverseLevels: false,
      fillBackground: true,
      showLabels: true,
      showPrices: true,
      colorMode: 'levels'
    },
    settingsSchema: [
      { key: 'color', type: 'color', label: 'Trendline Color', tab: 'style' },
      { key: 'lineWidth', type: 'number', label: 'Line Width', min: 1, max: 4, tab: 'style' },
      { key: 'fillBackground', type: 'boolean', label: 'Background Fill', tab: 'style' },
      { key: 'reverseLevels', type: 'boolean', label: 'Reverse Levels', tab: 'style' },
      { key: 'showPrices', type: 'boolean', label: 'Show Prices', tab: 'style' },
      { key: 'extendLeft', type: 'boolean', label: 'Extend Left', tab: 'style' },
      { key: 'extendRight', type: 'boolean', label: 'Extend Right', tab: 'style' }
    ],

    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || drawing.anchors.length < 2) return;
      const a0 = drawing.anchors[0];
      const a1 = drawing.anchors[1];
      const p0 = view.toScreen(a0);
      const p1 = view.toScreen(a1);
      if (!p0 || !p1) return;

      const style = Object.assign({}, fibRetracement.defaultStyle, drawing.style);
      const levels = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
      const span = a0.price - a1.price;
      const priceFn = r => style.reverseLevels ? (a0.price - r * span) : (a1.price + r * span);

      // Diagonal dashed guide between anchor 0 and anchor 1
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.strokeStyle = style.color || '#787b86';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.restore();

      const xMin = Math.min(p0.x, p1.x);
      const xMax = Math.max(p0.x, p1.x);
      const spanX = Math.max(40, xMax - xMin);
      drawFibBandSet(ctx, view, levels, priceFn, xMin, xMin + spanX, style, isSelected);
    },

    hitTest(drawing, pt, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return false;
      const a0 = drawing.anchors[0], a1 = drawing.anchors[1];
      const p0 = view.toScreen(a0), p1 = view.toScreen(a1);
      if (!p0 || !p1) return false;
      if (DrawingView.distToSegment(pt, p0, p1) <= 12) return true;
      const style = Object.assign({}, fibRetracement.defaultStyle, drawing.style);
      const bounds = view.getBounds();
      const leftX = style.extendLeft ? 0 : Math.min(p0.x, p1.x);
      const rightX = style.extendRight ? bounds.width : Math.max(p0.x, p1.x, leftX + 40);
      const topY = Math.min(p0.y, p1.y), botY = Math.max(p0.y, p1.y);
      return pt.x >= leftX - 8 && pt.x <= rightX + 8 && pt.y >= topY - 10 && pt.y <= botY + 10;
    }
  };

  /* =========================================================
     2. TREND-BASED FIB EXTENSION (3 anchors)
     ========================================================= */
  const trendFibExtension = {
    id: 'trend_fib_extension',
    category: 'fib',
    section: 'FIBONACCI',
    label: 'Trend-based fib extension',
    icon: '<svg viewBox="0 0 24 24"><path d="M4 18l5-8 5 4 6-9M4 13h16M4 8h16" stroke="currentColor" stroke-width="1.7" fill="none"/></svg>',
    anchorsCount: 3,
    createMode: 'clicks',
    implemented: true,
    desktopSoon: true,
    defaultStyle: {
      color: '#2962ff',
      lineWidth: 1,
      lineStyle: 'solid',
      extendRight: false,
      fillBackground: true,
      showLabels: true,
      showPrices: true
    },
    settingsSchema: [
      { key: 'color', type: 'color', label: 'Trendline Color', tab: 'style' },
      { key: 'lineWidth', type: 'number', label: 'Line Width', min: 1, max: 4, tab: 'style' },
      { key: 'fillBackground', type: 'boolean', label: 'Background Fill', tab: 'style' },
      { key: 'showPrices', type: 'boolean', label: 'Show Prices', tab: 'style' },
      { key: 'extendRight', type: 'boolean', label: 'Extend Right', tab: 'style' }
    ],

    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || drawing.anchors.length < 2) return;
      const a0 = drawing.anchors[0];
      const a1 = drawing.anchors[1];
      const a2 = drawing.anchors[2] || a1;
      const p0 = view.toScreen(a0), p1 = view.toScreen(a1), p2 = view.toScreen(a2);
      if (!p0 || !p1 || !p2) return;

      const style = Object.assign({}, trendFibExtension.defaultStyle, drawing.style);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.strokeStyle = style.color || '#787b86';
      ctx.lineWidth = 1.3;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.restore();

      const levels = [0, 0.382, 0.5, 0.618, 0.786, 1, 1.618, 2.618];
      const impulse = a1.price - a0.price;
      const priceFn = r => a2.price + r * impulse;
      const width = Math.max(120, Math.abs(p1.x - p0.x));
      drawFibBandSet(ctx, view, levels, priceFn, p2.x, p2.x + width, style, isSelected);
    },

    hitTest(drawing, pt, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return false;
      const a0 = drawing.anchors[0], a1 = drawing.anchors[1], a2 = drawing.anchors[2] || a1;
      const p0 = view.toScreen(a0), p1 = view.toScreen(a1), p2 = view.toScreen(a2);
      if (!p0 || !p1 || !p2) return false;
      if (DrawingView.distToSegment(pt, p0, p1) <= 12) return true;
      if (DrawingView.distToSegment(pt, p1, p2) <= 12) return true;
      const levels = [0, 0.382, 0.5, 0.618, 0.786, 1, 1.618, 2.618];
      const impulse = a1.price - a0.price;
      const width = Math.max(120, Math.abs(p1.x - p0.x));
      for (const r of levels) {
        const y = view.priceToY(a2.price + r * impulse);
        if (y != null && pt.x >= p2.x - 8 && pt.x <= p2.x + width + 8 && Math.abs(pt.y - y) <= 10) return true;
      }
      return false;
    }
  };

  /* =========================================================
     3. FIB CHANNEL (3 anchors)
     ========================================================= */
  const fibChannel = {
    id: 'fib_channel',
    category: 'fib',
    section: 'FIBONACCI',
    label: 'Fib channel',
    icon: '<svg viewBox="0 0 24 24"><path d="M3 18l18-9M3 14l18-9M3 10l18-9" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>',
    anchorsCount: 3,
    createMode: 'clicks',
    implemented: true,
    desktopSoon: true,
    defaultStyle: {
      color: '#2962ff',
      lineWidth: 1,
      lineStyle: 'solid',
      fillBackground: true
    },
    settingsSchema: [
      { key: 'color', type: 'color', label: 'Color', tab: 'style' },
      { key: 'lineWidth', type: 'number', label: 'Line Width', min: 1, max: 4, tab: 'style' },
      { key: 'fillBackground', type: 'boolean', label: 'Background Fill', tab: 'style' }
    ],

    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || drawing.anchors.length < 2) return;
      const p0 = view.toScreen(drawing.anchors[0]);
      const p1 = view.toScreen(drawing.anchors[1]);
      const p2 = view.toScreen(drawing.anchors[2] || drawing.anchors[1]);
      if (!p0 || !p1 || !p2) return;

      const style = Object.assign({}, fibChannel.defaultStyle, drawing.style);
      const dx = p1.x - p0.x, dy = p1.y - p0.y;
      const lenSq = dx * dx + dy * dy;
      let offX = 0, offY = 40;
      if (lenSq > 0) {
        const t = ((p2.x - p0.x) * dx + (p2.y - p0.y) * dy) / lenSq;
        offX = p2.x - (p0.x + t * dx);
        offY = p2.y - (p0.y + t * dy);
      }

      const levels = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.618];
      ctx.save();
      ctx.font = '600 10px sans-serif';
      for (let i = 0; i < levels.length; i++) {
        const r = levels[i];
        const col = levelColor(r, style.color);
        const s = { x: p0.x + offX * r, y: p0.y + offY * r };
        const e = { x: p1.x + offX * r, y: p1.y + offY * r };
        if (style.fillBackground && i > 0) {
          const prevR = levels[i - 1];
          const ps = { x: p0.x + offX * prevR, y: p0.y + offY * prevR };
          const pe = { x: p1.x + offX * prevR, y: p1.y + offY * prevR };
          ctx.beginPath();
          ctx.moveTo(ps.x, ps.y); ctx.lineTo(pe.x, pe.y);
          ctx.lineTo(e.x, e.y); ctx.lineTo(s.x, s.y);
          ctx.closePath();
          ctx.fillStyle = toRgba(col, 0.08);
          ctx.fill();
        }
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(e.x, e.y);
        ctx.strokeStyle = col;
        ctx.lineWidth = isSelected ? (Number(style.lineWidth) || 1) + 0.5 : (Number(style.lineWidth) || 1);
        applyDash(ctx, style.lineStyle);
        ctx.stroke();

        ctx.fillStyle = col;
        ctx.fillText(String(r), e.x + 4, e.y);
      }
      ctx.restore();
    },

    hitTest(drawing, pt, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return false;
      const p0 = view.toScreen(drawing.anchors[0]);
      const p1 = view.toScreen(drawing.anchors[1]);
      const p2 = view.toScreen(drawing.anchors[2] || drawing.anchors[1]);
      if (!p0 || !p1 || !p2) return false;
      const dx = p1.x - p0.x, dy = p1.y - p0.y, lenSq = dx * dx + dy * dy;
      let offX = 0, offY = 40;
      if (lenSq > 0) {
        const t = ((p2.x - p0.x) * dx + (p2.y - p0.y) * dy) / lenSq;
        offX = p2.x - (p0.x + t * dx);
        offY = p2.y - (p0.y + t * dy);
      }
      for (const r of [0, 0.382, 0.5, 0.618, 1, 1.618]) {
        const a = { x: p0.x + offX * r, y: p0.y + offY * r };
        const b = { x: p1.x + offX * r, y: p1.y + offY * r };
        if (DrawingView.distToSegment(pt, a, b) <= 12) return true;
      }
      return false;
    }
  };

  /* =========================================================
     4. FIB TIME ZONE (2 anchors)
     ========================================================= */
  const fibTimeZone = {
    id: 'fib_time_zone',
    category: 'fib',
    section: 'FIBONACCI',
    label: 'Fib time zone',
    icon: '<svg viewBox="0 0 24 24"><path d="M4 3v18M8 3v18M13 3v18M20 3v18" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>',
    anchorsCount: 2,
    createMode: 'clicks',
    implemented: true,
    desktopSoon: true,
    defaultStyle: {
      color: '#2962ff',
      lineWidth: 1,
      lineStyle: 'solid'
    },
    settingsSchema: [
      { key: 'color', type: 'color', label: 'Color', tab: 'style' },
      { key: 'lineWidth', type: 'number', label: 'Line Width', min: 1, max: 4, tab: 'style' }
    ],

    _getZoneXs(drawing, view) {
      const p0 = view.toScreen(drawing.anchors[0]);
      const p1 = view.toScreen(drawing.anchors[1]);
      if (!p0 || !p1) return [];
      const unitX = p1.x - p0.x;
      if (Math.abs(unitX) < 1) return [{ fib: 0, x: p0.x }, { fib: 1, x: p1.x }];
      const bounds = view.getBounds();
      const seq = [0, 1, 2, 3, 5, 8, 13, 21, 34, 55];
      return seq.map(f => ({ fib: f, x: p0.x + f * unitX })).filter(item => item.x >= -20 && item.x <= bounds.width + 20);
    },

    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || drawing.anchors.length < 2) return;
      const p0 = view.toScreen(drawing.anchors[0]);
      const p1 = view.toScreen(drawing.anchors[1]);
      if (!p0 || !p1) return;

      const style = Object.assign({}, fibTimeZone.defaultStyle, drawing.style);
      const bounds = view.getBounds();
      const zones = fibTimeZone._getZoneXs(drawing, view);
      const col = style.color || '#2962ff';

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.strokeStyle = col;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.stroke();

      ctx.font = '600 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      zones.forEach((z, idx) => {
        if (idx > 0 && idx % 2 === 1) {
          const prevX = zones[idx - 1].x;
          ctx.fillStyle = toRgba(col, 0.06);
          ctx.fillRect(Math.min(prevX, z.x), 0, Math.abs(z.x - prevX), bounds.height);
        }
        ctx.beginPath();
        ctx.setLineDash([]);
        ctx.moveTo(z.x, 0);
        ctx.lineTo(z.x, bounds.height);
        ctx.strokeStyle = col;
        ctx.lineWidth = isSelected ? 1.8 : (Number(style.lineWidth) || 1);
        ctx.stroke();

        ctx.fillStyle = col;
        ctx.fillText(String(z.fib), z.x, Math.max(16, bounds.height - 6));
      });
      ctx.restore();
    },

    hitTest(drawing, pt, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return false;
      const zones = fibTimeZone._getZoneXs(drawing, view);
      return zones.some(z => Math.abs(pt.x - z.x) <= 12);
    }
  };

  /* =========================================================
     5. GANN BOX (2 anchors)
     ========================================================= */
  const gannBox = {
    id: 'gann_box',
    category: 'fib',
    section: 'GANN',
    label: 'Gann box',
    icon: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" stroke="currentColor" stroke-width="1.6" fill="none"/><path d="M3 3l18 18M3 21L21 3M12 3v18M3 12h18" stroke="currentColor" stroke-width="1.1" fill="none"/></svg>',
    anchorsCount: 2,
    createMode: 'clicks',
    implemented: true,
    desktopSoon: true,
    defaultStyle: {
      color: '#2962ff',
      fillColor: 'rgba(41, 98, 255, 0.08)',
      lineWidth: 1.5,
      lineStyle: 'solid'
    },
    settingsSchema: [
      { key: 'color', type: 'color', label: 'Color', tab: 'style' },
      { key: 'lineWidth', type: 'number', label: 'Line Width', min: 1, max: 4, tab: 'style' }
    ],

    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || drawing.anchors.length < 2) return;
      const p0 = view.toScreen(drawing.anchors[0]);
      const p1 = view.toScreen(drawing.anchors[1]);
      if (!p0 || !p1) return;

      const x0 = Math.min(p0.x, p1.x), x1 = Math.max(p0.x, p1.x);
      const y0 = Math.min(p0.y, p1.y), y1 = Math.max(p0.y, p1.y);
      const w = x1 - x0, h = y1 - y0;
      const style = Object.assign({}, gannBox.defaultStyle, drawing.style);
      const col = style.color || '#2962ff';

      ctx.save();
      ctx.fillStyle = style.fillColor || toRgba(col, 0.08);
      ctx.fillRect(x0, y0, w, h);

      ctx.strokeStyle = col;
      ctx.lineWidth = isSelected ? 2 : (Number(style.lineWidth) || 1.5);
      ctx.strokeRect(x0, y0, w, h);

      const ratios = [0.25, 0.382, 0.5, 0.618, 0.75];
      ctx.lineWidth = 1;
      ctx.strokeStyle = toRgba(col, 0.6);
      ratios.forEach(r => {
        const gx = x0 + w * r;
        const gy = y0 + h * r;
        ctx.beginPath();
        ctx.moveTo(gx, y0); ctx.lineTo(gx, y1);
        ctx.moveTo(x0, gy); ctx.lineTo(x1, gy);
        ctx.stroke();
      });

      // Gann diagonals
      ctx.beginPath();
      ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
      ctx.moveTo(x0, y1); ctx.lineTo(x1, y0);
      ctx.moveTo(x0, y1); ctx.lineTo(x0 + w * 0.5, y0);
      ctx.moveTo(x0, y1); ctx.lineTo(x1, y0 + h * 0.5);
      ctx.strokeStyle = col;
      ctx.stroke();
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
     6. PITCHFORK FAMILY (3 anchors, shared parametric helper)
     ========================================================= */
  function resolvePitchforkGeometry(p0, p1, p2, variant, bounds) {
    let origin = p0;
    if (variant === 'schiff') origin = { x: p0.x, y: (p0.y + p1.y) / 2 };
    else if (variant === 'modified_schiff') origin = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
    const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
    const vx = mid.x - origin.x, vy = mid.y - origin.y;
    const vLen = Math.hypot(vx, vy) || 1;
    const mult = Math.max(bounds.width, bounds.height) * 2 / vLen;
    const medStart = variant === 'inside' ? { x: (p0.x + mid.x) / 2, y: (p0.y + mid.y) / 2 } : origin;
    return {
      origin,
      medStart,
      medEnd: { x: origin.x + vx * mult, y: origin.y + vy * mult },
      p1End: { x: p1.x + vx * mult, y: p1.y + vy * mult },
      p2End: { x: p2.x + vx * mult, y: p2.y + vy * mult }
    };
  }

  function makePitchfork(id, label, variant) {
    return {
      id,
      category: 'lines',
      section: 'PITCHFORKS',
      label,
      icon: '<svg viewBox="0 0 24 24"><path d="M4 18l7-7m0 0l9-6m-9 6l9 0m-9 0l9 6" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>',
      anchorsCount: 3,
      createMode: 'clicks',
      implemented: true,
      desktopSoon: true,
      defaultStyle: { color: '#2962ff', fillColor: 'rgba(41, 98, 255, 0.08)', lineWidth: 2, lineStyle: 'solid' },
      settingsSchema: [
        { key: 'color', type: 'color', label: 'Color', tab: 'style' },
        { key: 'lineWidth', type: 'number', label: 'Line Width', min: 1, max: 6, tab: 'style' }
      ],
      render(ctx, drawing, view, isSelected) {
        if (!drawing.anchors || drawing.anchors.length < 2) return;
        const p0 = view.toScreen(drawing.anchors[0]);
        const p1 = view.toScreen(drawing.anchors[1]);
        const p2 = view.toScreen(drawing.anchors[2] || drawing.anchors[1]);
        if (!p0 || !p1 || !p2) return;
        const g = resolvePitchforkGeometry(p0, p1, p2, variant, view.getBounds());
        const style = Object.assign({}, this.defaultStyle, drawing.style);
        const col = style.color || '#2962ff';

        ctx.save();
        ctx.fillStyle = style.fillColor || toRgba(col, 0.08);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y); ctx.lineTo(g.p1End.x, g.p1End.y);
        ctx.lineTo(g.p2End.x, g.p2End.y); ctx.lineTo(p2.x, p2.y);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = col;
        ctx.lineWidth = isSelected ? (Number(style.lineWidth) || 2) + 0.5 : (Number(style.lineWidth) || 2);
        applyDash(ctx, style.lineStyle);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y);
        ctx.moveTo(g.medStart.x, g.medStart.y); ctx.lineTo(g.medEnd.x, g.medEnd.y);
        ctx.moveTo(p1.x, p1.y); ctx.lineTo(g.p1End.x, g.p1End.y);
        ctx.moveTo(p2.x, p2.y); ctx.lineTo(g.p2End.x, g.p2End.y);
        ctx.stroke();
        ctx.restore();
      },
      hitTest(drawing, pt, view) {
        if (!drawing.anchors || drawing.anchors.length < 2) return false;
        const p0 = view.toScreen(drawing.anchors[0]);
        const p1 = view.toScreen(drawing.anchors[1]);
        const p2 = view.toScreen(drawing.anchors[2] || drawing.anchors[1]);
        if (!p0 || !p1 || !p2) return false;
        const g = resolvePitchforkGeometry(p0, p1, p2, variant, view.getBounds());
        return DrawingView.distToSegment(pt, g.medStart, g.medEnd) <= 14
          || DrawingView.distToSegment(pt, p1, g.p1End) <= 14
          || DrawingView.distToSegment(pt, p2, g.p2End) <= 14
          || DrawingView.distToSegment(pt, p1, p2) <= 14;
      }
    };
  }

  /* =========================================================
     7. FIB SPEED RESISTANCE FAN (2 anchors)
     ========================================================= */
  const fibSpeedFan = {
    id: 'fib_speed_fan',
    category: 'fib',
    section: 'FIBONACCI',
    label: 'Fib speed resistance fan',
    icon: '<svg viewBox="0 0 24 24"><path d="M4 20L20 4M4 20l16-10M4 20l16-4M4 20L10 4" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>',
    anchorsCount: 2,
    createMode: 'clicks',
    implemented: true,
    desktopSoon: true,
    defaultStyle: { color: '#2962ff', lineWidth: 1.3 },
    settingsSchema: [{ key: 'color', type: 'color', label: 'Color', tab: 'style' }],
    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || drawing.anchors.length < 2) return;
      const p0 = view.toScreen(drawing.anchors[0]);
      const p1 = view.toScreen(drawing.anchors[1]);
      if (!p0 || !p1) return;
      const dx = p1.x - p0.x, dy = p1.y - p0.y;
      const bounds = view.getBounds();
      const ratios = [0.236, 0.382, 0.5, 0.618, 0.786, 1];
      ctx.save();
      ctx.strokeStyle = toRgba(drawing.style?.color || '#2962ff', 0.32);
      ctx.lineWidth = 1;
      ctx.strokeRect(Math.min(p0.x, p1.x), Math.min(p0.y, p1.y), Math.abs(dx), Math.abs(dy));
      ctx.font = '600 9.5px sans-serif';
      const mult = Math.max(bounds.width, bounds.height) * 2 / (Math.hypot(dx, dy) || 1);
      ratios.forEach(r => {
        const col = levelColor(r, '#2962ff');
        const drawRay = (tx, ty) => {
          const rx = tx - p0.x, ry = ty - p0.y;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p0.x + rx * mult, p0.y + ry * mult);
          ctx.strokeStyle = col;
          ctx.lineWidth = isSelected ? 1.8 : 1.2;
          ctx.stroke();
        };
        drawRay(p1.x, p0.y + dy * r);
        if (r < 1) drawRay(p0.x + dx * r, p1.y);
        ctx.fillStyle = col;
        ctx.fillText(String(r), p1.x + 3, p0.y + dy * r);
      });
      ctx.restore();
    },
    hitTest(drawing, pt, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return false;
      const p0 = view.toScreen(drawing.anchors[0]);
      const p1 = view.toScreen(drawing.anchors[1]);
      if (!p0 || !p1) return false;
      const dx = p1.x - p0.x, dy = p1.y - p0.y;
      return [0.382, 0.5, 0.618, 1].some(r =>
        DrawingView.distToRay(pt, p0, { x: p1.x, y: p0.y + dy * r }) <= 14 ||
        DrawingView.distToRay(pt, p0, { x: p0.x + dx * r, y: p1.y }) <= 14
      );
    }
  };

  /* =========================================================
     8. TREND-BASED FIB TIME (3 anchors)
     ========================================================= */
  const trendFibTime = {
    id: 'trend_fib_time',
    category: 'fib',
    section: 'FIBONACCI',
    label: 'Trend-based fib time',
    icon: '<svg viewBox="0 0 24 24"><path d="M3 18l7-10 6 6M7 3v18M13 3v18M20 3v18" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>',
    anchorsCount: 3,
    createMode: 'clicks',
    implemented: true,
    desktopSoon: true,
    defaultStyle: { color: '#2962ff', lineWidth: 1.2 },
    settingsSchema: [{ key: 'color', type: 'color', label: 'Color', tab: 'style' }],
    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || drawing.anchors.length < 2) return;
      const p0 = view.toScreen(drawing.anchors[0]);
      const p1 = view.toScreen(drawing.anchors[1]);
      const p2 = view.toScreen(drawing.anchors[2] || drawing.anchors[1]);
      if (!p0 || !p1 || !p2) return;
      const bounds = view.getBounds();
      const dx = Math.abs(p1.x - p0.x) || 30;
      const ratios = [0, 0.382, 0.5, 0.618, 1, 1.382, 1.618, 2, 2.618];
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y);
      ctx.strokeStyle = '#787b86'; ctx.lineWidth = 1; ctx.setLineDash([4, 4]); ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '600 10px sans-serif';
      ratios.forEach(r => {
        const vx = p2.x + dx * r;
        if (vx < -20 || vx > bounds.width + 20) return;
        const col = levelColor(r, '#2962ff');
        ctx.beginPath();
        ctx.moveTo(vx, 0); ctx.lineTo(vx, bounds.height);
        ctx.strokeStyle = col;
        ctx.lineWidth = isSelected ? 1.8 : 1.2;
        ctx.stroke();
        ctx.fillStyle = col;
        ctx.fillText(String(r), vx + 3, Math.max(18, bounds.height - 8));
      });
      ctx.restore();
    },
    hitTest(drawing, pt, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return false;
      const p0 = view.toScreen(drawing.anchors[0]), p1 = view.toScreen(drawing.anchors[1]);
      const p2 = view.toScreen(drawing.anchors[2] || drawing.anchors[1]);
      if (!p0 || !p1 || !p2) return false;
      const dx = Math.abs(p1.x - p0.x) || 30;
      return [0, 0.382, 0.5, 0.618, 1, 1.618, 2.618].some(r => Math.abs(pt.x - (p2.x + dx * r)) <= 14);
    }
  };

  /* =========================================================
     9. FIB CIRCLES, SPIRAL, SPEED ARCS, WEDGE, PITCHFAN
     ========================================================= */
  const fibCircles = {
    id: 'fib_circles',
    category: 'fib',
    section: 'FIBONACCI',
    label: 'Fib circles',
    icon: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.3" fill="none"/><circle cx="12" cy="12" r="5.5" stroke="currentColor" stroke-width="1.3" fill="none"/><circle cx="12" cy="12" r="2.5" stroke="currentColor" stroke-width="1.3" fill="none"/></svg>',
    anchorsCount: 2,
    createMode: 'clicks',
    implemented: true,
    desktopSoon: true,
    defaultStyle: { color: '#2962ff', lineWidth: 1.3 },
    settingsSchema: [{ key: 'color', type: 'color', label: 'Color', tab: 'style' }],
    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || drawing.anchors.length < 2) return;
      const c = view.toScreen(drawing.anchors[0]), e = view.toScreen(drawing.anchors[1]);
      if (!c || !e) return;
      const R = Math.max(8, Math.hypot(e.x - c.x, e.y - c.y));
      const ratios = [0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.618];
      ctx.save();
      ctx.font = '600 9.5px sans-serif';
      ratios.forEach(r => {
        const rad = R * r;
        const col = levelColor(r, '#2962ff');
        ctx.beginPath();
        ctx.arc(c.x, c.y, rad, 0, Math.PI * 2);
        ctx.strokeStyle = col;
        ctx.lineWidth = isSelected ? 1.8 : 1.2;
        ctx.stroke();
        ctx.fillStyle = col;
        ctx.fillText(String(r), c.x + rad + 2, c.y);
      });
      ctx.restore();
    },
    hitTest(drawing, pt, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return false;
      const c = view.toScreen(drawing.anchors[0]), e = view.toScreen(drawing.anchors[1]);
      if (!c || !e) return false;
      const R = Math.max(8, Math.hypot(e.x - c.x, e.y - c.y));
      const d = Math.hypot(pt.x - c.x, pt.y - c.y);
      return [0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.618].some(r => Math.abs(d - R * r) <= 12);
    }
  };

  const fibSpiral = {
    id: 'fib_spiral',
    category: 'fib',
    section: 'FIBONACCI',
    label: 'Fib spiral',
    icon: '<svg viewBox="0 0 24 24"><path d="M12 12a2 2 0 0 1 2 2 4 4 0 0 1-4 4 6 6 0 0 1-6-6 8 8 0 0 1 8-8 10 10 0 0 1 10 10" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>',
    anchorsCount: 2,
    createMode: 'clicks',
    implemented: true,
    desktopSoon: true,
    defaultStyle: { color: '#2962ff', lineWidth: 1.8 },
    settingsSchema: [{ key: 'color', type: 'color', label: 'Color', tab: 'style' }],
    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || drawing.anchors.length < 2) return;
      const c = view.toScreen(drawing.anchors[0]), e = view.toScreen(drawing.anchors[1]);
      if (!c || !e) return;
      const baseR = Math.max(6, Math.hypot(e.x - c.x, e.y - c.y) * 0.16);
      const baseAng = Math.atan2(e.y - c.y, e.x - c.x);
      ctx.save();
      ctx.strokeStyle = drawing.style?.color || '#2962ff';
      ctx.lineWidth = isSelected ? 2.4 : 1.8;
      ctx.beginPath();
      const phi = 1.6180339;
      for (let i = 0; i <= 140; i++) {
        const theta = (i / 140) * Math.PI * 3.5;
        const r = baseR * Math.pow(phi, theta / (Math.PI / 2));
        const x = c.x + r * Math.cos(baseAng + theta);
        const y = c.y + r * Math.sin(baseAng + theta);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    },
    hitTest(drawing, pt, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return false;
      const c = view.toScreen(drawing.anchors[0]), e = view.toScreen(drawing.anchors[1]);
      if (!c || !e) return false;
      const r = Math.max(30, Math.hypot(e.x - c.x, e.y - c.y) * 1.4);
      return Math.hypot(pt.x - c.x, pt.y - c.y) <= r;
    }
  };

  const fibSpeedArcs = {
    id: 'fib_speed_arcs',
    category: 'fib',
    section: 'FIBONACCI',
    label: 'Fib speed resistance arcs',
    icon: '<svg viewBox="0 0 24 24"><path d="M4 20a16 16 0 0 1 16-16M4 20a11 11 0 0 1 11-11M4 20a6 6 0 0 1 6-6" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>',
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
      const R = Math.max(8, Math.hypot(p1.x - p0.x, p1.y - p0.y));
      const up = p1.y <= p0.y;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y);
      ctx.strokeStyle = '#787b86'; ctx.setLineDash([4, 4]); ctx.stroke();
      ctx.setLineDash([]);
      [0.236, 0.382, 0.5, 0.618, 0.786, 1].forEach(r => {
        const col = levelColor(r, '#2962ff');
        ctx.beginPath();
        ctx.arc(p0.x, p0.y, R * r, up ? Math.PI : 0, up ? 0 : Math.PI, false);
        ctx.strokeStyle = col;
        ctx.lineWidth = isSelected ? 2 : 1.4;
        ctx.stroke();
      });
      ctx.restore();
    },
    hitTest(drawing, pt, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return false;
      const p0 = view.toScreen(drawing.anchors[0]), p1 = view.toScreen(drawing.anchors[1]);
      if (!p0 || !p1) return false;
      const R = Math.max(8, Math.hypot(p1.x - p0.x, p1.y - p0.y));
      const d = Math.hypot(pt.x - p0.x, pt.y - p0.y);
      return [0.236, 0.382, 0.5, 0.618, 0.786, 1].some(r => Math.abs(d - R * r) <= 14);
    }
  };

  const fibWedge = {
    id: 'fib_wedge',
    category: 'fib',
    section: 'FIBONACCI',
    label: 'Fib wedge',
    icon: '<svg viewBox="0 0 24 24"><path d="M4 18L20 6M4 18l16 0M10 18a6 6 0 0 0-1.5-3.6M15 18a11 11 0 0 0-3-6.6" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>',
    anchorsCount: 3,
    createMode: 'clicks',
    implemented: true,
    desktopSoon: true,
    defaultStyle: { color: '#2962ff', lineWidth: 1.5 },
    settingsSchema: [{ key: 'color', type: 'color', label: 'Color', tab: 'style' }],
    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || drawing.anchors.length < 2) return;
      const p0 = view.toScreen(drawing.anchors[0]);
      const p1 = view.toScreen(drawing.anchors[1]);
      const p2 = view.toScreen(drawing.anchors[2] || drawing.anchors[1]);
      if (!p0 || !p1 || !p2) return;
      const a1 = Math.atan2(p1.y - p0.y, p1.x - p0.x);
      let a2 = Math.atan2(p2.y - p0.y, p2.x - p0.x);
      let diff = a2 - a1;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const R = Math.max(12, Math.hypot(p1.x - p0.x, p1.y - p0.y), Math.hypot(p2.x - p0.x, p2.y - p0.y));
      ctx.save();
      ctx.strokeStyle = drawing.style?.color || '#2962ff';
      ctx.lineWidth = isSelected ? 2 : 1.5;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y); ctx.lineTo(p0.x, p0.y); ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
      [0.236, 0.382, 0.5, 0.618, 0.786, 1].forEach(r => {
        ctx.beginPath();
        ctx.arc(p0.x, p0.y, R * r, a1, a1 + diff, diff < 0);
        ctx.strokeStyle = levelColor(r, '#2962ff');
        ctx.lineWidth = 1.2;
        ctx.stroke();
      });
      ctx.restore();
    },
    hitTest(drawing, pt, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return false;
      const p0 = view.toScreen(drawing.anchors[0]), p1 = view.toScreen(drawing.anchors[1]), p2 = view.toScreen(drawing.anchors[2] || drawing.anchors[1]);
      return !!p0 && !!p1 && !!p2 && (DrawingView.distToSegment(pt, p0, p1) <= 14 || DrawingView.distToSegment(pt, p0, p2) <= 14);
    }
  };

  const pitchfan = {
    id: 'pitchfan',
    category: 'fib',
    section: 'FIBONACCI',
    label: 'Pitchfan',
    icon: '<svg viewBox="0 0 24 24"><path d="M4 12l16-8M4 12h16M4 12l16 8M14 7l0 10" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>',
    anchorsCount: 3,
    createMode: 'clicks',
    implemented: true,
    desktopSoon: true,
    defaultStyle: { color: '#2962ff', lineWidth: 1.4 },
    settingsSchema: [{ key: 'color', type: 'color', label: 'Color', tab: 'style' }],
    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || drawing.anchors.length < 2) return;
      const p0 = view.toScreen(drawing.anchors[0]), p1 = view.toScreen(drawing.anchors[1]), p2 = view.toScreen(drawing.anchors[2] || drawing.anchors[1]);
      if (!p0 || !p1 || !p2) return;
      const bounds = view.getBounds();
      ctx.save();
      ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y);
      ctx.strokeStyle = '#787b86'; ctx.lineWidth = 1.2; ctx.stroke();
      [0, 0.25, 0.382, 0.5, 0.618, 0.75, 1].forEach(r => {
        const tx = p1.x + (p2.x - p1.x) * r, ty = p1.y + (p2.y - p1.y) * r;
        const dx = tx - p0.x, dy = ty - p0.y, len = Math.hypot(dx, dy) || 1;
        const mult = Math.max(bounds.width, bounds.height) * 2 / len;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y); ctx.lineTo(p0.x + dx * mult, p0.y + dy * mult);
        ctx.strokeStyle = levelColor(r, drawing.style?.color || '#2962ff');
        ctx.lineWidth = isSelected ? 1.8 : 1.2;
        ctx.stroke();
      });
      ctx.restore();
    },
    hitTest(drawing, pt, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return false;
      const p0 = view.toScreen(drawing.anchors[0]), p1 = view.toScreen(drawing.anchors[1]), p2 = view.toScreen(drawing.anchors[2] || drawing.anchors[1]);
      if (!p0 || !p1 || !p2) return false;
      return [0, 0.5, 1].some(r => DrawingView.distToRay(pt, p0, { x: p1.x + (p2.x - p1.x) * r, y: p1.y + (p2.y - p1.y) * r }) <= 14);
    }
  };

  /* =========================================================
     10. GANN SQUARE FIXED, GANN SQUARE & GANN FAN
     ========================================================= */
  function makeGannSquare(id, label, fixedAspect) {
    return {
      id,
      category: 'fib',
      section: 'GANN',
      label,
      icon: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" stroke="currentColor" stroke-width="1.5" fill="none"/><circle cx="12" cy="12" r="7" stroke="currentColor" stroke-width="1.1" fill="none"/><path d="M4 4l16 16M4 20L20 4" stroke="currentColor" stroke-width="1" fill="none"/></svg>',
      anchorsCount: 2,
      createMode: 'clicks',
      implemented: true,
      desktopSoon: true,
      defaultStyle: { color: '#2962ff', fillColor: 'rgba(41, 98, 255, 0.06)', lineWidth: 1.4 },
      settingsSchema: [{ key: 'color', type: 'color', label: 'Color', tab: 'style' }],
      render(ctx, drawing, view, isSelected) {
        if (!drawing.anchors || drawing.anchors.length < 2) return;
        const p0 = view.toScreen(drawing.anchors[0]), p1 = view.toScreen(drawing.anchors[1]);
        if (!p0 || !p1) return;
        let w = Math.abs(p1.x - p0.x), h = Math.abs(p1.y - p0.y);
        if (fixedAspect) { const s = Math.max(w, h); w = s; h = s; }
        const x0 = Math.min(p0.x, p1.x), y0 = Math.min(p0.y, p1.y);
        const col = drawing.style?.color || '#2962ff';
        ctx.save();
        ctx.fillStyle = drawing.style?.fillColor || toRgba(col, 0.06);
        ctx.fillRect(x0, y0, w, h);
        ctx.strokeStyle = col;
        ctx.lineWidth = isSelected ? 2 : 1.4;
        ctx.strokeRect(x0, y0, w, h);
        [0.25, 0.5, 0.75].forEach(r => {
          ctx.beginPath();
          ctx.moveTo(x0 + w * r, y0); ctx.lineTo(x0 + w * r, y0 + h);
          ctx.moveTo(x0, y0 + h * r); ctx.lineTo(x0 + w, y0 + h * r);
          ctx.strokeStyle = toRgba(col, 0.45);
          ctx.lineWidth = 1;
          ctx.stroke();
        });
        ctx.beginPath();
        ctx.moveTo(x0, y0); ctx.lineTo(x0 + w, y0 + h);
        ctx.moveTo(x0, y0 + h); ctx.lineTo(x0 + w, y0);
        ctx.ellipse(x0 + w / 2, y0 + h / 2, Math.max(2, w / 2), Math.max(2, h / 2), 0, 0, Math.PI * 2);
        ctx.strokeStyle = toRgba(col, 0.7);
        ctx.stroke();
        ctx.restore();
      },
      hitTest(drawing, pt, view) {
        if (!drawing.anchors || drawing.anchors.length < 2) return false;
        const p0 = view.toScreen(drawing.anchors[0]), p1 = view.toScreen(drawing.anchors[1]);
        if (!p0 || !p1) return false;
        return pt.x >= Math.min(p0.x, p1.x) - 8 && pt.x <= Math.max(p0.x, p1.x) + 8
          && pt.y >= Math.min(p0.y, p1.y) - 8 && pt.y <= Math.max(p0.y, p1.y) + 8;
      }
    };
  }

  const gannFan = {
    id: 'gann_fan',
    category: 'fib',
    section: 'GANN',
    label: 'Gann fan',
    icon: '<svg viewBox="0 0 24 24"><path d="M4 20L20 4M4 20l16-11M4 20l16-6M4 20l11-16M4 20l6-16" stroke="currentColor" stroke-width="1.3" fill="none"/></svg>',
    anchorsCount: 2,
    createMode: 'clicks',
    implemented: true,
    desktopSoon: true,
    defaultStyle: { color: '#2962ff', lineWidth: 1.3 },
    settingsSchema: [{ key: 'color', type: 'color', label: 'Color', tab: 'style' }],
    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || drawing.anchors.length < 2) return;
      const p0 = view.toScreen(drawing.anchors[0]), p1 = view.toScreen(drawing.anchors[1]);
      if (!p0 || !p1) return;
      const dx = p1.x - p0.x || 40, dy = p1.y - p0.y || -40;
      const bounds = view.getBounds();
      const mult = Math.max(bounds.width, bounds.height) * 2 / (Math.hypot(dx, dy) || 1);
      const specs = [
        ['1x8', 8, 1], ['1x4', 4, 1], ['1x3', 3, 1], ['1x2', 2, 1],
        ['1x1', 1, 1], ['2x1', 1, 2], ['3x1', 1, 3], ['4x1', 1, 4], ['8x1', 1, 8]
      ];
      ctx.save();
      ctx.font = '600 9.5px sans-serif';
      specs.forEach(([lbl, mx, my]) => {
        const vx = dx * mx, vy = dy * my;
        const len = Math.hypot(vx, vy) || 1;
        const ex = p0.x + (vx / len) * (len * mult), ey = p0.y + (vy / len) * (len * mult);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y); ctx.lineTo(ex, ey);
        ctx.strokeStyle = lbl === '1x1' ? '#ff9800' : (drawing.style?.color || '#2962ff');
        ctx.lineWidth = (lbl === '1x1' || isSelected) ? 1.8 : 1.1;
        ctx.stroke();
        ctx.fillStyle = lbl === '1x1' ? '#ff9800' : (drawing.style?.color || '#2962ff');
        ctx.fillText(lbl, p0.x + vx * 1.15, p0.y + vy * 1.15);
      });
      ctx.restore();
    },
    hitTest(drawing, pt, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return false;
      const p0 = view.toScreen(drawing.anchors[0]), p1 = view.toScreen(drawing.anchors[1]);
      if (!p0 || !p1) return false;
      const dx = p1.x - p0.x || 40, dy = p1.y - p0.y || -40;
      return [[1, 1], [2, 1], [1, 2], [4, 1], [1, 4]].some(([mx, my]) =>
        DrawingView.distToRay(pt, p0, { x: p0.x + dx * mx, y: p0.y + dy * my }) <= 14
      );
    }
  };

  [
    fibRetracement,
    trendFibExtension,
    fibChannel,
    fibTimeZone,
    gannBox,
    makePitchfork('pitchfork', 'Pitchfork', 'standard'),
    makePitchfork('schiff_pitchfork', 'Schiff pitchfork', 'schiff'),
    makePitchfork('modified_schiff_pitchfork', 'Modified Schiff pitchfork', 'modified_schiff'),
    makePitchfork('inside_pitchfork', 'Inside pitchfork', 'inside'),
    fibSpeedFan,
    trendFibTime,
    fibCircles,
    fibSpiral,
    fibSpeedArcs,
    fibWedge,
    pitchfan,
    makeGannSquare('gann_square_fixed', 'Gann square fixed', true),
    makeGannSquare('gann_square', 'Gann square', false),
    gannFan
  ].forEach(t => {
    ToolRegistry.register(t);
  });

  return { fibRetracement, trendFibExtension, fibChannel, fibTimeZone, gannBox, fibSpeedFan, trendFibTime, fibCircles, fibSpiral, fibSpeedArcs, fibWedge, pitchfan, gannFan };
});
