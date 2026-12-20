/**
 * ClassiQa Chart — StrategiesPanel.js
 * Standalone, dependency-free Strategies modal & real-candle signal engine.
 * Shared identically between v1.1.2 (/) and v1.0.6 (/v1.0.6/).
 */
(function (root) {
  'use strict';

  var VER_TAG = (typeof location !== 'undefined' && /\/v1\.0\.6(\/|$)/.test(location.pathname)) ? 'v106' : 'v112';
  var STATE_KEY = 'cq_strategies_state_' + VER_TAG;
  var CUSTOM_KEY = 'cq_custom_strategies_' + VER_TAG;
  var SELECTED_BT_KEY = 'cq_selected_backtest_strategy_' + VER_TAG;

  var BUILTIN_STRATEGIES = [
    {
      id: 'ema_stack',
      name: 'EMA Stack 10/20/50/100/200',
      subtitle: 'Trend Following · 5 EMAs',
      type: 'builtin',
      params: { fast: 10, mid: 20, slow: 50, long: 100, trend: 200 },
      paramDefs: [
        { key: 'fast', label: 'EMA Fast', min: 2, max: 50 },
        { key: 'mid', label: 'EMA Mid', min: 5, max: 100 },
        { key: 'slow', label: 'EMA Slow', min: 10, max: 150 },
        { key: 'trend', label: 'EMA Trend', min: 50, max: 400 }
      ]
    },
    {
      id: 'rsi_divergence',
      name: 'RSI Divergence',
      subtitle: 'Mean Reversion · Momentum',
      type: 'builtin',
      params: { period: 14, oversold: 30, overbought: 70 },
      paramDefs: [
        { key: 'period', label: 'RSI Period', min: 5, max: 50 },
        { key: 'oversold', label: 'Oversold', min: 10, max: 45 },
        { key: 'overbought', label: 'Overbought', min: 55, max: 90 }
      ]
    },
    {
      id: 'macd_ema200',
      name: 'MACD + EMA 200',
      subtitle: 'Trend Confirmation',
      type: 'builtin',
      params: { fast: 12, slow: 26, signal: 9, ema: 200 },
      paramDefs: [
        { key: 'fast', label: 'MACD Fast', min: 3, max: 30 },
        { key: 'slow', label: 'MACD Slow', min: 10, max: 60 },
        { key: 'signal', label: 'Signal', min: 3, max: 20 },
        { key: 'ema', label: 'EMA Filter', min: 20, max: 400 }
      ]
    },
    {
      id: 'breakout_volume',
      name: 'Breakout + Volume',
      subtitle: 'Volatility · Volume Surge',
      type: 'builtin',
      params: { lookback: 20, volMult: 1.5 },
      paramDefs: [
        { key: 'lookback', label: 'Breakout Bars', min: 5, max: 100 },
        { key: 'volMult', label: 'Vol Multiplier', min: 0.5, max: 5, step: 0.1 }
      ]
    }
  ];

  // --- Indicator math helpers ---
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

  function evaluateStrategy(strat, candles, params) {
    if (!candles || candles.length < 30) return { signals: [], winRate: null, trades: 0 };
    var p = Object.assign({}, strat.params || {}, params || {});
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
      var os = p.oversold || 30, ob = p.overbought || 70;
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
      var vm = p.volMult || 1.5;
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

    // Compute simple realistic win rate & trade count from sequential trades
    var wins = 0, trades = 0, openBuy = null, openSell = null;
    for (var s = 0; s < signals.length; s++) {
      var sig = signals[s];
      if (sig.side === 'BUY') {
        if (openSell != null) {
          trades++;
          if (sig.price < openSell.price) wins++;
          openSell = null;
        }
        if (openBuy == null) openBuy = sig;
      } else {
        if (openBuy != null) {
          trades++;
          if (sig.price > openBuy.price) wins++;
          openBuy = null;
        }
        if (openSell == null) openSell = sig;
      }
    }
    // If single-sided strategy (e.g. custom BUY rules), evaluate 5-bar forward return
    if (trades === 0 && signals.length > 0) {
      for (var t = 0; t < signals.length; t++) {
        var idx = signals[t].index;
        if (idx + 5 < closes.length) {
          trades++;
          var ok = signals[t].side === 'BUY' ? closes[idx + 5] > closes[idx] : closes[idx + 5] < closes[idx];
          if (ok) wins++;
        }
      }
    }

    return {
      signals: signals,
      trades: trades,
      winRate: trades > 0 ? (wins / trades) * 100 : null
    };
  }

  // --- Persistence ---
  function loadState() {
    try {
      var raw = localStorage.getItem(STATE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return { active: {}, params: {} };
  }

  function saveState(st) {
    try { localStorage.setItem(STATE_KEY, JSON.stringify(st)); } catch (e) {}
  }

  function loadCustom() {
    try {
      var raw = localStorage.getItem(CUSTOM_KEY);
      if (raw) {
        var arr = JSON.parse(raw);
        if (Array.isArray(arr)) return arr;
      }
    } catch (e) {}
    return [];
  }

  function saveCustom(arr) {
    try { localStorage.setItem(CUSTOM_KEY, JSON.stringify(arr)); } catch (e) {}
  }

  // --- Markers plugin (LWC v5 + fallback) ---
  var markersApi = null;
  function applyMarkers(allSignals) {
    var series = root.candleSeries;
    if (!series) return;
    var sorted = allSignals.slice().sort(function (a, b) {
      return a.time < b.time ? -1 : a.time > b.time ? 1 : 0;
    });
    var markers = sorted.map(function (sig) {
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
        if (!markersApi) {
          markersApi = root.LightweightCharts.createSeriesMarkers(series, markers);
        } else {
          markersApi.setMarkers(markers);
        }
      } else if (typeof series.setMarkers === 'function') {
        series.setMarkers(markers);
      }
    } catch (e) {}
  }

  // --- Styles ---
  function injectStyles() {
    if (document.getElementById('cqStrategiesStyle')) return;
    var style = document.createElement('style');
    style.id = 'cqStrategiesStyle';
    style.textContent = [
      '.nav-tab.cq-strat-active{color:#08D7B0!important;background:rgba(8,215,176,.12)!important;border:1px solid rgba(8,215,176,.45)!important;box-shadow:0 0 12px rgba(8,215,176,.18);}',
      '.cq-strat-backdrop{position:fixed;inset:0;z-index:9990;background:rgba(3,10,18,.48);display:none;align-items:center;justify-content:center;padding:16px;}',
      '.cq-strat-backdrop.open{display:flex;}',
      '.cq-strat-modal{width:min(780px,96vw);max-height:88vh;display:flex;flex-direction:column;background:rgba(9,24,38,.94);backdrop-filter:blur(12px);border:1px solid rgba(18,214,232,.25);border-radius:12px;box-shadow:0 24px 64px rgba(0,0,0,.6);color:#EAF6FF;font-family:Inter,system-ui,sans-serif;overflow:hidden;}',
      '.cq-strat-hdr{display:flex;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid rgba(255,255,255,.08);}',
      '.cq-strat-title{font-size:16px;font-weight:700;display:flex;align-items:center;gap:8px;white-space:nowrap;}',
      '.cq-strat-search{flex:1;min-width:120px;background:rgba(4,13,24,.7);border:1px solid #15334A;border-radius:6px;padding:6px 10px;color:#EAF6FF;font-size:12px;outline:none;}',
      '.cq-strat-search:focus{border-color:#08D7B0;}',
      '.cq-strat-btn-new{background:#08D7B0;color:#04141d;border:none;border-radius:6px;padding:6px 12px;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;}',
      '.cq-strat-btn-new:hover{filter:brightness(1.08);}',
      '.cq-strat-close{background:transparent;border:none;color:#8AA5BA;font-size:20px;cursor:pointer;line-height:1;padding:2px 6px;}',
      '.cq-strat-close:hover{color:#fff;}',
      '.cq-strat-filters{display:flex;gap:8px;padding:10px 16px 6px;flex-wrap:wrap;}',
      '.cq-strat-pill{background:rgba(21,51,74,.45);border:1px solid #15334A;color:#A8C2D6;border-radius:999px;padding:4px 12px;font-size:11.5px;cursor:pointer;}',
      '.cq-strat-pill.active{background:#08D7B0;color:#04141d;border-color:#08D7B0;font-weight:700;}',
      '.cq-strat-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;padding:10px 16px 14px;overflow-y:auto;}',
      '@media(max-width:640px){.cq-strat-grid{grid-template-columns:1fr;}}',
      '.cq-strat-card{background:rgba(11,32,50,.82);border:1px solid #15334A;border-radius:10px;padding:12px;display:flex;flex-direction:column;gap:8px;position:relative;}',
      '.cq-strat-card.on{border-color:rgba(8,215,176,.5);box-shadow:0 0 0 1px rgba(8,215,176,.15) inset;}',
      '.cq-strat-card-name{font-size:13.5px;font-weight:700;color:#EAF6FF;}',
      '.cq-strat-card-sub{display:inline-block;width:fit-content;font-size:10.5px;color:#8AA5BA;background:rgba(21,51,74,.65);border-radius:4px;padding:2px 6px;}',
      '.cq-strat-stats{font-size:11.5px;color:#CFE2F0;display:flex;gap:8px;align-items:center;font-variant-numeric:tabular-nums;}',
      '.cq-strat-bar{height:4px;border-radius:2px;background:rgba(255,255,255,.08);overflow:hidden;}',
      '.cq-strat-bar>i{display:block;height:100%;background:linear-gradient(90deg,#08D7B0,#12D6E8);}',
      '.cq-strat-actions{display:flex;align-items:center;gap:8px;margin-top:2px;}',
      '.cq-strat-toggle{width:34px;height:18px;border-radius:999px;background:#1e364a;border:none;position:relative;cursor:pointer;flex-shrink:0;transition:background .15s;}',
      '.cq-strat-toggle::after{content:"";position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;background:#cbd5e1;transition:transform .15s;}',
      '.cq-strat-toggle.on{background:#08D7B0;}',
      '.cq-strat-toggle.on::after{transform:translateX(16px);background:#fff;}',
      '.cq-strat-gear{margin-left:auto;background:transparent;border:none;color:#8AA5BA;cursor:pointer;font-size:14px;padding:2px 4px;}',
      '.cq-strat-gear:hover{color:#12D6E8;}',
      '.cq-strat-bt{background:rgba(8,215,176,.1);border:1px solid rgba(8,215,176,.4);color:#8ff3df;border-radius:6px;padding:4px 10px;font-size:11.5px;cursor:pointer;}',
      '.cq-strat-bt:hover{background:rgba(8,215,176,.22);}',
      '.cq-strat-params{background:rgba(4,13,24,.92);border:1px solid #15334A;border-radius:8px;padding:8px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;}',
      '.cq-strat-params label{font-size:10.5px;color:#8AA5BA;display:flex;flex-direction:column;gap:2px;}',
      '.cq-strat-params input{background:#0B2032;border:1px solid #15334A;color:#EAF6FF;border-radius:4px;padding:3px 6px;font-size:11px;}',
      '.cq-strat-builder{border-top:1px solid rgba(255,255,255,.08);padding:10px 16px 12px;background:rgba(5,16,28,.85);}',
      '.cq-strat-builder-title{font-size:12px;font-weight:700;margin-bottom:6px;color:#DCEAF5;}',
      '.cq-strat-rules{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:8px;}',
      '.cq-strat-rules select,.cq-strat-rules input{background:#0B2032;border:1px solid #15334A;color:#EAF6FF;border-radius:6px;padding:4px 8px;font-size:11.5px;}',
      '.cq-strat-rules .and-tag{font-size:10.5px;font-weight:700;color:#08D7B0;padding:0 2px;}',
      '.cq-strat-builder-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap;}',
      '.cq-strat-btn-sec{background:rgba(21,51,74,.65);border:1px solid #15334A;color:#EAF6FF;border-radius:6px;padding:5px 10px;font-size:11.5px;cursor:pointer;}',
      '.cq-strat-btn-sec:hover{border-color:#12D6E8;}',
      '.cq-strat-toast{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);z-index:10020;background:#082235;border:1px solid #08D7B0;color:#EAF6FF;padding:8px 14px;border-radius:8px;font-size:12px;box-shadow:0 10px 30px rgba(0,0,0,.5);}'
    ].join('\n');
    document.head.appendChild(style);
  }

  function showToast(msg) {
    var old = document.querySelector('.cq-strat-toast');
    if (old) old.remove();
    var el = document.createElement('div');
    el.className = 'cq-strat-toast';
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(function () { el.remove(); }, 2800);
  }

  // --- UI state ---
  var state = loadState();
  var customStrategies = loadCustom();
  var currentFilter = 'all';
  var searchQuery = '';
  var openParamId = null;
  var builderRules = [
    { left: 'price', op: '>', right: 'ema200' },
    { left: 'rsi14', op: 'cross_above', right: '30' }
  ];
  var backdrop = null;
  var navBtn = null;

  function getAllStrategies() {
    return BUILTIN_STRATEGIES.concat(customStrategies);
  }

  function recomputeAllMarkers(extraSignals) {
    var candles = getCandles();
    var combined = Array.isArray(extraSignals) ? extraSignals.slice() : [];
    var all = getAllStrategies();
    for (var i = 0; i < all.length; i++) {
      var st = all[i];
      if (state.active && state.active[st.id]) {
        var res = evaluateStrategy(st, candles, state.params && state.params[st.id]);
        for (var j = 0; j < res.signals.length; j++) combined.push(res.signals[j]);
      }
    }
    applyMarkers(combined);
  }

  function renderModal() {
    if (!backdrop) return;
    var all = getAllStrategies();
    var activeCount = all.filter(function (s) { return !!(state.active && state.active[s.id]); }).length;
    var candles = getCandles();

    var filtered = all.filter(function (s) {
      if (currentFilter === 'builtin' && s.type !== 'builtin') return false;
      if (currentFilter === 'custom' && s.type !== 'custom') return false;
      if (currentFilter === 'active' && !(state.active && state.active[s.id])) return false;
      if (searchQuery && (s.name + ' ' + s.subtitle).toLowerCase().indexOf(searchQuery) === -1) return false;
      return true;
    });

    var gridHtml = filtered.map(function (s) {
      var isOn = !!(state.active && state.active[s.id]);
      var p = (state.params && state.params[s.id]) || s.params || {};
      var res = evaluateStrategy(s, candles, p);
      var wrText = res.winRate == null ? '—' : res.winRate.toFixed(1) + '%';
      var trText = candles.length < 30 ? '—' : String(res.trades);
      var barW = res.winRate == null ? 0 : Math.min(100, Math.max(0, res.winRate));
      var paramHtml = '';
      if (openParamId === s.id && s.paramDefs && s.paramDefs.length) {
        paramHtml = '<div class="cq-strat-params">' + s.paramDefs.map(function (pd) {
          var val = p[pd.key] != null ? p[pd.key] : '';
          return '<label>' + pd.label + '<input type="number" data-pstrat="' + s.id + '" data-pkey="' + pd.key + '" value="' + val + '" min="' + (pd.min || 1) + '" max="' + (pd.max || 999) + '" step="' + (pd.step || 1) + '"></label>';
        }).join('') + '</div>';
      }
      return [
        '<div class="cq-strat-card ' + (isOn ? 'on' : '') + '">',
        '  <div class="cq-strat-card-name">' + s.name + '</div>',
        '  <div class="cq-strat-card-sub">' + s.subtitle + '</div>',
        '  <div class="cq-strat-stats">Win Rate: <strong>' + wrText + '</strong> <span>|</span> Trades: <strong>' + trText + '</strong></div>',
        '  <div class="cq-strat-bar"><i style="width:' + barW + '%"></i></div>',
        '  <div class="cq-strat-actions">',
        '    <button type="button" class="cq-strat-toggle ' + (isOn ? 'on' : '') + '" data-toggle="' + s.id + '" aria-label="Toggle ' + s.name + '"></button>',
        '    <button type="button" class="cq-strat-gear" data-gear="' + s.id + '" title="Parameters">⚙</button>',
        '    <button type="button" class="cq-strat-bt" data-bt="' + s.id + '">Run Backtest</button>',
        '  </div>',
        paramHtml,
        '</div>'
      ].join('');
    }).join('');

    if (!filtered.length) {
      gridHtml = '<div style="grid-column:1/-1;text-align:center;color:#8AA5BA;padding:24px;font-size:12.5px;">No strategies match this filter.</div>';
    }

    var opts = [
      ['price', 'Price'], ['rsi14', 'RSI (14)'], ['ema20', 'EMA (20)'],
      ['ema50', 'EMA (50)'], ['ema200', 'EMA (200)'], ['volume', 'Volume']
    ];
    var opOpts = [
      ['>', '>'], ['<', '<'], ['cross_above', 'crosses above'], ['cross_below', 'crosses below']
    ];
    var rulesHtml = builderRules.map(function (r, idx) {
      var lSel = '<select data-ridx="' + idx + '" data-rf="left">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (r.left === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>';
      var oSel = '<select data-ridx="' + idx + '" data-rf="op">' + opOpts.map(function (o) { return '<option value="' + o[0] + '"' + (r.op === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>';
      var rInp = '<input type="text" data-ridx="' + idx + '" data-rf="right" value="' + r.right + '" placeholder="ema200 or 30" style="width:92px;">';
      return (idx > 0 ? '<span class="and-tag">AND</span>' : '') + lSel + oSel + rInp;
    }).join('');

    backdrop.innerHTML = [
      '<div class="cq-strat-modal" role="dialog" aria-modal="true" aria-label="Strategies">',
      '  <div class="cq-strat-hdr">',
      '    <div class="cq-strat-title"><span>Strategies</span></div>',
      '    <input type="search" class="cq-strat-search" id="cqStratSearch" placeholder="Search strategies..." value="' + searchQuery.replace(/"/g, '&quot;') + '">',
      '    <button type="button" class="cq-strat-btn-new" id="cqStratNew">+ New Strategy (No-Code)</button>',
      '    <button type="button" class="cq-strat-close" id="cqStratClose" aria-label="Close">×</button>',
      '  </div>',
      '  <div class="cq-strat-filters">',
      '    <button type="button" class="cq-strat-pill ' + (currentFilter === 'all' ? 'active' : '') + '" data-filter="all">All</button>',
      '    <button type="button" class="cq-strat-pill ' + (currentFilter === 'builtin' ? 'active' : '') + '" data-filter="builtin">Built-in</button>',
      '    <button type="button" class="cq-strat-pill ' + (currentFilter === 'custom' ? 'active' : '') + '" data-filter="custom">Custom</button>',
      '    <button type="button" class="cq-strat-pill ' + (currentFilter === 'active' ? 'active' : '') + '" data-filter="active">● Active (' + activeCount + ')</button>',
      '  </div>',
      '  <div class="cq-strat-grid">' + gridHtml + '</div>',
      '  <div class="cq-strat-builder" id="cqStratBuilder">',
      '    <div class="cq-strat-builder-title">No-Code Strategy Builder</div>',
      '    <div class="cq-strat-rules">' + rulesHtml + '</div>',
      '    <div class="cq-strat-builder-actions">',
      '      <button type="button" class="cq-strat-btn-sec" id="cqRuleAdd">+ Add Condition</button>',
      '      <span style="flex:1"></span>',
      '      <button type="button" class="cq-strat-btn-sec" id="cqRuleSave">Save Strategy</button>',
      '      <button type="button" class="cq-strat-btn-new" id="cqRuleTest">Run Test</button>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join('');

    bindModalEvents();
  }

  function bindModalEvents() {
    var closeBtn = backdrop.querySelector('#cqStratClose');
    if (closeBtn) closeBtn.onclick = closeModal;

    var searchEl = backdrop.querySelector('#cqStratSearch');
    if (searchEl) {
      searchEl.oninput = function () {
        searchQuery = (searchEl.value || '').trim().toLowerCase();
        renderModal();
        var ns = backdrop.querySelector('#cqStratSearch');
        if (ns) { ns.focus(); ns.setSelectionRange(ns.value.length, ns.value.length); }
      };
    }

    var newBtn = backdrop.querySelector('#cqStratNew');
    if (newBtn) {
      newBtn.onclick = function () {
        var b = backdrop.querySelector('#cqStratBuilder');
        if (b && b.scrollIntoView) b.scrollIntoView({ behavior: 'smooth' });
      };
    }

    backdrop.querySelectorAll('[data-filter]').forEach(function (el) {
      el.onclick = function () {
        currentFilter = el.getAttribute('data-filter');
        renderModal();
      };
    });

    backdrop.querySelectorAll('[data-toggle]').forEach(function (el) {
      el.onclick = function () {
        var id = el.getAttribute('data-toggle');
        if (!state.active) state.active = {};
        state.active[id] = !state.active[id];
        saveState(state);
        recomputeAllMarkers();
        renderModal();
      };
    });

    backdrop.querySelectorAll('[data-gear]').forEach(function (el) {
      el.onclick = function () {
        var id = el.getAttribute('data-gear');
        openParamId = openParamId === id ? null : id;
        renderModal();
      };
    });

    backdrop.querySelectorAll('[data-pstrat]').forEach(function (inp) {
      inp.onchange = function () {
        var sid = inp.getAttribute('data-pstrat');
        var pkey = inp.getAttribute('data-pkey');
        if (!state.params) state.params = {};
        if (!state.params[sid]) state.params[sid] = {};
        state.params[sid][pkey] = parseFloat(inp.value);
        saveState(state);
        recomputeAllMarkers();
        renderModal();
      };
    });

    backdrop.querySelectorAll('[data-bt]').forEach(function (el) {
      el.onclick = function () {
        var id = el.getAttribute('data-bt');
        try { localStorage.setItem(SELECTED_BT_KEY, id); } catch (e) {}
        if (root.BacktestPanel && typeof root.BacktestPanel.open === 'function') {
          closeModal();
          root.BacktestPanel.open(id, true);
          return;
        }
        var btTab = document.getElementById('topNavBacktest');
        if (btTab && !btTab.disabled) {
          closeModal();
          btTab.click();
        } else {
          var s = getAllStrategies().find(function (x) { return x.id === id; });
          var r = s ? evaluateStrategy(s, getCandles(), state.params && state.params[id]) : null;
          showToast(s ? (s.name + ': ' + (r.winRate == null ? 'No data' : r.winRate.toFixed(1) + '% win rate, ' + r.trades + ' trades') + ' (Backtest panel coming soon)') : 'Selected for Backtest');
        }
      };
    });

    backdrop.querySelectorAll('[data-ridx]').forEach(function (el) {
      el.onchange = function () {
        var i = parseInt(el.getAttribute('data-ridx'), 10);
        var f = el.getAttribute('data-rf');
        if (builderRules[i]) builderRules[i][f] = el.value;
      };
    });

    var addBtn = backdrop.querySelector('#cqRuleAdd');
    if (addBtn) {
      addBtn.onclick = function () {
        builderRules.push({ left: 'rsi14', op: '>', right: '50' });
        renderModal();
      };
    }

    var saveBtn = backdrop.querySelector('#cqRuleSave');
    if (saveBtn) {
      saveBtn.onclick = function () {
        var name = 'Custom Rule ' + (customStrategies.length + 1);
        var newStrat = {
          id: 'custom_' + Date.now(),
          name: name,
          subtitle: 'Custom · ' + builderRules.length + ' condition' + (builderRules.length > 1 ? 's' : ''),
          type: 'custom',
          rules: builderRules.map(function (r) { return Object.assign({}, r); })
        };
        customStrategies.push(newStrat);
        saveCustom(customStrategies);
        currentFilter = 'custom';
        showToast('Saved "' + name + '" to Custom tab');
        renderModal();
      };
    }

    var testBtn = backdrop.querySelector('#cqRuleTest');
    if (testBtn) {
      testBtn.onclick = function () {
        var temp = { id: 'temp', name: 'Test', type: 'custom', rules: builderRules };
        var res = evaluateStrategy(temp, getCandles(), {});
        recomputeAllMarkers(res.signals);
        showToast('Test: ' + (res.winRate == null ? 'Need more candles' : res.winRate.toFixed(1) + '% win rate · ' + res.trades + ' trades (' + res.signals.length + ' signals)'));
      };
    }
  }

  function openModal() {
    injectStyles();
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.className = 'cq-strat-backdrop';
      backdrop.addEventListener('click', function (e) {
        if (e.target === backdrop) closeModal();
      });
      document.body.appendChild(backdrop);
    }
    backdrop.classList.add('open');
    if (navBtn) navBtn.classList.add('cq-strat-active');
    renderModal();
  }

  function closeModal() {
    if (backdrop) backdrop.classList.remove('open');
    if (navBtn) navBtn.classList.remove('cq-strat-active');
  }

  function enableTopNavButton() {
    var btns = document.querySelectorAll('.nav-tab, button');
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      if ((b.textContent || '').trim() === 'Strategies') {
        navBtn = b;
        b.disabled = false;
        b.removeAttribute('aria-disabled');
        b.removeAttribute('data-coming-soon');
        b.style.opacity = '1';
        b.style.cursor = 'pointer';
        b.title = 'Strategies — Open Strategy Signals & Builder';
        if (b.dataset.cqStratWired !== '1') {
          b.dataset.cqStratWired = '1';
          b.addEventListener('click', function () {
            if (backdrop && backdrop.classList.contains('open')) closeModal();
            else openModal();
          });
        }
        return true;
      }
    }
    return false;
  }

  function init() {
    injectStyles();
    enableTopNavButton();
    setTimeout(recomputeAllMarkers, 1200);
    // Keep markers fresh when switching symbols/timeframes
    var lastLen = 0, lastTime = null;
    setInterval(function () {
      var c = getCandles();
      var lt = c.length ? c[c.length - 1].time : null;
      if (c.length !== lastLen || lt !== lastTime) {
        lastLen = c.length;
        lastTime = lt;
        recomputeAllMarkers();
        if (backdrop && backdrop.classList.contains('open')) renderModal();
      }
    }, 1500);
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }

  root.StrategiesPanel = {
    version: '1.0.0',
    open: openModal,
    close: closeModal,
    refresh: recomputeAllMarkers
  };
})(typeof window !== 'undefined' ? window : this);
