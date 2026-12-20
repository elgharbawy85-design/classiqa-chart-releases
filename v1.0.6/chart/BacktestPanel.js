/**
 * ClassiQa Chart — BacktestPanel.js
 * Standalone, zero-dependency real-candle Strategy Tester / Backtest drawer.
 * Shared identically between v1.1.2 (/) and v1.0.6 (/v1.0.6/).
 */
(function (root) {
  'use strict';

  var VER_TAG = (typeof location !== 'undefined' && /\/v1\.0\.6(\/|$)/.test(location.pathname)) ? 'v106' : 'v112';
  var PREFS_KEY = 'cq_backtest_prefs_' + VER_TAG;
  var CUSTOM_KEY = 'cq_custom_strategies_' + VER_TAG;
  var STRAT_STATE_KEY = 'cq_strategies_state_' + VER_TAG;
  var SELECTED_BT_KEY = 'cq_selected_backtest_strategy_' + VER_TAG;

  var DEFAULT_PREFS = {
    capital: 10000,
    riskPct: 2,
    feePct: 0.1,
    lastStrategy: 'ema_stack',
    live: true,
    height: 320,
    collapsed: false
  };

  var BUILTIN_STRATEGIES = [
    {
      id: 'ema_stack',
      name: 'EMA Stack 10/20/50/100/200',
      subtitle: 'Trend Following · 5 EMAs',
      type: 'builtin',
      params: { fast: 10, mid: 20, slow: 50, long: 100, trend: 200 }
    },
    {
      id: 'rsi_divergence',
      name: 'RSI Divergence',
      subtitle: 'Mean Reversion · Momentum',
      type: 'builtin',
      params: { period: 14, oversold: 30, overbought: 70 }
    },
    {
      id: 'macd_ema200',
      name: 'MACD + EMA 200',
      subtitle: 'Trend Confirmation',
      type: 'builtin',
      params: { fast: 12, slow: 26, signal: 9, ema: 200 }
    },
    {
      id: 'breakout_volume',
      name: 'Breakout + Volume',
      subtitle: 'Volatility · Volume Surge',
      type: 'builtin',
      params: { lookback: 20, volMult: 1.5 }
    }
  ];

  var WTE_STRATEGY = {
    id: 'wavy_tunnel_elite',
    name: 'Wavy Tunnel Elite',
    subtitle: 'Filter 12 · Wave 34 · Tunnel 144/169',
    type: 'builtin',
    params: { filterPeriod: 12, wavePeriod: 34, tunnelFastPeriod: 144, tunnelSlowPeriod: 169 }
  };

  function hasWavyTunnelElite() {
    return VER_TAG !== 'v106' &&
      !!(root.WavyTunnelEliteIndicator && typeof root.WavyTunnelEliteIndicator.computeAll === 'function');
  }

  // --- Indicator math helpers (self-contained so BacktestPanel works standalone) ---
  function calcEMA(closes, period) {
    var out = new Array(closes.length).fill(null);
    if (closes.length < period || period < 1) return out;
    var sum = 0;
    for (var i = 0; i < period; i++) sum += closes[i];
    out[period - 1] = sum / period;
    var k = 2 / (period + 1);
    for (var j = period; j < closes.length; j++) {
      out[j] = closes[j] * k + out[j - 1] * (1 - k);
    }
    return out;
  }

  function calcRSI(closes, period) {
    var out = new Array(closes.length).fill(null);
    if (closes.length <= period || period < 1) return out;
    var gains = 0, losses = 0;
    for (var i = 1; i <= period; i++) {
      var d = closes[i] - closes[i - 1];
      if (d >= 0) gains += d; else losses -= d;
    }
    var avgG = gains / period, avgL = losses / period;
    out[period] = avgL === 0 ? 100 : 100 - (100 / (1 + avgG / avgL));
    for (var j = period + 1; j < closes.length; j++) {
      var diff = closes[j] - closes[j - 1];
      avgG = (avgG * (period - 1) + (diff > 0 ? diff : 0)) / period;
      avgL = (avgL * (period - 1) + (diff < 0 ? -diff : 0)) / period;
      out[j] = avgL === 0 ? 100 : 100 - (100 / (1 + avgG / avgL));
    }
    return out;
  }

  function calcMACD(closes, fast, slow, sig) {
    var ef = calcEMA(closes, fast);
    var es = calcEMA(closes, slow);
    var macdLine = new Array(closes.length).fill(null);
    var valid = [];
    for (var i = 0; i < closes.length; i++) {
      if (ef[i] != null && es[i] != null) {
        macdLine[i] = ef[i] - es[i];
        valid.push(macdLine[i]);
      }
    }
    var sigArr = new Array(closes.length).fill(null);
    if (valid.length >= sig) {
      var emaSig = calcEMA(valid, sig);
      var k = 0;
      for (var j = 0; j < closes.length; j++) {
        if (macdLine[j] != null) {
          sigArr[j] = emaSig[k++];
        }
      }
    }
    return { macd: macdLine, signal: sigArr };
  }

  function getCandles() {
    var s = root.candleSeries;
    if (s && typeof s.data === 'function') {
      try {
        var d = s.data();
        if (Array.isArray(d) && d.length > 0) return d;
      } catch (e) {}
    }
    return [];
  }

  function loadJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed != null) return parsed;
      }
    } catch (e) {}
    return fallback;
  }

  function saveJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }

  function loadPrefs() {
    var stored = loadJSON(PREFS_KEY, {});
    var cap = Number(stored.capital);
    var risk = Number(stored.riskPct);
    var fee = Number(stored.feePct);
    var h = Number(stored.height);
    var maxH = typeof window !== 'undefined' ? Math.max(240, Math.floor(window.innerHeight * 0.75)) : 600;
    return {
      capital: (isFinite(cap) && cap > 0) ? cap : DEFAULT_PREFS.capital,
      riskPct: (isFinite(risk) && risk > 0 && risk <= 100) ? risk : DEFAULT_PREFS.riskPct,
      feePct: (isFinite(fee) && fee >= 0 && fee <= 10) ? fee : DEFAULT_PREFS.feePct,
      lastStrategy: typeof stored.lastStrategy === 'string' && stored.lastStrategy ? stored.lastStrategy : DEFAULT_PREFS.lastStrategy,
      live: typeof stored.live === 'boolean' ? stored.live : DEFAULT_PREFS.live,
      height: (isFinite(h) && h >= 140) ? Math.min(maxH, Math.max(140, Math.round(h))) : DEFAULT_PREFS.height,
      collapsed: !!stored.collapsed
    };
  }

  function getAllStrategies() {
    var custom = loadJSON(CUSTOM_KEY, []);
    if (!Array.isArray(custom)) custom = [];
    var base = BUILTIN_STRATEGIES.slice();
    if (hasWavyTunnelElite()) base.push(WTE_STRATEGY);
    return base.concat(custom);
  }

  function getStrategyParams(stratId) {
    var st = loadJSON(STRAT_STATE_KEY, {});
    if (st && st.params && st.params[stratId]) return st.params[stratId];
    return {};
  }

  function generateSignals(strat, candles, overrideParams) {
    if (!strat || !candles || candles.length < 30) return [];
    var p = Object.assign({}, strat.params || {}, overrideParams || {});
    var closes = candles.map(function (c) { return Number(c.close); });
    var highs = candles.map(function (c) { return Number(c.high); });
    var lows = candles.map(function (c) { return Number(c.low); });
    var vols = candles.map(function (c) { return Number(c.volume || 0); });
    var signals = [];

    if (strat.id === 'ema_stack') {
      var eF = calcEMA(closes, p.fast || 10);
      var eM = calcEMA(closes, p.mid || 20);
      var eS = calcEMA(closes, p.slow || 50);
      var eL = calcEMA(closes, p.long || 100);
      var eT = calcEMA(closes, p.trend || 200);
      var prevBull = false, prevBear = false;
      for (var i = 1; i < candles.length; i++) {
        if (eT[i] == null || eL[i] == null || eS[i] == null || eM[i] == null || eF[i] == null) continue;
        var bull = eF[i] > eM[i] && eM[i] > eS[i] && eS[i] > eL[i] && eL[i] > eT[i];
        var bear = eF[i] < eM[i] && eM[i] < eS[i] && eS[i] < eL[i] && eL[i] < eT[i];
        if (bull && !prevBull) signals.push({ index: i, time: candles[i].time, side: 'BUY', price: closes[i] });
        if (bear && !prevBear) signals.push({ index: i, time: candles[i].time, side: 'SELL', price: closes[i] });
        prevBull = bull;
        prevBear = bear;
      }
    } else if (strat.id === 'rsi_divergence') {
      var rsi = calcRSI(closes, p.period || 14);
      var os = p.oversold != null ? p.oversold : 30;
      var ob = p.overbought != null ? p.overbought : 70;
      for (var r = 2; r < candles.length; r++) {
        if (rsi[r] == null || rsi[r - 1] == null) continue;
        if (rsi[r - 1] < os && rsi[r] >= os) {
          signals.push({ index: r, time: candles[r].time, side: 'BUY', price: closes[r] });
        } else if (rsi[r - 1] > ob && rsi[r] <= ob) {
          signals.push({ index: r, time: candles[r].time, side: 'SELL', price: closes[r] });
        }
      }
    } else if (strat.id === 'macd_ema200') {
      var m = calcMACD(closes, p.fast || 12, p.slow || 26, p.signal || 9);
      var e200 = calcEMA(closes, p.ema || 200);
      for (var k = 1; k < candles.length; k++) {
        if (m.macd[k] == null || m.signal[k] == null || m.macd[k - 1] == null || m.signal[k - 1] == null || e200[k] == null) continue;
        var crossUp = m.macd[k - 1] <= m.signal[k - 1] && m.macd[k] > m.signal[k];
        var crossDn = m.macd[k - 1] >= m.signal[k - 1] && m.macd[k] < m.signal[k];
        if (crossUp && closes[k] > e200[k]) signals.push({ index: k, time: candles[k].time, side: 'BUY', price: closes[k] });
        if (crossDn && closes[k] < e200[k]) signals.push({ index: k, time: candles[k].time, side: 'SELL', price: closes[k] });
      }
    } else if (strat.id === 'breakout_volume') {
      var lb = p.lookback || 20;
      var vm = p.volMult != null ? p.volMult : 1.5;
      var hasVol = vols.some(function (v) { return v > 0; });
      for (var b = lb; b < candles.length; b++) {
        var maxH = -Infinity, minL = Infinity, vSum = 0;
        for (var w = b - lb; w < b; w++) {
          if (highs[w] > maxH) maxH = highs[w];
          if (lows[w] < minL) minL = lows[w];
          vSum += vols[w];
        }
        var avgV = vSum / lb;
        var volOk = !hasVol || avgV === 0 || vols[b] >= avgV * vm;
        if (closes[b] > maxH && volOk) {
          signals.push({ index: b, time: candles[b].time, side: 'BUY', price: closes[b] });
        } else if (closes[b] < minL && volOk) {
          signals.push({ index: b, time: candles[b].time, side: 'SELL', price: closes[b] });
        }
      }
    } else if (strat.id === 'wavy_tunnel_elite' && hasWavyTunnelElite()) {
      var wteData = null;
      try {
        wteData = root.WavyTunnelEliteIndicator.computeAll(candles, {
          filterPeriod: p.filterPeriod || 12,
          wavePeriod: p.wavePeriod || 34,
          tunnelFastPeriod: p.tunnelFastPeriod || 144,
          tunnelSlowPeriod: p.tunnelSlowPeriod || 169,
          showMtfTunnel: false,
          showPivots: false,
          showCAO: false,
          showBungee: false,
          showSemaphores: false
        });
      } catch (e) { wteData = null; }
      if (wteData && Array.isArray(wteData.filter) && Array.isArray(wteData.waveHigh)) {
        var prevWteBull = false, prevWteBear = false;
        for (var wi = 1; wi < candles.length; wi++) {
          var f12 = wteData.filter[wi];
          var fPrev = wteData.filter[wi - 1];
          var wH = wteData.waveHigh[wi];
          var wC = wteData.waveClose[wi];
          var wL = wteData.waveLow[wi];
          var tF = wteData.tunnelFast[wi];
          var tS = wteData.tunnelSlow[wi];
          if (f12 == null || fPrev == null || wH == null || wC == null || wL == null || tF == null || tS == null) continue;
          var tTop = Math.max(tF, tS);
          var tBot = Math.min(tF, tS);
          var cl = closes[wi];
          var boBuy = cl > wH && f12 > wH && f12 > fPrev && cl >= tBot;
          var boSell = cl < wL && f12 < wL && f12 < fPrev && cl <= tTop;
          var fgBuy = fPrev <= tTop && f12 > tTop && cl > wC;
          var fgSell = fPrev >= tBot && f12 < tBot && cl < wC;
          var wteBull = boBuy || fgBuy;
          var wteBear = boSell || fgSell;
          if (wteBull && !prevWteBull) signals.push({ index: wi, time: candles[wi].time, side: 'BUY', price: cl });
          if (wteBear && !prevWteBear) signals.push({ index: wi, time: candles[wi].time, side: 'SELL', price: cl });
          prevWteBull = wteBull;
          prevWteBear = wteBear;
        }
      }
    } else if (strat.type === 'custom' && Array.isArray(strat.rules) && strat.rules.length > 0) {
      var cache = {
        price: closes,
        rsi14: calcRSI(closes, 14),
        ema20: calcEMA(closes, 20),
        ema50: calcEMA(closes, 50),
        ema200: calcEMA(closes, 200),
        volume: vols
      };
      var getVal = function (token, idx) {
        if (cache[token]) return cache[token][idx];
        var num = parseFloat(token);
        return isNaN(num) ? null : num;
      };
      var prevMatch = false;
      for (var ci = 1; ci < candles.length; ci++) {
        var allOk = true;
        for (var ri = 0; ri < strat.rules.length; ri++) {
          var rule = strat.rules[ri];
          var lNow = getVal(rule.left, ci);
          var rNow = getVal(rule.right, ci);
          var lPrev = getVal(rule.left, ci - 1);
          var rPrev = getVal(rule.right, ci - 1);
          if (lNow == null || rNow == null) { allOk = false; break; }
          if (rule.op === '>') allOk = lNow > rNow;
          else if (rule.op === '<') allOk = lNow < rNow;
          else if (rule.op === 'cross_above') allOk = lPrev != null && rPrev != null && lPrev <= rPrev && lNow > rNow;
          else if (rule.op === 'cross_below') allOk = lPrev != null && rPrev != null && lPrev >= rPrev && lNow < rNow;
          else allOk = false;
          if (!allOk) break;
        }
        if (allOk && !prevMatch) signals.push({ index: ci, time: candles[ci].time, side: 'BUY', price: closes[ci] });
        prevMatch = allOk;
      }
    }

    return signals;
  }

  // --- Backtest simulation engine ---
  function runSimulation(strat, candles, opts) {
    var capital = Number(opts.capital) > 0 ? Number(opts.capital) : 10000;
    var riskPct = Number(opts.riskPct) > 0 ? Math.min(100, Number(opts.riskPct)) : 2;
    var feePct = Number(opts.feePct) >= 0 ? Math.min(10, Number(opts.feePct)) : 0.1;
    var feeRate = feePct / 100;

    if (!candles || candles.length < 30) {
      return {
        hasData: false,
        candleCount: candles ? candles.length : 0,
        startCapital: capital,
        endCapital: capital,
        netProfit: 0,
        netProfitPct: 0,
        winRate: null,
        profitFactor: null,
        maxDrawdownPct: 0,
        totalTrades: 0,
        wins: 0,
        losses: 0,
        mode: 'none',
        trades: [],
        equityCurve: [{ idx: 0, equity: capital, time: null }]
      };
    }

    var params = getStrategyParams(strat.id);
    var signals = generateSignals(strat, candles, params);

    var rawPairs = [];
    var mode = 'reversal';
    var openLong = null;
    var openShort = null;

    for (var s = 0; s < signals.length; s++) {
      var sig = signals[s];
      if (sig.side === 'BUY') {
        if (openShort != null) {
          rawPairs.push({ side: 'SHORT', entry: openShort, exit: sig });
          openShort = null;
        }
        if (openLong == null) openLong = sig;
      } else {
        if (openLong != null) {
          rawPairs.push({ side: 'LONG', entry: openLong, exit: sig });
          openLong = null;
        }
        if (openShort == null) openShort = sig;
      }
    }

    // Fallback for single-sided custom rules (evaluate 5-bar forward exit)
    if (rawPairs.length === 0 && signals.length > 0) {
      mode = 'forward5';
      var lastExitIdx = -1;
      for (var t = 0; t < signals.length; t++) {
        var en = signals[t];
        if (en.index <= lastExitIdx) continue;
        var exIdx = en.index + 5;
        if (exIdx < candles.length) {
          rawPairs.push({
            side: en.side === 'BUY' ? 'LONG' : 'SHORT',
            entry: en,
            exit: { index: exIdx, time: candles[exIdx].time, price: Number(candles[exIdx].close) }
          });
          lastExitIdx = exIdx;
        }
      }
    }

    var equity = capital;
    var peak = capital;
    var maxDD = 0;
    var grossProfit = 0;
    var grossLoss = 0;
    var wins = 0;
    var losses = 0;
    var trades = [];
    var equityCurve = [{ idx: 0, equity: equity, time: candles[0].time }];

    for (var i = 0; i < rawPairs.length; i++) {
      var pair = rawPairs[i];
      var entryPrice = Number(pair.entry.price);
      var exitPrice = Number(pair.exit.price);
      if (!(entryPrice > 0) || !isFinite(exitPrice)) continue;

      var alloc = equity * (riskPct / 100);
      var rawRet = pair.side === 'LONG'
        ? (exitPrice - entryPrice) / entryPrice
        : (entryPrice - exitPrice) / entryPrice;

      var entryFee = alloc * feeRate;
      var exitVal = alloc * (1 + rawRet);
      if (exitVal < 0) exitVal = 0;
      var exitFee = exitVal * feeRate;
      var pnl = (exitVal - alloc) - entryFee - exitFee;
      var pnlPct = alloc > 0 ? (pnl / alloc) * 100 : 0;

      equity = Math.max(0, equity + pnl);
      if (equity > peak) peak = equity;
      var dd = peak > 0 ? ((peak - equity) / peak) * 100 : 0;
      if (dd > maxDD) maxDD = dd;

      if (pnl > 0) {
        wins++;
        grossProfit += pnl;
      } else {
        losses++;
        grossLoss += Math.abs(pnl);
      }

      trades.push({
        num: i + 1,
        side: pair.side,
        entryIdx: pair.entry.index,
        entryTime: pair.entry.time,
        entryPrice: entryPrice,
        exitIdx: pair.exit.index,
        exitTime: pair.exit.time,
        exitPrice: exitPrice,
        pnl: pnl,
        pnlPct: pnlPct,
        equityAfter: equity
      });

      equityCurve.push({ idx: i + 1, equity: equity, time: pair.exit.time });
    }

    var netProfit = equity - capital;
    var netProfitPct = capital > 0 ? (netProfit / capital) * 100 : 0;
    var totalTrades = trades.length;
    var pf = totalTrades === 0
      ? null
      : (grossLoss > 0 ? grossProfit / grossLoss : (grossProfit > 0 ? Infinity : 0));

    return {
      hasData: true,
      candleCount: candles.length,
      startCapital: capital,
      endCapital: equity,
      netProfit: netProfit,
      netProfitPct: netProfitPct,
      winRate: totalTrades > 0 ? (wins / totalTrades) * 100 : null,
      profitFactor: pf,
      maxDrawdownPct: maxDD,
      totalTrades: totalTrades,
      wins: wins,
      losses: losses,
      mode: mode,
      signals: signals,
      trades: trades,
      equityCurve: equityCurve
    };
  }

  // --- Formatting helpers ---
  function fmtMoney(n) {
    if (!isFinite(n)) return '—';
    var abs = Math.abs(n);
    var sign = n < 0 ? '-' : '';
    if (abs >= 1000) return sign + '$' + abs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return sign + '$' + abs.toFixed(2);
  }

  function fmtSignedMoney(n) {
    if (!isFinite(n)) return '—';
    return (n > 0 ? '+' : '') + fmtMoney(n);
  }

  function fmtPrice(p) {
    if (!isFinite(p)) return '—';
    if (p >= 1000) return p.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (p >= 1) return p.toFixed(4).replace(/\.?0+$/, function (m) { return m.indexOf('.') >= 0 && m.length > 3 ? '' : m; });
    if (p >= 0.01) return p.toFixed(5);
    return p.toFixed(7);
  }

  function fmtTime(t) {
    if (t == null) return '—';
    if (typeof t === 'number') {
      var ms = t > 1e12 ? t : t * 1000;
      var d = new Date(ms);
      if (isNaN(d.getTime())) return String(t);
      var yy = String(d.getUTCFullYear()).slice(2);
      var mo = String(d.getUTCMonth() + 1).padStart(2, '0');
      var da = String(d.getUTCDate()).padStart(2, '0');
      var hh = String(d.getUTCHours()).padStart(2, '0');
      var mm = String(d.getUTCMinutes()).padStart(2, '0');
      return da + '/' + mo + '/' + yy + ' ' + hh + ':' + mm;
    }
    if (typeof t === 'object' && t.year) {
      return String(t.day).padStart(2, '0') + '/' + String(t.month).padStart(2, '0') + '/' + String(t.year).slice(2);
    }
    return String(t);
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function centerChartOnTrade(trade) {
    var chart = root.priceChart || root.chart || null;
    if (!chart || typeof chart.timeScale !== 'function') return;
    var ts = chart.timeScale();
    if (!ts) return;
    var candles = getCandles();
    var total = candles.length;
    var idx = trade.entryIdx;
    if (idx != null && total > 0 && typeof ts.setVisibleLogicalRange === 'function') {
      var half = 35;
      var from = Math.max(0, idx - half);
      var to = Math.min(total + 5, Math.max(idx + half, trade.exitIdx != null ? trade.exitIdx + 12 : idx + half));
      try {
        ts.setVisibleLogicalRange({ from: from, to: to });
        return;
      } catch (e) {}
    }
    if (trade.entryTime != null && typeof ts.setVisibleRange === 'function' && typeof trade.entryTime === 'number') {
      try {
        var span = 3600 * 12;
        ts.setVisibleRange({ from: trade.entryTime - span, to: (trade.exitTime || trade.entryTime) + span });
      } catch (e) {}
    }
  }

  // --- SVG Equity Curve renderer ---
  function buildEquitySvg(res) {
    var curve = res && res.equityCurve ? res.equityCurve : [];
    var base = res ? res.startCapital : 10000;
    if (!res || !res.hasData || curve.length < 2) {
      return '<div class="cq-bt-empty">No closed trades on the currently loaded candles.</div>';
    }

    var W = 860, H = 175;
    var padL = 62, padR = 16, padT = 16, padB = 24;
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
      var margin = (maxV - minV) * 0.1;
      minV -= margin;
      maxV += margin;
    }

    var xOf = function (i) { return padL + (i / (curve.length - 1)) * plotW; };
    var yOf = function (v) { return padT + (1 - (v - minV) / (maxV - minV)) * plotH; };
    var baseY = yOf(base);

    var pts = curve.map(function (pt, i) {
      return { x: xOf(i), y: yOf(pt.equity), eq: pt.equity, idx: pt.idx };
    });

    // Build colored segments split at baseline so above = teal/green, below = red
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
        var cy = baseY;
        segs.push({ x1: a.x, y1: a.y, x2: cx, y2: cy, above: aAbove });
        segs.push({ x1: cx, y1: cy, x2: b.x, y2: b.y, above: bAbove });
      }
    }

    // Soft area paths
    var areaAbove = 'M ' + pts[0].x.toFixed(1) + ' ' + baseY.toFixed(1);
    var areaBelow = 'M ' + pts[0].x.toFixed(1) + ' ' + baseY.toFixed(1);
    for (var j = 0; j < pts.length; j++) {
      var p = pts[j];
      areaAbove += ' L ' + p.x.toFixed(1) + ' ' + Math.min(p.y, baseY).toFixed(1);
      areaBelow += ' L ' + p.x.toFixed(1) + ' ' + Math.max(p.y, baseY).toFixed(1);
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
      return '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="2.2" fill="' + col + '"><title>Trade #' + p.idx + ': ' + fmtMoney(p.eq) + '</title></circle>';
    }).join('') : '';

    var endPt = pts[pts.length - 1];
    var endCol = endPt.eq >= base ? '#08D7B0' : '#FF5268';

    return [
      '<svg class="cq-bt-svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="Equity Curve">',
      '  <defs>',
      '    <linearGradient id="cqBtGradUp" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#08D7B0" stop-opacity="0.28"/><stop offset="100%" stop-color="#08D7B0" stop-opacity="0.02"/></linearGradient>',
      '    <linearGradient id="cqBtGradDn" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FF5268" stop-opacity="0.02"/><stop offset="100%" stop-color="#FF5268" stop-opacity="0.28"/></linearGradient>',
      '  </defs>',
      '  <path d="' + areaAbove + '" fill="url(#cqBtGradUp)"/>',
      '  <path d="' + areaBelow + '" fill="url(#cqBtGradDn)"/>',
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
    if (document.getElementById('cqBacktestStyle')) return;
    var style = document.createElement('style');
    style.id = 'cqBacktestStyle';
    style.textContent = [
      '.nav-tab.cq-bt-active{color:#08D7B0!important;background:rgba(8,215,176,.14)!important;border:1px solid rgba(8,215,176,.55)!important;box-shadow:0 0 14px rgba(8,215,176,.26);}',
      '.cq-bt-drawer{position:fixed;left:0;right:0;bottom:0;z-index:9985;height:320px;max-height:75vh;min-height:140px;display:none;flex-direction:column;background:rgba(6,19,33,.97);backdrop-filter:blur(14px);border-top:1px solid rgba(18,214,232,.38);box-shadow:0 -18px 48px rgba(0,0,0,.62);color:#EAF6FF;font-family:Inter,system-ui,sans-serif;transition:height .15s ease;}',
      '.cq-bt-drawer.resizing{transition:none!important;user-select:none;}',
      '.cq-bt-drawer.collapsed{height:auto!important;min-height:0!important;}',
      '.cq-bt-drawer.collapsed .cq-bt-kpis,.cq-bt-drawer.collapsed .cq-bt-tabbar,.cq-bt-drawer.collapsed .cq-bt-body{display:none!important;}',
      '.cq-bt-drawer.open{display:flex;}',
      '.cq-bt-resizer{height:10px;width:100%;cursor:ns-resize;display:flex;align-items:center;justify-content:center;flex-shrink:0;touch-action:none;background:rgba(7,24,39,.98);}',
      '.cq-bt-resizer::before{content:"";width:44px;height:3px;border-radius:999px;background:rgba(138,165,186,.45);transition:background .15s;}',
      '.cq-bt-resizer:hover::before,.cq-bt-drawer.resizing .cq-bt-resizer::before{background:#08D7B0;}',
      '.cq-bt-collapse{background:transparent;border:1px solid #15334A;color:#8AA5BA;border-radius:5px;font-size:14px;line-height:1;width:26px;height:24px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;margin-left:auto;margin-right:2px;}',
      '.cq-bt-collapse:hover{color:#08D7B0;border-color:#08D7B0;}',
      '.cq-bt-controls{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 14px;border-bottom:1px solid rgba(255,255,255,.08);background:rgba(7,24,39,.95);}',
      '.cq-bt-brand{font-size:13.5px;font-weight:700;color:#EAF6FF;display:flex;align-items:center;gap:7px;margin-right:4px;white-space:nowrap;}',
      '.cq-bt-brand-dot{width:8px;height:8px;border-radius:50%;background:#08D7B0;box-shadow:0 0 8px #08D7B0;}',
      '.cq-bt-field{display:flex;align-items:center;gap:5px;font-size:11px;color:#8AA5BA;white-space:nowrap;}',
      '.cq-bt-select,.cq-bt-input{background:#0B2032;border:1px solid #15334A;color:#EAF6FF;border-radius:6px;padding:5px 8px;font-size:12px;outline:none;font-variant-numeric:tabular-nums;}',
      '.cq-bt-select{max-width:220px;}',
      '.cq-bt-input{width:78px;}',
      '.cq-bt-input.sm{width:56px;}',
      '.cq-bt-select:focus,.cq-bt-input:focus{border-color:#08D7B0;box-shadow:0 0 0 2px rgba(8,215,176,.18);}',
      '.cq-bt-presets{display:flex;gap:3px;}',
      '.cq-bt-preset{background:rgba(21,51,74,.55);border:1px solid #15334A;color:#A8C2D6;border-radius:4px;padding:3px 6px;font-size:10.5px;cursor:pointer;font-variant-numeric:tabular-nums;}',
      '.cq-bt-preset:hover,.cq-bt-preset.active{border-color:#08D7B0;color:#08D7B0;background:rgba(8,215,176,.1);}',
      '.cq-bt-run{background:linear-gradient(135deg,#08D7B0,#12D6E8);color:#04141d;border:none;border-radius:6px;padding:6px 14px;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;box-shadow:0 0 12px rgba(8,215,176,.22);transition:transform .12s,filter .12s;}',
      '.cq-bt-run:hover{filter:brightness(1.08);}',
      '.cq-bt-run.running{opacity:.78;transform:scale(.97);}',
      '.cq-bt-live{display:inline-flex;align-items:center;gap:5px;padding:4px 9px;border-radius:999px;border:1px solid #15334A;background:rgba(11,32,50,.85);color:#8AA5BA;font-size:11px;font-weight:600;cursor:pointer;white-space:nowrap;transition:all .15s;}',
      '.cq-bt-live .dot{width:7px;height:7px;border-radius:50%;background:#4E697E;}',
      '.cq-bt-live.on{border-color:rgba(8,215,176,.55);background:rgba(8,215,176,.12);color:#08D7B0;box-shadow:0 0 10px rgba(8,215,176,.16);}',
      '.cq-bt-live.on .dot{background:#08D7B0;box-shadow:0 0 7px #08D7B0;animation:cqBtLiveDot 1.6s ease-in-out infinite;}',
      '@keyframes cqBtLiveDot{0%,100%{opacity:1}50%{opacity:.35}}',
      '@keyframes cqBtPulse{0%{box-shadow:0 0 0 0 rgba(8,215,176,.55);border-color:rgba(8,215,176,.85);}100%{box-shadow:0 0 0 6px rgba(8,215,176,0);border-color:#15334A;}}',
      '.cq-bt-kpis.pulse .cq-bt-kpi{animation:cqBtPulse .55s ease-out;}',
      '.cq-bt-close{background:transparent;border:none;color:#8AA5BA;font-size:22px;line-height:1;cursor:pointer;padding:2px 6px;}',
      '.cq-bt-replay{display:flex;align-items:center;gap:7px;flex-wrap:wrap;padding:6px 14px;border-bottom:1px solid rgba(255,255,255,.07);background:rgba(4,13,24,.72);font-size:11px;color:#8AA5BA;}',
      '.cq-bt-rp-lbl{font-weight:700;color:#12D6E8;letter-spacing:.2px;white-space:nowrap;}',
      '.cq-bt-rp-btn{background:rgba(11,32,50,.9);border:1px solid #15334A;color:#EAF6FF;border-radius:5px;padding:3px 9px;font-size:11px;font-weight:600;cursor:pointer;white-space:nowrap;}',
      '.cq-bt-rp-btn:hover{border-color:#08D7B0;color:#08D7B0;}',
      '.cq-bt-rp-btn.playing{background:rgba(8,215,176,.16);border-color:#08D7B0;color:#08D7B0;}',
      '.cq-bt-rp-speed{background:#0B2032;border:1px solid #15334A;color:#EAF6FF;border-radius:5px;padding:2px 6px;font-size:11px;outline:none;}',
      '.cq-bt-rp-slider{flex:1;min-width:110px;max-width:340px;accent-color:#08D7B0;cursor:pointer;}',
      '.cq-bt-rp-count{font-variant-numeric:tabular-nums;color:#CFE2F0;white-space:nowrap;margin-left:2px;}',
      '.cq-bt-close:hover{color:#fff;}',
      '.cq-bt-kpis{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;padding:10px 14px 8px;}',
      '.cq-bt-kpi{background:rgba(11,32,50,.82);border:1px solid #15334A;border-radius:8px;padding:8px 10px;min-width:0;}',
      '.cq-bt-kpi-lbl{font-size:10.5px;color:#8AA5BA;margin-bottom:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.cq-bt-kpi-val{font-size:14px;font-weight:700;color:#EAF6FF;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.cq-bt-kpi-sub{font-size:10.5px;color:#8AA5BA;font-variant-numeric:tabular-nums;margin-left:4px;font-weight:500;}',
      '.cq-bt-pos{color:#08D7B0!important;}',
      '.cq-bt-neg{color:#FF5268!important;}',
      '.cq-bt-tabbar{display:flex;align-items:center;gap:6px;padding:0 14px 6px;border-bottom:1px solid rgba(255,255,255,.07);}',
      '.cq-bt-tab{background:transparent;border:1px solid transparent;color:#8AA5BA;border-radius:6px;padding:4px 11px;font-size:11.5px;font-weight:600;cursor:pointer;}',
      '.cq-bt-tab:hover{color:#EAF6FF;}',
      '.cq-bt-tab.active{color:#08D7B0;background:rgba(8,215,176,.11);border-color:rgba(8,215,176,.4);}',
      '.cq-bt-meta{margin-left:auto;font-size:10.5px;color:#8AA5BA;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.cq-bt-body{flex:1;min-height:140px;overflow:auto;padding:8px 14px 12px;}',
      '.cq-bt-svg{width:100%;height:165px;display:block;background:rgba(4,13,24,.55);border:1px solid #15334A;border-radius:8px;}',
      '.cq-bt-empty{height:120px;display:flex;align-items:center;justify-content:center;color:#8AA5BA;font-size:12px;background:rgba(4,13,24,.45);border:1px dashed #15334A;border-radius:8px;text-align:center;padding:12px;}',
      '.cq-bt-table{width:100%;border-collapse:collapse;font-size:11.5px;font-variant-numeric:tabular-nums;}',
      '.cq-bt-table th{position:sticky;top:0;background:#071827;color:#8AA5BA;text-align:left;font-weight:600;padding:6px 8px;border-bottom:1px solid #15334A;white-space:nowrap;}',
      '.cq-bt-table td{padding:6px 8px;border-bottom:1px solid rgba(21,51,74,.5);color:#DCEAF5;white-space:nowrap;}',
      '.cq-bt-table tbody tr{cursor:pointer;transition:background .12s;}',
      '.cq-bt-table tbody tr:hover{background:rgba(8,215,176,.09);}',
      '.cq-bt-side{display:inline-block;padding:1px 6px;border-radius:4px;font-size:10px;font-weight:700;}',
      '.cq-bt-side.long{background:rgba(8,215,176,.14);color:#08D7B0;border:1px solid rgba(8,215,176,.35);}',
      '.cq-bt-side.short{background:rgba(255,82,104,.14);color:#FF5268;border:1px solid rgba(255,82,104,.35);}',
      '@media(max-width:820px){.cq-bt-kpis{grid-template-columns:repeat(2,minmax(0,1fr));}.cq-bt-drawer{max-height:72vh;padding-bottom:env(safe-area-inset-bottom,0px);}.cq-bt-meta{display:none;}}'
    ].join('\n');
    document.head.appendChild(style);
  }

  // --- Replay State ---
  var REPLAY_SPEEDS = { 1: 800, 2: 400, 5: 160, 10: 80 };
  var replayActive = false;
  var replayPlaying = false;
  var replayTimer = null;
  var replaySpeed = 2;
  var replayIndex = 0;
  var replayStartIndex = 0;
  var replayFullCandles = [];
  var replayMarkersApi = null;
  var replaySourceKey = '';

  function getCandlesSourceKey(candles) {
    if (!candles || !candles.length) return '';
    return candles.length + '|' + candles[0].time;
  }

  function applyReplayMarkers(signals) {
    var series = root.candleSeries;
    if (!series) return;
    var markers = (signals || []).slice().sort(function (a, b) {
      return a.time < b.time ? -1 : a.time > b.time ? 1 : 0;
    }).map(function (sig) {
      var isBuy = sig.side === 'BUY';
      return {
        time: sig.time,
        position: isBuy ? 'belowBar' : 'aboveBar',
        color: isBuy ? '#08D7B0' : '#FF5268',
        shape: isBuy ? 'arrowUp' : 'arrowDown',
        text: isBuy ? 'BUY' : 'SELL'
      };
    });
    try {
      if (root.LightweightCharts && typeof root.LightweightCharts.createSeriesMarkers === 'function') {
        if (!replayMarkersApi) {
          replayMarkersApi = root.LightweightCharts.createSeriesMarkers(series, markers);
        } else {
          replayMarkersApi.setMarkers(markers);
        }
      } else if (typeof series.setMarkers === 'function') {
        series.setMarkers(markers);
      }
    } catch (e) {}
  }

  function clearReplayMarkers() {
    try {
      if (replayMarkersApi) replayMarkersApi.setMarkers([]);
      else if (root.candleSeries && typeof root.candleSeries.setMarkers === 'function') {
        root.candleSeries.setMarkers([]);
      }
    } catch (e) {}
  }

  function stopReplayTimer() {
    if (replayTimer) {
      clearInterval(replayTimer);
      replayTimer = null;
    }
    replayPlaying = false;
  }

  function sanitizeReplayCandle(c) {
    if (!c || c.time == null) return null;
    var o = Number(c.open), h = Number(c.high), l = Number(c.low), cl = Number(c.close);
    if (!isFinite(o) || !isFinite(h) || !isFinite(l) || !isFinite(cl)) return null;
    var bar = { time: c.time, open: o, high: h, low: l, close: cl };
    if (c.volume != null && isFinite(Number(c.volume))) bar.volume = Number(c.volume);
    return bar;
  }

  function focusReplayViewport(idx, forceWindow) {
    var chart = root.priceChart || root.chart || null;
    if (!chart) return;
    try {
      if (typeof chart.priceScale === 'function') {
        var ps = chart.priceScale('right');
        if (ps && typeof ps.applyOptions === 'function') ps.applyOptions({ autoScale: true });
      }
    } catch (e) {}
    if (typeof chart.timeScale !== 'function') return;
    var ts = chart.timeScale();
    if (!ts || typeof ts.setVisibleLogicalRange !== 'function') return;
    try {
      if (forceWindow) {
        ts.setVisibleLogicalRange({ from: Math.max(0, idx - 80), to: idx + 15 });
        return;
      }
      var cur = typeof ts.getVisibleLogicalRange === 'function' ? ts.getVisibleLogicalRange() : null;
      if (!cur || !isFinite(cur.from) || !isFinite(cur.to)) {
        ts.setVisibleLogicalRange({ from: Math.max(0, idx - 80), to: idx + 15 });
        return;
      }
      var span = Math.max(40, cur.to - cur.from);
      if (idx > cur.to - 8 || idx < cur.from + 5) {
        ts.setVisibleLogicalRange({ from: Math.max(0, idx - span + 15), to: idx + 15 });
      }
    } catch (e) {}
  }

  function restoreFromReplay(silent) {
    stopReplayTimer();
    var wasActive = replayActive;
    var full = replayFullCandles;
    replayActive = false;
    replayFullCandles = [];
    replayLastRenderedIdx = -1;
    replaySourceKey = '';
    if (wasActive && full && full.length && root.candleSeries && typeof root.candleSeries.setData === 'function') {
      try { root.candleSeries.setData(full); } catch (e) {}
      var chart = root.priceChart || root.chart || null;
      if (chart && typeof chart.timeScale === 'function') {
        try { chart.timeScale().fitContent(); } catch (e) {}
      }
    }
    clearReplayMarkers();
    if (wasActive && root.StrategiesPanel && typeof root.StrategiesPanel.refresh === 'function') {
      try { root.StrategiesPanel.refresh(); } catch (e) {}
    }
    if (!silent && drawerEl && drawerEl.classList.contains('open')) {
      runBacktest(prefs.lastStrategy, { silent: true, ignoreReplay: true });
    }
  }

  var replayLastRenderedIdx = -1;

  function enterReplayIfNeeded() {
    if (replayActive && replayFullCandles.length) return true;
    var full = getCandles();
    if (!full || full.length < 35) return false;
    var cleaned = [];
    for (var i = 0; i < full.length; i++) {
      var bar = sanitizeReplayCandle(full[i]);
      if (bar) cleaned.push(bar);
    }
    cleaned.sort(function (a, b) {
      return a.time < b.time ? -1 : a.time > b.time ? 1 : 0;
    });
    if (cleaned.length < 35) return false;
    replayFullCandles = cleaned;
    replaySourceKey = getCandlesSourceKey(replayFullCandles);
    replayStartIndex = Math.min(replayFullCandles.length - 1, Math.max(30, Math.floor(replayFullCandles.length * 0.6)));
    replayIndex = replayStartIndex;
    replayLastRenderedIdx = -1;
    replayActive = true;
    return true;
  }

  function renderReplayTick(forceFocus) {
    if (!replayActive || !replayFullCandles.length) return;
    var maxIdx = replayFullCandles.length - 1;
    if (replayIndex < 30) replayIndex = Math.min(30, maxIdx);
    if (replayIndex > maxIdx) replayIndex = maxIdx;
    var slice = replayFullCandles.slice(0, replayIndex + 1);
    var curBar = slice[slice.length - 1];
    var series = root.candleSeries;
    if (series) {
      try {
        if (replayLastRenderedIdx === replayIndex - 1 && typeof series.update === 'function') {
          series.update(curBar);
        } else if (typeof series.setData === 'function') {
          series.setData(slice);
        }
      } catch (e) {
        try { if (typeof series.setData === 'function') series.setData(slice); } catch (e2) {}
      }
    }
    var jumped = replayLastRenderedIdx < 0 || Math.abs(replayIndex - replayLastRenderedIdx) > 2;
    replayLastRenderedIdx = replayIndex;
    var targetIdx = replayIndex;
    var wantForce = !!(forceFocus || jumped);
    focusReplayViewport(targetIdx, wantForce);
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(function () {
        if (replayActive && replayIndex === targetIdx) focusReplayViewport(targetIdx, wantForce);
      });
    }

    var strat = findStrategyById(prefs.lastStrategy);
    lastResult = runSimulation(strat, slice, prefs);
    lastUpdatedStr = fmtNowClock();
    lastStatusNote = 'Replay';
    var maxTime = curBar ? curBar.time : null;
    var filteredSigs = (lastResult.signals || []).filter(function (sig) {
      return maxTime == null || sig.time <= maxTime;
    });
    applyReplayMarkers(filteredSigs);
    renderDrawer();
    if (replayIndex >= maxIdx) {
      stopReplayTimer();
      renderDrawer();
    }
  }

  function startReplayPlay() {
    if (!enterReplayIfNeeded()) return;
    if (replayIndex >= replayFullCandles.length - 1) {
      replayIndex = replayStartIndex;
    }
    stopReplayTimer();
    replayPlaying = true;
    var ms = REPLAY_SPEEDS[replaySpeed] || 400;
    renderReplayTick();
    replayTimer = setInterval(function () {
      if (!replayActive || !replayPlaying) { stopReplayTimer(); return; }
      if (replayIndex < replayFullCandles.length - 1) {
        replayIndex++;
        renderReplayTick();
      } else {
        stopReplayTimer();
        renderDrawer();
      }
    }, ms);
  }

  function stepReplayOne() {
    if (!enterReplayIfNeeded()) return;
    stopReplayTimer();
    if (replayIndex < replayFullCandles.length - 1) {
      replayIndex++;
    }
    renderReplayTick();
  }

  // --- UI State ---
  var prefs = loadPrefs();
  var activeTab = 'equity';
  var lastResult = null;
  var lastUpdatedStr = '';
  var lastStatusNote = '';
  var lastRunSig = '';
  var drawerEl = null;
  var navBtn = null;
  var runFeedbackTimer = null;
  var liveDebounceTimer = null;

  function fmtNowClock() {
    var d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' +
      String(d.getMinutes()).padStart(2, '0') + ':' +
      String(d.getSeconds()).padStart(2, '0');
  }

  function buildRunSig(candles) {
    var len = candles ? candles.length : 0;
    var last = len ? candles[len - 1] : null;
    var lt = last ? last.time : '';
    var lc = last ? last.close : '';
    return [prefs.lastStrategy, prefs.capital, prefs.riskPct, prefs.feePct, len, lt, lc].join('|');
  }

  function findStrategyById(id) {
    var all = getAllStrategies();
    for (var i = 0; i < all.length; i++) {
      if (all[i].id === id) return all[i];
    }
    return all[0] || BUILTIN_STRATEGIES[0];
  }

  function persistPrefs() {
    saveJSON(PREFS_KEY, prefs);
  }

  function applyDrawerGeometry() {
    if (!drawerEl) return;
    var maxH = Math.max(140, Math.floor((typeof window !== 'undefined' ? window.innerHeight : 800) * 0.75));
    var h = Math.min(maxH, Math.max(140, Math.round(Number(prefs.height) || DEFAULT_PREFS.height)));
    prefs.height = h;
    if (prefs.collapsed) {
      drawerEl.classList.add('collapsed');
      drawerEl.style.height = 'auto';
    } else {
      drawerEl.classList.remove('collapsed');
      drawerEl.style.height = h + 'px';
    }
  }

  function notifyChartAfterLayout() {
    var chart = root.priceChart || root.chart || null;
    if (chart) {
      try {
        var el = document.getElementById('priceChart');
        if (el && typeof chart.resize === 'function') {
          chart.resize(el.clientWidth, el.clientHeight);
        }
      } catch (e) {}
    }
    if (replayActive && replayFullCandles.length) {
      focusReplayViewport(replayIndex, false);
    }
  }

  function renderDrawer() {
    if (!drawerEl) return;
    applyDrawerGeometry();
    var all = getAllStrategies();
    var selected = findStrategyById(prefs.lastStrategy);
    if (selected && selected.id !== prefs.lastStrategy) prefs.lastStrategy = selected.id;

    var res = lastResult;
    var hasData = !!(res && res.hasData);

    var netCls = !hasData || res.netProfit === 0 ? '' : (res.netProfit > 0 ? 'cq-bt-pos' : 'cq-bt-neg');
    var netText = hasData ? fmtSignedMoney(res.netProfit) : '—';
    var netPctText = hasData ? '(' + (res.netProfitPct > 0 ? '+' : '') + res.netProfitPct.toFixed(2) + '%)' : '';
    var wrText = hasData && res.winRate != null ? res.winRate.toFixed(1) + '%' : '—';
    var pfText = !hasData || res.profitFactor == null
      ? '—'
      : (res.profitFactor === Infinity ? '∞' : res.profitFactor.toFixed(2));
    var ddText = hasData ? (res.maxDrawdownPct > 0 ? '-' : '') + res.maxDrawdownPct.toFixed(2) + '%' : '—';
    var ddCls = hasData && res.maxDrawdownPct > 0 ? 'cq-bt-neg' : '';
    var trText = hasData ? String(res.totalTrades) : '—';
    var trSub = hasData ? '(' + res.wins + 'W / ' + res.losses + 'L)' : '';

    var optsHtml = all.map(function (s) {
      var label = s.type === 'custom' ? '[Custom] ' + s.name : s.name;
      return '<option value="' + escapeHtml(s.id) + '"' + (selected && s.id === selected.id ? ' selected' : '') + '>' + escapeHtml(label) + '</option>';
    }).join('');

    var presetsHtml = [1000, 5000, 10000].map(function (v) {
      return '<button type="button" class="cq-bt-preset' + (Number(prefs.capital) === v ? ' active' : '') + '" data-cap="' + v + '">' + v + '</button>';
    }).join('');

    var modeNote = !hasData
      ? 'Waiting for chart candles…'
      : res.candleCount + ' bars · ' + (res.mode === 'forward5' ? '5-bar forward exit' : 'Opposite-signal exit') + ' · Fee ' + prefs.feePct + '%/side' +
        (lastUpdatedStr ? ' · Updated ' + lastUpdatedStr : '') +
        (lastStatusNote ? ' · ' + lastStatusNote : '');

    var bodyHtml = '';
    if (activeTab === 'equity') {
      bodyHtml = buildEquitySvg(res);
    } else {
      if (!hasData || !res.trades.length) {
        bodyHtml = '<div class="cq-bt-empty">' + (!hasData ? 'Load chart candles to run a backtest.' : 'No closed trades generated for this strategy on the loaded candles.') + '</div>';
      } else {
        var rows = res.trades.map(function (tr) {
          var sideCls = tr.side === 'LONG' ? 'long' : 'short';
          var pCls = tr.pnl > 0 ? 'cq-bt-pos' : (tr.pnl < 0 ? 'cq-bt-neg' : '');
          var pSign = tr.pnl > 0 ? '+' : '';
          return [
            '<tr data-trade-idx="' + (tr.num - 1) + '" title="Click to center chart on entry candle">',
            '<td>' + tr.num + '</td>',
            '<td><span class="cq-bt-side ' + sideCls + '">' + tr.side + '</span></td>',
            '<td>' + escapeHtml(fmtTime(tr.entryTime)) + '</td>',
            '<td>' + escapeHtml(fmtPrice(tr.entryPrice)) + '</td>',
            '<td>' + escapeHtml(fmtTime(tr.exitTime)) + '</td>',
            '<td>' + escapeHtml(fmtPrice(tr.exitPrice)) + '</td>',
            '<td class="' + pCls + '">' + pSign + fmtMoney(tr.pnl) + ' (' + pSign + tr.pnlPct.toFixed(2) + '%)</td>',
            '<td>' + fmtMoney(tr.equityAfter) + '</td>',
            '</tr>'
          ].join('');
        }).join('');
        bodyHtml = [
          '<table class="cq-bt-table">',
          '<thead><tr><th>#</th><th>Side</th><th>Entry Time</th><th>Entry Price</th><th>Exit Time</th><th>Exit Price</th><th>P&amp;L ($ / %)</th><th>Equity</th></tr></thead>',
          '<tbody>' + rows + '</tbody>',
          '</table>'
        ].join('');
      }
    }

    var totalBars = replayActive ? replayFullCandles.length : (hasData ? res.candleCount : 0);
    var curBar = replayActive ? (replayIndex + 1) : totalBars;
    var minBar = Math.min(30, Math.max(1, totalBars));
    var speedOpts = [1, 2, 5, 10].map(function (sp) {
      return '<option value="' + sp + '"' + (replaySpeed === sp ? ' selected' : '') + '>' + sp + 'x</option>';
    }).join('');

    drawerEl.innerHTML = [
      '<div class="cq-bt-resizer" id="cqBtResizer" title="Drag to resize Strategy Tester" aria-label="Resize Strategy Tester"></div>',
      '<div class="cq-bt-controls">',
      '  <div class="cq-bt-brand"><span class="cq-bt-brand-dot"></span>Strategy Tester</div>',
      '  <label class="cq-bt-field">Strategy <select class="cq-bt-select" id="cqBtStrategy">' + optsHtml + '</select></label>',
      '  <label class="cq-bt-field">Capital <input type="number" class="cq-bt-input" id="cqBtCapital" min="1" step="100" value="' + prefs.capital + '"></label>',
      '  <div class="cq-bt-presets">' + presetsHtml + '</div>',
      '  <label class="cq-bt-field">Risk % <input type="number" class="cq-bt-input sm" id="cqBtRisk" min="0.1" max="100" step="0.5" value="' + prefs.riskPct + '"></label>',
      '  <label class="cq-bt-field">Fee % <input type="number" class="cq-bt-input sm" id="cqBtFee" min="0" max="10" step="0.05" value="' + prefs.feePct + '"></label>',
      '  <button type="button" class="cq-bt-live ' + (prefs.live ? 'on' : '') + '" id="cqBtLiveBtn" aria-pressed="' + (prefs.live ? 'true' : 'false') + '" title="Auto re-run on live candle, symbol, timeframe, or parameter changes"><span class="dot"></span>Live</button>',
      '  <button type="button" class="cq-bt-run" id="cqBtRunBtn">Run Backtest</button>',
      '  <button type="button" class="cq-bt-collapse" id="cqBtCollapseBtn" aria-label="' + (prefs.collapsed ? 'Expand Strategy Tester' : 'Collapse Strategy Tester') + '" title="' + (prefs.collapsed ? 'Expand' : 'Minimize') + '">' + (prefs.collapsed ? '⌃' : '⌄') + '</button>',
      '  <button type="button" class="cq-bt-close" id="cqBtCloseBtn" aria-label="Close Backtest">×</button>',
      '</div>',
      '<div class="cq-bt-replay">',
      '  <span class="cq-bt-rp-lbl">Replay</span>',
      '  <button type="button" class="cq-bt-rp-btn' + (replayPlaying ? ' playing' : '') + '" id="cqBtRpPlayBtn">' + (replayPlaying ? '⏸ Pause' : '▶ Play') + '</button>',
      '  <button type="button" class="cq-bt-rp-btn" id="cqBtRpStepBtn" title="Advance one candle">Step +1</button>',
      '  <button type="button" class="cq-bt-rp-btn" id="cqBtRpResetBtn" title="Reset replay & restore full candles">↺ Reset</button>',
      '  <select class="cq-bt-rp-speed" id="cqBtRpSpeed" aria-label="Replay speed">' + speedOpts + '</select>',
      '  <input type="range" class="cq-bt-rp-slider" id="cqBtRpSlider" min="' + minBar + '" max="' + Math.max(minBar, totalBars) + '" value="' + Math.max(minBar, curBar) + '" aria-label="Replay bar position">',
      '  <span class="cq-bt-rp-count">Bar ' + curBar + ' / ' + totalBars + '</span>',
      '</div>',
      '<div class="cq-bt-kpis">',
      '  <div class="cq-bt-kpi"><div class="cq-bt-kpi-lbl">Net Profit</div><div class="cq-bt-kpi-val ' + netCls + '">' + netText + '<span class="cq-bt-kpi-sub ' + netCls + '">' + netPctText + '</span></div></div>',
      '  <div class="cq-bt-kpi"><div class="cq-bt-kpi-lbl">Win Rate</div><div class="cq-bt-kpi-val">' + wrText + '</div></div>',
      '  <div class="cq-bt-kpi"><div class="cq-bt-kpi-lbl">Profit Factor</div><div class="cq-bt-kpi-val">' + pfText + '</div></div>',
      '  <div class="cq-bt-kpi"><div class="cq-bt-kpi-lbl">Max Drawdown</div><div class="cq-bt-kpi-val ' + ddCls + '">' + ddText + '</div></div>',
      '  <div class="cq-bt-kpi"><div class="cq-bt-kpi-lbl">Total Trades</div><div class="cq-bt-kpi-val">' + trText + '<span class="cq-bt-kpi-sub">' + trSub + '</span></div></div>',
      '</div>',
      '<div class="cq-bt-tabbar">',
      '  <button type="button" class="cq-bt-tab ' + (activeTab === 'equity' ? 'active' : '') + '" data-bt-tab="equity">Equity Curve</button>',
      '  <button type="button" class="cq-bt-tab ' + (activeTab === 'trades' ? 'active' : '') + '" data-bt-tab="trades">Trades List' + (hasData ? ' (' + res.totalTrades + ')' : '') + '</button>',
      '  <span class="cq-bt-meta">' + escapeHtml(modeNote) + '</span>',
      '</div>',
      '<div class="cq-bt-body">' + bodyHtml + '</div>'
    ].join('');

    bindDrawerEvents();
  }

  function syncInputsToPrefs() {
    if (!drawerEl) return;
    var sEl = drawerEl.querySelector('#cqBtStrategy');
    var cEl = drawerEl.querySelector('#cqBtCapital');
    var rEl = drawerEl.querySelector('#cqBtRisk');
    var fEl = drawerEl.querySelector('#cqBtFee');
    if (sEl && sEl.value) prefs.lastStrategy = sEl.value;
    if (cEl) {
      var cap = Number(cEl.value);
      if (isFinite(cap) && cap > 0) prefs.capital = cap;
    }
    if (rEl) {
      var risk = Number(rEl.value);
      if (isFinite(risk) && risk > 0 && risk <= 100) prefs.riskPct = risk;
    }
    if (fEl) {
      var fee = Number(fEl.value);
      if (isFinite(fee) && fee >= 0 && fee <= 10) prefs.feePct = fee;
    }
    persistPrefs();
  }

  function bindDrawerEvents() {
    var closeBtn = drawerEl.querySelector('#cqBtCloseBtn');
    if (closeBtn) closeBtn.onclick = closeDrawer;

    var collapseBtn = drawerEl.querySelector('#cqBtCollapseBtn');
    if (collapseBtn) collapseBtn.onclick = function () {
      prefs.collapsed = !prefs.collapsed;
      persistPrefs();
      renderDrawer();
      setTimeout(notifyChartAfterLayout, 180);
    };

    var resizer = drawerEl.querySelector('#cqBtResizer');
    if (resizer) {
      resizer.onpointerdown = function (e) {
        if (prefs.collapsed) return;
        e.preventDefault();
        var startY = e.clientY;
        var startH = drawerEl.getBoundingClientRect().height;
        var maxH = Math.max(140, Math.floor(window.innerHeight * 0.75));
        drawerEl.classList.add('resizing');
        try { resizer.setPointerCapture(e.pointerId); } catch (err) {}
        var onMove = function (ev) {
          var nextH = Math.min(maxH, Math.max(140, Math.round(startH + (startY - ev.clientY))));
          prefs.height = nextH;
          drawerEl.style.height = nextH + 'px';
        };
        var onUp = function (ev) {
          drawerEl.classList.remove('resizing');
          try { resizer.releasePointerCapture(ev.pointerId); } catch (err) {}
          resizer.removeEventListener('pointermove', onMove);
          resizer.removeEventListener('pointerup', onUp);
          resizer.removeEventListener('pointercancel', onUp);
          persistPrefs();
          notifyChartAfterLayout();
        };
        resizer.addEventListener('pointermove', onMove);
        resizer.addEventListener('pointerup', onUp);
        resizer.addEventListener('pointercancel', onUp);
      };
    }

    var runBtn = drawerEl.querySelector('#cqBtRunBtn');
    if (runBtn) runBtn.onclick = function () {
      syncInputsToPrefs();
      runBtn.textContent = 'Running...';
      runBtn.classList.add('running');
      if (runFeedbackTimer) clearTimeout(runFeedbackTimer);
      setTimeout(function () {
        runBacktest(prefs.lastStrategy, { userTriggered: true });
        var nb = drawerEl && drawerEl.querySelector('#cqBtRunBtn');
        var kpis = drawerEl && drawerEl.querySelector('.cq-bt-kpis');
        if (kpis) {
          kpis.classList.remove('pulse');
          void kpis.offsetWidth;
          kpis.classList.add('pulse');
        }
        if (nb) {
          nb.textContent = '✓ Run Backtest';
          nb.classList.remove('running');
          runFeedbackTimer = setTimeout(function () {
            var b2 = drawerEl && drawerEl.querySelector('#cqBtRunBtn');
            if (b2) b2.textContent = 'Run Backtest';
          }, 900);
        }
      }, 60);
    };

    var liveBtn = drawerEl.querySelector('#cqBtLiveBtn');
    if (liveBtn) liveBtn.onclick = function () {
      prefs.live = !prefs.live;
      persistPrefs();
      renderDrawer();
      if (prefs.live) {
        runBacktest(prefs.lastStrategy, { silent: true });
      }
    };

    var rpPlay = drawerEl.querySelector('#cqBtRpPlayBtn');
    if (rpPlay) rpPlay.onclick = function () {
      if (replayPlaying) {
        stopReplayTimer();
        renderDrawer();
      } else {
        startReplayPlay();
      }
    };

    var rpStep = drawerEl.querySelector('#cqBtRpStepBtn');
    if (rpStep) rpStep.onclick = stepReplayOne;

    var rpReset = drawerEl.querySelector('#cqBtRpResetBtn');
    if (rpReset) rpReset.onclick = function () {
      restoreFromReplay(false);
    };

    var rpSpeed = drawerEl.querySelector('#cqBtRpSpeed');
    if (rpSpeed) rpSpeed.onchange = function () {
      var sp = parseInt(rpSpeed.value, 10);
      if (REPLAY_SPEEDS[sp]) {
        replaySpeed = sp;
        if (replayPlaying) startReplayPlay();
      }
    };

    var rpSlider = drawerEl.querySelector('#cqBtRpSlider');
    if (rpSlider) rpSlider.oninput = function () {
      if (!enterReplayIfNeeded()) return;
      stopReplayTimer();
      var barNum = parseInt(rpSlider.value, 10);
      if (isFinite(barNum)) {
        replayIndex = Math.max(0, Math.min(replayFullCandles.length - 1, barNum - 1));
        renderReplayTick();
      }
    };

    var stratSel = drawerEl.querySelector('#cqBtStrategy');
    if (stratSel) stratSel.onchange = function () {
      syncInputsToPrefs();
      runBacktest(prefs.lastStrategy);
    };

    var capInp = drawerEl.querySelector('#cqBtCapital');
    var riskInp = drawerEl.querySelector('#cqBtRisk');
    var feeInp = drawerEl.querySelector('#cqBtFee');
    [capInp, riskInp, feeInp].forEach(function (inp) {
      if (!inp) return;
      inp.onchange = function () {
        syncInputsToPrefs();
        runBacktest(prefs.lastStrategy);
      };
    });

    drawerEl.querySelectorAll('[data-cap]').forEach(function (btn) {
      btn.onclick = function () {
        var v = Number(btn.getAttribute('data-cap'));
        if (isFinite(v) && v > 0) {
          prefs.capital = v;
          persistPrefs();
          runBacktest(prefs.lastStrategy);
        }
      };
    });

    drawerEl.querySelectorAll('[data-bt-tab]').forEach(function (tab) {
      tab.onclick = function () {
        activeTab = tab.getAttribute('data-bt-tab');
        renderDrawer();
      };
    });

    drawerEl.querySelectorAll('[data-trade-idx]').forEach(function (row) {
      row.onclick = function () {
        if (!lastResult || !lastResult.trades) return;
        var idx = parseInt(row.getAttribute('data-trade-idx'), 10);
        var tr = lastResult.trades[idx];
        if (tr) centerChartOnTrade(tr);
      };
    });
  }

  function ensureDrawer() {
    injectStyles();
    if (!drawerEl) {
      drawerEl = document.createElement('section');
      drawerEl.className = 'cq-bt-drawer';
      drawerEl.id = 'cqBacktestDrawer';
      drawerEl.setAttribute('role', 'region');
      drawerEl.setAttribute('aria-label', 'Backtest Strategy Tester');
      document.body.appendChild(drawerEl);
    }
  }

  function runBacktest(strategyId, opts) {
    ensureDrawer();
    opts = opts || {};
    if (strategyId) {
      prefs.lastStrategy = strategyId;
      persistPrefs();
    }
    var strat = findStrategyById(prefs.lastStrategy);
    if (replayActive && replayFullCandles.length && !opts.ignoreReplay) {
      renderReplayTick();
      return lastResult;
    }
    var candles = getCandles();
    var sig = buildRunSig(candles);
    if (opts.userTriggered) {
      lastStatusNote = (sig === lastRunSig && lastResult && lastResult.hasData) ? 'Up to date' : 'Fresh data';
    } else if (sig !== lastRunSig) {
      lastStatusNote = '';
    }
    lastRunSig = sig;
    lastUpdatedStr = fmtNowClock();
    lastResult = runSimulation(strat, candles, prefs);
    renderDrawer();
    return lastResult;
  }

  function openDrawer(strategyId, autoRun) {
    ensureDrawer();
    if (!strategyId) {
      try {
        var pending = localStorage.getItem(SELECTED_BT_KEY);
        if (pending) {
          strategyId = pending;
          localStorage.removeItem(SELECTED_BT_KEY);
        }
      } catch (e) {}
    }
    if (strategyId) {
      prefs.lastStrategy = strategyId;
      persistPrefs();
    }
    drawerEl.classList.add('open');
    if (navBtn) navBtn.classList.add('cq-bt-active');
    if (autoRun !== false) {
      runBacktest(prefs.lastStrategy);
    } else {
      renderDrawer();
    }
  }

  function closeDrawer() {
    if (replayActive) restoreFromReplay(true);
    if (drawerEl) drawerEl.classList.remove('open');
    if (navBtn) navBtn.classList.remove('cq-bt-active');
  }

  function toggleDrawer() {
    if (drawerEl && drawerEl.classList.contains('open')) closeDrawer();
    else openDrawer(null, true);
  }

  function enableTopNavButton() {
    var btn = document.getElementById('topNavBacktest');
    if (!btn) {
      var btns = document.querySelectorAll('.nav-tab, button');
      for (var i = 0; i < btns.length; i++) {
        if ((btns[i].textContent || '').trim() === 'Backtest') {
          btn = btns[i];
          break;
        }
      }
    }
    if (!btn) return false;
    navBtn = btn;
    if (!btn.id) btn.id = 'topNavBacktest';
    btn.disabled = false;
    btn.removeAttribute('aria-disabled');
    btn.removeAttribute('data-coming-soon');
    btn.style.opacity = '1';
    btn.style.cursor = 'pointer';
    btn.title = 'Backtest — Open Strategy Tester';
    if (btn.dataset.cqBtWired !== '1') {
      btn.dataset.cqBtWired = '1';
      btn.addEventListener('click', toggleDrawer);
    }
    return true;
  }

  function ensureMobileMenuItem() {
    if (document.getElementById('moreBacktestBtn')) return true;
    var menu = document.getElementById('moreMenu');
    if (!menu) return false;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'menu-item mobile-only-menu-item';
    btn.setAttribute('role', 'menuitem');
    btn.id = 'moreBacktestBtn';
    btn.innerHTML = '<span class="menu-check" aria-hidden="true"></span>Backtest (Strategy Tester)';
    btn.addEventListener('click', function () {
      try { menu.hidden = true; } catch (e) {}
      ['moreMenuBtn', 'mobileMoreBtn'].forEach(function (tid) {
        var tr = document.getElementById(tid);
        if (tr) tr.setAttribute('aria-expanded', 'false');
      });
      openDrawer(null, true);
    });
    var publishBtn = document.getElementById('publishBtn');
    if (publishBtn && publishBtn.parentNode === menu) {
      menu.insertBefore(btn, publishBtn);
    } else {
      menu.appendChild(btn);
    }
    return true;
  }

  function init() {
    injectStyles();
    enableTopNavButton();
    ensureMobileMenuItem();
    // Auto-refresh results if the drawer is open, Live is ON, and symbol/timeframe/price changes (debounced ~2s)
    var lastLen = 0, lastTime = null, lastClose = null;
    setInterval(function () {
      if (!navBtn || navBtn.dataset.cqBtWired !== '1') {
        enableTopNavButton();
      }
      if (!document.getElementById('moreBacktestBtn')) {
        ensureMobileMenuItem();
      }
      if (replayActive) {
        // Exit replay if symbol/timeframe changed underneath us
        var liveC = getCandles();
        if (liveC.length && liveC[0].time !== (replayFullCandles[0] && replayFullCandles[0].time)) {
          stopReplayTimer();
          replayActive = false;
          replayFullCandles = [];
          clearReplayMarkers();
        } else {
          return;
        }
      }
      if (!prefs.live || !drawerEl || !drawerEl.classList.contains('open')) return;
      var c = getCandles();
      var last = c.length ? c[c.length - 1] : null;
      var lt = last ? last.time : null;
      var lc = last ? last.close : null;
      if (c.length !== lastLen || lt !== lastTime || lc !== lastClose) {
        lastLen = c.length;
        lastTime = lt;
        lastClose = lc;
        if (liveDebounceTimer) clearTimeout(liveDebounceTimer);
        liveDebounceTimer = setTimeout(function () {
          if (prefs.live && drawerEl && drawerEl.classList.contains('open')) {
            runBacktest(prefs.lastStrategy, { silent: true });
          }
        }, 2000);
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

  root.BacktestPanel = {
    version: '1.0.0',
    open: openDrawer,
    close: closeDrawer,
    toggle: toggleDrawer,
    run: runBacktest
  };
})(typeof window !== 'undefined' ? window : this);
