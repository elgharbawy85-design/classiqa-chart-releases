/**
 * ClassiQa Chart - PaperTradingPanel.js
 * Standalone, zero-dependency Virtual Portfolio / Paper Trading drawer.
 * Shared identically between v1.1.2 (/) and v1.0.6 (/v1.0.6/).
 *
 * Designed with a clean, JSON-serializable schema so Step 3
 * (Cloudflare Worker + Cron Triggers + Telegram alerts) can sync directly.
 */
(function (root) {
  'use strict';

  var VER_TAG = (typeof location !== 'undefined' && /\/v1\.0\.6(\/|$)/.test(location.pathname)) ? 'v106' : 'v112';
  var STORAGE_KEY = 'cq_paper_portfolio_' + VER_TAG;
  var SCHEMA_VERSION = 1;
  var PRESET_BALANCES_USD = [1000, 5000, 10000];
  var PRESET_BALANCES_EGP = [10000, 50000, 100000];
  var DEFAULT_USD_TO_EGP = 50;

  var DEFAULT_STATE = function () {
    return {
      schemaVersion: SCHEMA_VERSION,
      version: VER_TAG,
      currency: 'USD',
      usdToEgp: DEFAULT_USD_TO_EGP,
      initialBalance: 10000,
      cash: 10000,
      riskPct: 2,
      feePct: 0.1,
      positions: [],
      trades: [],
      equityCurve: [{ idx: 0, time: Date.now(), equity: 10000 }],
      prefs: {
        height: 360,
        collapsed: false,
        tab: 'open'
      },
      updatedAt: Date.now()
    };
  };

  // --- Runtime state ---
  var state = loadState();
  var drawerEl = null;
  var navBtn = null;
  var activeLinePosId = null;
  var activePriceLines = [];
  var lastPrices = {}; // symbol -> latest price
  var lastFilledSymbol = '';
  var toastTimer = null;
  var toastMsg = '';
  var toastKind = 'info';
  var scannerObserver = null;
  var pendingHighlightTimer = null;
  var orderDraft = {
    symbol: '',
    side: 'LONG',
    entry: '',
    stopLoss: '',
    takeProfit: '',
    strategy: 'Manual',
    userEditedEntry: false
  };

  // --- Storage helpers ---
  function loadState() {
    var base = DEFAULT_STATE();
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return base;
      var initBal = toPositiveNum(parsed.initialBalance, 10000);
      var currency = parsed.currency === 'EGP' ? 'EGP' : 'USD';
      var usdToEgp = toPositiveNum(parsed.usdToEgp, DEFAULT_USD_TO_EGP);
      var cash = isFiniteNum(parsed.cash) ? Number(parsed.cash) : initBal;
      var riskPct = clamp(toNum(parsed.riskPct, 2), 0.1, 100);
      var feePct = clamp(toNum(parsed.feePct, 0.1), 0, 10);
      var positions = Array.isArray(parsed.positions) ? parsed.positions.filter(isValidPosition) : [];
      var trades = Array.isArray(parsed.trades) ? parsed.trades.filter(isValidTrade) : [];
      var curve = Array.isArray(parsed.equityCurve) && parsed.equityCurve.length
        ? parsed.equityCurve.filter(function (p) { return p && isFiniteNum(p.equity); })
        : [{ idx: 0, time: Date.now(), equity: initBal }];
      var prefs = Object.assign({}, base.prefs, parsed.prefs && typeof parsed.prefs === 'object' ? parsed.prefs : {});
      if (prefs.tab !== 'open' && prefs.tab !== 'history' && prefs.tab !== 'equity') prefs.tab = 'open';
      prefs.height = clamp(toNum(prefs.height, 360), 160, Math.round((root.innerHeight || 900) * 0.78));
      prefs.collapsed = !!prefs.collapsed;
      return {
        schemaVersion: SCHEMA_VERSION,
        version: VER_TAG,
        currency: currency,
        usdToEgp: usdToEgp,
        initialBalance: initBal,
        cash: cash,
        riskPct: riskPct,
        feePct: feePct,
        positions: positions,
        trades: trades,
        equityCurve: curve,
        prefs: prefs,
        updatedAt: parsed.updatedAt || Date.now()
      };
    } catch (e) {
      return base;
    }
  }

  function saveState() {
    state.schemaVersion = SCHEMA_VERSION;
    state.version = VER_TAG;
    state.updatedAt = Date.now();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {}
  }

  function isFiniteNum(v) {
    return typeof v === 'number' && isFinite(v);
  }

  function toNum(v, fallback) {
    var n = Number(v);
    return isFinite(n) ? n : fallback;
  }

  function toPositiveNum(v, fallback) {
    var n = Number(v);
    return (isFinite(n) && n > 0) ? n : fallback;
  }

  function clamp(n, min, max) {
    return Math.max(min, Math.min(max, n));
  }

  function isValidPosition(p) {
    return p && typeof p.id === 'string' && typeof p.symbol === 'string' &&
      (p.side === 'LONG' || p.side === 'SHORT') &&
      isFiniteNum(p.entry) && p.entry > 0 &&
      isFiniteNum(p.qty) && p.qty > 0;
  }

  function isValidTrade(t) {
    return t && typeof t.id === 'string' && typeof t.symbol === 'string' &&
      isFiniteNum(t.realizedPnl);
  }

  // --- Market data helpers (strictly read-only) ---
  function getCurrentSymbol() {
    try {
      if (typeof root.getPineChartContext === 'function') {
        var ctx = root.getPineChartContext();
        if (ctx && ctx.symbol) return String(ctx.symbol).toUpperCase();
      }
    } catch (e) {}
    if (root.symbol) return String(root.symbol).toUpperCase();
    return 'SOLUSDT';
  }

  function getLivePrice() {
    var s = root.candleSeries;
    if (s && typeof s.data === 'function') {
      try {
        var d = s.data();
        if (Array.isArray(d) && d.length > 0) {
          var last = d[d.length - 1];
          if (last && isFinite(Number(last.close)) && Number(last.close) > 0) {
            return Number(last.close);
          }
        }
      } catch (e) {}
    }
    return null;
  }

  function getLatestPriceForSymbol(sym) {
    var key = String(sym || '').toUpperCase();
    var activeSym = getCurrentSymbol();
    if (key === activeSym) {
      var lp = getLivePrice();
      if (lp != null) {
        lastPrices[key] = lp;
        return lp;
      }
    }
    return isFiniteNum(lastPrices[key]) ? lastPrices[key] : null;
  }

  // --- Formatting helpers ---
  function getCurrencyMultiplier() {
    return state.currency === 'EGP' ? toPositiveNum(state.usdToEgp, DEFAULT_USD_TO_EGP) : 1;
  }

  function fmtMoney(n) {
    var v = (isFinite(Number(n)) ? Number(n) : 0) * getCurrencyMultiplier();
    var sign = v < 0 ? '-' : '';
    var numStr = Math.abs(v).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
    return state.currency === 'EGP' ? (sign + numStr + ' EGP') : (sign + '$' + numStr);
  }

  function fmtSignedMoney(n) {
    var v = (isFinite(Number(n)) ? Number(n) : 0) * getCurrencyMultiplier();
    var sign = v > 0 ? '+' : (v < 0 ? '-' : '');
    var numStr = Math.abs(v).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
    return state.currency === 'EGP' ? (sign + numStr + ' EGP') : (sign + '$' + numStr);
  }

  function fmtPct(n) {
    var v = isFinite(Number(n)) ? Number(n) : 0;
    var sign = v > 0 ? '+' : '';
    return sign + v.toFixed(2) + '%';
  }

  function fmtPrice(p) {
    var v = Number(p);
    if (!isFinite(v) || v <= 0) return '-';
    if (v >= 1000) return v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (v >= 1) return v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
    return v.toFixed(6);
  }

  function fmtQty(q) {
    var v = Number(q);
    if (!isFinite(v) || v <= 0) return '0';
    if (v >= 100) return v.toFixed(2);
    if (v >= 1) return v.toFixed(4);
    return v.toFixed(6);
  }

  function fmtTime(ms) {
    var d = new Date(ms || Date.now());
    if (isNaN(d.getTime())) return '-';
    var p = function (x) { return String(x).padStart(2, '0'); };
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(msg, kind) {
    toastMsg = msg;
    toastKind = kind || 'info';
    if (toastTimer) clearTimeout(toastTimer);
    renderToast();
    toastTimer = setTimeout(function () {
      toastMsg = '';
      renderToast();
    }, 3500);
  }

  function renderToast() {
    if (!drawerEl) return;
    var el = drawerEl.querySelector('#cqPaperToast');
    if (!el) return;
    if (!toastMsg) {
      el.style.display = 'none';
      el.textContent = '';
      return;
    }
    el.style.display = 'inline-flex';
    el.className = 'cq-pt-toast ' + toastKind;
    el.textContent = toastMsg;
  }

  // --- Portfolio math ---
  function calcPositionUnrealized(pos, priceOverride) {
    var mark = isFiniteNum(priceOverride) && priceOverride > 0
      ? priceOverride
      : (getLatestPriceForSymbol(pos.symbol) || pos.lastPrice || pos.entry);
    var dir = pos.side === 'SHORT' ? -1 : 1;
    var grossPnl = (mark - pos.entry) * pos.qty * dir;
    var estExitFee = mark * pos.qty * (state.feePct / 100);
    var netPnl = grossPnl - estExitFee;
    var notional = pos.entry * pos.qty;
    var pct = notional > 0 ? (netPnl / notional) * 100 : 0;
    return { mark: mark, grossPnl: grossPnl, netPnl: netPnl, pct: pct, notional: notional };
  }

  function computeMetrics() {
    var usedMargin = 0;
    var openPnl = 0;
    for (var i = 0; i < state.positions.length; i++) {
      var pos = state.positions[i];
      var u = calcPositionUnrealized(pos);
      usedMargin += pos.notional || (pos.entry * pos.qty);
      openPnl += u.netPnl;
    }
    // Cash already has entry fees & reserved notional deducted while open.
    var equity = state.cash + usedMargin + openPnl;
    var realizedPnl = 0;
    var wins = 0;
    for (var j = 0; j < state.trades.length; j++) {
      var t = state.trades[j];
      realizedPnl += t.realizedPnl;
      if (t.realizedPnl > 0) wins++;
    }
    var closedCount = state.trades.length;
    var winRate = closedCount > 0 ? (wins / closedCount) * 100 : 0;
    var initBal = state.initialBalance > 0 ? state.initialBalance : 10000;
    var openPnlPct = equity > 0 ? (openPnl / initBal) * 100 : 0;
    var realizedPnlPct = (realizedPnl / initBal) * 100;
    return {
      cash: state.cash,
      usedMargin: usedMargin,
      equity: equity,
      openPnl: openPnl,
      openPnlPct: openPnlPct,
      realizedPnl: realizedPnl,
      realizedPnlPct: realizedPnlPct,
      winRate: winRate,
      wins: wins,
      openCount: state.positions.length,
      closedCount: closedCount
    };
  }

  function calcPositionSizing(entry, stopLoss, riskPctOverride, feePctOverride) {
    var m = computeMetrics();
    var equity = Math.max(0, m.equity);
    var availCash = Math.max(0, state.cash);
    var e = Number(entry);
    var sl = Number(stopLoss);
    var rPct = clamp(toNum(riskPctOverride, state.riskPct), 0.1, 100);
    var fPct = clamp(toNum(feePctOverride, state.feePct), 0, 10);

    if (!isFinite(e) || e <= 0 || availCash <= 0) {
      return { qty: 0, notional: 0, entryFee: 0, riskAmount: 0, capped: false };
    }

    var targetRisk = equity * (rPct / 100);
    var hasValidSl = isFinite(sl) && sl > 0 && Math.abs(e - sl) > 1e-12;
    var qty = 0;
    if (hasValidSl) {
      qty = targetRisk / Math.abs(e - sl);
    } else {
      // Fallback: allocate Equity * Risk% when no Stop Loss is provided
      qty = targetRisk / e;
    }

    var maxQtyByCash = availCash / (e * (1 + fPct / 100));
    var capped = false;
    if (qty > maxQtyByCash) {
      qty = maxQtyByCash;
      capped = true;
    }
    if (!isFinite(qty) || qty <= 0) {
      return { qty: 0, notional: 0, entryFee: 0, riskAmount: 0, capped: false };
    }

    var notional = qty * e;
    var entryFee = notional * (fPct / 100);
    var actualRisk = hasValidSl ? qty * Math.abs(e - sl) : notional;
    return { qty: qty, notional: notional, entryFee: entryFee, riskAmount: actualRisk, capped: capped };
  }

  // --- Trade actions ---
  function genId(prefix) {
    return (prefix || 'pt') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function openPaperTrade(opts) {
    opts = opts || {};
    var symbol = String(opts.symbol || getCurrentSymbol()).trim().toUpperCase();
    var side = String(opts.side || 'LONG').trim().toUpperCase();
    if (side === 'BUY' || side === 'BULL' || side === 'BULLISH') side = 'LONG';
    if (side === 'SELL' || side === 'BEAR' || side === 'BEARISH') side = 'SHORT';
    if (side !== 'LONG' && side !== 'SHORT') side = 'LONG';

    var entry = Number(opts.entry);
    if (!isFinite(entry) || entry <= 0) {
      entry = getLatestPriceForSymbol(symbol) || 0;
    }
    if (!symbol || !isFinite(entry) || entry <= 0) {
      showToast('Invalid symbol or entry price.', 'err');
      return null;
    }

    var sl = (opts.stopLoss !== '' && opts.stopLoss != null && isFinite(Number(opts.stopLoss)) && Number(opts.stopLoss) > 0)
      ? Number(opts.stopLoss) : null;
    var tp = (opts.takeProfit !== '' && opts.takeProfit != null && isFinite(Number(opts.takeProfit)) && Number(opts.takeProfit) > 0)
      ? Number(opts.takeProfit) : null;

    // Validate directional sanity for SL/TP when provided
    if (side === 'LONG') {
      if (sl != null && sl >= entry) {
        showToast('LONG Stop Loss must be below Entry.', 'err');
        return null;
      }
      if (tp != null && tp <= entry) {
        showToast('LONG Take Profit must be above Entry.', 'err');
        return null;
      }
    } else {
      if (sl != null && sl <= entry) {
        showToast('SHORT Stop Loss must be above Entry.', 'err');
        return null;
      }
      if (tp != null && tp >= entry) {
        showToast('SHORT Take Profit must be below Entry.', 'err');
        return null;
      }
    }

    var sizing = calcPositionSizing(entry, sl, state.riskPct, state.feePct);
    if (sizing.qty <= 0 || sizing.notional + sizing.entryFee > state.cash + 1e-6) {
      showToast('Insufficient available cash for this trade.', 'err');
      return null;
    }

    var pos = {
      id: genId('pos'),
      symbol: symbol,
      side: side,
      entry: entry,
      qty: sizing.qty,
      notional: sizing.notional,
      stopLoss: sl,
      takeProfit: tp,
      entryFee: sizing.entryFee,
      riskAmount: sizing.riskAmount,
      lastPrice: entry,
      strategy: opts.strategy ? String(opts.strategy).slice(0, 64) : 'Manual',
      openedAt: Date.now()
    };

    state.cash = Math.max(0, state.cash - (pos.notional + pos.entryFee));
    state.positions.unshift(pos);
    lastPrices[symbol] = entry;
    saveState();

    // Focus lines if active symbol matches
    if (symbol === getCurrentSymbol()) {
      drawPositionLines(pos);
    }

    showToast('Opened ' + side + ' ' + symbol + ' @ ' + fmtPrice(entry) + (sizing.capped ? ' (cash-capped)' : ''), 'ok');
    renderDrawer();
    return pos;
  }

  function closePosition(posId, exitPriceOverride, reason) {
    var idx = -1;
    for (var i = 0; i < state.positions.length; i++) {
      if (state.positions[i].id === posId) {
        idx = i;
        break;
      }
    }
    if (idx === -1) return null;
    var pos = state.positions[idx];
    var exitPrice = (isFiniteNum(exitPriceOverride) && exitPriceOverride > 0)
      ? exitPriceOverride
      : (getLatestPriceForSymbol(pos.symbol) || pos.lastPrice || pos.entry);

    var dir = pos.side === 'SHORT' ? -1 : 1;
    var grossPnl = (exitPrice - pos.entry) * pos.qty * dir;
    var exitFee = exitPrice * pos.qty * (state.feePct / 100);
    var totalFees = (pos.entryFee || 0) + exitFee;
    var realizedPnl = grossPnl - totalFees;
    var notional = pos.notional || (pos.entry * pos.qty);
    var realizedPnlPct = notional > 0 ? (realizedPnl / notional) * 100 : 0;

    // Return reserved notional + grossPnl - exitFee (entryFee was deducted on open)
    state.cash = Math.max(0, state.cash + notional + grossPnl - exitFee);
    state.positions.splice(idx, 1);

    var trade = {
      id: genId('trd'),
      symbol: pos.symbol,
      side: pos.side,
      entry: pos.entry,
      exitPrice: exitPrice,
      qty: pos.qty,
      notional: notional,
      stopLoss: pos.stopLoss,
      takeProfit: pos.takeProfit,
      entryFee: pos.entryFee || 0,
      exitFee: exitFee,
      totalFees: totalFees,
      realizedPnl: realizedPnl,
      realizedPnlPct: realizedPnlPct,
      closeReason: reason || 'MANUAL',
      strategy: pos.strategy || 'Manual',
      openedAt: pos.openedAt,
      closedAt: Date.now()
    };

    state.trades.unshift(trade);
    var mAfter = computeMetrics();
    state.equityCurve.push({
      idx: state.trades.length,
      time: trade.closedAt,
      equity: mAfter.equity,
      symbol: trade.symbol,
      pnl: trade.realizedPnl
    });
    if (state.equityCurve.length > 500) {
      state.equityCurve = state.equityCurve.slice(state.equityCurve.length - 500);
    }

    if (activeLinePosId === posId) clearPositionLines();
    saveState();

    var label = trade.closeReason === 'TP' ? 'TP HIT' : (trade.closeReason === 'SL' ? 'SL HIT' : 'Closed');
    showToast(label + ': ' + trade.symbol + ' ' + fmtSignedMoney(trade.realizedPnl), trade.realizedPnl >= 0 ? 'ok' : 'err');
    renderDrawer();
    return trade;
  }

  function resetAccount(newBalance) {
    var bal = toPositiveNum(newBalance, state.initialBalance || 10000);
    clearPositionLines();
    state.initialBalance = bal;
    state.cash = bal;
    state.positions = [];
    state.trades = [];
    state.equityCurve = [{ idx: 0, time: Date.now(), equity: bal }];
    saveState();
    showToast('Account reset to ' + fmtMoney(bal), 'ok');
    renderDrawer();
  }

  // --- Live mark-to-market & auto TP/SL ---
  function updatePrice(symbol, price) {
    var sym = String(symbol || '').toUpperCase();
    var p = Number(price);
    if (!sym || !isFinite(p) || p <= 0) return;
    lastPrices[sym] = p;

    var toClose = [];
    var changed = false;
    for (var i = 0; i < state.positions.length; i++) {
      var pos = state.positions[i];
      if (pos.symbol !== sym) continue;
      if (pos.lastPrice !== p) {
        pos.lastPrice = p;
        changed = true;
      }
      if (pos.side === 'LONG') {
        if (pos.stopLoss != null && p <= pos.stopLoss) {
          toClose.push({ id: pos.id, price: pos.stopLoss, reason: 'SL' });
        } else if (pos.takeProfit != null && p >= pos.takeProfit) {
          toClose.push({ id: pos.id, price: pos.takeProfit, reason: 'TP' });
        }
      } else {
        if (pos.stopLoss != null && p >= pos.stopLoss) {
          toClose.push({ id: pos.id, price: pos.stopLoss, reason: 'SL' });
        } else if (pos.takeProfit != null && p <= pos.takeProfit) {
          toClose.push({ id: pos.id, price: pos.takeProfit, reason: 'TP' });
        }
      }
    }

    if (toClose.length) {
      for (var j = 0; j < toClose.length; j++) {
        closePosition(toClose[j].id, toClose[j].price, toClose[j].reason);
      }
    } else if (changed && drawerEl && drawerEl.classList.contains('open')) {
      updateLiveDomOnly();
    }
  }

  // --- Chart Price Lines (temporary, isolated from DrawingEngine) ---
  function clearPositionLines() {
    var s = root.candleSeries;
    if (s && typeof s.removePriceLine === 'function' && activePriceLines.length) {
      for (var i = 0; i < activePriceLines.length; i++) {
        try { s.removePriceLine(activePriceLines[i]); } catch (e) {}
      }
    }
    activePriceLines = [];
    activeLinePosId = null;
  }

  function drawPositionLines(pos) {
    clearPositionLines();
    if (!pos) return;
    var s = root.candleSeries;
    if (!s || typeof s.createPriceLine !== 'function') return;
    if (pos.symbol !== getCurrentSymbol()) return;

    var lines = [];
    try {
      lines.push(s.createPriceLine({
        price: pos.entry,
        color: '#12D6E8',
        lineWidth: 1,
        lineStyle: 2,
        axisLabelVisible: true,
        title: 'PAPER ' + pos.side + ' ENTRY'
      }));
      if (pos.takeProfit != null && pos.takeProfit > 0) {
        lines.push(s.createPriceLine({
          price: pos.takeProfit,
          color: '#08D7B0',
          lineWidth: 1,
          lineStyle: 2,
          axisLabelVisible: true,
          title: 'PAPER TP'
        }));
      }
      if (pos.stopLoss != null && pos.stopLoss > 0) {
        lines.push(s.createPriceLine({
          price: pos.stopLoss,
          color: '#FF5268',
          lineWidth: 1,
          lineStyle: 2,
          axisLabelVisible: true,
          title: 'PAPER SL'
        }));
      }
      activePriceLines = lines;
      activeLinePosId = pos.id;
    } catch (e) {}
  }

  function focusPositionOnChart(posId) {
    var pos = null;
    for (var i = 0; i < state.positions.length; i++) {
      if (state.positions[i].id === posId) { pos = state.positions[i]; break; }
    }
    if (!pos) return;

    var curSym = getCurrentSymbol();
    if (pos.symbol !== curSym && typeof root.selectSymbol === 'function') {
      clearPositionLines();
      try { root.selectSymbol(pos.symbol); } catch (e) {}
      if (pendingHighlightTimer) clearTimeout(pendingHighlightTimer);
      var tries = 0;
      pendingHighlightTimer = setInterval(function () {
        tries++;
        if (getCurrentSymbol() === pos.symbol && getLivePrice() != null) {
          clearInterval(pendingHighlightTimer);
          pendingHighlightTimer = null;
          drawPositionLines(pos);
        } else if (tries > 20) {
          clearInterval(pendingHighlightTimer);
          pendingHighlightTimer = null;
        }
      }, 250);
    } else {
      if (activeLinePosId === pos.id) {
        clearPositionLines();
      } else {
        drawPositionLines(pos);
      }
    }
    renderDrawer();
  }

  // --- SVG Equity Curve ---
  function buildEquitySvg() {
    var curve = state.equityCurve || [];
    var base = state.initialBalance || 10000;
    if (curve.length < 2) {
      return '<div class="cq-pt-empty">Close at least one paper trade to plot your equity curve.</div>';
    }

    var W = 860, H = 175;
    var padL = 64, padR = 16, padT = 16, padB = 24;
    var plotW = W - padL - padR;
    var plotH = H - padT - padB;

    var vals = curve.map(function (pt) { return pt.equity; });
    vals.push(base);
    var minV = Math.min.apply(null, vals);
    var maxV = Math.max.apply(null, vals);
    if (maxV - minV < 1e-6) {
      minV = base * 0.99;
      maxV = base * 1.01;
    } else {
      var margin = (maxV - minV) * 0.12;
      minV -= margin;
      maxV += margin;
    }

    var xOf = function (i) { return padL + (i / (curve.length - 1)) * plotW; };
    var yOf = function (v) { return padT + (1 - (v - minV) / (maxV - minV)) * plotH; };
    var baseY = yOf(base);

    var pts = curve.map(function (pt, i) {
      return { x: xOf(i), y: yOf(pt.equity), eq: pt.equity, idx: i };
    });

    var segs = [];
    for (var i = 0; i < pts.length - 1; i++) {
      var a = pts[i], b = pts[i + 1];
      var aAbove = a.eq >= base;
      var bAbove = b.eq >= base;
      if (aAbove === bAbove) {
        segs.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, above: aAbove });
      } else {
        var frac = (base - a.eq) / (b.eq - a.eq);
        var cx = a.x + (b.x - a.x) * frac;
        segs.push({ x1: a.x, y1: a.y, x2: cx, y2: baseY, above: aAbove });
        segs.push({ x1: cx, y1: baseY, x2: b.x, y2: b.y, above: bAbove });
      }
    }

    var areaAbove = 'M ' + pts[0].x.toFixed(1) + ' ' + baseY.toFixed(1);
    var areaBelow = 'M ' + pts[0].x.toFixed(1) + ' ' + baseY.toFixed(1);
    for (var j = 0; j < pts.length; j++) {
      areaAbove += ' L ' + pts[j].x.toFixed(1) + ' ' + Math.min(pts[j].y, baseY).toFixed(1);
      areaBelow += ' L ' + pts[j].x.toFixed(1) + ' ' + Math.max(pts[j].y, baseY).toFixed(1);
    }
    var lastX = pts[pts.length - 1].x.toFixed(1);
    areaAbove += ' L ' + lastX + ' ' + baseY.toFixed(1) + ' Z';
    areaBelow += ' L ' + lastX + ' ' + baseY.toFixed(1) + ' Z';

    var lineHtml = segs.map(function (s) {
      var col = s.above ? '#08D7B0' : '#FF5268';
      return '<line x1="' + s.x1.toFixed(1) + '" y1="' + s.y1.toFixed(1) + '" x2="' + s.x2.toFixed(1) + '" y2="' + s.y2.toFixed(1) + '" stroke="' + col + '" stroke-width="2" stroke-linecap="round"/>';
    }).join('');

    var dotHtml = pts.length <= 80 ? pts.slice(1).map(function (p) {
      var col = p.eq >= base ? '#08D7B0' : '#FF5268';
      return '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="2.3" fill="' + col + '"><title>Trade #' + p.idx + ': ' + fmtMoney(p.eq) + '</title></circle>';
    }).join('') : '';

    var endPt = pts[pts.length - 1];
    var endCol = endPt.eq >= base ? '#08D7B0' : '#FF5268';

    return [
      '<svg class="cq-pt-svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="Paper Equity Curve">',
      '  <defs>',
      '    <linearGradient id="cqPtGradUp" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#08D7B0" stop-opacity="0.28"/><stop offset="100%" stop-color="#08D7B0" stop-opacity="0.02"/></linearGradient>',
      '    <linearGradient id="cqPtGradDn" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FF5268" stop-opacity="0.02"/><stop offset="100%" stop-color="#FF5268" stop-opacity="0.28"/></linearGradient>',
      '  </defs>',
      '  <path d="' + areaAbove + '" fill="url(#cqPtGradUp)"/>',
      '  <path d="' + areaBelow + '" fill="url(#cqPtGradDn)"/>',
      '  <line x1="' + padL + '" y1="' + padT + '" x2="' + (W - padR) + '" y2="' + padT + '" stroke="rgba(255,255,255,0.06)"/>',
      '  <line x1="' + padL + '" y1="' + (padT + plotH) + '" x2="' + (W - padR) + '" y2="' + (padT + plotH) + '" stroke="rgba(255,255,255,0.06)"/>',
      '  <line x1="' + padL + '" y1="' + baseY.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + baseY.toFixed(1) + '" stroke="rgba(138,165,186,0.55)" stroke-dasharray="4 4" stroke-width="1"/>',
      lineHtml,
      dotHtml,
      '  <circle cx="' + endPt.x.toFixed(1) + '" cy="' + endPt.y.toFixed(1) + '" r="3.8" fill="' + endCol + '" stroke="#061321" stroke-width="1.5"/>',
      '  <text x="' + (padL - 8) + '" y="' + (padT + 4) + '" text-anchor="end" fill="#8AA5BA" font-size="10.5" font-variant-numeric="tabular-nums">' + fmtMoney(maxV) + '</text>',
      '  <text x="' + (padL - 8) + '" y="' + (baseY + 3.5).toFixed(1) + '" text-anchor="end" fill="#CFE2F0" font-size="10.5" font-variant-numeric="tabular-nums">' + fmtMoney(base) + '</text>',
      '  <text x="' + (padL - 8) + '" y="' + (padT + plotH + 3) + '" text-anchor="end" fill="#8AA5BA" font-size="10.5" font-variant-numeric="tabular-nums">' + fmtMoney(minV) + '</text>',
      '  <text x="' + padL + '" y="' + (H - 6) + '" text-anchor="start" fill="#8AA5BA" font-size="10">Start</text>',
      '  <text x="' + (W - padR) + '" y="' + (H - 6) + '" text-anchor="end" fill="#8AA5BA" font-size="10">Trade #' + (curve.length - 1) + '</text>',
      '</svg>'
    ].join('');
  }

  // --- Styles ---
  function injectStyles() {
    if (document.getElementById('cqPaperStyle')) return;
    var style = document.createElement('style');
    style.id = 'cqPaperStyle';
    style.textContent = [
      '.nav-tab.cq-pt-active{color:#12D6E8!important;background:rgba(18,214,232,.14)!important;border:1px solid rgba(18,214,232,.55)!important;box-shadow:0 0 14px rgba(18,214,232,.24);}',
      '.cq-pt-drawer{position:fixed;left:0;right:0;bottom:0;z-index:9986;height:360px;max-height:78vh;min-height:150px;display:none;flex-direction:column;background:rgba(6,19,33,.97);backdrop-filter:blur(14px);border-top:1px solid rgba(18,214,232,.42);box-shadow:0 -18px 48px rgba(0,0,0,.64);color:#EAF6FF;font-family:Inter,system-ui,sans-serif;transition:height .15s ease;}',
      '.cq-pt-drawer.resizing{transition:none!important;user-select:none;}',
      '.cq-pt-drawer.collapsed{height:auto!important;min-height:0!important;}',
      '.cq-pt-drawer.collapsed .cq-pt-kpis,.cq-pt-drawer.collapsed .cq-pt-orderbar,.cq-pt-drawer.collapsed .cq-pt-tabbar,.cq-pt-drawer.collapsed .cq-pt-body{display:none!important;}',
      '.cq-pt-drawer.open{display:flex;}',
      '.cq-pt-resizer{height:10px;width:100%;cursor:ns-resize;display:flex;align-items:center;justify-content:center;flex-shrink:0;touch-action:none;background:rgba(7,24,39,.98);}',
      '.cq-pt-resizer::before{content:"";width:44px;height:3px;border-radius:999px;background:rgba(138,165,186,.45);transition:background .15s;}',
      '.cq-pt-resizer:hover::before,.cq-pt-drawer.resizing .cq-pt-resizer::before{background:#12D6E8;}',
      '.cq-pt-controls{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 14px;border-bottom:1px solid rgba(255,255,255,.08);background:rgba(7,24,39,.95);}',
      '.cq-pt-brand{font-size:13.5px;font-weight:700;color:#EAF6FF;display:flex;align-items:center;gap:7px;margin-right:4px;white-space:nowrap;}',
      '.cq-pt-brand-dot{width:8px;height:8px;border-radius:50%;background:#12D6E8;box-shadow:0 0 8px #12D6E8;}',
      '.cq-pt-ver{font-size:9.5px;font-weight:600;color:#8AA5BA;border:1px solid #15334A;background:#0B2032;border-radius:4px;padding:1px 5px;text-transform:uppercase;}',
      '.cq-pt-field{display:flex;align-items:center;gap:4px;font-size:11px;color:#8AA5BA;white-space:nowrap;}',
      '.cq-pt-input,.cq-pt-select{background:#0B2032;border:1px solid #15334A;color:#EAF6FF;border-radius:6px;padding:4px 7px;font-size:11.5px;outline:none;font-variant-numeric:tabular-nums;}',
      '.cq-pt-input{width:84px;}',
      '.cq-pt-input.sm{width:54px;}',
      '.cq-pt-input.sym{width:86px;text-transform:uppercase;font-weight:600;}',
      '.cq-pt-input:focus,.cq-pt-select:focus{border-color:#12D6E8;box-shadow:0 0 0 2px rgba(18,214,232,.18);}',
      '.cq-pt-presets{display:flex;gap:3px;}',
      '.cq-pt-preset{background:rgba(21,51,74,.55);border:1px solid #15334A;color:#A8C2D6;border-radius:4px;padding:3px 6px;font-size:10.5px;cursor:pointer;font-variant-numeric:tabular-nums;}',
      '.cq-pt-preset:hover,.cq-pt-preset.active{border-color:#12D6E8;color:#12D6E8;background:rgba(18,214,232,.11);}',
      '.cq-pt-btn-ghost{background:rgba(11,32,50,.85);border:1px solid #15334A;color:#CFE2F0;border-radius:5px;padding:4px 8px;font-size:11px;font-weight:600;cursor:pointer;white-space:nowrap;}',
      '.cq-pt-btn-ghost:hover{border-color:#FF5268;color:#FF5268;}',
      '.cq-pt-collapse{background:transparent;border:1px solid #15334A;color:#8AA5BA;border-radius:5px;font-size:14px;line-height:1;width:26px;height:24px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;margin-left:auto;margin-right:2px;}',
      '.cq-pt-collapse:hover{color:#12D6E8;border-color:#12D6E8;}',
      '.cq-pt-close{background:transparent;border:none;color:#8AA5BA;font-size:22px;line-height:1;cursor:pointer;padding:2px 6px;}',
      '.cq-pt-close:hover{color:#fff;}',
      '.cq-pt-toast{display:none;align-items:center;font-size:11px;font-weight:600;padding:3px 9px;border-radius:999px;border:1px solid #15334A;background:#0B2032;color:#EAF6FF;white-space:nowrap;}',
      '.cq-pt-toast.ok{border-color:rgba(8,215,176,.55);background:rgba(8,215,176,.12);color:#08D7B0;}',
      '.cq-pt-toast.err{border-color:rgba(255,82,104,.55);background:rgba(255,82,104,.12);color:#FF5268;}',
      '.cq-pt-kpis{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px;padding:8px 14px 6px;}',
      '.cq-pt-kpi{background:rgba(11,32,50,.82);border:1px solid #15334A;border-radius:8px;padding:7px 9px;min-width:0;}',
      '.cq-pt-kpi-lbl{font-size:10px;color:#8AA5BA;margin-bottom:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.cq-pt-kpi-val{font-size:13.5px;font-weight:700;color:#EAF6FF;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.cq-pt-kpi-sub{font-size:10px;color:#8AA5BA;font-variant-numeric:tabular-nums;margin-left:4px;font-weight:500;}',
      '.cq-pt-pos{color:#08D7B0!important;}',
      '.cq-pt-neg{color:#FF5268!important;}',
      '.cq-pt-orderbar{display:flex;align-items:center;gap:7px;flex-wrap:wrap;padding:7px 14px;border-top:1px solid rgba(255,255,255,.06);border-bottom:1px solid rgba(255,255,255,.07);background:rgba(4,13,24,.72);}',
      '.cq-pt-side-toggle{display:inline-flex;border:1px solid #15334A;border-radius:6px;overflow:hidden;flex-shrink:0;}',
      '.cq-pt-side-btn{border:none;background:#0B2032;color:#8AA5BA;font-size:11px;font-weight:700;padding:5px 10px;cursor:pointer;}',
      '.cq-pt-side-btn.active.long{background:rgba(8,215,176,.2);color:#08D7B0;}',
      '.cq-pt-side-btn.active.short{background:rgba(255,82,104,.2);color:#FF5268;}',
      '.cq-pt-sizing{font-size:11px;color:#A8C2D6;font-variant-numeric:tabular-nums;white-space:nowrap;margin-left:2px;}',
      '.cq-pt-sizing strong{color:#EAF6FF;}',
      '.cq-pt-submit{background:linear-gradient(135deg,#08D7B0,#12D6E8);color:#04141d;border:none;border-radius:6px;padding:6px 13px;font-size:11.5px;font-weight:700;cursor:pointer;white-space:nowrap;box-shadow:0 0 12px rgba(18,214,232,.2);margin-left:auto;}',
      '.cq-pt-submit:hover{filter:brightness(1.08);}',
      '.cq-pt-tabbar{display:flex;align-items:center;gap:6px;padding:6px 14px;border-bottom:1px solid rgba(255,255,255,.07);}',
      '.cq-pt-tab{background:transparent;border:1px solid transparent;color:#8AA5BA;border-radius:6px;padding:4px 10px;font-size:11.5px;font-weight:600;cursor:pointer;}',
      '.cq-pt-tab:hover{color:#EAF6FF;}',
      '.cq-pt-tab.active{color:#12D6E8;background:rgba(18,214,232,.11);border-color:rgba(18,214,232,.4);}',
      '.cq-pt-meta{margin-left:auto;font-size:10.5px;color:#8AA5BA;white-space:nowrap;}',
      '.cq-pt-body{flex:1;min-height:110px;overflow:auto;padding:8px 14px 12px;}',
      '.cq-pt-svg{width:100%;height:165px;display:block;background:rgba(4,13,24,.55);border:1px solid #15334A;border-radius:8px;}',
      '.cq-pt-empty{height:96px;display:flex;align-items:center;justify-content:center;color:#8AA5BA;font-size:12px;background:rgba(4,13,24,.45);border:1px dashed #15334A;border-radius:8px;text-align:center;padding:12px;}',
      '.cq-pt-table{width:100%;border-collapse:collapse;font-size:11.5px;font-variant-numeric:tabular-nums;}',
      '.cq-pt-table th{position:sticky;top:0;background:#071827;color:#8AA5BA;text-align:left;font-weight:600;padding:6px 8px;border-bottom:1px solid #15334A;white-space:nowrap;}',
      '.cq-pt-table td{padding:6px 8px;border-bottom:1px solid rgba(21,51,74,.5);color:#DCEAF5;white-space:nowrap;}',
      '.cq-pt-table tbody tr{cursor:pointer;transition:background .12s;}',
      '.cq-pt-table tbody tr:hover{background:rgba(18,214,232,.08);}',
      '.cq-pt-table tbody tr.selected{background:rgba(18,214,232,.14);outline:1px solid rgba(18,214,232,.45);}',
      '.cq-pt-side{display:inline-block;padding:1px 6px;border-radius:4px;font-size:10px;font-weight:700;}',
      '.cq-pt-side.long{background:rgba(8,215,176,.14);color:#08D7B0;border:1px solid rgba(8,215,176,.35);}',
      '.cq-pt-side.short{background:rgba(255,82,104,.14);color:#FF5268;border:1px solid rgba(255,82,104,.35);}',
      '.cq-pt-reason{display:inline-block;padding:1px 5px;border-radius:4px;font-size:9.5px;font-weight:700;border:1px solid #15334A;color:#A8C2D6;}',
      '.cq-pt-reason.tp{color:#08D7B0;border-color:rgba(8,215,176,.45);background:rgba(8,215,176,.1);}',
      '.cq-pt-reason.sl{color:#FF5268;border-color:rgba(255,82,104,.45);background:rgba(255,82,104,.1);}',
      '.cq-pt-close-btn{background:rgba(255,82,104,.14);border:1px solid rgba(255,82,104,.45);color:#FF5268;border-radius:4px;padding:2px 8px;font-size:10.5px;font-weight:700;cursor:pointer;}',
      '.cq-pt-close-btn:hover{background:rgba(255,82,104,.28);color:#fff;}',
      '.cq-pt-scan-btn{display:inline-flex;align-items:center;gap:4px;margin-top:6px;background:rgba(18,214,232,.12);border:1px solid rgba(18,214,232,.48);color:#12D6E8;border-radius:5px;padding:3px 8px;font-size:10.5px;font-weight:700;cursor:pointer;}',
      '.cq-pt-scan-btn:hover{background:rgba(18,214,232,.24);color:#EAF6FF;}',
      '@media(max-width:860px){.cq-pt-kpis{grid-template-columns:repeat(3,minmax(0,1fr));}.cq-pt-submit{margin-left:0;}.cq-pt-meta{display:none;}}',
      '@media(max-width:520px){.cq-pt-kpis{grid-template-columns:repeat(2,minmax(0,1fr));}.cq-pt-drawer{max-height:76vh;padding-bottom:env(safe-area-inset-bottom,0px);}.cq-pt-input{width:70px;}.cq-pt-input.sym{width:74px;}}'
    ].join('\n');
    document.head.appendChild(style);
  }

  // --- Geometry & Layout ---
  function applyDrawerGeometry() {
    if (!drawerEl) return;
    drawerEl.classList.toggle('collapsed', !!state.prefs.collapsed);
    if (state.prefs.collapsed) {
      drawerEl.style.height = 'auto';
    } else {
      var maxH = Math.round((root.innerHeight || 900) * 0.78);
      var h = clamp(toNum(state.prefs.height, 360), 160, maxH);
      state.prefs.height = h;
      drawerEl.style.height = h + 'px';
    }
    var cb = drawerEl.querySelector('#cqPtCollapseBtn');
    if (cb) {
      cb.textContent = state.prefs.collapsed ? '\u2303' : '\u2304';
      cb.title = state.prefs.collapsed ? 'Expand Paper Trading' : 'Collapse Paper Trading';
    }
  }

  function ensureDraftSyncedToChart(force) {
    var curSym = getCurrentSymbol();
    var curPrice = getLivePrice();
    if (force || !orderDraft.symbol || orderDraft.symbol !== curSym) {
      orderDraft.symbol = curSym;
      orderDraft.userEditedEntry = false;
      if (curPrice != null) orderDraft.entry = String(roundPrice(curPrice));
    } else if (!orderDraft.userEditedEntry && curPrice != null) {
      orderDraft.entry = String(roundPrice(curPrice));
    }
  }

  function roundPrice(p) {
    var v = Number(p);
    if (!isFinite(v) || v <= 0) return '';
    if (v >= 1000) return Number(v.toFixed(2));
    if (v >= 1) return Number(v.toFixed(4));
    return Number(v.toFixed(6));
  }

  // --- Rendering ---
  function renderDrawer() {
    if (!drawerEl) return;
    ensureDraftSyncedToChart(false);
    var m = computeMetrics();
    var sizing = calcPositionSizing(orderDraft.entry, orderDraft.stopLoss, state.riskPct, state.feePct);

    var mult = getCurrencyMultiplier();
    var presetList = state.currency === 'EGP' ? PRESET_BALANCES_EGP : PRESET_BALANCES_USD;
    var displayInitBal = Math.round(state.initialBalance * mult * 100) / 100;
    var presetBtns = presetList.map(function (val) {
      var usdVal = val / mult;
      var active = Math.abs(state.initialBalance - usdVal) < 0.01 ? ' active' : '';
      var lbl = state.currency === 'EGP' ? ((val / 1000) + 'k') : ('$' + (val / 1000) + 'k');
      return '<button type="button" class="cq-pt-preset' + active + '" data-preset-display="' + val + '" data-preset-usd="' + usdVal + '">' + lbl + '</button>';
    }).join('');

    var tabHtml = '';
    if (state.prefs.tab === 'open') {
      tabHtml = buildOpenPositionsHtml();
    } else if (state.prefs.tab === 'history') {
      tabHtml = buildHistoryHtml();
    } else {
      tabHtml = buildEquitySvg();
    }

    var openCls = m.openPnl > 0 ? 'cq-pt-pos' : (m.openPnl < 0 ? 'cq-pt-neg' : '');
    var realCls = m.realizedPnl > 0 ? 'cq-pt-pos' : (m.realizedPnl < 0 ? 'cq-pt-neg' : '');

    drawerEl.innerHTML = [
      '<div class="cq-pt-resizer" id="cqPtResizer" title="Drag to resize"></div>',
      '<div class="cq-pt-controls">',
      '  <div class="cq-pt-brand"><span class="cq-pt-brand-dot"></span>Paper Trading <span class="cq-pt-ver">' + escapeHtml(VER_TAG) + '</span></div>',
      '  <select id="cqPtCurrency" class="cq-pt-select" aria-label="Display Currency" title="Portfolio Display Currency">',
      '    <option value="USD"' + (state.currency === 'USD' ? ' selected' : '') + '>USD ($)</option>',
      '    <option value="EGP"' + (state.currency === 'EGP' ? ' selected' : '') + '>EGP (\u062c.\u0645)</option>',
      '  </select>',
      (state.currency === 'EGP' ? '  <label class="cq-pt-field" title="USD to EGP FX Rate">FX <input id="cqPtFxRate" class="cq-pt-input sm" type="number" min="1" step="0.1" value="' + state.usdToEgp + '"></label>' : ''),
      '  <div class="cq-pt-presets">' + presetBtns + '</div>',
      '  <label class="cq-pt-field" title="Custom initial virtual balance">Init ' + (state.currency === 'EGP' ? 'EGP' : '$') + ' <input id="cqPtInitBal" class="cq-pt-input" type="number" min="10" step="100" value="' + displayInitBal + '"></label>',
      '  <label class="cq-pt-field" title="Risk per trade (% of equity)">Risk % <input id="cqPtRiskPct" class="cq-pt-input sm" type="number" min="0.1" max="100" step="0.1" value="' + state.riskPct + '"></label>',
      '  <label class="cq-pt-field" title="Fee per side (%)">Fee % <input id="cqPtFeePct" class="cq-pt-input sm" type="number" min="0" max="10" step="0.01" value="' + state.feePct + '"></label>',
      '  <button type="button" class="cq-pt-btn-ghost" id="cqPtResetBtn" title="Reset virtual account">Reset Account</button>',
      '  <span id="cqPaperToast" class="cq-pt-toast"></span>',
      '  <button type="button" class="cq-pt-collapse" id="cqPtCollapseBtn" aria-label="Collapse Paper Trading">\u2304</button>',
      '  <button type="button" class="cq-pt-close" id="cqPtCloseBtn" aria-label="Close Paper Trading">&times;</button>',
      '</div>',
      '<div class="cq-pt-kpis">',
      '  <div class="cq-pt-kpi"><div class="cq-pt-kpi-lbl">Balance (Cash)</div><div class="cq-pt-kpi-val" id="cqPtKpiCash">' + fmtMoney(m.cash) + '</div></div>',
      '  <div class="cq-pt-kpi"><div class="cq-pt-kpi-lbl">Equity</div><div class="cq-pt-kpi-val" id="cqPtKpiEq">' + fmtMoney(m.equity) + '</div></div>',
      '  <div class="cq-pt-kpi"><div class="cq-pt-kpi-lbl">Open P&amp;L</div><div class="cq-pt-kpi-val ' + openCls + '" id="cqPtKpiOpen">' + fmtSignedMoney(m.openPnl) + '<span class="cq-pt-kpi-sub">' + fmtPct(m.openPnlPct) + '</span></div></div>',
      '  <div class="cq-pt-kpi"><div class="cq-pt-kpi-lbl">Realized P&amp;L</div><div class="cq-pt-kpi-val ' + realCls + '" id="cqPtKpiReal">' + fmtSignedMoney(m.realizedPnl) + '<span class="cq-pt-kpi-sub">' + fmtPct(m.realizedPnlPct) + '</span></div></div>',
      '  <div class="cq-pt-kpi"><div class="cq-pt-kpi-lbl">Win Rate</div><div class="cq-pt-kpi-val" id="cqPtKpiWin">' + m.winRate.toFixed(1) + '%<span class="cq-pt-kpi-sub">' + m.wins + '/' + m.closedCount + '</span></div></div>',
      '  <div class="cq-pt-kpi"><div class="cq-pt-kpi-lbl">Open / Closed</div><div class="cq-pt-kpi-val" id="cqPtKpiCnt">' + m.openCount + ' / ' + m.closedCount + '</div></div>',
      '</div>',
      '<div class="cq-pt-orderbar">',
      '  <div class="cq-pt-side-toggle" role="group" aria-label="Order Side">',
      '    <button type="button" class="cq-pt-side-btn long' + (orderDraft.side === 'LONG' ? ' active' : '') + '" data-side="LONG">LONG</button>',
      '    <button type="button" class="cq-pt-side-btn short' + (orderDraft.side === 'SHORT' ? ' active' : '') + '" data-side="SHORT">SHORT</button>',
      '  </div>',
      '  <label class="cq-pt-field">Sym <input id="cqPtOrdSym" class="cq-pt-input sym" type="text" value="' + escapeHtml(orderDraft.symbol) + '"></label>',
      '  <label class="cq-pt-field">Entry <input id="cqPtOrdEntry" class="cq-pt-input" type="number" step="any" placeholder="Price" value="' + escapeHtml(orderDraft.entry) + '"></label>',
      '  <label class="cq-pt-field">SL <input id="cqPtOrdSl" class="cq-pt-input" type="number" step="any" placeholder="Optional" value="' + escapeHtml(orderDraft.stopLoss) + '"></label>',
      '  <label class="cq-pt-field">TP <input id="cqPtOrdTp" class="cq-pt-input" type="number" step="any" placeholder="Optional" value="' + escapeHtml(orderDraft.takeProfit) + '"></label>',
      '  <span class="cq-pt-sizing" id="cqPtSizingPreview">Qty: <strong>' + fmtQty(sizing.qty) + '</strong> &middot; Risk: <strong>' + fmtMoney(sizing.riskAmount) + '</strong>' + (sizing.capped ? ' <span style="color:#FFB547">(cap)</span>' : '') + '</span>',
      '  <button type="button" class="cq-pt-submit" id="cqPtOpenBtn">Open Paper Trade</button>',
      '</div>',
      '<div class="cq-pt-tabbar">',
      '  <button type="button" class="cq-pt-tab' + (state.prefs.tab === 'open' ? ' active' : '') + '" data-tab="open">Open Positions (' + m.openCount + ')</button>',
      '  <button type="button" class="cq-pt-tab' + (state.prefs.tab === 'history' ? ' active' : '') + '" data-tab="history">Trade History (' + m.closedCount + ')</button>',
      '  <button type="button" class="cq-pt-tab' + (state.prefs.tab === 'equity' ? ' active' : '') + '" data-tab="equity">Equity Curve</button>',
      '  <span class="cq-pt-meta">Click a position row to focus chart &amp; Entry/TP/SL lines</span>',
      '</div>',
      '<div class="cq-pt-body">' + tabHtml + '</div>'
    ].join('');

    applyDrawerGeometry();
    renderToast();
    bindDrawerEvents();
  }

  function updateSizingPreviewDom() {
    if (!drawerEl) return;
    var el = drawerEl.querySelector('#cqPtSizingPreview');
    if (!el) return;
    var s = calcPositionSizing(orderDraft.entry, orderDraft.stopLoss, state.riskPct, state.feePct);
    el.innerHTML = 'Qty: <strong>' + fmtQty(s.qty) + '</strong> &middot; Risk: <strong>' + fmtMoney(s.riskAmount) + '</strong>' +
      (s.capped ? ' <span style="color:#FFB547">(cap)</span>' : '');
  }

  function updateLiveDomOnly() {
    if (!drawerEl) return;
    var m = computeMetrics();
    var kCash = drawerEl.querySelector('#cqPtKpiCash');
    var kEq = drawerEl.querySelector('#cqPtKpiEq');
    var kOpen = drawerEl.querySelector('#cqPtKpiOpen');
    if (kCash) kCash.textContent = fmtMoney(m.cash);
    if (kEq) kEq.textContent = fmtMoney(m.equity);
    if (kOpen) {
      kOpen.className = 'cq-pt-kpi-val ' + (m.openPnl > 0 ? 'cq-pt-pos' : (m.openPnl < 0 ? 'cq-pt-neg' : ''));
      kOpen.innerHTML = fmtSignedMoney(m.openPnl) + '<span class="cq-pt-kpi-sub">' + fmtPct(m.openPnlPct) + '</span>';
    }
    if (state.prefs.tab === 'open') {
      var rows = drawerEl.querySelectorAll('tr[data-pos-id]');
      for (var i = 0; i < rows.length; i++) {
        var id = rows[i].getAttribute('data-pos-id');
        var pos = null;
        for (var j = 0; j < state.positions.length; j++) {
          if (state.positions[j].id === id) { pos = state.positions[j]; break; }
        }
        if (!pos) continue;
        var u = calcPositionUnrealized(pos);
        var markCell = rows[i].querySelector('.cq-pt-cell-mark');
        var pnlCell = rows[i].querySelector('.cq-pt-cell-pnl');
        if (markCell) markCell.textContent = fmtPrice(u.mark);
        if (pnlCell) {
          pnlCell.className = 'cq-pt-cell-pnl ' + (u.netPnl > 0 ? 'cq-pt-pos' : (u.netPnl < 0 ? 'cq-pt-neg' : ''));
          pnlCell.textContent = fmtSignedMoney(u.netPnl) + ' (' + fmtPct(u.pct) + ')';
        }
      }
    }
    // Keep Entry input synced if user hasn't edited it
    if (!orderDraft.userEditedEntry) {
      var curSym = getCurrentSymbol();
      var lp = getLivePrice();
      var entryInput = drawerEl.querySelector('#cqPtOrdEntry');
      if (entryInput && document.activeElement !== entryInput && lp != null && orderDraft.symbol === curSym) {
        var rp = String(roundPrice(lp));
        orderDraft.entry = rp;
        entryInput.value = rp;
        updateSizingPreviewDom();
      }
    }
  }

  function buildOpenPositionsHtml() {
    if (!state.positions.length) {
      return '<div class="cq-pt-empty">No open paper positions. Use the order bar above or send a signal from Opportunity Scanner.</div>';
    }
    var rows = state.positions.map(function (pos) {
      var u = calcPositionUnrealized(pos);
      var pnlCls = u.netPnl > 0 ? 'cq-pt-pos' : (u.netPnl < 0 ? 'cq-pt-neg' : '');
      var selCls = activeLinePosId === pos.id ? ' selected' : '';
      return [
        '<tr data-pos-id="' + escapeHtml(pos.id) + '" class="' + selCls.trim() + '">',
        '  <td><strong>' + escapeHtml(pos.symbol) + '</strong></td>',
        '  <td><span class="cq-pt-side ' + (pos.side === 'LONG' ? 'long' : 'short') + '">' + pos.side + '</span></td>',
        '  <td>' + fmtQty(pos.qty) + '</td>',
        '  <td>' + fmtPrice(pos.entry) + '</td>',
        '  <td class="cq-pt-cell-mark">' + fmtPrice(u.mark) + '</td>',
        '  <td>' + (pos.stopLoss != null ? fmtPrice(pos.stopLoss) : '-') + '</td>',
        '  <td>' + (pos.takeProfit != null ? fmtPrice(pos.takeProfit) : '-') + '</td>',
        '  <td class="cq-pt-cell-pnl ' + pnlCls + '">' + fmtSignedMoney(u.netPnl) + ' (' + fmtPct(u.pct) + ')</td>',
        '  <td>' + escapeHtml(pos.strategy || 'Manual') + '</td>',
        '  <td><button type="button" class="cq-pt-close-btn" data-close-id="' + escapeHtml(pos.id) + '">Close</button></td>',
        '</tr>'
      ].join('');
    }).join('');
    return [
      '<table class="cq-pt-table">',
      '<thead><tr><th>Symbol</th><th>Side</th><th>Qty</th><th>Entry</th><th>Mark</th><th>SL</th><th>TP</th><th>Open P&amp;L</th><th>Source</th><th>Action</th></tr></thead>',
      '<tbody>' + rows + '</tbody>',
      '</table>'
    ].join('');
  }

  function buildHistoryHtml() {
    if (!state.trades.length) {
      return '<div class="cq-pt-empty">No closed paper trades yet.</div>';
    }
    var rows = state.trades.map(function (t) {
      var pnlCls = t.realizedPnl > 0 ? 'cq-pt-pos' : (t.realizedPnl < 0 ? 'cq-pt-neg' : '');
      var rCls = t.closeReason === 'TP' ? 'tp' : (t.closeReason === 'SL' ? 'sl' : '');
      return [
        '<tr data-hist-sym="' + escapeHtml(t.symbol) + '">',
        '  <td>' + fmtTime(t.closedAt) + '</td>',
        '  <td><strong>' + escapeHtml(t.symbol) + '</strong></td>',
        '  <td><span class="cq-pt-side ' + (t.side === 'LONG' ? 'long' : 'short') + '">' + t.side + '</span></td>',
        '  <td>' + fmtQty(t.qty) + '</td>',
        '  <td>' + fmtPrice(t.entry) + '</td>',
        '  <td>' + fmtPrice(t.exitPrice) + '</td>',
        '  <td>' + fmtMoney(t.totalFees) + '</td>',
        '  <td class="' + pnlCls + '">' + fmtSignedMoney(t.realizedPnl) + ' (' + fmtPct(t.realizedPnlPct) + ')</td>',
        '  <td><span class="cq-pt-reason ' + rCls + '">' + escapeHtml(t.closeReason || 'MANUAL') + '</span></td>',
        '  <td>' + escapeHtml(t.strategy || 'Manual') + '</td>',
        '</tr>'
      ].join('');
    }).join('');
    return [
      '<table class="cq-pt-table">',
      '<thead><tr><th>Closed</th><th>Symbol</th><th>Side</th><th>Qty</th><th>Entry</th><th>Exit</th><th>Fees</th><th>Realized P&amp;L</th><th>Reason</th><th>Source</th></tr></thead>',
      '<tbody>' + rows + '</tbody>',
      '</table>'
    ].join('');
  }

  // --- Events ---
  function bindDrawerEvents() {
    if (!drawerEl) return;

    var resizer = drawerEl.querySelector('#cqPtResizer');
    if (resizer) {
      resizer.addEventListener('pointerdown', function (ev) {
        if (state.prefs.collapsed) return;
        ev.preventDefault();
        var startY = ev.clientY;
        var startH = drawerEl.getBoundingClientRect().height;
        drawerEl.classList.add('resizing');
        try { resizer.setPointerCapture(ev.pointerId); } catch (e) {}
        function onMove(e2) {
          var maxH = Math.round((root.innerHeight || 900) * 0.78);
          var nh = clamp(startH + (startY - e2.clientY), 160, maxH);
          state.prefs.height = nh;
          drawerEl.style.height = nh + 'px';
        }
        function onUp() {
          drawerEl.classList.remove('resizing');
          resizer.removeEventListener('pointermove', onMove);
          resizer.removeEventListener('pointerup', onUp);
          resizer.removeEventListener('pointercancel', onUp);
          saveState();
        }
        resizer.addEventListener('pointermove', onMove);
        resizer.addEventListener('pointerup', onUp);
        resizer.addEventListener('pointercancel', onUp);
      });
    }

    var collapseBtn = drawerEl.querySelector('#cqPtCollapseBtn');
    if (collapseBtn) {
      collapseBtn.addEventListener('click', function () {
        state.prefs.collapsed = !state.prefs.collapsed;
        saveState();
        applyDrawerGeometry();
      });
    }

    var closeBtn = drawerEl.querySelector('#cqPtCloseBtn');
    if (closeBtn) {
      closeBtn.addEventListener('click', closeDrawer);
    }

    var currSel = drawerEl.querySelector('#cqPtCurrency');
    if (currSel) {
      currSel.addEventListener('change', function () {
        state.currency = this.value === 'EGP' ? 'EGP' : 'USD';
        saveState();
        renderDrawer();
      });
    }

    var fxInput = drawerEl.querySelector('#cqPtFxRate');
    if (fxInput) {
      fxInput.addEventListener('change', function () {
        state.usdToEgp = toPositiveNum(this.value, DEFAULT_USD_TO_EGP);
        saveState();
        renderDrawer();
      });
    }

    var presets = drawerEl.querySelectorAll('[data-preset-usd]');
    for (var i = 0; i < presets.length; i++) {
      presets[i].addEventListener('click', function () {
        var usdVal = Number(this.getAttribute('data-preset-usd'));
        var dispVal = Number(this.getAttribute('data-preset-display'));
        if (state.positions.length || state.trades.length) {
          var lbl = state.currency === 'EGP' ? (dispVal.toLocaleString('en-US') + ' EGP') : fmtMoney(usdVal);
          if (!root.confirm('Reset virtual account to ' + lbl + '? This clears open positions and trade history.')) return;
        }
        resetAccount(usdVal);
      });
    }

    var initBalInput = drawerEl.querySelector('#cqPtInitBal');
    if (initBalInput) {
      initBalInput.addEventListener('change', function () {
        var mult = getCurrencyMultiplier();
        var rawDisplay = toPositiveNum(this.value, state.initialBalance * mult);
        var val = rawDisplay / mult;
        if (state.positions.length || state.trades.length) {
          if (!root.confirm('Reset virtual account to ' + fmtMoney(val) + '?')) {
            this.value = Math.round(state.initialBalance * mult * 100) / 100;
            return;
          }
        }
        resetAccount(val);
      });
    }

    var riskInput = drawerEl.querySelector('#cqPtRiskPct');
    if (riskInput) {
      riskInput.addEventListener('input', function () {
        state.riskPct = clamp(toNum(this.value, 2), 0.1, 100);
        saveState();
        updateSizingPreviewDom();
      });
    }

    var feeInput = drawerEl.querySelector('#cqPtFeePct');
    if (feeInput) {
      feeInput.addEventListener('input', function () {
        state.feePct = clamp(toNum(this.value, 0.1), 0, 10);
        saveState();
        updateSizingPreviewDom();
      });
    }

    var resetBtn = drawerEl.querySelector('#cqPtResetBtn');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        var mult = getCurrencyMultiplier();
        var customBal = initBalInput ? (toPositiveNum(initBalInput.value, state.initialBalance * mult) / mult) : state.initialBalance;
        if (!root.confirm('Reset virtual portfolio to ' + fmtMoney(customBal) + '? All open positions and history will be cleared.')) return;
        resetAccount(customBal);
      });
    }

    var sideBtns = drawerEl.querySelectorAll('[data-side]');
    for (var s = 0; s < sideBtns.length; s++) {
      sideBtns[s].addEventListener('click', function () {
        orderDraft.side = this.getAttribute('data-side');
        renderDrawer();
      });
    }

    var symInp = drawerEl.querySelector('#cqPtOrdSym');
    if (symInp) {
      symInp.addEventListener('input', function () {
        orderDraft.symbol = this.value.toUpperCase();
      });
    }
    var entInp = drawerEl.querySelector('#cqPtOrdEntry');
    if (entInp) {
      entInp.addEventListener('input', function () {
        orderDraft.entry = this.value;
        orderDraft.userEditedEntry = true;
        updateSizingPreviewDom();
      });
    }
    var slInp = drawerEl.querySelector('#cqPtOrdSl');
    if (slInp) {
      slInp.addEventListener('input', function () {
        orderDraft.stopLoss = this.value;
        updateSizingPreviewDom();
      });
    }
    var tpInp = drawerEl.querySelector('#cqPtOrdTp');
    if (tpInp) {
      tpInp.addEventListener('input', function () {
        orderDraft.takeProfit = this.value;
      });
    }

    var openBtn = drawerEl.querySelector('#cqPtOpenBtn');
    if (openBtn) {
      openBtn.addEventListener('click', function () {
        var res = openPaperTrade({
          symbol: orderDraft.symbol || getCurrentSymbol(),
          side: orderDraft.side,
          entry: orderDraft.entry,
          stopLoss: orderDraft.stopLoss,
          takeProfit: orderDraft.takeProfit,
          strategy: orderDraft.strategy || 'Manual'
        });
        if (res) {
          orderDraft.stopLoss = '';
          orderDraft.takeProfit = '';
          orderDraft.userEditedEntry = false;
          orderDraft.strategy = 'Manual';
          renderDrawer();
        }
      });
    }

    var tabs = drawerEl.querySelectorAll('[data-tab]');
    for (var t = 0; t < tabs.length; t++) {
      tabs[t].addEventListener('click', function () {
        state.prefs.tab = this.getAttribute('data-tab');
        saveState();
        renderDrawer();
      });
    }

    var closeBtns = drawerEl.querySelectorAll('[data-close-id]');
    for (var c = 0; c < closeBtns.length; c++) {
      closeBtns[c].addEventListener('click', function (ev) {
        ev.stopPropagation();
        var id = this.getAttribute('data-close-id');
        closePosition(id, null, 'MANUAL');
      });
    }

    var posRows = drawerEl.querySelectorAll('tr[data-pos-id]');
    for (var r = 0; r < posRows.length; r++) {
      posRows[r].addEventListener('click', function () {
        var id = this.getAttribute('data-pos-id');
        focusPositionOnChart(id);
      });
    }

    var histRows = drawerEl.querySelectorAll('tr[data-hist-sym]');
    for (var h = 0; h < histRows.length; h++) {
      histRows[h].addEventListener('click', function () {
        var sym = this.getAttribute('data-hist-sym');
        if (sym && typeof root.selectSymbol === 'function') {
          try { root.selectSymbol(sym); } catch (e) {}
        }
      });
    }
  }

  // --- Drawer lifecycle ---
  function ensureDrawer() {
    injectStyles();
    if (!drawerEl) {
      drawerEl = document.createElement('section');
      drawerEl.id = 'cqPaperDrawer';
      drawerEl.className = 'cq-pt-drawer';
      drawerEl.setAttribute('role', 'region');
      drawerEl.setAttribute('aria-label', 'Paper Trading Virtual Portfolio');
      document.body.appendChild(drawerEl);
    }
  }

  function openDrawer() {
    ensureDrawer();
    drawerEl.classList.add('open');
    if (navBtn) navBtn.classList.add('cq-pt-active');
    ensureDraftSyncedToChart(false);
    renderDrawer();
  }

  function closeDrawer() {
    if (drawerEl) drawerEl.classList.remove('open');
    if (navBtn) navBtn.classList.remove('cq-pt-active');
    clearPositionLines();
  }

  function toggleDrawer() {
    if (drawerEl && drawerEl.classList.contains('open')) closeDrawer();
    else openDrawer();
  }

  function openFromSignal(sig) {
    sig = sig || {};
    var sym = String(sig.symbol || getCurrentSymbol()).toUpperCase();
    var side = String(sig.side || 'LONG').toUpperCase();
    if (side === 'BUY' || side === 'BULL' || side === 'BULLISH') side = 'LONG';
    if (side === 'SELL' || side === 'BEAR' || side === 'BEARISH') side = 'SHORT';
    if (side !== 'LONG' && side !== 'SHORT') side = 'LONG';

    orderDraft.symbol = sym;
    orderDraft.side = side;
    orderDraft.entry = sig.entry != null && isFinite(Number(sig.entry)) ? String(roundPrice(sig.entry)) : '';
    orderDraft.stopLoss = sig.stopLoss != null && isFinite(Number(sig.stopLoss)) ? String(roundPrice(sig.stopLoss)) : '';
    orderDraft.takeProfit = sig.takeProfit != null && isFinite(Number(sig.takeProfit)) ? String(roundPrice(sig.takeProfit)) : '';
    orderDraft.strategy = sig.strategy ? String(sig.strategy) : 'Scanner';
    orderDraft.userEditedEntry = !!orderDraft.entry;

    openDrawer();
    showToast('Signal loaded: ' + side + ' ' + sym + (orderDraft.strategy ? ' (' + orderDraft.strategy + ')' : ''), 'ok');
    return true;
  }

  // --- Top-bar button & Mobile menu ---
  function ensureTopNavButton() {
    var existing = document.getElementById('topNavPaper');
    if (existing) {
      navBtn = existing;
      if (existing.dataset.cqPtWired !== '1') {
        existing.dataset.cqPtWired = '1';
        existing.addEventListener('click', toggleDrawer);
      }
      return true;
    }

    var btBtn = document.getElementById('topNavBacktest');
    if (!btBtn) {
      var btns = document.querySelectorAll('.nav-tab, button');
      for (var i = 0; i < btns.length; i++) {
        if ((btns[i].textContent || '').trim() === 'Backtest') {
          btBtn = btns[i];
          break;
        }
      }
    }
    if (!btBtn || !btBtn.parentNode) return false;

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'topNavPaper';
    btn.className = 'nav-tab nav-optional';
    btn.title = 'Paper Trading — Virtual Portfolio';
    btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 14H7v-2h5v2zm5-4H7v-2h10v2zm0-4H7V7h10v2z"/></svg><span>Paper</span>';
    btn.dataset.cqPtWired = '1';
    btn.addEventListener('click', toggleDrawer);
    btBtn.parentNode.insertBefore(btn, btBtn.nextSibling);
    navBtn = btn;
    return true;
  }

  function ensureMobileMenuItem() {
    if (document.getElementById('morePaperBtn')) return true;
    var menu = document.getElementById('moreMenu');
    if (!menu) return false;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'menu-item mobile-only-menu-item';
    btn.setAttribute('role', 'menuitem');
    btn.id = 'morePaperBtn';
    btn.innerHTML = '<span class="menu-check" aria-hidden="true"></span>Paper Trading (Virtual Portfolio)';
    btn.addEventListener('click', function () {
      try { menu.hidden = true; } catch (e) {}
      ['moreMenuBtn', 'mobileMoreBtn'].forEach(function (tid) {
        var tr = document.getElementById(tid);
        if (tr) tr.setAttribute('aria-expanded', 'false');
      });
      openDrawer();
    });
    var publishBtn = document.getElementById('publishBtn');
    if (publishBtn && publishBtn.parentNode === menu) {
      menu.insertBefore(btn, publishBtn);
    } else {
      menu.appendChild(btn);
    }
    return true;
  }

  // --- Read-only Opportunity Scanner DOM hook ---
  function extractSignalFromCard(card) {
    if (!card) return null;
    var sym = card.getAttribute('data-symbol') || card.getAttribute('data-sym') || '';
    var side = card.getAttribute('data-side') || card.getAttribute('data-direction') || '';
    var entry = card.getAttribute('data-entry');
    var sl = card.getAttribute('data-sl') || card.getAttribute('data-stop-loss');
    var tp = card.getAttribute('data-tp') || card.getAttribute('data-take-profit');
    var strat = card.getAttribute('data-strategy') || 'Opportunity Scanner';
    if (!sym) {
      var text = card.textContent || '';
      var m = text.match(/\b([A-Z]{2,10}(?:USDT|USD|EGP|EUR|GBP|JPY))\b/);
      if (m) sym = m[1];
    }
    if (!side) {
      var txt = (card.textContent || '').toUpperCase();
      if (txt.indexOf('SHORT') !== -1 || txt.indexOf('BEAR') !== -1 || txt.indexOf('SELL') !== -1) side = 'SHORT';
      else side = 'LONG';
    }
    return {
      symbol: sym || getCurrentSymbol(),
      side: side,
      entry: entry != null ? Number(entry) : null,
      stopLoss: sl != null ? Number(sl) : null,
      takeProfit: tp != null ? Number(tp) : null,
      strategy: strat
    };
  }

  function enhanceScannerCards(rootNode) {
    var scope = rootNode && rootNode.querySelectorAll ? rootNode : document;
    var cards = scope.querySelectorAll('#panelScanner .opp-card, #panelScanner .scanner-card, #panelScanner .scan-card, #panelScanner [data-opportunity], .opp-card[data-symbol], .scanner-card[data-symbol]');
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i];
      if (card.querySelector('.cq-pt-scan-btn')) continue;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cq-pt-scan-btn';
      btn.textContent = 'Paper Trade';
      btn.title = 'Send this opportunity to Paper Trading';
      btn.addEventListener('click', (function (c) {
        return function (ev) {
          ev.stopPropagation();
          var sig = extractSignalFromCard(c);
          if (sig) openFromSignal(sig);
        };
      })(card));
      card.appendChild(btn);
    }
  }

  function attachScannerObserver() {
    if (scannerObserver || typeof MutationObserver === 'undefined') return;
    var panel = document.getElementById('panelScanner');
    if (!panel) return;
    enhanceScannerCards(panel);
    scannerObserver = new MutationObserver(function () {
      enhanceScannerCards(panel);
    });
    scannerObserver.observe(panel, { childList: true, subtree: true });
  }

  // --- Init & Polling ---
  function init() {
    injectStyles();
    ensureTopNavButton();
    ensureMobileMenuItem();
    attachScannerObserver();

    setInterval(function () {
      if (!navBtn || navBtn.dataset.cqPtWired !== '1') {
        ensureTopNavButton();
      }
      if (!document.getElementById('morePaperBtn')) {
        ensureMobileMenuItem();
      }
      if (!scannerObserver) {
        attachScannerObserver();
      }
      var curSym = getCurrentSymbol();
      var lp = getLivePrice();
      if (curSym && lp != null) {
        updatePrice(curSym, lp);
      }
      if (curSym !== lastFilledSymbol) {
        lastFilledSymbol = curSym;
        if (drawerEl && drawerEl.classList.contains('open')) {
          ensureDraftSyncedToChart(true);
          renderDrawer();
        }
      }
    }, 1000);
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }

  var publicApi = {
    version: '1.0.0',
    storageKey: STORAGE_KEY,
    open: openDrawer,
    close: closeDrawer,
    toggle: toggleDrawer,
    openFromSignal: openFromSignal,
    openPaperTrade: openPaperTrade,
    closePosition: closePosition,
    updatePrice: updatePrice,
    resetAccount: resetAccount,
    setCurrency: function (curr, fxRate) {
      state.currency = curr === 'EGP' ? 'EGP' : 'USD';
      if (fxRate != null) state.usdToEgp = toPositiveNum(fxRate, DEFAULT_USD_TO_EGP);
      saveState();
      renderDrawer();
    },
    getState: function () { return JSON.parse(JSON.stringify(state)); },
    getMetrics: computeMetrics,
    clearPositionLines: clearPositionLines
  };

  root.ClassiQaPaper = publicApi;
  root.PaperTradingPanel = publicApi;
})(typeof window !== 'undefined' ? window : this);
