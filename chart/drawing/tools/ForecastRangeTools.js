/**
 * ClassiQa Chart — Forecasting, Positions & Measurement Range Tools
 * TradingView-parity Long Position, Short Position, Price Range,
 * Date Range, Date and Price Range, and ephemeral Measure ruler.
 */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../ToolRegistry'), require('../DrawingView'));
  } else {
    factory(root.ToolRegistry, root.DrawingView);
  }
})(typeof self !== 'undefined' ? self : this, function(ToolRegistry, DrawingView) {
  'use strict';

  function formatDuration(sec) {
    const abs = Math.max(0, Math.round(Math.abs(sec || 0)));
    if (abs < 60) return `${abs}s`;
    const mins = Math.floor(abs / 60);
    if (mins < 60) return `${mins}m`;
    const hrs = Math.floor(mins / 60);
    const remM = mins % 60;
    if (hrs < 24) return remM ? `${hrs}h ${remM}m` : `${hrs}h`;
    const days = Math.floor(hrs / 24);
    const remH = hrs % 24;
    return remH ? `${days}d ${remH}h` : `${days}d`;
  }

  function countBars(anchors, view) {
    if (!anchors || anchors.length < 2) return 0;
    const candles = view.getCandles ? view.getCandles() : [];
    const t0 = Math.min(anchors[0].time, anchors[1].time);
    const t1 = Math.max(anchors[0].time, anchors[1].time);
    if (candles && candles.length >= 2) {
      let count = 0;
      for (let i = 0; i < candles.length; i++) {
        if (candles[i].time >= t0 && candles[i].time <= t1) count++;
      }
      if (count > 0) return Math.max(1, count - 1);
      const step = Math.max(1, candles[1].time - candles[0].time);
      return Math.max(1, Math.round((t1 - t0) / step));
    }
    return 0;
  }

  function drawPill(ctx, text, cx, cy, bgColor, fgColor, bounds) {
    ctx.save();
    ctx.font = '600 11px sans-serif';
    const w = Math.max(54, ctx.measureText(text).width + 14);
    const h = 22;
    const x = Math.max(4, Math.min(bounds.width - w - 4, cx - w / 2));
    const y = Math.max(4, Math.min(bounds.height - h - 4, cy - h / 2));
    ctx.fillStyle = bgColor;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, 4);
    else ctx.rect(x, y, w, h);
    ctx.fill();
    ctx.fillStyle = fgColor || '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + w / 2, y + h / 2);
    ctx.restore();
  }

  function drawArrowHead(ctx, tipX, tipY, dirX, dirY, color) {
    const len = 7, half = 4.5;
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(tipX - dirX * len + dirY * half, tipY - dirY * len - dirX * half);
    ctx.lineTo(tipX - dirX * len - dirY * half, tipY - dirY * len + dirX * half);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function expandPositionAnchors(drawing, view, isLong) {
    const entry = drawing.anchors[0];
    if (!entry) return;
    const candles = view.getCandles ? view.getCandles() : [];
    let barStep = 180;
    let visibleDelta = entry.price * 0.03;
    if (candles && candles.length >= 2) {
      barStep = Math.max(1, candles[candles.length - 1].time - candles[candles.length - 2].time);
      const slice = candles.slice(-90);
      const hi = Math.max(...slice.map(c => c.high));
      const lo = Math.min(...slice.map(c => c.low));
      if (hi > lo) visibleDelta = Math.max(entry.price * 0.015, (hi - lo) * 0.32);
    }
    const tpDelta = visibleDelta;
    const slDelta = visibleDelta * 0.5;
    const rightTime = entry.time + barStep * 20;
    const tpPrice = isLong ? (entry.price + tpDelta) : Math.max(0.0001, entry.price - tpDelta);
    const slPrice = isLong ? Math.max(0.0001, entry.price - slDelta) : (entry.price + slDelta);
    drawing.anchors = [
      { time: entry.time, price: entry.price },
      { time: rightTime, price: tpPrice },
      { time: rightTime, price: slPrice }
    ];
  }

  function renderPosition(ctx, drawing, view, isLong) {
    if (!drawing.anchors || !drawing.anchors.length) return;
    const aEntry = drawing.anchors[0];
    const aTp = drawing.anchors[1] || aEntry;
    const aSl = drawing.anchors[2] || {
      time: aTp.time,
      price: aEntry.price - (aTp.price - aEntry.price) * 0.5
    };
    const pE = view.toScreen(aEntry);
    const pT = view.toScreen(aTp);
    const pS = view.toScreen(aSl);
    if (!pE || !pT || !pS) return;

    const bounds = view.getBounds();
    const xL = Math.min(pE.x, Math.max(pT.x, pS.x));
    const xR = Math.max(pE.x + 24, pT.x, pS.x);
    const w = Math.max(24, xR - xL);
    const midX = xL + w / 2;

    const tpTop = Math.min(pE.y, pT.y);
    const tpH = Math.max(2, Math.abs(pT.y - pE.y));
    const slTop = Math.min(pE.y, pS.y);
    const slH = Math.max(2, Math.abs(pS.y - pE.y));

    const tpColor = '#089981';
    const slColor = '#f23645';

    ctx.save();
    // Profit target box
    ctx.fillStyle = 'rgba(8, 153, 129, 0.22)';
    ctx.fillRect(xL, tpTop, w, tpH);
    ctx.strokeStyle = tpColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(xL, pT.y);
    ctx.lineTo(xL + w, pT.y);
    ctx.stroke();

    // Stop loss box
    ctx.fillStyle = 'rgba(242, 54, 69, 0.22)';
    ctx.fillRect(xL, slTop, w, slH);
    ctx.strokeStyle = slColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(xL, pS.y);
    ctx.lineTo(xL + w, pS.y);
    ctx.stroke();

    // Entry divider line
    ctx.strokeStyle = '#787b86';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(xL, pE.y);
    ctx.lineTo(xL + w, pE.y);
    ctx.stroke();
    ctx.restore();

    const reward = isLong ? (aTp.price - aEntry.price) : (aEntry.price - aTp.price);
    const risk = isLong ? (aEntry.price - aSl.price) : (aSl.price - aEntry.price);
    const rr = Math.abs(risk) > 1e-9 ? (reward / risk).toFixed(2) : '—';
    const tpPct = aEntry.price ? ((reward / aEntry.price) * 100).toFixed(2) : '0.00';
    const slPct = aEntry.price ? ((risk / aEntry.price) * 100).toFixed(2) : '0.00';

    drawPill(ctx, `Target: ${reward.toFixed(2)} (${tpPct}%)`, midX, pT.y + (isLong ? -14 : 14), tpColor, '#ffffff', bounds);
    drawPill(ctx, `R/R Ratio: ${rr}`, midX, pE.y, '#363a45', '#ffffff', bounds);
    drawPill(ctx, `Stop: ${risk.toFixed(2)} (${slPct}%)`, midX, pS.y + (isLong ? 14 : -14), slColor, '#ffffff', bounds);
  }

  function hitTestPosition(drawing, pt, view) {
    if (!drawing.anchors || drawing.anchors.length < 2) return false;
    const pts = drawing.anchors.map(a => view.toScreen(a)).filter(Boolean);
    if (pts.length < 2) return false;
    const xs = pts.map(p => p.x);
    const ys = pts.map(p => p.y);
    return pt.x >= Math.min(...xs) - 8 && pt.x <= Math.max(...xs) + 8
      && pt.y >= Math.min(...ys) - 18 && pt.y <= Math.max(...ys) + 18;
  }

  const longPosition = {
    id: 'long_position',
    category: 'forecast',
    section: 'FORECASTING & MEASURE',
    label: 'Long position',
    icon: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="8" fill="rgba(8,153,129,0.28)" stroke="#089981" stroke-width="1.6"/><rect x="4" y="12" width="16" height="8" fill="rgba(242,54,69,0.28)" stroke="#f23645" stroke-width="1.6"/></svg>',
    anchorsCount: 1,
    createMode: 'clicks',
    implemented: true,
    desktopSoon: true,
    defaultStyle: { color: '#089981', lineWidth: 1 },
    settingsSchema: [],
    onFinalize(drawing, view) { expandPositionAnchors(drawing, view, true); },
    render(ctx, drawing, view) { renderPosition(ctx, drawing, view, true); },
    hitTest: hitTestPosition
  };

  const shortPosition = {
    id: 'short_position',
    category: 'forecast',
    section: 'FORECASTING & MEASURE',
    label: 'Short position',
    icon: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="8" fill="rgba(242,54,69,0.28)" stroke="#f23645" stroke-width="1.6"/><rect x="4" y="12" width="16" height="8" fill="rgba(8,153,129,0.28)" stroke="#089981" stroke-width="1.6"/></svg>',
    anchorsCount: 1,
    createMode: 'clicks',
    implemented: true,
    desktopSoon: true,
    defaultStyle: { color: '#f23645', lineWidth: 1 },
    settingsSchema: [],
    onFinalize(drawing, view) { expandPositionAnchors(drawing, view, false); },
    render(ctx, drawing, view) { renderPosition(ctx, drawing, view, false); },
    hitTest: hitTestPosition
  };

  function makeRangeTool(cfg) {
    const tool = {
      id: cfg.id,
      category: 'forecast',
      section: 'FORECASTING & MEASURE',
      label: cfg.label,
      icon: cfg.icon,
      anchorsCount: 2,
      createMode: 'clicks',
      implemented: true,
      desktopSoon: true,
      ephemeral: !!cfg.ephemeral,
      defaultStyle: {
        color: '#2962ff',
        fillColor: 'rgba(41, 98, 255, 0.14)',
        lineWidth: 1.5
      },
      settingsSchema: [
        { key: 'color', type: 'color', label: 'Color', tab: 'style' }
      ],

      render(ctx, drawing, view, isSelected) {
        if (!drawing.anchors || drawing.anchors.length < 2) return;
        const a0 = drawing.anchors[0], a1 = drawing.anchors[1];
        const p0 = view.toScreen(a0), p1 = view.toScreen(a1);
        if (!p0 || !p1) return;

        const bounds = view.getBounds();
        const x0 = Math.min(p0.x, p1.x), x1 = Math.max(p0.x, p1.x);
        const y0 = Math.min(p0.y, p1.y), y1 = Math.max(p0.y, p1.y);
        const w = Math.max(2, x1 - x0), h = Math.max(2, y1 - y0);
        const isUp = a1.price >= a0.price;
        const style = Object.assign({}, tool.defaultStyle, drawing.style);
        const mainCol = cfg.id === 'measure_ruler'
          ? (isUp ? '#2962ff' : '#f23645')
          : (style.color || '#2962ff');
        const fillCol = cfg.id === 'measure_ruler'
          ? (isUp ? 'rgba(41, 98, 255, 0.16)' : 'rgba(242, 54, 69, 0.16)')
          : (style.fillColor || 'rgba(41, 98, 255, 0.14)');

        ctx.save();
        ctx.fillStyle = fillCol;
        ctx.fillRect(x0, y0, w, h);

        ctx.strokeStyle = mainCol;
        ctx.lineWidth = isSelected ? 2 : 1.4;
        if (cfg.mode === 'price') {
          ctx.beginPath();
          ctx.moveTo(x0, p0.y); ctx.lineTo(x1, p0.y);
          ctx.moveTo(x0, p1.y); ctx.lineTo(x1, p1.y);
          const mx = x0 + w / 2;
          ctx.moveTo(mx, p0.y); ctx.lineTo(mx, p1.y);
          ctx.stroke();
          drawArrowHead(ctx, mx, p1.y, 0, p1.y >= p0.y ? 1 : -1, mainCol);
        } else if (cfg.mode === 'date') {
          ctx.beginPath();
          ctx.moveTo(p0.x, y0); ctx.lineTo(p0.x, y1);
          ctx.moveTo(p1.x, y0); ctx.lineTo(p1.x, y1);
          const my = y0 + h / 2;
          ctx.moveTo(p0.x, my); ctx.lineTo(p1.x, my);
          ctx.stroke();
          drawArrowHead(ctx, p1.x, my, p1.x >= p0.x ? 1 : -1, 0, mainCol);
        } else {
          ctx.strokeRect(x0, y0, w, h);
          const mx = x0 + w / 2, my = y0 + h / 2;
          ctx.beginPath();
          ctx.moveTo(mx, p0.y); ctx.lineTo(mx, p1.y);
          ctx.moveTo(p0.x, my); ctx.lineTo(p1.x, my);
          ctx.stroke();
          drawArrowHead(ctx, mx, p1.y, 0, p1.y >= p0.y ? 1 : -1, mainCol);
          drawArrowHead(ctx, p1.x, my, p1.x >= p0.x ? 1 : -1, 0, mainCol);
        }
        ctx.restore();

        const diff = a1.price - a0.price;
        const pct = a0.price ? (diff / a0.price) * 100 : 0;
        const sign = diff >= 0 ? '+' : '';
        const bars = countBars(drawing.anchors, view);
        const dur = formatDuration(a1.time - a0.time);
        const priceLabel = `${sign}${diff.toFixed(2)} (${sign}${pct.toFixed(2)}%)`;
        const dateLabel = `${bars} bars · ${dur}`;
        const label = cfg.mode === 'price'
          ? priceLabel
          : (cfg.mode === 'date' ? dateLabel : `${priceLabel}  |  ${dateLabel}`);

        const pillY = p1.y >= p0.y ? (y1 + 16) : (y0 - 16);
        drawPill(ctx, label, x0 + w / 2, pillY, mainCol, '#ffffff', bounds);
      },

      hitTest(drawing, pt, view) {
        if (!drawing.anchors || drawing.anchors.length < 2) return false;
        const p0 = view.toScreen(drawing.anchors[0]);
        const p1 = view.toScreen(drawing.anchors[1]);
        if (!p0 || !p1) return false;
        return pt.x >= Math.min(p0.x, p1.x) - 8 && pt.x <= Math.max(p0.x, p1.x) + 8
          && pt.y >= Math.min(p0.y, p1.y) - 10 && pt.y <= Math.max(p0.y, p1.y) + 10;
      }
    };
    return tool;
  }

  const priceRange = makeRangeTool({
    id: 'price_range',
    label: 'Price range',
    mode: 'price',
    icon: '<svg viewBox="0 0 24 24"><path d="M5 5h14M5 19h14M12 5v14M9 8l3-3 3 3M9 16l3 3 3-3" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>'
  });

  const dateRange = makeRangeTool({
    id: 'date_range',
    label: 'Date range',
    mode: 'date',
    icon: '<svg viewBox="0 0 24 24"><path d="M5 5v14M19 5v14M5 12h14M8 9l-3 3 3 3M16 9l3 3-3 3" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>'
  });

  const datePriceRange = makeRangeTool({
    id: 'date_price_range',
    label: 'Date and price range',
    mode: 'both',
    icon: '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="14" stroke="currentColor" stroke-width="1.6" fill="none"/><path d="M12 7v10M7 12h10" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>'
  });

  const measureRuler = makeRangeTool({
    id: 'measure_ruler',
    label: 'Measure',
    mode: 'both',
    ephemeral: true,
    icon: '<svg viewBox="0 0 24 24"><path d="M4 17L17 4l3 3L7 20zM9 12l2 2M12 9l2 2" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>'
  });

  const projectionTool = {
    id: 'projection',
    category: 'forecast',
    section: 'FORECASTING & MEASURE',
    label: 'Projection',
    icon: '<svg viewBox="0 0 24 24"><path d="M4 18a14 14 0 0 1 16-12" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M4 18L20 6" stroke="currentColor" stroke-width="1.2" stroke-dasharray="3 3" fill="none"/></svg>',
    anchorsCount: 3,
    createMode: 'clicks',
    implemented: true,
    desktopSoon: true,
    defaultStyle: { color: '#2962ff', fillColor: 'rgba(41, 98, 255, 0.14)', lineWidth: 2 },
    settingsSchema: [{ key: 'color', type: 'color', label: 'Color', tab: 'style' }],
    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || drawing.anchors.length < 2) return;
      const p0 = view.toScreen(drawing.anchors[0]);
      const p1 = view.toScreen(drawing.anchors[1]);
      const p2 = view.toScreen(drawing.anchors[2] || drawing.anchors[1]);
      if (!p0 || !p1 || !p2) return;
      const col = drawing.style?.color || '#2962ff';
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y);
      ctx.lineTo(p0.x, p0.y);
      ctx.closePath();
      ctx.fillStyle = drawing.style?.fillColor || 'rgba(41, 98, 255, 0.14)';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y);
      ctx.strokeStyle = col;
      ctx.lineWidth = isSelected ? 2.6 : 2;
      ctx.stroke();
      ctx.restore();
    },
    hitTest(drawing, pt, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return false;
      const p0 = view.toScreen(drawing.anchors[0]);
      const p2 = view.toScreen(drawing.anchors[2] || drawing.anchors[1]);
      return !!p0 && !!p2 && DrawingView.distToSegment(pt, p0, p2) <= 22;
    }
  };

  const barsPatternTool = {
    id: 'bars_pattern',
    category: 'forecast',
    section: 'FORECASTING & MEASURE',
    label: 'Bars pattern',
    icon: '<svg viewBox="0 0 24 24"><path d="M5 9v6M9 5v14M13 8v8M17 6v12M21 10v4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    anchorsCount: 2,
    createMode: 'clicks',
    implemented: true,
    desktopSoon: true,
    defaultStyle: { color: '#2962ff', lineWidth: 1.5 },
    settingsSchema: [{ key: 'color', type: 'color', label: 'Color', tab: 'style' }],
    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || drawing.anchors.length < 2) return;
      const a0 = drawing.anchors[0], a1 = drawing.anchors[1];
      const p0 = view.toScreen(a0), p1 = view.toScreen(a1);
      if (!p0 || !p1) return;
      const candles = view.getCandles ? view.getCandles() : [];
      const tMin = Math.min(a0.time, a1.time), tMax = Math.max(a0.time, a1.time);
      const slice = candles.filter(c => c.time >= tMin && c.time <= tMax);
      const xStart = Math.min(p0.x, p1.x), xEnd = Math.max(p0.x, p1.x);
      const spanW = Math.max(24, xEnd - xStart);
      const projStart = xEnd + 8;

      ctx.save();
      ctx.strokeStyle = drawing.style?.color || '#2962ff';
      ctx.lineWidth = isSelected ? 2 : 1.3;
      ctx.fillStyle = 'rgba(41, 98, 255, 0.08)';
      ctx.fillRect(xStart, Math.min(p0.y, p1.y), spanW, Math.max(12, Math.abs(p1.y - p0.y)));
      ctx.strokeRect(xStart, Math.min(p0.y, p1.y), spanW, Math.max(12, Math.abs(p1.y - p0.y)));

      if (slice.length >= 2) {
        const refClose = slice[0].close;
        const deltaPrice = a1.price - slice[0].close;
        const stepX = spanW / slice.length;
        ctx.globalAlpha = 0.72;
        slice.forEach((c, idx) => {
          const cx = projStart + idx * stepX + stepX / 2;
          const yo = view.priceToY(c.open + deltaPrice);
          const yc = view.priceToY(c.close + deltaPrice);
          const yh = view.priceToY(c.high + deltaPrice);
          const yl = view.priceToY(c.low + deltaPrice);
          if (yo == null || yc == null || yh == null || yl == null) return;
          const bull = c.close >= c.open;
          ctx.strokeStyle = bull ? '#089981' : '#f23645';
          ctx.fillStyle = bull ? '#089981' : '#f23645';
          ctx.beginPath(); ctx.moveTo(cx, yh); ctx.lineTo(cx, yl); ctx.stroke();
          ctx.fillRect(cx - Math.max(1.5, stepX * 0.28), Math.min(yo, yc), Math.max(3, stepX * 0.56), Math.max(1.5, Math.abs(yc - yo)));
        });
        void refClose;
      }
      ctx.restore();
    },
    hitTest(drawing, pt, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return false;
      const p0 = view.toScreen(drawing.anchors[0]), p1 = view.toScreen(drawing.anchors[1]);
      return !!p0 && !!p1 && pt.x >= Math.min(p0.x, p1.x) - 8 && pt.x <= Math.max(p0.x, p1.x) + 12
        && pt.y >= Math.min(p0.y, p1.y) - 10 && pt.y <= Math.max(p0.y, p1.y) + 10;
    }
  };

  const ghostFeedTool = {
    id: 'ghost_feed',
    category: 'forecast',
    section: 'FORECASTING & MEASURE',
    label: 'Ghost feed',
    icon: '<svg viewBox="0 0 24 24"><path d="M4 16v-4M9 14v-6M14 11V5M19 9V3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    anchorsCount: 2,
    createMode: 'clicks',
    implemented: true,
    desktopSoon: true,
    defaultStyle: { color: '#089981', lineWidth: 1.5 },
    settingsSchema: [{ key: 'color', type: 'color', label: 'Color', tab: 'style' }],
    render(ctx, drawing, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return;
      const p0 = view.toScreen(drawing.anchors[0]), p1 = view.toScreen(drawing.anchors[1]);
      if (!p0 || !p1) return;
      const count = 14;
      const dx = (p1.x - p0.x) / count;
      const dy = (p1.y - p0.y) / count;
      ctx.save();
      ctx.globalAlpha = 0.65;
      for (let i = 0; i < count; i++) {
        const bx = p0.x + i * dx;
        const wave = Math.sin(i * 1.15) * 14;
        const oY = p0.y + i * dy + wave * 0.4;
        const cY = p0.y + (i + 1) * dy + Math.sin((i + 1) * 1.15) * 14 * 0.4;
        const bull = cY <= oY;
        ctx.strokeStyle = bull ? '#089981' : '#f23645';
        ctx.fillStyle = bull ? '#089981' : '#f23645';
        ctx.beginPath(); ctx.moveTo(bx, Math.min(oY, cY) - 6); ctx.lineTo(bx, Math.max(oY, cY) + 6); ctx.stroke();
        const bw = Math.max(3, Math.abs(dx) * 0.6);
        ctx.fillRect(bx - bw / 2, Math.min(oY, cY), bw, Math.max(2, Math.abs(cY - oY)));
      }
      ctx.restore();
    },
    hitTest(drawing, pt, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return false;
      const p0 = view.toScreen(drawing.anchors[0]), p1 = view.toScreen(drawing.anchors[1]);
      return !!p0 && !!p1 && DrawingView.distToSegment(pt, p0, p1) <= 20;
    }
  };

  const sectorTool = {
    id: 'sector',
    category: 'forecast',
    section: 'FORECASTING & MEASURE',
    label: 'Sector',
    icon: '<svg viewBox="0 0 24 24"><path d="M5 18A13 13 0 0 1 18 5v13z" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>',
    anchorsCount: 3,
    createMode: 'clicks',
    implemented: true,
    desktopSoon: true,
    defaultStyle: { color: '#2962ff', fillColor: 'rgba(41, 98, 255, 0.14)', lineWidth: 1.8 },
    settingsSchema: [{ key: 'color', type: 'color', label: 'Color', tab: 'style' }],
    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || drawing.anchors.length < 2) return;
      const c = view.toScreen(drawing.anchors[0]), p1 = view.toScreen(drawing.anchors[1]), p2 = view.toScreen(drawing.anchors[2] || drawing.anchors[1]);
      if (!c || !p1 || !p2) return;
      const r = Math.max(12, Math.hypot(p1.x - c.x, p1.y - c.y));
      const a1 = Math.atan2(p1.y - c.y, p1.x - c.x);
      const a2 = Math.atan2(p2.y - c.y, p2.x - c.x);
      let diff = a2 - a1;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.arc(c.x, c.y, r, a1, a1 + diff, diff < 0);
      ctx.closePath();
      ctx.fillStyle = drawing.style?.fillColor || 'rgba(41, 98, 255, 0.14)';
      ctx.fill();
      ctx.strokeStyle = drawing.style?.color || '#2962ff';
      ctx.lineWidth = isSelected ? 2.4 : 1.8;
      ctx.stroke();
      ctx.restore();
    },
    hitTest(drawing, pt, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return false;
      const c = view.toScreen(drawing.anchors[0]), p1 = view.toScreen(drawing.anchors[1]);
      if (!c || !p1) return false;
      return Math.hypot(pt.x - c.x, pt.y - c.y) <= Math.max(16, Math.hypot(p1.x - c.x, p1.y - c.y) + 8);
    }
  };

  /* =========================================================
     REAL ANCHORED VWAP & VOLUME PROFILE TOOLS
     ========================================================= */
  const anchoredVwapTool = {
    id: 'anchored_vwap',
    category: 'forecast',
    section: 'FORECASTING & MEASURE',
    label: 'Anchored VWAP',
    icon: '<svg viewBox="0 0 24 24"><path d="M5 17l5-7 4 3 6-8M4 19l16-10" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>',
    anchorsCount: 1,
    createMode: 'clicks',
    implemented: true,
    desktopSoon: true,
    defaultStyle: { color: '#2962ff', lineWidth: 2 },
    settingsSchema: [{ key: 'color', type: 'color', label: 'Line Color', tab: 'style' }],
    _getPoints(drawing, view) {
      const candles = view.getCandles ? view.getCandles() : [];
      const a0 = drawing.anchors && drawing.anchors[0];
      if (!a0 || !candles.length) return [];
      let sumPV = 0, sumV = 0;
      const out = [];
      for (let i = 0; i < candles.length; i++) {
        const c = candles[i];
        if (c.time < a0.time) continue;
        const tp = (c.high + c.low + c.close) / 3;
        const vol = Number(c.volume) > 0 ? Number(c.volume) : 1;
        sumPV += tp * vol;
        sumV += vol;
        const vwap = sumPV / (sumV || 1);
        const x = view.timeToX(c.time);
        const y = view.priceToY(vwap);
        if (x != null && y != null) out.push({ x, y, vwap });
      }
      return out;
    },
    render(ctx, drawing, view, isSelected) {
      const pts = anchoredVwapTool._getPoints(drawing, view);
      if (!pts.length) return;
      ctx.save();
      ctx.strokeStyle = drawing.style?.color || '#2962ff';
      ctx.lineWidth = isSelected ? 2.8 : (Number(drawing.style?.lineWidth) || 2);
      ctx.beginPath();
      pts.forEach((p, idx) => idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
      ctx.stroke();
      const last = pts[pts.length - 1];
      drawPill(ctx, `VWAP ${last.vwap.toFixed(2)}`, last.x - 30, last.y - 14, drawing.style?.color || '#2962ff', '#ffffff', view.getBounds());
      ctx.restore();
    },
    hitTest(drawing, pt, view) {
      const pts = anchoredVwapTool._getPoints(drawing, view);
      for (let i = 0; i < pts.length - 1; i++) {
        if (DrawingView.distToSegment(pt, pts[i], pts[i + 1]) <= 14) return true;
      }
      return pts.length === 1 && Math.hypot(pt.x - pts[0].x, pt.y - pts[0].y) <= 18;
    }
  };

  function makeVolumeProfileTool(id, label, isAnchoredOnly) {
    return {
      id,
      category: 'forecast',
      section: 'FORECASTING & MEASURE',
      label,
      icon: isAnchoredOnly
        ? '<svg viewBox="0 0 24 24"><path d="M5 4v16M5 7h11M5 11h14M5 15h8" stroke="currentColor" stroke-width="1.8" fill="none"/></svg>'
        : '<svg viewBox="0 0 24 24"><path d="M5 4v16M19 4v16M5 8h9M5 12h12M5 16h7" stroke="currentColor" stroke-width="1.7" fill="none"/></svg>',
      anchorsCount: isAnchoredOnly ? 1 : 2,
      createMode: 'clicks',
      implemented: true,
      desktopSoon: true,
      defaultStyle: { color: '#2962ff', pocColor: '#ff9800' },
      settingsSchema: [{ key: 'color', type: 'color', label: 'Profile Color', tab: 'style' }],
      render(ctx, drawing, view, isSelected) {
        if (!drawing.anchors || !drawing.anchors.length) return;
        const candles = view.getCandles ? view.getCandles() : [];
        if (!candles.length) return;
        const a0 = drawing.anchors[0];
        const a1 = isAnchoredOnly ? { time: candles[candles.length - 1].time, price: a0.price } : (drawing.anchors[1] || a0);
        const tMin = Math.min(a0.time, a1.time), tMax = Math.max(a0.time, a1.time);
        const slice = candles.filter(c => c.time >= tMin && c.time <= tMax);
        if (!slice.length) return;

        let lo = Infinity, hi = -Infinity;
        slice.forEach(c => { if (c.low < lo) lo = c.low; if (c.high > hi) hi = c.high; });
        if (!(hi > lo)) return;

        const rows = 22;
        const bins = new Array(rows).fill(0);
        const step = (hi - lo) / rows;
        slice.forEach(c => {
          const mid = (c.high + c.low) / 2;
          const bIdx = Math.min(rows - 1, Math.max(0, Math.floor((mid - lo) / step)));
          bins[bIdx] += Number(c.volume) > 0 ? Number(c.volume) : 1;
        });
        const maxVol = Math.max(...bins, 1);
        let pocIdx = 0;
        bins.forEach((v, idx) => { if (v > bins[pocIdx]) pocIdx = idx; });

        const xL = view.timeToX(tMin) ?? 20;
        const xR = view.timeToX(tMax) ?? (view.getBounds().width - 70);
        const spanW = Math.max(40, Math.abs(xR - xL));
        const maxBarW = Math.min(spanW * 0.65, 110);

        ctx.save();
        for (let i = 0; i < rows; i++) {
          const pBot = lo + i * step;
          const pTop = pBot + step;
          const yTop = view.priceToY(pTop);
          const yBot = view.priceToY(pBot);
          if (yTop == null || yBot == null) continue;
          const bh = Math.max(1.5, Math.abs(yBot - yTop) - 1);
          const bw = (bins[i] / maxVol) * maxBarW;
          const isPoc = i === pocIdx;
          ctx.fillStyle = isPoc ? 'rgba(255, 152, 0, 0.68)' : 'rgba(41, 98, 255, 0.36)';
          ctx.fillRect(Math.min(xL, xR), Math.min(yTop, yBot), bw, bh);
          if (isPoc) {
            const my = (yTop + yBot) / 2;
            ctx.beginPath();
            ctx.moveTo(Math.min(xL, xR), my);
            ctx.lineTo(Math.max(xL, xR), my);
            ctx.strokeStyle = '#ff9800';
            ctx.lineWidth = isSelected ? 2 : 1.5;
            ctx.stroke();
          }
        }
        ctx.restore();
      },
      hitTest(drawing, pt, view) {
        if (!drawing.anchors || !drawing.anchors.length) return false;
        const p0 = view.toScreen(drawing.anchors[0]);
        if (!p0) return false;
        if (isAnchoredOnly) return Math.abs(pt.x - p0.x) <= 60;
        const p1 = view.toScreen(drawing.anchors[1] || drawing.anchors[0]);
        return !!p1 && pt.x >= Math.min(p0.x, p1.x) - 10 && pt.x <= Math.max(p0.x, p1.x) + 10;
      }
    };
  }

  [
    longPosition, shortPosition, priceRange, dateRange, datePriceRange, measureRuler,
    projectionTool, barsPatternTool, ghostFeedTool, sectorTool,
    anchoredVwapTool,
    makeVolumeProfileTool('fixed_volume_profile', 'Fixed range volume profile', false),
    makeVolumeProfileTool('anchored_volume_profile', 'Anchored volume profile', true)
  ].forEach(t => {
    ToolRegistry.register(t);
  });

  return { longPosition, shortPosition, priceRange, dateRange, datePriceRange, measureRuler, anchoredVwapTool };
});
