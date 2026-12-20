// chart/FearAndGreedAPI.js
// Client and API wrapper for Alternative.me Crypto Fear & Greed Index
// Informational sentiment data only - never trading advice.

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.FearAndGreedAPI = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const API_ENDPOINT = 'https://api.alternative.me/fng/?limit=1';
  const DEFAULT_TTL_MS = 60 * 60 * 1000; // 1 hour memory cache
  const DEFAULT_TIMEOUT_MS = 8000;       // 8s timeout

  const RANGES = [
    { min: 75, max: 100, label: 'Extreme Greed', text: '75 – 100', color: '#00B060', key: 'extreme-greed' },
    { min: 51, max: 74,  label: 'Greed',         text: '51 – 74',  color: '#2BD980', key: 'greed' },
    { min: 50, max: 50,  label: 'Neutral',       text: '50',       color: '#FFD700', key: 'neutral' },
    { min: 25, max: 49,  label: 'Fear',          text: '25 – 49',  color: '#FF8833', key: 'fear' },
    { min: 0,  max: 24,  label: 'Extreme Fear',  text: '0 – 24',   color: '#FF495F', key: 'extreme-fear' }
  ];

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function formatDateUTC(timestampSec) {
    if (!timestampSec || isNaN(timestampSec)) return 'N/A';
    const d = new Date(Number(timestampSec) * 1000);
    if (isNaN(d.getTime())) return 'N/A';
    const month = MONTHS[d.getUTCMonth()];
    const day = d.getUTCDate();
    const year = d.getUTCFullYear();
    const hh = String(d.getUTCHours()).padStart(2, '0');
    const mm = String(d.getUTCMinutes()).padStart(2, '0');
    return `${month} ${day}, ${year}, ${hh}:${mm} UTC`;
  }

  function classify(val) {
    if (val === null || val === undefined || isNaN(val)) {
      function computePriceSentiment(candles, opts = {}) {
    const label = opts.label || 'Index';
    const rangeWeight = typeof opts.rangeWeight === 'number' ? opts.rangeWeight : 0.20;
    const volWeight = typeof opts.volWeight === 'number' ? opts.volWeight : 0.20;
    const closes = candles.map(b => Number(b.close)).filter(v => !isNaN(v));
    if (closes.length < 15) return null;
    const latestClose = closes[closes.length - 1];
    const latestTs = candles[candles.length - 1].time || null;
    const components = [];

    // 1. Momentum (RSI 14) - 30%
    const rsi = calcRSI14(closes);
    let momentumScore = null;
    if (rsi !== null && !isNaN(rsi)) {
      momentumScore = Math.max(0, Math.min(100, Math.round(rsi)));
      components.push({ name: 'Momentum (RSI 14)', weight: 0.30, score: momentumScore, detail: `${momentumScore}` });
    }

    // 2. Trend (EMA 50/200) - 30%
    let trendScore = null;
    if (closes.length >= 50) {
      const ema50 = calcEMA(closes, 50);
      const ema200 = closes.length >= 200 ? calcEMA(closes, 200) : calcEMA(closes, closes.length);
      if (ema50 && ema200) {
        const diffPct = ((ema50 - ema200) / ema200) * 100;
        trendScore = Math.max(0, Math.min(100, Math.round(50 + diffPct * 5)));
        components.push({ name: 'Trend (EMA 50/200)', weight: 0.30, score: trendScore, detail: `${trendScore}` });
      }
    }

    // 3. Range (50D)
    let rangeScore = null;
    const win50 = candles.slice(-50);
    if (win50.length >= 10) {
      let hi = -Infinity, lo = Infinity;
      for (let i = 0; i < win50.length; i++) {
        if (win50[i].high > hi) hi = win50[i].high;
        if (win50[i].low < lo) lo = win50[i].low;
      }
      if (hi > lo) {
        rangeScore = Math.max(0, Math.min(100, Math.round(((latestClose - lo) / (hi - lo)) * 100)));
        components.push({ name: 'Range (50D)', weight: rangeWeight, score: rangeScore, detail: `${rangeScore}` });
      }
    }

    // 4. Volatility (ATR 14) - lower ATR% = calmer/higher score
    let volScore = null;
    const atr = calcATR14(candles);
    if (atr !== null && latestClose > 0) {
      const atrPct = (atr / latestClose) * 100;
      volScore = Math.max(0, Math.min(100, Math.round(100 - atrPct * 15)));
      components.push({ name: 'Volatility (ATR 14)', weight: volWeight, score: volScore, detail: `${volScore}` });
    }

    const totalWeight = components.reduce((acc, c) => acc + c.weight, 0);
    if (totalWeight <= 0 || components.length === 0) return null;

    let weightedSum = 0;
    for (let i = 0; i < components.length; i++) {
      weightedSum += components[i].score * (components[i].weight / totalWeight);
    }
    const finalScore = Math.max(0, Math.min(100, Math.round(weightedSum)));
    const classification = classify(finalScore);
    const asOfStr = formatEgxSessionDate(latestTs);

    return {
      available: true,
      value: finalScore,
      valueClassification: classification.label,
      timestamp: latestTs,
      formattedDate: asOfStr,
      color: classification.color,
      key: classification.key,
      cached: false,
      delayed: !!opts.delayed,
      label,
      metrics: {
        momentum: momentumScore,
        trend: trendScore,
        range: rangeScore,
        volatility: volScore
      },
      factors: components,
      error: null
    };
  }

  async function fetchYahooDailyCandles(yahooSymbol, timeoutMs = DEFAULT_TIMEOUT_MS) {
    if (typeof fetch !== 'function') return [];
    const rawUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?interval=1d&range=1y`;
    const isBrowser = typeof window !== 'undefined' && !window.Capacitor;
    const candidates = isBrowser
      ? [
          rawUrl,
          `https://classiqa-proxy.elgharbawy85.workers.dev/?url=${encodeURIComponent(rawUrl)}`,
          `https://corsproxy.io/?url=${encodeURIComponent(rawUrl)}`
        ]
      : [rawUrl];

    for (const url of candidates) {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
      try {
        const resp = await fetch(url, controller ? { signal: controller.signal } : undefined);
        if (!resp || !resp.ok) continue;
        const json = await resp.json();
        const result = json && json.chart && Array.isArray(json.chart.result) ? json.chart.result[0] : null;
        if (!result || !Array.isArray(result.timestamp)) continue;
        const quote = result.indicators && result.indicators.quote && result.indicators.quote[0] ? result.indicators.quote[0] : {};
        const closes = Array.isArray(quote.close) ? quote.close : [];
        const highs = Array.isArray(quote.high) ? quote.high : [];
        const lows = Array.isArray(quote.low) ? quote.low : [];
        const opens = Array.isArray(quote.open) ? quote.open : [];
        const candles = [];
        for (let i = 0; i < result.timestamp.length; i++) {
          const c = closes[i];
          const h = highs[i];
          const l = lows[i];
          const o = opens[i];
          if (c == null || h == null || l == null || isNaN(c) || isNaN(h) || isNaN(l)) continue;
          candles.push({ time: result.timestamp[i], open: o != null ? o : c, high: h, low: l, close: c });
        }
        if (candles.length > 0) return candles;
      } catch (_) {
        // Try next candidate
      } finally {
        if (timer) clearTimeout(timer);
      }
    }
    return [];
  }

  let _goldCachedResult = null;
  let _goldCachedAt = 0;
  let _goldInFlight = null;

  async function getGoldSentimentData(options = {}) {
    const force = !!options.force;
    const nowMs = options.now ? new Date(options.now).getTime() : Date.now();
    const ttl = typeof options.ttlMs === 'number' ? options.ttlMs : EGX_DEFAULT_TTL_MS;

    if (!force && _goldCachedResult && _goldCachedResult.available && (nowMs - _goldCachedAt < ttl)) {
      return Object.assign({}, _goldCachedResult, { cached: true });
    }
    if (_goldInFlight && !force) return _goldInFlight;

    _goldInFlight = (async () => {
      try {
        const provider = options.egxProvider || options.provider || (typeof window !== 'undefined' ? window.cqEgxProvider : null);
        let candles = [];
        if (provider && typeof provider.fetchCandles === 'function') {
          try {
            const symbol = options.symbol || 'METALS:XAUUSD';
            const res = await provider.fetchCandles(symbol, '1d');
            candles = res && Array.isArray(res.candles) ? res.candles : [];
          } catch (_) {
            candles = [];
          }
        }
        if (candles.length < 15 && !options.egxProvider && !options.provider) {
          candles = await fetchYahooDailyCandles('GC=F');
          if (candles.length < 15) candles = await fetchYahooDailyCandles('XAUUSD=X');
        }
        const result = computePriceSentiment(candles, { label: 'Gold (XAU)', rangeWeight: 0.20, volWeight: 0.20, delayed: false });
        if (!result) {
          return Object.assign(makeEgxUnavailableState('Insufficient Gold data'), { label: 'Gold (XAU)', metrics: null });
        }
        _goldCachedResult = result;
        _goldCachedAt = nowMs;
        return Object.assign({}, result);
      } catch (err) {
        return Object.assign(makeEgxUnavailableState(err && err.message ? err.message : 'Unavailable'), { label: 'Gold (XAU)', metrics: null });
      } finally {
        _goldInFlight = null;
      }
    })();
    return _goldInFlight;
  }

  let _dxyCachedResult = null;
  let _dxyCachedAt = 0;
  let _dxyInFlight = null;

  async function getDXYSentimentData(options = {}) {
    const force = !!options.force;
    const nowMs = options.now ? new Date(options.now).getTime() : Date.now();
    const ttl = typeof options.ttlMs === 'number' ? options.ttlMs : EGX_DEFAULT_TTL_MS;

    if (!force && _dxyCachedResult && _dxyCachedResult.available && (nowMs - _dxyCachedAt < ttl)) {
      return Object.assign({}, _dxyCachedResult, { cached: true });
    }
    if (_dxyInFlight && !force) return _dxyInFlight;

    _dxyInFlight = (async () => {
      try {
        const provider = options.egxProvider || options.provider || (typeof window !== 'undefined' ? window.cqEgxProvider : null);
        let candles = [];
        if (provider && typeof provider.fetchCandles === 'function') {
          try {
            const symbol = options.symbol || 'DXY';
            const res = await provider.fetchCandles(symbol, '1d');
            candles = res && Array.isArray(res.candles) ? res.candles : [];
          } catch (_) {
            candles = [];
          }
        }
        if (candles.length < 15 && !options.egxProvider && !options.provider) {
          candles = await fetchYahooDailyCandles('DX-Y.NYB');
        }
        const result = computePriceSentiment(candles, { label: 'DXY (USD)', rangeWeight: 0.20, volWeight: 0.20, delayed: false });
        if (!result) {
          return Object.assign(makeEgxUnavailableState('Insufficient DXY data'), { label: 'DXY (USD)', metrics: null });
        }
        _dxyCachedResult = result;
        _dxyCachedAt = nowMs;
        return Object.assign({}, result);
      } catch (err) {
        return Object.assign(makeEgxUnavailableState(err && err.message ? err.message : 'Unavailable'), { label: 'DXY (USD)', metrics: null });
      } finally {
        _dxyInFlight = null;
      }
    })();
    return _dxyInFlight;
  }

  return { label: 'N/A', color: '#8AA5BA', key: 'na' };
    }
    const num = Number(val);
    if (num < 0 || num > 100) {
      function computePriceSentiment(candles, opts = {}) {
    const label = opts.label || 'Index';
    const rangeWeight = typeof opts.rangeWeight === 'number' ? opts.rangeWeight : 0.20;
    const volWeight = typeof opts.volWeight === 'number' ? opts.volWeight : 0.20;
    const closes = candles.map(b => Number(b.close)).filter(v => !isNaN(v));
    if (closes.length < 15) return null;
    const latestClose = closes[closes.length - 1];
    const latestTs = candles[candles.length - 1].time || null;
    const components = [];

    // 1. Momentum (RSI 14) - 30%
    const rsi = calcRSI14(closes);
    let momentumScore = null;
    if (rsi !== null && !isNaN(rsi)) {
      momentumScore = Math.max(0, Math.min(100, Math.round(rsi)));
      components.push({ name: 'Momentum (RSI 14)', weight: 0.30, score: momentumScore, detail: `${momentumScore}` });
    }

    // 2. Trend (EMA 50/200) - 30%
    let trendScore = null;
    if (closes.length >= 50) {
      const ema50 = calcEMA(closes, 50);
      const ema200 = closes.length >= 200 ? calcEMA(closes, 200) : calcEMA(closes, closes.length);
      if (ema50 && ema200) {
        const diffPct = ((ema50 - ema200) / ema200) * 100;
        trendScore = Math.max(0, Math.min(100, Math.round(50 + diffPct * 5)));
        components.push({ name: 'Trend (EMA 50/200)', weight: 0.30, score: trendScore, detail: `${trendScore}` });
      }
    }

    // 3. Range (50D)
    let rangeScore = null;
    const win50 = candles.slice(-50);
    if (win50.length >= 10) {
      let hi = -Infinity, lo = Infinity;
      for (let i = 0; i < win50.length; i++) {
        if (win50[i].high > hi) hi = win50[i].high;
        if (win50[i].low < lo) lo = win50[i].low;
      }
      if (hi > lo) {
        rangeScore = Math.max(0, Math.min(100, Math.round(((latestClose - lo) / (hi - lo)) * 100)));
        components.push({ name: 'Range (50D)', weight: rangeWeight, score: rangeScore, detail: `${rangeScore}` });
      }
    }

    // 4. Volatility (ATR 14) - lower ATR% = calmer/higher score
    let volScore = null;
    const atr = calcATR14(candles);
    if (atr !== null && latestClose > 0) {
      const atrPct = (atr / latestClose) * 100;
      volScore = Math.max(0, Math.min(100, Math.round(100 - atrPct * 15)));
      components.push({ name: 'Volatility (ATR 14)', weight: volWeight, score: volScore, detail: `${volScore}` });
    }

    const totalWeight = components.reduce((acc, c) => acc + c.weight, 0);
    if (totalWeight <= 0 || components.length === 0) return null;

    let weightedSum = 0;
    for (let i = 0; i < components.length; i++) {
      weightedSum += components[i].score * (components[i].weight / totalWeight);
    }
    const finalScore = Math.max(0, Math.min(100, Math.round(weightedSum)));
    const classification = classify(finalScore);
    const asOfStr = formatEgxSessionDate(latestTs);

    return {
      available: true,
      value: finalScore,
      valueClassification: classification.label,
      timestamp: latestTs,
      formattedDate: asOfStr,
      color: classification.color,
      key: classification.key,
      cached: false,
      delayed: !!opts.delayed,
      label,
      metrics: {
        momentum: momentumScore,
        trend: trendScore,
        range: rangeScore,
        volatility: volScore
      },
      factors: components,
      error: null
    };
  }

  async function fetchYahooDailyCandles(yahooSymbol, timeoutMs = DEFAULT_TIMEOUT_MS) {
    if (typeof fetch !== 'function') return [];
    const rawUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?interval=1d&range=1y`;
    const isBrowser = typeof window !== 'undefined' && !window.Capacitor;
    const candidates = isBrowser
      ? [
          rawUrl,
          `https://classiqa-proxy.elgharbawy85.workers.dev/?url=${encodeURIComponent(rawUrl)}`,
          `https://corsproxy.io/?url=${encodeURIComponent(rawUrl)}`
        ]
      : [rawUrl];

    for (const url of candidates) {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
      try {
        const resp = await fetch(url, controller ? { signal: controller.signal } : undefined);
        if (!resp || !resp.ok) continue;
        const json = await resp.json();
        const result = json && json.chart && Array.isArray(json.chart.result) ? json.chart.result[0] : null;
        if (!result || !Array.isArray(result.timestamp)) continue;
        const quote = result.indicators && result.indicators.quote && result.indicators.quote[0] ? result.indicators.quote[0] : {};
        const closes = Array.isArray(quote.close) ? quote.close : [];
        const highs = Array.isArray(quote.high) ? quote.high : [];
        const lows = Array.isArray(quote.low) ? quote.low : [];
        const opens = Array.isArray(quote.open) ? quote.open : [];
        const candles = [];
        for (let i = 0; i < result.timestamp.length; i++) {
          const c = closes[i];
          const h = highs[i];
          const l = lows[i];
          const o = opens[i];
          if (c == null || h == null || l == null || isNaN(c) || isNaN(h) || isNaN(l)) continue;
          candles.push({ time: result.timestamp[i], open: o != null ? o : c, high: h, low: l, close: c });
        }
        if (candles.length > 0) return candles;
      } catch (_) {
        // Try next candidate
      } finally {
        if (timer) clearTimeout(timer);
      }
    }
    return [];
  }

  let _goldCachedResult = null;
  let _goldCachedAt = 0;
  let _goldInFlight = null;

  async function getGoldSentimentData(options = {}) {
    const force = !!options.force;
    const nowMs = options.now ? new Date(options.now).getTime() : Date.now();
    const ttl = typeof options.ttlMs === 'number' ? options.ttlMs : EGX_DEFAULT_TTL_MS;

    if (!force && _goldCachedResult && _goldCachedResult.available && (nowMs - _goldCachedAt < ttl)) {
      return Object.assign({}, _goldCachedResult, { cached: true });
    }
    if (_goldInFlight && !force) return _goldInFlight;

    _goldInFlight = (async () => {
      try {
        const provider = options.egxProvider || options.provider || (typeof window !== 'undefined' ? window.cqEgxProvider : null);
        let candles = [];
        if (provider && typeof provider.fetchCandles === 'function') {
          try {
            const symbol = options.symbol || 'METALS:XAUUSD';
            const res = await provider.fetchCandles(symbol, '1d');
            candles = res && Array.isArray(res.candles) ? res.candles : [];
          } catch (_) {
            candles = [];
          }
        }
        if (candles.length < 15 && !options.egxProvider && !options.provider) {
          candles = await fetchYahooDailyCandles('GC=F');
          if (candles.length < 15) candles = await fetchYahooDailyCandles('XAUUSD=X');
        }
        const result = computePriceSentiment(candles, { label: 'Gold (XAU)', rangeWeight: 0.20, volWeight: 0.20, delayed: false });
        if (!result) {
          return Object.assign(makeEgxUnavailableState('Insufficient Gold data'), { label: 'Gold (XAU)', metrics: null });
        }
        _goldCachedResult = result;
        _goldCachedAt = nowMs;
        return Object.assign({}, result);
      } catch (err) {
        return Object.assign(makeEgxUnavailableState(err && err.message ? err.message : 'Unavailable'), { label: 'Gold (XAU)', metrics: null });
      } finally {
        _goldInFlight = null;
      }
    })();
    return _goldInFlight;
  }

  let _dxyCachedResult = null;
  let _dxyCachedAt = 0;
  let _dxyInFlight = null;

  async function getDXYSentimentData(options = {}) {
    const force = !!options.force;
    const nowMs = options.now ? new Date(options.now).getTime() : Date.now();
    const ttl = typeof options.ttlMs === 'number' ? options.ttlMs : EGX_DEFAULT_TTL_MS;

    if (!force && _dxyCachedResult && _dxyCachedResult.available && (nowMs - _dxyCachedAt < ttl)) {
      return Object.assign({}, _dxyCachedResult, { cached: true });
    }
    if (_dxyInFlight && !force) return _dxyInFlight;

    _dxyInFlight = (async () => {
      try {
        const provider = options.egxProvider || options.provider || (typeof window !== 'undefined' ? window.cqEgxProvider : null);
        let candles = [];
        if (provider && typeof provider.fetchCandles === 'function') {
          try {
            const symbol = options.symbol || 'DXY';
            const res = await provider.fetchCandles(symbol, '1d');
            candles = res && Array.isArray(res.candles) ? res.candles : [];
          } catch (_) {
            candles = [];
          }
        }
        if (candles.length < 15 && !options.egxProvider && !options.provider) {
          candles = await fetchYahooDailyCandles('DX-Y.NYB');
        }
        const result = computePriceSentiment(candles, { label: 'DXY (USD)', rangeWeight: 0.20, volWeight: 0.20, delayed: false });
        if (!result) {
          return Object.assign(makeEgxUnavailableState('Insufficient DXY data'), { label: 'DXY (USD)', metrics: null });
        }
        _dxyCachedResult = result;
        _dxyCachedAt = nowMs;
        return Object.assign({}, result);
      } catch (err) {
        return Object.assign(makeEgxUnavailableState(err && err.message ? err.message : 'Unavailable'), { label: 'DXY (USD)', metrics: null });
      } finally {
        _dxyInFlight = null;
      }
    })();
    return _dxyInFlight;
  }

  return { label: 'N/A', color: '#8AA5BA', key: 'na' };
    }
    for (let i = 0; i < RANGES.length; i++) {
      const r = RANGES[i];
      if (num >= r.min && num <= r.max) {
        function computePriceSentiment(candles, opts = {}) {
    const label = opts.label || 'Index';
    const rangeWeight = typeof opts.rangeWeight === 'number' ? opts.rangeWeight : 0.20;
    const volWeight = typeof opts.volWeight === 'number' ? opts.volWeight : 0.20;
    const closes = candles.map(b => Number(b.close)).filter(v => !isNaN(v));
    if (closes.length < 15) return null;
    const latestClose = closes[closes.length - 1];
    const latestTs = candles[candles.length - 1].time || null;
    const components = [];

    // 1. Momentum (RSI 14) - 30%
    const rsi = calcRSI14(closes);
    let momentumScore = null;
    if (rsi !== null && !isNaN(rsi)) {
      momentumScore = Math.max(0, Math.min(100, Math.round(rsi)));
      components.push({ name: 'Momentum (RSI 14)', weight: 0.30, score: momentumScore, detail: `${momentumScore}` });
    }

    // 2. Trend (EMA 50/200) - 30%
    let trendScore = null;
    if (closes.length >= 50) {
      const ema50 = calcEMA(closes, 50);
      const ema200 = closes.length >= 200 ? calcEMA(closes, 200) : calcEMA(closes, closes.length);
      if (ema50 && ema200) {
        const diffPct = ((ema50 - ema200) / ema200) * 100;
        trendScore = Math.max(0, Math.min(100, Math.round(50 + diffPct * 5)));
        components.push({ name: 'Trend (EMA 50/200)', weight: 0.30, score: trendScore, detail: `${trendScore}` });
      }
    }

    // 3. Range (50D)
    let rangeScore = null;
    const win50 = candles.slice(-50);
    if (win50.length >= 10) {
      let hi = -Infinity, lo = Infinity;
      for (let i = 0; i < win50.length; i++) {
        if (win50[i].high > hi) hi = win50[i].high;
        if (win50[i].low < lo) lo = win50[i].low;
      }
      if (hi > lo) {
        rangeScore = Math.max(0, Math.min(100, Math.round(((latestClose - lo) / (hi - lo)) * 100)));
        components.push({ name: 'Range (50D)', weight: rangeWeight, score: rangeScore, detail: `${rangeScore}` });
      }
    }

    // 4. Volatility (ATR 14) - lower ATR% = calmer/higher score
    let volScore = null;
    const atr = calcATR14(candles);
    if (atr !== null && latestClose > 0) {
      const atrPct = (atr / latestClose) * 100;
      volScore = Math.max(0, Math.min(100, Math.round(100 - atrPct * 15)));
      components.push({ name: 'Volatility (ATR 14)', weight: volWeight, score: volScore, detail: `${volScore}` });
    }

    const totalWeight = components.reduce((acc, c) => acc + c.weight, 0);
    if (totalWeight <= 0 || components.length === 0) return null;

    let weightedSum = 0;
    for (let i = 0; i < components.length; i++) {
      weightedSum += components[i].score * (components[i].weight / totalWeight);
    }
    const finalScore = Math.max(0, Math.min(100, Math.round(weightedSum)));
    const classification = classify(finalScore);
    const asOfStr = formatEgxSessionDate(latestTs);

    return {
      available: true,
      value: finalScore,
      valueClassification: classification.label,
      timestamp: latestTs,
      formattedDate: asOfStr,
      color: classification.color,
      key: classification.key,
      cached: false,
      delayed: !!opts.delayed,
      label,
      metrics: {
        momentum: momentumScore,
        trend: trendScore,
        range: rangeScore,
        volatility: volScore
      },
      factors: components,
      error: null
    };
  }

  async function fetchYahooDailyCandles(yahooSymbol, timeoutMs = DEFAULT_TIMEOUT_MS) {
    if (typeof fetch !== 'function') return [];
    const rawUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?interval=1d&range=1y`;
    const isBrowser = typeof window !== 'undefined' && !window.Capacitor;
    const candidates = isBrowser
      ? [
          rawUrl,
          `https://classiqa-proxy.elgharbawy85.workers.dev/?url=${encodeURIComponent(rawUrl)}`,
          `https://corsproxy.io/?url=${encodeURIComponent(rawUrl)}`
        ]
      : [rawUrl];

    for (const url of candidates) {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
      try {
        const resp = await fetch(url, controller ? { signal: controller.signal } : undefined);
        if (!resp || !resp.ok) continue;
        const json = await resp.json();
        const result = json && json.chart && Array.isArray(json.chart.result) ? json.chart.result[0] : null;
        if (!result || !Array.isArray(result.timestamp)) continue;
        const quote = result.indicators && result.indicators.quote && result.indicators.quote[0] ? result.indicators.quote[0] : {};
        const closes = Array.isArray(quote.close) ? quote.close : [];
        const highs = Array.isArray(quote.high) ? quote.high : [];
        const lows = Array.isArray(quote.low) ? quote.low : [];
        const opens = Array.isArray(quote.open) ? quote.open : [];
        const candles = [];
        for (let i = 0; i < result.timestamp.length; i++) {
          const c = closes[i];
          const h = highs[i];
          const l = lows[i];
          const o = opens[i];
          if (c == null || h == null || l == null || isNaN(c) || isNaN(h) || isNaN(l)) continue;
          candles.push({ time: result.timestamp[i], open: o != null ? o : c, high: h, low: l, close: c });
        }
        if (candles.length > 0) return candles;
      } catch (_) {
        // Try next candidate
      } finally {
        if (timer) clearTimeout(timer);
      }
    }
    return [];
  }

  let _goldCachedResult = null;
  let _goldCachedAt = 0;
  let _goldInFlight = null;

  async function getGoldSentimentData(options = {}) {
    const force = !!options.force;
    const nowMs = options.now ? new Date(options.now).getTime() : Date.now();
    const ttl = typeof options.ttlMs === 'number' ? options.ttlMs : EGX_DEFAULT_TTL_MS;

    if (!force && _goldCachedResult && _goldCachedResult.available && (nowMs - _goldCachedAt < ttl)) {
      return Object.assign({}, _goldCachedResult, { cached: true });
    }
    if (_goldInFlight && !force) return _goldInFlight;

    _goldInFlight = (async () => {
      try {
        const provider = options.egxProvider || options.provider || (typeof window !== 'undefined' ? window.cqEgxProvider : null);
        let candles = [];
        if (provider && typeof provider.fetchCandles === 'function') {
          try {
            const symbol = options.symbol || 'METALS:XAUUSD';
            const res = await provider.fetchCandles(symbol, '1d');
            candles = res && Array.isArray(res.candles) ? res.candles : [];
          } catch (_) {
            candles = [];
          }
        }
        if (candles.length < 15 && !options.egxProvider && !options.provider) {
          candles = await fetchYahooDailyCandles('GC=F');
          if (candles.length < 15) candles = await fetchYahooDailyCandles('XAUUSD=X');
        }
        const result = computePriceSentiment(candles, { label: 'Gold (XAU)', rangeWeight: 0.20, volWeight: 0.20, delayed: false });
        if (!result) {
          return Object.assign(makeEgxUnavailableState('Insufficient Gold data'), { label: 'Gold (XAU)', metrics: null });
        }
        _goldCachedResult = result;
        _goldCachedAt = nowMs;
        return Object.assign({}, result);
      } catch (err) {
        return Object.assign(makeEgxUnavailableState(err && err.message ? err.message : 'Unavailable'), { label: 'Gold (XAU)', metrics: null });
      } finally {
        _goldInFlight = null;
      }
    })();
    return _goldInFlight;
  }

  let _dxyCachedResult = null;
  let _dxyCachedAt = 0;
  let _dxyInFlight = null;

  async function getDXYSentimentData(options = {}) {
    const force = !!options.force;
    const nowMs = options.now ? new Date(options.now).getTime() : Date.now();
    const ttl = typeof options.ttlMs === 'number' ? options.ttlMs : EGX_DEFAULT_TTL_MS;

    if (!force && _dxyCachedResult && _dxyCachedResult.available && (nowMs - _dxyCachedAt < ttl)) {
      return Object.assign({}, _dxyCachedResult, { cached: true });
    }
    if (_dxyInFlight && !force) return _dxyInFlight;

    _dxyInFlight = (async () => {
      try {
        const provider = options.egxProvider || options.provider || (typeof window !== 'undefined' ? window.cqEgxProvider : null);
        let candles = [];
        if (provider && typeof provider.fetchCandles === 'function') {
          try {
            const symbol = options.symbol || 'DXY';
            const res = await provider.fetchCandles(symbol, '1d');
            candles = res && Array.isArray(res.candles) ? res.candles : [];
          } catch (_) {
            candles = [];
          }
        }
        if (candles.length < 15 && !options.egxProvider && !options.provider) {
          candles = await fetchYahooDailyCandles('DX-Y.NYB');
        }
        const result = computePriceSentiment(candles, { label: 'DXY (USD)', rangeWeight: 0.20, volWeight: 0.20, delayed: false });
        if (!result) {
          return Object.assign(makeEgxUnavailableState('Insufficient DXY data'), { label: 'DXY (USD)', metrics: null });
        }
        _dxyCachedResult = result;
        _dxyCachedAt = nowMs;
        return Object.assign({}, result);
      } catch (err) {
        return Object.assign(makeEgxUnavailableState(err && err.message ? err.message : 'Unavailable'), { label: 'DXY (USD)', metrics: null });
      } finally {
        _dxyInFlight = null;
      }
    })();
    return _dxyInFlight;
  }

  return { label: r.label, color: r.color, key: r.key };
      }
    }
    function computePriceSentiment(candles, opts = {}) {
    const label = opts.label || 'Index';
    const rangeWeight = typeof opts.rangeWeight === 'number' ? opts.rangeWeight : 0.20;
    const volWeight = typeof opts.volWeight === 'number' ? opts.volWeight : 0.20;
    const closes = candles.map(b => Number(b.close)).filter(v => !isNaN(v));
    if (closes.length < 15) return null;
    const latestClose = closes[closes.length - 1];
    const latestTs = candles[candles.length - 1].time || null;
    const components = [];

    // 1. Momentum (RSI 14) - 30%
    const rsi = calcRSI14(closes);
    let momentumScore = null;
    if (rsi !== null && !isNaN(rsi)) {
      momentumScore = Math.max(0, Math.min(100, Math.round(rsi)));
      components.push({ name: 'Momentum (RSI 14)', weight: 0.30, score: momentumScore, detail: `${momentumScore}` });
    }

    // 2. Trend (EMA 50/200) - 30%
    let trendScore = null;
    if (closes.length >= 50) {
      const ema50 = calcEMA(closes, 50);
      const ema200 = closes.length >= 200 ? calcEMA(closes, 200) : calcEMA(closes, closes.length);
      if (ema50 && ema200) {
        const diffPct = ((ema50 - ema200) / ema200) * 100;
        trendScore = Math.max(0, Math.min(100, Math.round(50 + diffPct * 5)));
        components.push({ name: 'Trend (EMA 50/200)', weight: 0.30, score: trendScore, detail: `${trendScore}` });
      }
    }

    // 3. Range (50D)
    let rangeScore = null;
    const win50 = candles.slice(-50);
    if (win50.length >= 10) {
      let hi = -Infinity, lo = Infinity;
      for (let i = 0; i < win50.length; i++) {
        if (win50[i].high > hi) hi = win50[i].high;
        if (win50[i].low < lo) lo = win50[i].low;
      }
      if (hi > lo) {
        rangeScore = Math.max(0, Math.min(100, Math.round(((latestClose - lo) / (hi - lo)) * 100)));
        components.push({ name: 'Range (50D)', weight: rangeWeight, score: rangeScore, detail: `${rangeScore}` });
      }
    }

    // 4. Volatility (ATR 14) - lower ATR% = calmer/higher score
    let volScore = null;
    const atr = calcATR14(candles);
    if (atr !== null && latestClose > 0) {
      const atrPct = (atr / latestClose) * 100;
      volScore = Math.max(0, Math.min(100, Math.round(100 - atrPct * 15)));
      components.push({ name: 'Volatility (ATR 14)', weight: volWeight, score: volScore, detail: `${volScore}` });
    }

    const totalWeight = components.reduce((acc, c) => acc + c.weight, 0);
    if (totalWeight <= 0 || components.length === 0) return null;

    let weightedSum = 0;
    for (let i = 0; i < components.length; i++) {
      weightedSum += components[i].score * (components[i].weight / totalWeight);
    }
    const finalScore = Math.max(0, Math.min(100, Math.round(weightedSum)));
    const classification = classify(finalScore);
    const asOfStr = formatEgxSessionDate(latestTs);

    return {
      available: true,
      value: finalScore,
      valueClassification: classification.label,
      timestamp: latestTs,
      formattedDate: asOfStr,
      color: classification.color,
      key: classification.key,
      cached: false,
      delayed: !!opts.delayed,
      label,
      metrics: {
        momentum: momentumScore,
        trend: trendScore,
        range: rangeScore,
        volatility: volScore
      },
      factors: components,
      error: null
    };
  }

  async function fetchYahooDailyCandles(yahooSymbol, timeoutMs = DEFAULT_TIMEOUT_MS) {
    if (typeof fetch !== 'function') return [];
    const rawUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?interval=1d&range=1y`;
    const isBrowser = typeof window !== 'undefined' && !window.Capacitor;
    const candidates = isBrowser
      ? [
          rawUrl,
          `https://classiqa-proxy.elgharbawy85.workers.dev/?url=${encodeURIComponent(rawUrl)}`,
          `https://corsproxy.io/?url=${encodeURIComponent(rawUrl)}`
        ]
      : [rawUrl];

    for (const url of candidates) {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
      try {
        const resp = await fetch(url, controller ? { signal: controller.signal } : undefined);
        if (!resp || !resp.ok) continue;
        const json = await resp.json();
        const result = json && json.chart && Array.isArray(json.chart.result) ? json.chart.result[0] : null;
        if (!result || !Array.isArray(result.timestamp)) continue;
        const quote = result.indicators && result.indicators.quote && result.indicators.quote[0] ? result.indicators.quote[0] : {};
        const closes = Array.isArray(quote.close) ? quote.close : [];
        const highs = Array.isArray(quote.high) ? quote.high : [];
        const lows = Array.isArray(quote.low) ? quote.low : [];
        const opens = Array.isArray(quote.open) ? quote.open : [];
        const candles = [];
        for (let i = 0; i < result.timestamp.length; i++) {
          const c = closes[i];
          const h = highs[i];
          const l = lows[i];
          const o = opens[i];
          if (c == null || h == null || l == null || isNaN(c) || isNaN(h) || isNaN(l)) continue;
          candles.push({ time: result.timestamp[i], open: o != null ? o : c, high: h, low: l, close: c });
        }
        if (candles.length > 0) return candles;
      } catch (_) {
        // Try next candidate
      } finally {
        if (timer) clearTimeout(timer);
      }
    }
    return [];
  }

  let _goldCachedResult = null;
  let _goldCachedAt = 0;
  let _goldInFlight = null;

  async function getGoldSentimentData(options = {}) {
    const force = !!options.force;
    const nowMs = options.now ? new Date(options.now).getTime() : Date.now();
    const ttl = typeof options.ttlMs === 'number' ? options.ttlMs : EGX_DEFAULT_TTL_MS;

    if (!force && _goldCachedResult && _goldCachedResult.available && (nowMs - _goldCachedAt < ttl)) {
      return Object.assign({}, _goldCachedResult, { cached: true });
    }
    if (_goldInFlight && !force) return _goldInFlight;

    _goldInFlight = (async () => {
      try {
        const provider = options.egxProvider || options.provider || (typeof window !== 'undefined' ? window.cqEgxProvider : null);
        let candles = [];
        if (provider && typeof provider.fetchCandles === 'function') {
          try {
            const symbol = options.symbol || 'METALS:XAUUSD';
            const res = await provider.fetchCandles(symbol, '1d');
            candles = res && Array.isArray(res.candles) ? res.candles : [];
          } catch (_) {
            candles = [];
          }
        }
        if (candles.length < 15 && !options.egxProvider && !options.provider) {
          candles = await fetchYahooDailyCandles('GC=F');
          if (candles.length < 15) candles = await fetchYahooDailyCandles('XAUUSD=X');
        }
        const result = computePriceSentiment(candles, { label: 'Gold (XAU)', rangeWeight: 0.20, volWeight: 0.20, delayed: false });
        if (!result) {
          return Object.assign(makeEgxUnavailableState('Insufficient Gold data'), { label: 'Gold (XAU)', metrics: null });
        }
        _goldCachedResult = result;
        _goldCachedAt = nowMs;
        return Object.assign({}, result);
      } catch (err) {
        return Object.assign(makeEgxUnavailableState(err && err.message ? err.message : 'Unavailable'), { label: 'Gold (XAU)', metrics: null });
      } finally {
        _goldInFlight = null;
      }
    })();
    return _goldInFlight;
  }

  let _dxyCachedResult = null;
  let _dxyCachedAt = 0;
  let _dxyInFlight = null;

  async function getDXYSentimentData(options = {}) {
    const force = !!options.force;
    const nowMs = options.now ? new Date(options.now).getTime() : Date.now();
    const ttl = typeof options.ttlMs === 'number' ? options.ttlMs : EGX_DEFAULT_TTL_MS;

    if (!force && _dxyCachedResult && _dxyCachedResult.available && (nowMs - _dxyCachedAt < ttl)) {
      return Object.assign({}, _dxyCachedResult, { cached: true });
    }
    if (_dxyInFlight && !force) return _dxyInFlight;

    _dxyInFlight = (async () => {
      try {
        const provider = options.egxProvider || options.provider || (typeof window !== 'undefined' ? window.cqEgxProvider : null);
        let candles = [];
        if (provider && typeof provider.fetchCandles === 'function') {
          try {
            const symbol = options.symbol || 'DXY';
            const res = await provider.fetchCandles(symbol, '1d');
            candles = res && Array.isArray(res.candles) ? res.candles : [];
          } catch (_) {
            candles = [];
          }
        }
        if (candles.length < 15 && !options.egxProvider && !options.provider) {
          candles = await fetchYahooDailyCandles('DX-Y.NYB');
        }
        const result = computePriceSentiment(candles, { label: 'DXY (USD)', rangeWeight: 0.20, volWeight: 0.20, delayed: false });
        if (!result) {
          return Object.assign(makeEgxUnavailableState('Insufficient DXY data'), { label: 'DXY (USD)', metrics: null });
        }
        _dxyCachedResult = result;
        _dxyCachedAt = nowMs;
        return Object.assign({}, result);
      } catch (err) {
        return Object.assign(makeEgxUnavailableState(err && err.message ? err.message : 'Unavailable'), { label: 'DXY (USD)', metrics: null });
      } finally {
        _dxyInFlight = null;
      }
    })();
    return _dxyInFlight;
  }

  return { label: 'N/A', color: '#8AA5BA', key: 'na' };
  }

  function makeErrorState(msg) {
    function computePriceSentiment(candles, opts = {}) {
    const label = opts.label || 'Index';
    const rangeWeight = typeof opts.rangeWeight === 'number' ? opts.rangeWeight : 0.20;
    const volWeight = typeof opts.volWeight === 'number' ? opts.volWeight : 0.20;
    const closes = candles.map(b => Number(b.close)).filter(v => !isNaN(v));
    if (closes.length < 15) return null;
    const latestClose = closes[closes.length - 1];
    const latestTs = candles[candles.length - 1].time || null;
    const components = [];

    // 1. Momentum (RSI 14) - 30%
    const rsi = calcRSI14(closes);
    let momentumScore = null;
    if (rsi !== null && !isNaN(rsi)) {
      momentumScore = Math.max(0, Math.min(100, Math.round(rsi)));
      components.push({ name: 'Momentum (RSI 14)', weight: 0.30, score: momentumScore, detail: `${momentumScore}` });
    }

    // 2. Trend (EMA 50/200) - 30%
    let trendScore = null;
    if (closes.length >= 50) {
      const ema50 = calcEMA(closes, 50);
      const ema200 = closes.length >= 200 ? calcEMA(closes, 200) : calcEMA(closes, closes.length);
      if (ema50 && ema200) {
        const diffPct = ((ema50 - ema200) / ema200) * 100;
        trendScore = Math.max(0, Math.min(100, Math.round(50 + diffPct * 5)));
        components.push({ name: 'Trend (EMA 50/200)', weight: 0.30, score: trendScore, detail: `${trendScore}` });
      }
    }

    // 3. Range (50D)
    let rangeScore = null;
    const win50 = candles.slice(-50);
    if (win50.length >= 10) {
      let hi = -Infinity, lo = Infinity;
      for (let i = 0; i < win50.length; i++) {
        if (win50[i].high > hi) hi = win50[i].high;
        if (win50[i].low < lo) lo = win50[i].low;
      }
      if (hi > lo) {
        rangeScore = Math.max(0, Math.min(100, Math.round(((latestClose - lo) / (hi - lo)) * 100)));
        components.push({ name: 'Range (50D)', weight: rangeWeight, score: rangeScore, detail: `${rangeScore}` });
      }
    }

    // 4. Volatility (ATR 14) - lower ATR% = calmer/higher score
    let volScore = null;
    const atr = calcATR14(candles);
    if (atr !== null && latestClose > 0) {
      const atrPct = (atr / latestClose) * 100;
      volScore = Math.max(0, Math.min(100, Math.round(100 - atrPct * 15)));
      components.push({ name: 'Volatility (ATR 14)', weight: volWeight, score: volScore, detail: `${volScore}` });
    }

    const totalWeight = components.reduce((acc, c) => acc + c.weight, 0);
    if (totalWeight <= 0 || components.length === 0) return null;

    let weightedSum = 0;
    for (let i = 0; i < components.length; i++) {
      weightedSum += components[i].score * (components[i].weight / totalWeight);
    }
    const finalScore = Math.max(0, Math.min(100, Math.round(weightedSum)));
    const classification = classify(finalScore);
    const asOfStr = formatEgxSessionDate(latestTs);

    return {
      available: true,
      value: finalScore,
      valueClassification: classification.label,
      timestamp: latestTs,
      formattedDate: asOfStr,
      color: classification.color,
      key: classification.key,
      cached: false,
      delayed: !!opts.delayed,
      label,
      metrics: {
        momentum: momentumScore,
        trend: trendScore,
        range: rangeScore,
        volatility: volScore
      },
      factors: components,
      error: null
    };
  }

  async function fetchYahooDailyCandles(yahooSymbol, timeoutMs = DEFAULT_TIMEOUT_MS) {
    if (typeof fetch !== 'function') return [];
    const rawUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?interval=1d&range=1y`;
    const isBrowser = typeof window !== 'undefined' && !window.Capacitor;
    const candidates = isBrowser
      ? [
          rawUrl,
          `https://classiqa-proxy.elgharbawy85.workers.dev/?url=${encodeURIComponent(rawUrl)}`,
          `https://corsproxy.io/?url=${encodeURIComponent(rawUrl)}`
        ]
      : [rawUrl];

    for (const url of candidates) {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
      try {
        const resp = await fetch(url, controller ? { signal: controller.signal } : undefined);
        if (!resp || !resp.ok) continue;
        const json = await resp.json();
        const result = json && json.chart && Array.isArray(json.chart.result) ? json.chart.result[0] : null;
        if (!result || !Array.isArray(result.timestamp)) continue;
        const quote = result.indicators && result.indicators.quote && result.indicators.quote[0] ? result.indicators.quote[0] : {};
        const closes = Array.isArray(quote.close) ? quote.close : [];
        const highs = Array.isArray(quote.high) ? quote.high : [];
        const lows = Array.isArray(quote.low) ? quote.low : [];
        const opens = Array.isArray(quote.open) ? quote.open : [];
        const candles = [];
        for (let i = 0; i < result.timestamp.length; i++) {
          const c = closes[i];
          const h = highs[i];
          const l = lows[i];
          const o = opens[i];
          if (c == null || h == null || l == null || isNaN(c) || isNaN(h) || isNaN(l)) continue;
          candles.push({ time: result.timestamp[i], open: o != null ? o : c, high: h, low: l, close: c });
        }
        if (candles.length > 0) return candles;
      } catch (_) {
        // Try next candidate
      } finally {
        if (timer) clearTimeout(timer);
      }
    }
    return [];
  }

  let _goldCachedResult = null;
  let _goldCachedAt = 0;
  let _goldInFlight = null;

  async function getGoldSentimentData(options = {}) {
    const force = !!options.force;
    const nowMs = options.now ? new Date(options.now).getTime() : Date.now();
    const ttl = typeof options.ttlMs === 'number' ? options.ttlMs : EGX_DEFAULT_TTL_MS;

    if (!force && _goldCachedResult && _goldCachedResult.available && (nowMs - _goldCachedAt < ttl)) {
      return Object.assign({}, _goldCachedResult, { cached: true });
    }
    if (_goldInFlight && !force) return _goldInFlight;

    _goldInFlight = (async () => {
      try {
        const provider = options.egxProvider || options.provider || (typeof window !== 'undefined' ? window.cqEgxProvider : null);
        let candles = [];
        if (provider && typeof provider.fetchCandles === 'function') {
          try {
            const symbol = options.symbol || 'METALS:XAUUSD';
            const res = await provider.fetchCandles(symbol, '1d');
            candles = res && Array.isArray(res.candles) ? res.candles : [];
          } catch (_) {
            candles = [];
          }
        }
        if (candles.length < 15 && !options.egxProvider && !options.provider) {
          candles = await fetchYahooDailyCandles('GC=F');
          if (candles.length < 15) candles = await fetchYahooDailyCandles('XAUUSD=X');
        }
        const result = computePriceSentiment(candles, { label: 'Gold (XAU)', rangeWeight: 0.20, volWeight: 0.20, delayed: false });
        if (!result) {
          return Object.assign(makeEgxUnavailableState('Insufficient Gold data'), { label: 'Gold (XAU)', metrics: null });
        }
        _goldCachedResult = result;
        _goldCachedAt = nowMs;
        return Object.assign({}, result);
      } catch (err) {
        return Object.assign(makeEgxUnavailableState(err && err.message ? err.message : 'Unavailable'), { label: 'Gold (XAU)', metrics: null });
      } finally {
        _goldInFlight = null;
      }
    })();
    return _goldInFlight;
  }

  let _dxyCachedResult = null;
  let _dxyCachedAt = 0;
  let _dxyInFlight = null;

  async function getDXYSentimentData(options = {}) {
    const force = !!options.force;
    const nowMs = options.now ? new Date(options.now).getTime() : Date.now();
    const ttl = typeof options.ttlMs === 'number' ? options.ttlMs : EGX_DEFAULT_TTL_MS;

    if (!force && _dxyCachedResult && _dxyCachedResult.available && (nowMs - _dxyCachedAt < ttl)) {
      return Object.assign({}, _dxyCachedResult, { cached: true });
    }
    if (_dxyInFlight && !force) return _dxyInFlight;

    _dxyInFlight = (async () => {
      try {
        const provider = options.egxProvider || options.provider || (typeof window !== 'undefined' ? window.cqEgxProvider : null);
        let candles = [];
        if (provider && typeof provider.fetchCandles === 'function') {
          try {
            const symbol = options.symbol || 'DXY';
            const res = await provider.fetchCandles(symbol, '1d');
            candles = res && Array.isArray(res.candles) ? res.candles : [];
          } catch (_) {
            candles = [];
          }
        }
        if (candles.length < 15 && !options.egxProvider && !options.provider) {
          candles = await fetchYahooDailyCandles('DX-Y.NYB');
        }
        const result = computePriceSentiment(candles, { label: 'DXY (USD)', rangeWeight: 0.20, volWeight: 0.20, delayed: false });
        if (!result) {
          return Object.assign(makeEgxUnavailableState('Insufficient DXY data'), { label: 'DXY (USD)', metrics: null });
        }
        _dxyCachedResult = result;
        _dxyCachedAt = nowMs;
        return Object.assign({}, result);
      } catch (err) {
        return Object.assign(makeEgxUnavailableState(err && err.message ? err.message : 'Unavailable'), { label: 'DXY (USD)', metrics: null });
      } finally {
        _dxyInFlight = null;
      }
    })();
    return _dxyInFlight;
  }

  return {
      value: null,
      valueClassification: 'N/A',
      timestamp: null,
      formattedDate: 'N/A',
      color: '#8AA5BA',
      key: 'na',
      cached: false,
      error: msg || 'Unavailable'
    };
  }

  let _cachedResult = null;
  let _cachedAt = 0;
  let _inFlightPromise = null;

  async function getIndex(options = {}) {
    const force = !!options.force;
    const ttl = typeof options.ttlMs === 'number' ? options.ttlMs : DEFAULT_TTL_MS;
    const timeoutMs = typeof options.timeoutMs === 'number' ? options.timeoutMs : DEFAULT_TIMEOUT_MS;

    const now = Date.now();

    // Check memory cache
    if (!force && _cachedResult && (now - _cachedAt < ttl)) {
      return Object.assign({}, _cachedResult, { cached: true });
    }

    // Deduplicate in-flight requests
    if (_inFlightPromise && !force) {
      return _inFlightPromise;
    }

    _inFlightPromise = (async () => {
      let controller = null;
      let timer = null;

      try {
        if (typeof AbortController !== 'undefined') {
          controller = new AbortController();
          timer = setTimeout(() => controller.abort(), timeoutMs);
        }

        const fetchOpts = {
          method: 'GET',
          headers: { 'Accept': 'application/json' }
        };
        if (controller) {
          fetchOpts.signal = controller.signal;
        }

        const res = await fetch(API_ENDPOINT, fetchOpts);
        if (timer) clearTimeout(timer);

        if (!res.ok) {
          return makeErrorState(`Failed to fetch Fear & Greed Index (HTTP ${res.status}: ${res.statusText || 'Error'})`);
        }

        let json;
        try {
          json = await res.json();
        } catch (jsonErr) {
          return makeErrorState(`Failed to parse JSON response: ${jsonErr.message}`);
        }

        if (!json || !Array.isArray(json.data) || json.data.length === 0) {
          return makeErrorState('Invalid payload structure from Fear & Greed API');
        }

        const item = json.data[0];
        const rawValue = item.value;
        const parsedValue = parseInt(rawValue, 10);

        if (isNaN(parsedValue) || parsedValue < 0 || parsedValue > 100) {
          return makeErrorState(`Invalid index value received: ${rawValue}`);
        }

        const classification = classify(parsedValue);
        const timestampSec = item.timestamp ? parseInt(item.timestamp, 10) : null;

        const result = {
          value: parsedValue,
          valueClassification: item.value_classification || classification.label,
          timestamp: timestampSec,
          formattedDate: formatDateUTC(timestampSec),
          color: classification.color,
          key: classification.key,
          cached: false,
          error: null
        };

        _cachedResult = result;
        _cachedAt = Date.now();
        return Object.assign({}, result);
      } catch (err) {
        if (timer) clearTimeout(timer);
        const isAbort = err.name === 'AbortError' || err.message === 'The user aborted a request.';
        const msg = isAbort ? `Request timed out after ${timeoutMs}ms` : `Network error: ${err.message}`;
        return makeErrorState(msg);
      } finally {
        _inFlightPromise = null;
      }
    })();

    return _inFlightPromise;
  }

  function clearCache() {
    _cachedResult = null;
    _cachedAt = 0;
    _inFlightPromise = null;
  }

  function getCache() {
    return _cachedResult;
  }

  // =========================================================================
  // EGX Fear & Greed Provider (EGX30_PRESETS on 1D)
  // =========================================================================

  const EGX_DEFAULT_TTL_MS = 20 * 60 * 1000; // 20 minutes on trading days
  const EGX_CONCURRENCY = 4;

  let _egxCachedResult = null;
  let _egxCachedAt = 0;
  let _egxInFlightPromise = null;

  function isEgxMarketOpen(dateInput) {
    const d = dateInput ? new Date(dateInput) : new Date();
    // Convert to Africa/Cairo (UTC+2)
    const cairoMs = d.getTime() + (d.getTimezoneOffset() * 60000) + (2 * 3600000);
    const cairo = new Date(cairoMs);
    const day = cairo.getDay(); // 0=Sun .. 4=Thu, 5=Fri, 6=Sat
    if (day === 5 || day === 6) return false;
    const mins = cairo.getHours() * 60 + cairo.getMinutes();
    // EGX trading session: 10:00 - 14:30 Cairo time
    return mins >= 10 * 60 && mins <= 14 * 60 + 30;
  }

  function isEgxClosedDay(dateInput) {
    const d = dateInput ? new Date(dateInput) : new Date();
    const cairoMs = d.getTime() + (d.getTimezoneOffset() * 60000) + (2 * 3600000);
    const cairo = new Date(cairoMs);
    const day = cairo.getDay();
    return day === 5 || day === 6;
  }

  function formatEgxSessionDate(timestampSec) {
    if (!timestampSec || isNaN(timestampSec)) return 'N/A';
    const d = new Date(Number(timestampSec) * 1000);
    if (isNaN(d.getTime())) return 'N/A';
    const month = MONTHS[d.getUTCMonth()];
    const day = d.getUTCDate();
    const year = d.getUTCFullYear();
    return `${month} ${day}, ${year}`;
  }

  function calcEMA(values, period) {
    if (!Array.isArray(values) || values.length < period) return null;
    const k = 2 / (period + 1);
    let ema = 0;
    for (let i = 0; i < period; i++) ema += values[i];
    ema /= period;
    for (let i = period; i < values.length; i++) {
      ema = values[i] * k + ema * (1 - k);
    }
    return ema;
  }

  function calcRSI14(closes) {
    const period = 14;
    if (!Array.isArray(closes) || closes.length < period + 1) return null;
    let avgGain = 0;
    let avgLoss = 0;
    for (let i = 1; i <= period; i++) {
      const diff = closes[i] - closes[i - 1];
      if (diff >= 0) avgGain += diff;
      else avgLoss -= diff;
    }
    avgGain /= period;
    avgLoss /= period;
    for (let i = period + 1; i < closes.length; i++) {
      const diff = closes[i] - closes[i - 1];
      const gain = diff >= 0 ? diff : 0;
      const loss = diff < 0 ? -diff : 0;
      avgGain = (avgGain * (period - 1) + gain) / period;
      avgLoss = (avgLoss * (period - 1) + loss) / period;
    }
    if (avgLoss === 0) return 100;
    const rs = avgGain / avgLoss;
    return 100 - (100 / (1 + rs));
  }

  function makeEgxUnavailableState(msg) {
    function computePriceSentiment(candles, opts = {}) {
    const label = opts.label || 'Index';
    const rangeWeight = typeof opts.rangeWeight === 'number' ? opts.rangeWeight : 0.20;
    const volWeight = typeof opts.volWeight === 'number' ? opts.volWeight : 0.20;
    const closes = candles.map(b => Number(b.close)).filter(v => !isNaN(v));
    if (closes.length < 15) return null;
    const latestClose = closes[closes.length - 1];
    const latestTs = candles[candles.length - 1].time || null;
    const components = [];

    // 1. Momentum (RSI 14) - 30%
    const rsi = calcRSI14(closes);
    let momentumScore = null;
    if (rsi !== null && !isNaN(rsi)) {
      momentumScore = Math.max(0, Math.min(100, Math.round(rsi)));
      components.push({ name: 'Momentum (RSI 14)', weight: 0.30, score: momentumScore, detail: `${momentumScore}` });
    }

    // 2. Trend (EMA 50/200) - 30%
    let trendScore = null;
    if (closes.length >= 50) {
      const ema50 = calcEMA(closes, 50);
      const ema200 = closes.length >= 200 ? calcEMA(closes, 200) : calcEMA(closes, closes.length);
      if (ema50 && ema200) {
        const diffPct = ((ema50 - ema200) / ema200) * 100;
        trendScore = Math.max(0, Math.min(100, Math.round(50 + diffPct * 5)));
        components.push({ name: 'Trend (EMA 50/200)', weight: 0.30, score: trendScore, detail: `${trendScore}` });
      }
    }

    // 3. Range (50D)
    let rangeScore = null;
    const win50 = candles.slice(-50);
    if (win50.length >= 10) {
      let hi = -Infinity, lo = Infinity;
      for (let i = 0; i < win50.length; i++) {
        if (win50[i].high > hi) hi = win50[i].high;
        if (win50[i].low < lo) lo = win50[i].low;
      }
      if (hi > lo) {
        rangeScore = Math.max(0, Math.min(100, Math.round(((latestClose - lo) / (hi - lo)) * 100)));
        components.push({ name: 'Range (50D)', weight: rangeWeight, score: rangeScore, detail: `${rangeScore}` });
      }
    }

    // 4. Volatility (ATR 14) - lower ATR% = calmer/higher score
    let volScore = null;
    const atr = calcATR14(candles);
    if (atr !== null && latestClose > 0) {
      const atrPct = (atr / latestClose) * 100;
      volScore = Math.max(0, Math.min(100, Math.round(100 - atrPct * 15)));
      components.push({ name: 'Volatility (ATR 14)', weight: volWeight, score: volScore, detail: `${volScore}` });
    }

    const totalWeight = components.reduce((acc, c) => acc + c.weight, 0);
    if (totalWeight <= 0 || components.length === 0) return null;

    let weightedSum = 0;
    for (let i = 0; i < components.length; i++) {
      weightedSum += components[i].score * (components[i].weight / totalWeight);
    }
    const finalScore = Math.max(0, Math.min(100, Math.round(weightedSum)));
    const classification = classify(finalScore);
    const asOfStr = formatEgxSessionDate(latestTs);

    return {
      available: true,
      value: finalScore,
      valueClassification: classification.label,
      timestamp: latestTs,
      formattedDate: asOfStr,
      color: classification.color,
      key: classification.key,
      cached: false,
      delayed: !!opts.delayed,
      label,
      metrics: {
        momentum: momentumScore,
        trend: trendScore,
        range: rangeScore,
        volatility: volScore
      },
      factors: components,
      error: null
    };
  }

  async function fetchYahooDailyCandles(yahooSymbol, timeoutMs = DEFAULT_TIMEOUT_MS) {
    if (typeof fetch !== 'function') return [];
    const rawUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?interval=1d&range=1y`;
    const isBrowser = typeof window !== 'undefined' && !window.Capacitor;
    const candidates = isBrowser
      ? [
          rawUrl,
          `https://classiqa-proxy.elgharbawy85.workers.dev/?url=${encodeURIComponent(rawUrl)}`,
          `https://corsproxy.io/?url=${encodeURIComponent(rawUrl)}`
        ]
      : [rawUrl];

    for (const url of candidates) {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
      try {
        const resp = await fetch(url, controller ? { signal: controller.signal } : undefined);
        if (!resp || !resp.ok) continue;
        const json = await resp.json();
        const result = json && json.chart && Array.isArray(json.chart.result) ? json.chart.result[0] : null;
        if (!result || !Array.isArray(result.timestamp)) continue;
        const quote = result.indicators && result.indicators.quote && result.indicators.quote[0] ? result.indicators.quote[0] : {};
        const closes = Array.isArray(quote.close) ? quote.close : [];
        const highs = Array.isArray(quote.high) ? quote.high : [];
        const lows = Array.isArray(quote.low) ? quote.low : [];
        const opens = Array.isArray(quote.open) ? quote.open : [];
        const candles = [];
        for (let i = 0; i < result.timestamp.length; i++) {
          const c = closes[i];
          const h = highs[i];
          const l = lows[i];
          const o = opens[i];
          if (c == null || h == null || l == null || isNaN(c) || isNaN(h) || isNaN(l)) continue;
          candles.push({ time: result.timestamp[i], open: o != null ? o : c, high: h, low: l, close: c });
        }
        if (candles.length > 0) return candles;
      } catch (_) {
        // Try next candidate
      } finally {
        if (timer) clearTimeout(timer);
      }
    }
    return [];
  }

  let _goldCachedResult = null;
  let _goldCachedAt = 0;
  let _goldInFlight = null;

  async function getGoldSentimentData(options = {}) {
    const force = !!options.force;
    const nowMs = options.now ? new Date(options.now).getTime() : Date.now();
    const ttl = typeof options.ttlMs === 'number' ? options.ttlMs : EGX_DEFAULT_TTL_MS;

    if (!force && _goldCachedResult && _goldCachedResult.available && (nowMs - _goldCachedAt < ttl)) {
      return Object.assign({}, _goldCachedResult, { cached: true });
    }
    if (_goldInFlight && !force) return _goldInFlight;

    _goldInFlight = (async () => {
      try {
        const provider = options.egxProvider || options.provider || (typeof window !== 'undefined' ? window.cqEgxProvider : null);
        let candles = [];
        if (provider && typeof provider.fetchCandles === 'function') {
          try {
            const symbol = options.symbol || 'METALS:XAUUSD';
            const res = await provider.fetchCandles(symbol, '1d');
            candles = res && Array.isArray(res.candles) ? res.candles : [];
          } catch (_) {
            candles = [];
          }
        }
        if (candles.length < 15 && !options.egxProvider && !options.provider) {
          candles = await fetchYahooDailyCandles('GC=F');
          if (candles.length < 15) candles = await fetchYahooDailyCandles('XAUUSD=X');
        }
        const result = computePriceSentiment(candles, { label: 'Gold (XAU)', rangeWeight: 0.20, volWeight: 0.20, delayed: false });
        if (!result) {
          return Object.assign(makeEgxUnavailableState('Insufficient Gold data'), { label: 'Gold (XAU)', metrics: null });
        }
        _goldCachedResult = result;
        _goldCachedAt = nowMs;
        return Object.assign({}, result);
      } catch (err) {
        return Object.assign(makeEgxUnavailableState(err && err.message ? err.message : 'Unavailable'), { label: 'Gold (XAU)', metrics: null });
      } finally {
        _goldInFlight = null;
      }
    })();
    return _goldInFlight;
  }

  let _dxyCachedResult = null;
  let _dxyCachedAt = 0;
  let _dxyInFlight = null;

  async function getDXYSentimentData(options = {}) {
    const force = !!options.force;
    const nowMs = options.now ? new Date(options.now).getTime() : Date.now();
    const ttl = typeof options.ttlMs === 'number' ? options.ttlMs : EGX_DEFAULT_TTL_MS;

    if (!force && _dxyCachedResult && _dxyCachedResult.available && (nowMs - _dxyCachedAt < ttl)) {
      return Object.assign({}, _dxyCachedResult, { cached: true });
    }
    if (_dxyInFlight && !force) return _dxyInFlight;

    _dxyInFlight = (async () => {
      try {
        const provider = options.egxProvider || options.provider || (typeof window !== 'undefined' ? window.cqEgxProvider : null);
        let candles = [];
        if (provider && typeof provider.fetchCandles === 'function') {
          try {
            const symbol = options.symbol || 'DXY';
            const res = await provider.fetchCandles(symbol, '1d');
            candles = res && Array.isArray(res.candles) ? res.candles : [];
          } catch (_) {
            candles = [];
          }
        }
        if (candles.length < 15 && !options.egxProvider && !options.provider) {
          candles = await fetchYahooDailyCandles('DX-Y.NYB');
        }
        const result = computePriceSentiment(candles, { label: 'DXY (USD)', rangeWeight: 0.20, volWeight: 0.20, delayed: false });
        if (!result) {
          return Object.assign(makeEgxUnavailableState('Insufficient DXY data'), { label: 'DXY (USD)', metrics: null });
        }
        _dxyCachedResult = result;
        _dxyCachedAt = nowMs;
        return Object.assign({}, result);
      } catch (err) {
        return Object.assign(makeEgxUnavailableState(err && err.message ? err.message : 'Unavailable'), { label: 'DXY (USD)', metrics: null });
      } finally {
        _dxyInFlight = null;
      }
    })();
    return _dxyInFlight;
  }

  return {
      available: false,
      value: null,
      valueClassification: 'N/A',
      timestamp: null,
      formattedDate: 'N/A',
      asOf: null,
      color: '#8AA5BA',
      key: 'na',
      cached: false,
      delayed: true,
      marketOpen: false,
      label: 'EGX F&G',
      factors: [],
      error: msg || 'Unavailable'
    };
  }

  async function runBatchPool(items, concurrency, fn) {
    const results = new Array(items.length);
    let idx = 0;
    const workerCount = Math.min(concurrency, items.length);
    const workers = [];
    for (let w = 0; w < workerCount; w++) {
      workers.push((async () => {
        while (idx < items.length) {
          const i = idx++;
          try {
            results[i] = await fn(items[i], i);
          } catch (_) {
            results[i] = null;
          }
        }
      })());
    }
    await Promise.all(workers);
    return results;
  }

  async function getEgxIndex(options = {}) {
    const force = !!options.force;
    const nowDate = options.now ? new Date(options.now) : new Date();
    const nowMs = nowDate.getTime();
    const closedDay = isEgxClosedDay(nowDate);
    const marketOpen = isEgxMarketOpen(nowDate);
    const ttl = typeof options.ttlMs === 'number' ? options.ttlMs : EGX_DEFAULT_TTL_MS;

    // On closed days (Fri/Sat), reuse cached last session unless user forces refresh.
    // On trading days, reuse cache within TTL (20 min).
    if (!force && _egxCachedResult && _egxCachedResult.available) {
      if (closedDay || (nowMs - _egxCachedAt < ttl)) {
        return Object.assign({}, _egxCachedResult, { cached: true, marketOpen });
      }
    }

    if (_egxInFlightPromise && !force) {
      return _egxInFlightPromise;
    }

    _egxInFlightPromise = (async () => {
      try {
        const egxProvider = options.egxProvider || (typeof window !== 'undefined' ? window.cqEgxProvider : null);
        if (!egxProvider || !Array.isArray(egxProvider.EGX30_PRESETS) || typeof egxProvider.fetchCandles !== 'function') {
          return makeEgxUnavailableState('Unavailable');
        }

        const presets = egxProvider.EGX30_PRESETS;
        const indexPreset = presets.find(p => p.yahooSymbol === '^CASE30' || p.symbol === 'EGX:EGX30') || { symbol: 'EGX:EGX30', yahooSymbol: '^CASE30' };
        const stockPresets = presets.filter(p => p.yahooSymbol !== '^CASE30' && p.symbol !== 'EGX:EGX30');

        const allTargets = [indexPreset, ...stockPresets];
        const concurrency = typeof options.concurrency === 'number' ? Math.max(1, Math.min(5, options.concurrency)) : EGX_CONCURRENCY;

        const fetched = await runBatchPool(allTargets, concurrency, async (preset) => {
          const res = await egxProvider.fetchCandles(preset.symbol, '1d');
          if (!res || !Array.isArray(res.candles) || res.candles.length === 0) return null;
          return res.candles;
        });

        const indexCandles = fetched[0];
        const stockCandlesList = fetched.slice(1).filter(c => Array.isArray(c) && c.length > 0);

        let latestSessionTs = null;
        if (indexCandles && indexCandles.length > 0) {
          latestSessionTs = indexCandles[indexCandles.length - 1].time;
        } else if (stockCandlesList.length > 0) {
          const lastBar = stockCandlesList[0][stockCandlesList[0].length - 1];
          latestSessionTs = lastBar ? lastBar.time : null;
        }

        // Compute components
        const components = [];

        // 1. Above-trend (35%): % of valid constituents with daily close > EMA50
        let emaValid = 0;
        let emaAbove = 0;
        for (let i = 0; i < stockCandlesList.length; i++) {
          const bars = stockCandlesList[i];
          if (bars.length < 50) continue;
          const closes = bars.map(b => b.close).filter(v => typeof v === 'number' && !isNaN(v));
          if (closes.length < 50) continue;
          const ema50 = calcEMA(closes, 50);
          if (ema50 === null || isNaN(ema50)) continue;
          emaValid++;
          if (closes[closes.length - 1] > ema50) emaAbove++;
        }
        if (emaValid > 0) {
          const score = Math.round((emaAbove / emaValid) * 100);
          components.push({
            name: 'Above EMA(50)',
            weight: 0.35,
            score,
            detail: `${emaAbove}/${emaValid} above EMA50`
          });
        }

        // 2. Advance/Decline (25%): % with positive daily change (latest session)
        let adValid = 0;
        let adUp = 0;
        for (let i = 0; i < stockCandlesList.length; i++) {
          const bars = stockCandlesList[i];
          if (bars.length < 2) continue;
          const prev = bars[bars.length - 2].close;
          const curr = bars[bars.length - 1].close;
          if (typeof prev !== 'number' || typeof curr !== 'number' || isNaN(prev) || isNaN(curr)) continue;
          adValid++;
          if (curr > prev) adUp++;
        }
        if (adValid > 0) {
          const score = Math.round((adUp / adValid) * 100);
          components.push({
            name: 'Advance / Decline',
            weight: 0.25,
            score,
            detail: `${adUp}/${adValid} advancing`
          });
        }

        // 3. New highs vs lows (15%): 30-day highs vs lows (50 if none)
        let hlValid = 0;
        let newHighs = 0;
        let newLows = 0;
        for (let i = 0; i < stockCandlesList.length; i++) {
          const bars = stockCandlesList[i];
          if (bars.length < 2) continue;
          const win = bars.slice(-30);
          const latest = win[win.length - 1];
          let maxH = -Infinity;
          let minL = Infinity;
          for (let j = 0; j < win.length; j++) {
            const h = typeof win[j].high === 'number' ? win[j].high : win[j].close;
            const l = typeof win[j].low === 'number' ? win[j].low : win[j].close;
            if (h > maxH) maxH = h;
            if (l < minL) minL = l;
          }
          const latestH = typeof latest.high === 'number' ? latest.high : latest.close;
          const latestL = typeof latest.low === 'number' ? latest.low : latest.close;
          if (isNaN(latestH) || isNaN(latestL)) continue;
          hlValid++;
          const isHigh = latestH >= maxH;
          const isLow = latestL <= minL;
          if (isHigh && !isLow) newHighs++;
          else if (isLow && !isHigh) newLows++;
        }
        if (hlValid > 0) {
          const totalHL = newHighs + newLows;
          const score = totalHL === 0 ? 50 : Math.round((newHighs / totalHL) * 100);
          components.push({
            name: '30D Highs vs Lows',
            weight: 0.15,
            score,
            detail: `${newHighs} highs / ${newLows} lows`
          });
        }

        // 4. EGX30 momentum (25%): RSI(14) of ^CASE30 on 1D
        if (indexCandles && indexCandles.length >= 15) {
          const idxCloses = indexCandles.map(b => b.close).filter(v => typeof v === 'number' && !isNaN(v));
          const rsi = calcRSI14(idxCloses);
          if (rsi !== null && !isNaN(rsi)) {
            const score = Math.max(0, Math.min(100, Math.round(rsi)));
            components.push({
              name: 'EGX30 RSI(14)',
              weight: 0.25,
              score,
              detail: `RSI(14): ${score}`
            });
          }
        }

        // Renormalize weights across available components
        const totalWeight = components.reduce((acc, c) => acc + c.weight, 0);
        if (totalWeight <= 0 || components.length === 0) {
          return makeEgxUnavailableState('Unavailable');
        }

        let weightedSum = 0;
        for (let i = 0; i < components.length; i++) {
          weightedSum += components[i].score * (components[i].weight / totalWeight);
        }
        const finalScore = Math.max(0, Math.min(100, Math.round(weightedSum)));
        const classification = classify(finalScore);
        const asOfStr = formatEgxSessionDate(latestSessionTs);

        const result = {
          available: true,
          value: finalScore,
          valueClassification: classification.label,
          timestamp: latestSessionTs,
          formattedDate: asOfStr,
          asOf: asOfStr,
          color: classification.color,
          key: classification.key,
          cached: false,
          delayed: true,
          marketOpen,
          closedDay,
          label: 'EGX F&G',
          validCount: stockCandlesList.length,
          totalCount: stockPresets.length,
          factors: components.map(c => ({
            name: c.name,
            score: c.score,
            weight: Math.round((c.weight / totalWeight) * 100),
            detail: c.detail,
            subComponents: c.subComponents || null
          })),
          error: null
        };

        _egxCachedResult = result;
        _egxCachedAt = nowMs;
        return Object.assign({}, result);
      } catch (err) {
        return makeEgxUnavailableState(err && err.message ? err.message : 'Unavailable');
      } finally {
        _egxInFlightPromise = null;
      }
    })();

    return _egxInFlightPromise;
  }

  function clearEgxCache() {
    _egxCachedResult = null;
    _egxCachedAt = 0;
    _egxInFlightPromise = null;
  }

  function getEgxCache() {
    return _egxCachedResult;
  }

  // =========================================================================
  // Crypto Market Fear & Greed Provider (Top 30 USDT pairs on 1D)
  // =========================================================================

  const BINANCE_TICKER_24HR = 'https://api.binance.com/api/v3/ticker/24hr';
  const BINANCE_KLINES_URL = 'https://api.binance.com/api/v3/klines';
  const CRYPTO_MARKET_TTL_MS = 12 * 60 * 1000; // 12 minutes for 1D data
  const CRYPTO_CONCURRENCY = 4;

  const STABLECOINS = new Set([
    'USDC', 'FDUSD', 'TUSD', 'BUSD', 'DAI', 'USDE', 'PYUSD', 'USDP',
    'EUR', 'AEUR', 'UST', 'USTC', 'SUSD', 'GUSD', 'PAX', 'FRAX', 'LUSD'
  ]);

  let _cryptoMarketCachedResult = null;
  let _cryptoMarketCachedAt = 0;
  let _cryptoMarketInFlight = null;

  function isExcludedCryptoBase(base) {
    if (!base) return true;
    if (STABLECOINS.has(base)) return true;
    if (/(UP|DOWN|BULL|BEAR)$/.test(base)) return true;
    return false;
  }

  function parseBinanceKlines(rows) {
    if (!Array.isArray(rows)) return [];
    return rows.map(r => ({
      time: Math.floor(Number(r[0]) / 1000),
      open: parseFloat(r[1]),
      high: parseFloat(r[2]),
      low: parseFloat(r[3]),
      close: parseFloat(r[4])
    })).filter(b => !isNaN(b.close) && !isNaN(b.high) && !isNaN(b.low));
  }

  function calcATR14Series(bars) {
    const period = 14;
    if (!Array.isArray(bars) || bars.length < period + 1) return [];
    const trs = [];
    for (let i = 1; i < bars.length; i++) {
      const h = bars[i].high;
      const l = bars[i].low;
      const pc = bars[i - 1].close;
      trs.push(Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc)));
    }
    let atr = 0;
    for (let i = 0; i < period; i++) atr += trs[i];
    atr /= period;
    const out = [{ close: bars[period].close, atr }];
    for (let i = period; i < trs.length; i++) {
      atr = (atr * (period - 1) + trs[i]) / period;
      out.push({ close: bars[i + 1].close, atr });
    }
    return out;
  }

  function makeCryptoUnavailableState(msg) {
    function computePriceSentiment(candles, opts = {}) {
    const label = opts.label || 'Index';
    const rangeWeight = typeof opts.rangeWeight === 'number' ? opts.rangeWeight : 0.20;
    const volWeight = typeof opts.volWeight === 'number' ? opts.volWeight : 0.20;
    const closes = candles.map(b => Number(b.close)).filter(v => !isNaN(v));
    if (closes.length < 15) return null;
    const latestClose = closes[closes.length - 1];
    const latestTs = candles[candles.length - 1].time || null;
    const components = [];

    // 1. Momentum (RSI 14) - 30%
    const rsi = calcRSI14(closes);
    let momentumScore = null;
    if (rsi !== null && !isNaN(rsi)) {
      momentumScore = Math.max(0, Math.min(100, Math.round(rsi)));
      components.push({ name: 'Momentum (RSI 14)', weight: 0.30, score: momentumScore, detail: `${momentumScore}` });
    }

    // 2. Trend (EMA 50/200) - 30%
    let trendScore = null;
    if (closes.length >= 50) {
      const ema50 = calcEMA(closes, 50);
      const ema200 = closes.length >= 200 ? calcEMA(closes, 200) : calcEMA(closes, closes.length);
      if (ema50 && ema200) {
        const diffPct = ((ema50 - ema200) / ema200) * 100;
        trendScore = Math.max(0, Math.min(100, Math.round(50 + diffPct * 5)));
        components.push({ name: 'Trend (EMA 50/200)', weight: 0.30, score: trendScore, detail: `${trendScore}` });
      }
    }

    // 3. Range (50D)
    let rangeScore = null;
    const win50 = candles.slice(-50);
    if (win50.length >= 10) {
      let hi = -Infinity, lo = Infinity;
      for (let i = 0; i < win50.length; i++) {
        if (win50[i].high > hi) hi = win50[i].high;
        if (win50[i].low < lo) lo = win50[i].low;
      }
      if (hi > lo) {
        rangeScore = Math.max(0, Math.min(100, Math.round(((latestClose - lo) / (hi - lo)) * 100)));
        components.push({ name: 'Range (50D)', weight: rangeWeight, score: rangeScore, detail: `${rangeScore}` });
      }
    }

    // 4. Volatility (ATR 14) - lower ATR% = calmer/higher score
    let volScore = null;
    const atr = calcATR14(candles);
    if (atr !== null && latestClose > 0) {
      const atrPct = (atr / latestClose) * 100;
      volScore = Math.max(0, Math.min(100, Math.round(100 - atrPct * 15)));
      components.push({ name: 'Volatility (ATR 14)', weight: volWeight, score: volScore, detail: `${volScore}` });
    }

    const totalWeight = components.reduce((acc, c) => acc + c.weight, 0);
    if (totalWeight <= 0 || components.length === 0) return null;

    let weightedSum = 0;
    for (let i = 0; i < components.length; i++) {
      weightedSum += components[i].score * (components[i].weight / totalWeight);
    }
    const finalScore = Math.max(0, Math.min(100, Math.round(weightedSum)));
    const classification = classify(finalScore);
    const asOfStr = formatEgxSessionDate(latestTs);

    return {
      available: true,
      value: finalScore,
      valueClassification: classification.label,
      timestamp: latestTs,
      formattedDate: asOfStr,
      color: classification.color,
      key: classification.key,
      cached: false,
      delayed: !!opts.delayed,
      label,
      metrics: {
        momentum: momentumScore,
        trend: trendScore,
        range: rangeScore,
        volatility: volScore
      },
      factors: components,
      error: null
    };
  }

  async function fetchYahooDailyCandles(yahooSymbol, timeoutMs = DEFAULT_TIMEOUT_MS) {
    if (typeof fetch !== 'function') return [];
    const rawUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?interval=1d&range=1y`;
    const isBrowser = typeof window !== 'undefined' && !window.Capacitor;
    const candidates = isBrowser
      ? [
          rawUrl,
          `https://classiqa-proxy.elgharbawy85.workers.dev/?url=${encodeURIComponent(rawUrl)}`,
          `https://corsproxy.io/?url=${encodeURIComponent(rawUrl)}`
        ]
      : [rawUrl];

    for (const url of candidates) {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
      try {
        const resp = await fetch(url, controller ? { signal: controller.signal } : undefined);
        if (!resp || !resp.ok) continue;
        const json = await resp.json();
        const result = json && json.chart && Array.isArray(json.chart.result) ? json.chart.result[0] : null;
        if (!result || !Array.isArray(result.timestamp)) continue;
        const quote = result.indicators && result.indicators.quote && result.indicators.quote[0] ? result.indicators.quote[0] : {};
        const closes = Array.isArray(quote.close) ? quote.close : [];
        const highs = Array.isArray(quote.high) ? quote.high : [];
        const lows = Array.isArray(quote.low) ? quote.low : [];
        const opens = Array.isArray(quote.open) ? quote.open : [];
        const candles = [];
        for (let i = 0; i < result.timestamp.length; i++) {
          const c = closes[i];
          const h = highs[i];
          const l = lows[i];
          const o = opens[i];
          if (c == null || h == null || l == null || isNaN(c) || isNaN(h) || isNaN(l)) continue;
          candles.push({ time: result.timestamp[i], open: o != null ? o : c, high: h, low: l, close: c });
        }
        if (candles.length > 0) return candles;
      } catch (_) {
        // Try next candidate
      } finally {
        if (timer) clearTimeout(timer);
      }
    }
    return [];
  }

  let _goldCachedResult = null;
  let _goldCachedAt = 0;
  let _goldInFlight = null;

  async function getGoldSentimentData(options = {}) {
    const force = !!options.force;
    const nowMs = options.now ? new Date(options.now).getTime() : Date.now();
    const ttl = typeof options.ttlMs === 'number' ? options.ttlMs : EGX_DEFAULT_TTL_MS;

    if (!force && _goldCachedResult && _goldCachedResult.available && (nowMs - _goldCachedAt < ttl)) {
      return Object.assign({}, _goldCachedResult, { cached: true });
    }
    if (_goldInFlight && !force) return _goldInFlight;

    _goldInFlight = (async () => {
      try {
        const provider = options.egxProvider || options.provider || (typeof window !== 'undefined' ? window.cqEgxProvider : null);
        let candles = [];
        if (provider && typeof provider.fetchCandles === 'function') {
          try {
            const symbol = options.symbol || 'METALS:XAUUSD';
            const res = await provider.fetchCandles(symbol, '1d');
            candles = res && Array.isArray(res.candles) ? res.candles : [];
          } catch (_) {
            candles = [];
          }
        }
        if (candles.length < 15 && !options.egxProvider && !options.provider) {
          candles = await fetchYahooDailyCandles('GC=F');
          if (candles.length < 15) candles = await fetchYahooDailyCandles('XAUUSD=X');
        }
        const result = computePriceSentiment(candles, { label: 'Gold (XAU)', rangeWeight: 0.20, volWeight: 0.20, delayed: false });
        if (!result) {
          return Object.assign(makeEgxUnavailableState('Insufficient Gold data'), { label: 'Gold (XAU)', metrics: null });
        }
        _goldCachedResult = result;
        _goldCachedAt = nowMs;
        return Object.assign({}, result);
      } catch (err) {
        return Object.assign(makeEgxUnavailableState(err && err.message ? err.message : 'Unavailable'), { label: 'Gold (XAU)', metrics: null });
      } finally {
        _goldInFlight = null;
      }
    })();
    return _goldInFlight;
  }

  let _dxyCachedResult = null;
  let _dxyCachedAt = 0;
  let _dxyInFlight = null;

  async function getDXYSentimentData(options = {}) {
    const force = !!options.force;
    const nowMs = options.now ? new Date(options.now).getTime() : Date.now();
    const ttl = typeof options.ttlMs === 'number' ? options.ttlMs : EGX_DEFAULT_TTL_MS;

    if (!force && _dxyCachedResult && _dxyCachedResult.available && (nowMs - _dxyCachedAt < ttl)) {
      return Object.assign({}, _dxyCachedResult, { cached: true });
    }
    if (_dxyInFlight && !force) return _dxyInFlight;

    _dxyInFlight = (async () => {
      try {
        const provider = options.egxProvider || options.provider || (typeof window !== 'undefined' ? window.cqEgxProvider : null);
        let candles = [];
        if (provider && typeof provider.fetchCandles === 'function') {
          try {
            const symbol = options.symbol || 'DXY';
            const res = await provider.fetchCandles(symbol, '1d');
            candles = res && Array.isArray(res.candles) ? res.candles : [];
          } catch (_) {
            candles = [];
          }
        }
        if (candles.length < 15 && !options.egxProvider && !options.provider) {
          candles = await fetchYahooDailyCandles('DX-Y.NYB');
        }
        const result = computePriceSentiment(candles, { label: 'DXY (USD)', rangeWeight: 0.20, volWeight: 0.20, delayed: false });
        if (!result) {
          return Object.assign(makeEgxUnavailableState('Insufficient DXY data'), { label: 'DXY (USD)', metrics: null });
        }
        _dxyCachedResult = result;
        _dxyCachedAt = nowMs;
        return Object.assign({}, result);
      } catch (err) {
        return Object.assign(makeEgxUnavailableState(err && err.message ? err.message : 'Unavailable'), { label: 'DXY (USD)', metrics: null });
      } finally {
        _dxyInFlight = null;
      }
    })();
    return _dxyInFlight;
  }

  return {
      available: false,
      value: null,
      valueClassification: 'N/A',
      timestamp: null,
      formattedDate: 'N/A',
      color: '#8AA5BA',
      key: 'na',
      cached: false,
      label: 'Crypto Market F&G',
      factors: [],
      summaryLine: '',
      error: msg || 'Unavailable'
    };
  }

  async function getCryptoMarketIndex(options = {}) {
    const force = !!options.force;
    const nowMs = options.now ? new Date(options.now).getTime() : Date.now();
    const ttl = typeof options.ttlMs === 'number' ? options.ttlMs : CRYPTO_MARKET_TTL_MS;

    if (!force && _cryptoMarketCachedResult && _cryptoMarketCachedResult.available && (nowMs - _cryptoMarketCachedAt < ttl)) {
      return Object.assign({}, _cryptoMarketCachedResult, { cached: true });
    }

    if (_cryptoMarketInFlight && !force) {
      return _cryptoMarketInFlight;
    }

    _cryptoMarketInFlight = (async () => {
      try {
        const fetchTickers = options.fetchTickers || (async () => {
          const res = await fetch(BINANCE_TICKER_24HR);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        });

        const fetchKlines = options.fetchKlines || (async (sym) => {
          const url = `${BINANCE_KLINES_URL}?symbol=${encodeURIComponent(sym)}&interval=1d&limit=120`;
          const res = await fetch(url);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const rows = await res.json();
          return parseBinanceKlines(rows);
        });

        const tickersRaw = await fetchTickers();
        if (!Array.isArray(tickersRaw) || tickersRaw.length === 0) {
          return makeCryptoUnavailableState('Unavailable');
        }

        const usdtTickers = tickersRaw
          .filter(t => t && typeof t.symbol === 'string' && t.symbol.endsWith('USDT'))
          .filter(t => !isExcludedCryptoBase(t.symbol.slice(0, -4)))
          .sort((a, b) => (parseFloat(b.quoteVolume) || 0) - (parseFloat(a.quoteVolume) || 0))
          .slice(0, 30);

        if (usdtTickers.length === 0) {
          return makeCryptoUnavailableState('Unavailable');
        }

        const universeSymbols = usdtTickers.map(t => t.symbol);
        const needBtc = !universeSymbols.includes('BTCUSDT');
        const klineTargets = needBtc ? ['BTCUSDT', ...universeSymbols] : universeSymbols.slice();

        const concurrency = typeof options.concurrency === 'number' ? Math.max(1, Math.min(5, options.concurrency)) : CRYPTO_CONCURRENCY;
        const klineResults = await runBatchPool(klineTargets, concurrency, async (sym) => {
          const bars = await fetchKlines(sym);
          return Array.isArray(bars) && bars.length > 0 ? { sym, bars } : null;
        });

        const klineMap = new Map();
        for (let i = 0; i < klineResults.length; i++) {
          if (klineResults[i]) klineMap.set(klineResults[i].sym, klineResults[i].bars);
        }

        const components = [];
        let summaryParts = [];

        // 1. Breadth (50%): Above-trend (50%), Advance/Decline (15%), New highs vs lows (35%)
        const breadthSubs = [];

        // 1a. Above-trend (50%)
        let emaValid = 0;
        let emaAbove = 0;
        for (let i = 0; i < universeSymbols.length; i++) {
          const bars = klineMap.get(universeSymbols[i]);
          if (!bars || bars.length < 50) continue;
          const closes = bars.map(b => b.close);
          const ema50 = calcEMA(closes, 50);
          if (ema50 === null || isNaN(ema50)) continue;
          emaValid++;
          if (closes[closes.length - 1] > ema50) emaAbove++;
        }
        if (emaValid > 0) {
          breadthSubs.push({ name: 'Above-trend', weight: 0.50, score: Math.round((emaAbove / emaValid) * 100) });
          summaryParts.push(`${emaAbove}/${emaValid} above EMA50`);
        }

        // 1b. Advance/Decline (15%) from bulk 24h ticker
        let adValid = 0;
        let adUp = 0;
        for (let i = 0; i < usdtTickers.length; i++) {
          const pct = parseFloat(usdtTickers[i].priceChangePercent);
          if (isNaN(pct)) continue;
          adValid++;
          if (pct > 0) adUp++;
        }
        if (adValid > 0) {
          breadthSubs.push({ name: 'Advance/Decline', weight: 0.15, score: Math.round((adUp / adValid) * 100) });
          summaryParts.push(`${adUp}/${adValid} advancing`);
        }

        // 1c. New highs vs lows (35%)
        let hlValid = 0;
        let newHighs = 0;
        let newLows = 0;
        for (let i = 0; i < universeSymbols.length; i++) {
          const bars = klineMap.get(universeSymbols[i]);
          if (!bars || bars.length < 2) continue;
          const win = bars.slice(-30);
          const latest = win[win.length - 1];
          let maxH = -Infinity;
          let minL = Infinity;
          for (let j = 0; j < win.length; j++) {
            if (win[j].high > maxH) maxH = win[j].high;
            if (win[j].low < minL) minL = win[j].low;
          }
          hlValid++;
          const isHigh = latest.high >= maxH;
          const isLow = latest.low <= minL;
          if (isHigh && !isLow) newHighs++;
          else if (isLow && !isHigh) newLows++;
        }
        if (hlValid > 0) {
          const totalHL = newHighs + newLows;
          const hlScore = totalHL === 0 ? 50 : Math.round((newHighs / totalHL) * 100);
          breadthSubs.push({ name: 'New highs/lows', weight: 0.35, score: hlScore });
        }

        const breadthTotalW = breadthSubs.reduce((a, b) => a + b.weight, 0);
        if (breadthTotalW > 0) {
          const breadthScore = Math.round(breadthSubs.reduce((a, b) => a + b.score * (b.weight / breadthTotalW), 0));
          components.push({
            name: 'Market Breadth',
            weight: 0.50,
            score: Math.max(0, Math.min(100, breadthScore)),
            detail: summaryParts.join(' · '),
            subComponents: breadthSubs.map(s => ({
              name: s.name,
              score: s.score,
              weight: Math.round((s.weight / breadthTotalW) * 100)
            }))
          });
        }

        // 2. BTC Volatility (25%): ATR(14)/close vs its own 100-day average
        const btcBars = klineMap.get('BTCUSDT');
        if (btcBars && btcBars.length >= 20) {
          const atrSeries = calcATR14Series(btcBars);
          if (atrSeries.length > 0) {
            const ratios = atrSeries.map(x => x.atr / x.close).filter(v => !isNaN(v) && isFinite(v));
            const win100 = ratios.slice(-100);
            const avg100 = win100.reduce((a, b) => a + b, 0) / win100.length;
            const currRatio = ratios[ratios.length - 1];
            if (avg100 > 0) {
              const volRatio = currRatio / avg100;
              let volScore = Math.max(0, Math.min(100, Math.round(100 - (volRatio - 0.5) * 100)));
              if (volRatio > 1.0 && btcBars.length >= 8) {
                const cNow = btcBars[btcBars.length - 1].close;
                const c7 = btcBars[btcBars.length - 8].close;
                if (c7 > 0 && cNow < c7) {
                  const drop = (c7 - cNow) / c7;
                  volScore = Math.max(0, Math.min(100, Math.round(volScore - Math.min(20, drop * 100))));
                }
              }
              components.push({
                name: 'BTC Volatility',
                weight: 0.25,
                score: volScore,
                detail: `ATR/Close ${volRatio.toFixed(2)}x avg`
              });
            }
          }
        }

        // 3. Alts vs BTC (25%): avg 30D performance of universe (excl BTC) relative to BTC, +/-20% -> 0..100
        if (btcBars && btcBars.length >= 31) {
          const btcNow = btcBars[btcBars.length - 1].close;
          const btc30 = btcBars[btcBars.length - 31].close;
          if (btc30 > 0) {
            const btcRet30d = (btcNow - btc30) / btc30;
            const altRets = [];
            for (let i = 0; i < universeSymbols.length; i++) {
              const sym = universeSymbols[i];
              if (sym === 'BTCUSDT') continue;
              const bars = klineMap.get(sym);
              if (!bars || bars.length < 31) continue;
              const cNow = bars[bars.length - 1].close;
              const c30 = bars[bars.length - 31].close;
              if (c30 > 0) altRets.push((cNow - c30) / c30);
            }
            if (altRets.length > 0) {
              const avgAlt30d = altRets.reduce((a, b) => a + b, 0) / altRets.length;
              const relPerf = avgAlt30d - btcRet30d;
              const clamped = Math.max(-0.20, Math.min(0.20, relPerf));
              const altScore = Math.max(0, Math.min(100, Math.round(((clamped + 0.20) / 0.40) * 100)));
              const relPct = (relPerf * 100).toFixed(1);
              components.push({
                name: 'Alts vs BTC (30D)',
                weight: 0.25,
                score: altScore,
                detail: `${relPerf >= 0 ? '+' : ''}${relPct}% vs BTC`
              });
            }
          }
        }

        const totalWeight = components.reduce((acc, c) => acc + c.weight, 0);
        if (totalWeight <= 0 || components.length === 0) {
          return makeCryptoUnavailableState('Unavailable');
        }

        let weightedSum = 0;
        for (let i = 0; i < components.length; i++) {
          weightedSum += components[i].score * (components[i].weight / totalWeight);
        }
        const finalScore = Math.max(0, Math.min(100, Math.round(weightedSum)));
        const classification = classify(finalScore);
        const nowSec = Math.floor(nowMs / 1000);

        const result = {
          available: true,
          value: finalScore,
          valueClassification: classification.label,
          timestamp: nowSec,
          formattedDate: formatDateUTC(nowSec),
          color: classification.color,
          key: classification.key,
          cached: false,
          label: 'Crypto Market F&G',
          summaryLine: summaryParts.join(' · '),
          note: 'Estimated from price data; differs from the global index (no social/survey inputs).',
          factors: components.map(c => ({
            name: c.name,
            score: c.score,
            weight: Math.round((c.weight / totalWeight) * 100),
            detail: c.detail,
            subComponents: c.subComponents || null
          })),
          error: null
        };

        _cryptoMarketCachedResult = result;
        _cryptoMarketCachedAt = nowMs;
        return Object.assign({}, result);
      } catch (err) {
        return makeCryptoUnavailableState(err && err.message ? err.message : 'Unavailable');
      } finally {
        _cryptoMarketInFlight = null;
      }
    })();

    return _cryptoMarketInFlight;
  }

  function clearCryptoMarketCache() {
    _cryptoMarketCachedResult = null;
    _cryptoMarketCachedAt = 0;
    _cryptoMarketInFlight = null;
  }

  function getCryptoMarketCache() {
    return _cryptoMarketCachedResult;
  }

  function calcATR14(candles) {
    const period = 14;
    if (!Array.isArray(candles) || candles.length < period + 1) return null;
    const tr = [];
    for (let i = 1; i < candles.length; i++) {
      const h = Number(candles[i].high);
      const l = Number(candles[i].low);
      const pc = Number(candles[i - 1].close);
      if (isNaN(h) || isNaN(l) || isNaN(pc)) continue;
      tr.push(Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc)));
    }
    if (tr.length < period) return null;
    let atr = 0;
    for (let i = 0; i < period; i++) atr += tr[i];
    atr /= period;
    for (let i = period; i < tr.length; i++) {
      atr = (atr * (period - 1) + tr[i]) / period;
    }
    return atr;
  }

  let _egx30CachedResult = null;
  let _egx30CachedAt = 0;
  let _egx30InFlight = null;

  async function getEGX30IndexData(options = {}) {
    const force = !!options.force;
    const nowDate = options.now ? new Date(options.now) : new Date();
    const nowMs = nowDate.getTime();
    const closedDay = isEgxClosedDay(nowDate);
    const ttl = typeof options.ttlMs === 'number' ? options.ttlMs : EGX_DEFAULT_TTL_MS;

    if (!force && _egx30CachedResult && _egx30CachedResult.available) {
      if (closedDay || (nowMs - _egx30CachedAt < ttl)) {
        return Object.assign({}, _egx30CachedResult, { cached: true });
      }
    }

    if (_egx30InFlight && !force) {
      return _egx30InFlight;
    }

    _egx30InFlight = (async () => {
      try {
        const egxProvider = options.egxProvider || (typeof window !== 'undefined' ? window.cqEgxProvider : null);
        if (!egxProvider || typeof egxProvider.fetchCandles !== 'function') {
          return Object.assign(makeEgxUnavailableState('Unavailable'), { label: 'EGX30 Index', metrics: null });
        }

        const res = await egxProvider.fetchCandles('EGX:EGX30', '1d');
        const candles = res && Array.isArray(res.candles) ? res.candles : [];
        if (candles.length < 15) {
          return Object.assign(makeEgxUnavailableState('Insufficient EGX30 data'), { label: 'EGX30 Index', metrics: null });
        }

        const closes = candles.map(b => Number(b.close)).filter(v => !isNaN(v));
        const latestClose = closes[closes.length - 1];
        const latestTs = candles[candles.length - 1].time || null;
        const components = [];

        // 1. Momentum (RSI 14)
        const rsi = calcRSI14(closes);
        let momentumScore = null;
        if (rsi !== null && !isNaN(rsi)) {
          momentumScore = Math.max(0, Math.min(100, Math.round(rsi)));
          components.push({ name: 'Momentum (RSI 14)', weight: 0.30, score: momentumScore, detail: `${momentumScore}` });
        }

        // 2. Trend (EMA 50/200)
        let trendScore = null;
        if (closes.length >= 50) {
          const ema50 = calcEMA(closes, 50);
          const ema200 = closes.length >= 200 ? calcEMA(closes, 200) : calcEMA(closes, closes.length);
          if (ema50 && ema200) {
            const diffPct = ((ema50 - ema200) / ema200) * 100;
            trendScore = Math.max(0, Math.min(100, Math.round(50 + diffPct * 5)));
            components.push({ name: 'Trend (EMA 50/200)', weight: 0.30, score: trendScore, detail: `${trendScore}` });
          }
        }

        // 3. Range (50D)
        let rangeScore = null;
        const win50 = candles.slice(-50);
        if (win50.length >= 10) {
          let hi = -Infinity, lo = Infinity;
          for (let i = 0; i < win50.length; i++) {
            if (win50[i].high > hi) hi = win50[i].high;
            if (win50[i].low < lo) lo = win50[i].low;
          }
          if (hi > lo) {
            rangeScore = Math.max(0, Math.min(100, Math.round(((latestClose - lo) / (hi - lo)) * 100)));
            components.push({ name: 'Range (50D)', weight: 0.25, score: rangeScore, detail: `${rangeScore}` });
          }
        }

        // 4. Volatility (ATR 14) - lower ATR% = calmer/higher score
        let volScore = null;
        const atr = calcATR14(candles);
        if (atr !== null && latestClose > 0) {
          const atrPct = (atr / latestClose) * 100;
          volScore = Math.max(0, Math.min(100, Math.round(100 - atrPct * 15)));
          components.push({ name: 'Volatility (ATR 14)', weight: 0.15, score: volScore, detail: `${volScore}` });
        }

        const totalWeight = components.reduce((acc, c) => acc + c.weight, 0);
        if (totalWeight <= 0 || components.length === 0) {
          return Object.assign(makeEgxUnavailableState('Unavailable'), { label: 'EGX30 Index', metrics: null });
        }

        let weightedSum = 0;
        for (let i = 0; i < components.length; i++) {
          weightedSum += components[i].score * (components[i].weight / totalWeight);
        }
        const finalScore = Math.max(0, Math.min(100, Math.round(weightedSum)));
        const classification = classify(finalScore);
        const asOfStr = formatEgxSessionDate(latestTs);

        const result = {
          available: true,
          value: finalScore,
          valueClassification: classification.label,
          timestamp: latestTs,
          formattedDate: asOfStr,
          color: classification.color,
          key: classification.key,
          cached: false,
          delayed: true,
          label: 'EGX30 Index',
          metrics: {
            momentum: momentumScore,
            trend: trendScore,
            range: rangeScore,
            volatility: volScore
          },
          factors: components,
          error: null
        };

        _egx30CachedResult = result;
        _egx30CachedAt = nowMs;
        return Object.assign({}, result);
      } catch (err) {
        return Object.assign(makeEgxUnavailableState(err && err.message ? err.message : 'Unavailable'), { label: 'EGX30 Index', metrics: null });
      } finally {
        _egx30InFlight = null;
      }
    })();

    return _egx30InFlight;
  }

  async function getEGXBreadthData(options = {}) {
    const res = await getEgxIndex(options);
    if (!res || !res.available) {
      return Object.assign(makeEgxUnavailableState(res && res.error ? res.error : 'Unavailable'), {
        label: 'EGX Breadth',
        metrics: null
      });
    }
    const factors = Array.isArray(res.factors) ? res.factors : [];
    const emaFactor = factors.find(f => f.name === 'Above EMA(50)');
    const adFactor = factors.find(f => f.name === 'Advance / Decline');
    const hlFactor = factors.find(f => f.name === '30D Highs vs Lows');

    return Object.assign({}, res, {
      label: 'EGX Breadth',
      metrics: {
        aboveEma50: emaFactor ? emaFactor.detail.replace(' above EMA50', '') : '—',
        advancing: adFactor ? adFactor.detail.replace(' advancing', '') : '—',
        highs30d: hlFactor ? `${hlFactor.score}/100` : '—'
      }
    });
  }

  async function getAlternativeMeBTCData(options = {}) {
    const res = await getIndex(options);
    const available = !!(res && res.value !== null && !res.error);
    function computePriceSentiment(candles, opts = {}) {
    const label = opts.label || 'Index';
    const rangeWeight = typeof opts.rangeWeight === 'number' ? opts.rangeWeight : 0.20;
    const volWeight = typeof opts.volWeight === 'number' ? opts.volWeight : 0.20;
    const closes = candles.map(b => Number(b.close)).filter(v => !isNaN(v));
    if (closes.length < 15) return null;
    const latestClose = closes[closes.length - 1];
    const latestTs = candles[candles.length - 1].time || null;
    const components = [];

    // 1. Momentum (RSI 14) - 30%
    const rsi = calcRSI14(closes);
    let momentumScore = null;
    if (rsi !== null && !isNaN(rsi)) {
      momentumScore = Math.max(0, Math.min(100, Math.round(rsi)));
      components.push({ name: 'Momentum (RSI 14)', weight: 0.30, score: momentumScore, detail: `${momentumScore}` });
    }

    // 2. Trend (EMA 50/200) - 30%
    let trendScore = null;
    if (closes.length >= 50) {
      const ema50 = calcEMA(closes, 50);
      const ema200 = closes.length >= 200 ? calcEMA(closes, 200) : calcEMA(closes, closes.length);
      if (ema50 && ema200) {
        const diffPct = ((ema50 - ema200) / ema200) * 100;
        trendScore = Math.max(0, Math.min(100, Math.round(50 + diffPct * 5)));
        components.push({ name: 'Trend (EMA 50/200)', weight: 0.30, score: trendScore, detail: `${trendScore}` });
      }
    }

    // 3. Range (50D)
    let rangeScore = null;
    const win50 = candles.slice(-50);
    if (win50.length >= 10) {
      let hi = -Infinity, lo = Infinity;
      for (let i = 0; i < win50.length; i++) {
        if (win50[i].high > hi) hi = win50[i].high;
        if (win50[i].low < lo) lo = win50[i].low;
      }
      if (hi > lo) {
        rangeScore = Math.max(0, Math.min(100, Math.round(((latestClose - lo) / (hi - lo)) * 100)));
        components.push({ name: 'Range (50D)', weight: rangeWeight, score: rangeScore, detail: `${rangeScore}` });
      }
    }

    // 4. Volatility (ATR 14) - lower ATR% = calmer/higher score
    let volScore = null;
    const atr = calcATR14(candles);
    if (atr !== null && latestClose > 0) {
      const atrPct = (atr / latestClose) * 100;
      volScore = Math.max(0, Math.min(100, Math.round(100 - atrPct * 15)));
      components.push({ name: 'Volatility (ATR 14)', weight: volWeight, score: volScore, detail: `${volScore}` });
    }

    const totalWeight = components.reduce((acc, c) => acc + c.weight, 0);
    if (totalWeight <= 0 || components.length === 0) return null;

    let weightedSum = 0;
    for (let i = 0; i < components.length; i++) {
      weightedSum += components[i].score * (components[i].weight / totalWeight);
    }
    const finalScore = Math.max(0, Math.min(100, Math.round(weightedSum)));
    const classification = classify(finalScore);
    const asOfStr = formatEgxSessionDate(latestTs);

    return {
      available: true,
      value: finalScore,
      valueClassification: classification.label,
      timestamp: latestTs,
      formattedDate: asOfStr,
      color: classification.color,
      key: classification.key,
      cached: false,
      delayed: !!opts.delayed,
      label,
      metrics: {
        momentum: momentumScore,
        trend: trendScore,
        range: rangeScore,
        volatility: volScore
      },
      factors: components,
      error: null
    };
  }

  async function fetchYahooDailyCandles(yahooSymbol, timeoutMs = DEFAULT_TIMEOUT_MS) {
    if (typeof fetch !== 'function') return [];
    const rawUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?interval=1d&range=1y`;
    const isBrowser = typeof window !== 'undefined' && !window.Capacitor;
    const candidates = isBrowser
      ? [
          rawUrl,
          `https://classiqa-proxy.elgharbawy85.workers.dev/?url=${encodeURIComponent(rawUrl)}`,
          `https://corsproxy.io/?url=${encodeURIComponent(rawUrl)}`
        ]
      : [rawUrl];

    for (const url of candidates) {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
      try {
        const resp = await fetch(url, controller ? { signal: controller.signal } : undefined);
        if (!resp || !resp.ok) continue;
        const json = await resp.json();
        const result = json && json.chart && Array.isArray(json.chart.result) ? json.chart.result[0] : null;
        if (!result || !Array.isArray(result.timestamp)) continue;
        const quote = result.indicators && result.indicators.quote && result.indicators.quote[0] ? result.indicators.quote[0] : {};
        const closes = Array.isArray(quote.close) ? quote.close : [];
        const highs = Array.isArray(quote.high) ? quote.high : [];
        const lows = Array.isArray(quote.low) ? quote.low : [];
        const opens = Array.isArray(quote.open) ? quote.open : [];
        const candles = [];
        for (let i = 0; i < result.timestamp.length; i++) {
          const c = closes[i];
          const h = highs[i];
          const l = lows[i];
          const o = opens[i];
          if (c == null || h == null || l == null || isNaN(c) || isNaN(h) || isNaN(l)) continue;
          candles.push({ time: result.timestamp[i], open: o != null ? o : c, high: h, low: l, close: c });
        }
        if (candles.length > 0) return candles;
      } catch (_) {
        // Try next candidate
      } finally {
        if (timer) clearTimeout(timer);
      }
    }
    return [];
  }

  let _goldCachedResult = null;
  let _goldCachedAt = 0;
  let _goldInFlight = null;

  async function getGoldSentimentData(options = {}) {
    const force = !!options.force;
    const nowMs = options.now ? new Date(options.now).getTime() : Date.now();
    const ttl = typeof options.ttlMs === 'number' ? options.ttlMs : EGX_DEFAULT_TTL_MS;

    if (!force && _goldCachedResult && _goldCachedResult.available && (nowMs - _goldCachedAt < ttl)) {
      return Object.assign({}, _goldCachedResult, { cached: true });
    }
    if (_goldInFlight && !force) return _goldInFlight;

    _goldInFlight = (async () => {
      try {
        const provider = options.egxProvider || options.provider || (typeof window !== 'undefined' ? window.cqEgxProvider : null);
        let candles = [];
        if (provider && typeof provider.fetchCandles === 'function') {
          try {
            const symbol = options.symbol || 'METALS:XAUUSD';
            const res = await provider.fetchCandles(symbol, '1d');
            candles = res && Array.isArray(res.candles) ? res.candles : [];
          } catch (_) {
            candles = [];
          }
        }
        if (candles.length < 15 && !options.egxProvider && !options.provider) {
          candles = await fetchYahooDailyCandles('GC=F');
          if (candles.length < 15) candles = await fetchYahooDailyCandles('XAUUSD=X');
        }
        const result = computePriceSentiment(candles, { label: 'Gold (XAU)', rangeWeight: 0.20, volWeight: 0.20, delayed: false });
        if (!result) {
          return Object.assign(makeEgxUnavailableState('Insufficient Gold data'), { label: 'Gold (XAU)', metrics: null });
        }
        _goldCachedResult = result;
        _goldCachedAt = nowMs;
        return Object.assign({}, result);
      } catch (err) {
        return Object.assign(makeEgxUnavailableState(err && err.message ? err.message : 'Unavailable'), { label: 'Gold (XAU)', metrics: null });
      } finally {
        _goldInFlight = null;
      }
    })();
    return _goldInFlight;
  }

  let _dxyCachedResult = null;
  let _dxyCachedAt = 0;
  let _dxyInFlight = null;

  async function getDXYSentimentData(options = {}) {
    const force = !!options.force;
    const nowMs = options.now ? new Date(options.now).getTime() : Date.now();
    const ttl = typeof options.ttlMs === 'number' ? options.ttlMs : EGX_DEFAULT_TTL_MS;

    if (!force && _dxyCachedResult && _dxyCachedResult.available && (nowMs - _dxyCachedAt < ttl)) {
      return Object.assign({}, _dxyCachedResult, { cached: true });
    }
    if (_dxyInFlight && !force) return _dxyInFlight;

    _dxyInFlight = (async () => {
      try {
        const provider = options.egxProvider || options.provider || (typeof window !== 'undefined' ? window.cqEgxProvider : null);
        let candles = [];
        if (provider && typeof provider.fetchCandles === 'function') {
          try {
            const symbol = options.symbol || 'DXY';
            const res = await provider.fetchCandles(symbol, '1d');
            candles = res && Array.isArray(res.candles) ? res.candles : [];
          } catch (_) {
            candles = [];
          }
        }
        if (candles.length < 15 && !options.egxProvider && !options.provider) {
          candles = await fetchYahooDailyCandles('DX-Y.NYB');
        }
        const result = computePriceSentiment(candles, { label: 'DXY (USD)', rangeWeight: 0.20, volWeight: 0.20, delayed: false });
        if (!result) {
          return Object.assign(makeEgxUnavailableState('Insufficient DXY data'), { label: 'DXY (USD)', metrics: null });
        }
        _dxyCachedResult = result;
        _dxyCachedAt = nowMs;
        return Object.assign({}, result);
      } catch (err) {
        return Object.assign(makeEgxUnavailableState(err && err.message ? err.message : 'Unavailable'), { label: 'DXY (USD)', metrics: null });
      } finally {
        _dxyInFlight = null;
      }
    })();
    return _dxyInFlight;
  }

  return {
      available,
      value: available ? res.value : null,
      valueClassification: available ? res.valueClassification : 'N/A',
      timestamp: res ? res.timestamp : null,
      formattedDate: res ? res.formattedDate : 'N/A',
      color: res ? res.color : '#8AA5BA',
      key: res ? res.key : 'na',
      cached: !!(res && res.cached),
      label: 'BTC Global',
      source: 'Alt.me',
      error: res ? res.error : 'Unavailable'
    };
  }

  function computePriceSentiment(candles, opts = {}) {
    const label = opts.label || 'Index';
    const rangeWeight = typeof opts.rangeWeight === 'number' ? opts.rangeWeight : 0.20;
    const volWeight = typeof opts.volWeight === 'number' ? opts.volWeight : 0.20;
    const closes = candles.map(b => Number(b.close)).filter(v => !isNaN(v));
    if (closes.length < 15) return null;
    const latestClose = closes[closes.length - 1];
    const latestTs = candles[candles.length - 1].time || null;
    const components = [];

    // 1. Momentum (RSI 14) - 30%
    const rsi = calcRSI14(closes);
    let momentumScore = null;
    if (rsi !== null && !isNaN(rsi)) {
      momentumScore = Math.max(0, Math.min(100, Math.round(rsi)));
      components.push({ name: 'Momentum (RSI 14)', weight: 0.30, score: momentumScore, detail: `${momentumScore}` });
    }

    // 2. Trend (EMA 50/200) - 30%
    let trendScore = null;
    if (closes.length >= 50) {
      const ema50 = calcEMA(closes, 50);
      const ema200 = closes.length >= 200 ? calcEMA(closes, 200) : calcEMA(closes, closes.length);
      if (ema50 && ema200) {
        const diffPct = ((ema50 - ema200) / ema200) * 100;
        trendScore = Math.max(0, Math.min(100, Math.round(50 + diffPct * 5)));
        components.push({ name: 'Trend (EMA 50/200)', weight: 0.30, score: trendScore, detail: `${trendScore}` });
      }
    }

    // 3. Range (50D)
    let rangeScore = null;
    const win50 = candles.slice(-50);
    if (win50.length >= 10) {
      let hi = -Infinity, lo = Infinity;
      for (let i = 0; i < win50.length; i++) {
        if (win50[i].high > hi) hi = win50[i].high;
        if (win50[i].low < lo) lo = win50[i].low;
      }
      if (hi > lo) {
        rangeScore = Math.max(0, Math.min(100, Math.round(((latestClose - lo) / (hi - lo)) * 100)));
        components.push({ name: 'Range (50D)', weight: rangeWeight, score: rangeScore, detail: `${rangeScore}` });
      }
    }

    // 4. Volatility (ATR 14) - lower ATR% = calmer/higher score
    let volScore = null;
    const atr = calcATR14(candles);
    if (atr !== null && latestClose > 0) {
      const atrPct = (atr / latestClose) * 100;
      volScore = Math.max(0, Math.min(100, Math.round(100 - atrPct * 15)));
      components.push({ name: 'Volatility (ATR 14)', weight: volWeight, score: volScore, detail: `${volScore}` });
    }

    const totalWeight = components.reduce((acc, c) => acc + c.weight, 0);
    if (totalWeight <= 0 || components.length === 0) return null;

    let weightedSum = 0;
    for (let i = 0; i < components.length; i++) {
      weightedSum += components[i].score * (components[i].weight / totalWeight);
    }
    const finalScore = Math.max(0, Math.min(100, Math.round(weightedSum)));
    const classification = classify(finalScore);
    const asOfStr = formatEgxSessionDate(latestTs);

    return {
      available: true,
      value: finalScore,
      valueClassification: classification.label,
      timestamp: latestTs,
      formattedDate: asOfStr,
      color: classification.color,
      key: classification.key,
      cached: false,
      delayed: !!opts.delayed,
      label,
      metrics: {
        momentum: momentumScore,
        trend: trendScore,
        range: rangeScore,
        volatility: volScore
      },
      factors: components,
      error: null
    };
  }

  async function fetchYahooDailyCandles(yahooSymbol, timeoutMs = DEFAULT_TIMEOUT_MS) {
    if (typeof fetch !== 'function') return [];
    const rawUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?interval=1d&range=1y`;
    const isBrowser = typeof window !== 'undefined' && !window.Capacitor;
    const candidates = isBrowser
      ? [
          rawUrl,
          `https://classiqa-proxy.elgharbawy85.workers.dev/?url=${encodeURIComponent(rawUrl)}`,
          `https://corsproxy.io/?url=${encodeURIComponent(rawUrl)}`
        ]
      : [rawUrl];

    for (const url of candidates) {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
      try {
        const resp = await fetch(url, controller ? { signal: controller.signal } : undefined);
        if (!resp || !resp.ok) continue;
        const json = await resp.json();
        const result = json && json.chart && Array.isArray(json.chart.result) ? json.chart.result[0] : null;
        if (!result || !Array.isArray(result.timestamp)) continue;
        const quote = result.indicators && result.indicators.quote && result.indicators.quote[0] ? result.indicators.quote[0] : {};
        const closes = Array.isArray(quote.close) ? quote.close : [];
        const highs = Array.isArray(quote.high) ? quote.high : [];
        const lows = Array.isArray(quote.low) ? quote.low : [];
        const opens = Array.isArray(quote.open) ? quote.open : [];
        const candles = [];
        for (let i = 0; i < result.timestamp.length; i++) {
          const c = closes[i];
          const h = highs[i];
          const l = lows[i];
          const o = opens[i];
          if (c == null || h == null || l == null || isNaN(c) || isNaN(h) || isNaN(l)) continue;
          candles.push({ time: result.timestamp[i], open: o != null ? o : c, high: h, low: l, close: c });
        }
        if (candles.length > 0) return candles;
      } catch (_) {
        // Try next candidate
      } finally {
        if (timer) clearTimeout(timer);
      }
    }
    return [];
  }

  let _goldCachedResult = null;
  let _goldCachedAt = 0;
  let _goldInFlight = null;

  async function getGoldSentimentData(options = {}) {
    const force = !!options.force;
    const nowMs = options.now ? new Date(options.now).getTime() : Date.now();
    const ttl = typeof options.ttlMs === 'number' ? options.ttlMs : EGX_DEFAULT_TTL_MS;

    if (!force && _goldCachedResult && _goldCachedResult.available && (nowMs - _goldCachedAt < ttl)) {
      return Object.assign({}, _goldCachedResult, { cached: true });
    }
    if (_goldInFlight && !force) return _goldInFlight;

    _goldInFlight = (async () => {
      try {
        const provider = options.egxProvider || options.provider || (typeof window !== 'undefined' ? window.cqEgxProvider : null);
        let candles = [];
        if (provider && typeof provider.fetchCandles === 'function') {
          try {
            const symbol = options.symbol || 'METALS:XAUUSD';
            const res = await provider.fetchCandles(symbol, '1d');
            candles = res && Array.isArray(res.candles) ? res.candles : [];
          } catch (_) {
            candles = [];
          }
        }
        if (candles.length < 15 && !options.egxProvider && !options.provider) {
          candles = await fetchYahooDailyCandles('GC=F');
          if (candles.length < 15) candles = await fetchYahooDailyCandles('XAUUSD=X');
        }
        const result = computePriceSentiment(candles, { label: 'Gold (XAU)', rangeWeight: 0.20, volWeight: 0.20, delayed: false });
        if (!result) {
          return Object.assign(makeEgxUnavailableState('Insufficient Gold data'), { label: 'Gold (XAU)', metrics: null });
        }
        _goldCachedResult = result;
        _goldCachedAt = nowMs;
        return Object.assign({}, result);
      } catch (err) {
        return Object.assign(makeEgxUnavailableState(err && err.message ? err.message : 'Unavailable'), { label: 'Gold (XAU)', metrics: null });
      } finally {
        _goldInFlight = null;
      }
    })();
    return _goldInFlight;
  }

  let _dxyCachedResult = null;
  let _dxyCachedAt = 0;
  let _dxyInFlight = null;

  async function getDXYSentimentData(options = {}) {
    const force = !!options.force;
    const nowMs = options.now ? new Date(options.now).getTime() : Date.now();
    const ttl = typeof options.ttlMs === 'number' ? options.ttlMs : EGX_DEFAULT_TTL_MS;

    if (!force && _dxyCachedResult && _dxyCachedResult.available && (nowMs - _dxyCachedAt < ttl)) {
      return Object.assign({}, _dxyCachedResult, { cached: true });
    }
    if (_dxyInFlight && !force) return _dxyInFlight;

    _dxyInFlight = (async () => {
      try {
        const provider = options.egxProvider || options.provider || (typeof window !== 'undefined' ? window.cqEgxProvider : null);
        let candles = [];
        if (provider && typeof provider.fetchCandles === 'function') {
          try {
            const symbol = options.symbol || 'DXY';
            const res = await provider.fetchCandles(symbol, '1d');
            candles = res && Array.isArray(res.candles) ? res.candles : [];
          } catch (_) {
            candles = [];
          }
        }
        if (candles.length < 15 && !options.egxProvider && !options.provider) {
          candles = await fetchYahooDailyCandles('DX-Y.NYB');
        }
        const result = computePriceSentiment(candles, { label: 'DXY (USD)', rangeWeight: 0.20, volWeight: 0.20, delayed: false });
        if (!result) {
          return Object.assign(makeEgxUnavailableState('Insufficient DXY data'), { label: 'DXY (USD)', metrics: null });
        }
        _dxyCachedResult = result;
        _dxyCachedAt = nowMs;
        return Object.assign({}, result);
      } catch (err) {
        return Object.assign(makeEgxUnavailableState(err && err.message ? err.message : 'Unavailable'), { label: 'DXY (USD)', metrics: null });
      } finally {
        _dxyInFlight = null;
      }
    })();
    return _dxyInFlight;
  }

  return {
    API_ENDPOINT,
    DEFAULT_TTL_MS,
    DEFAULT_TIMEOUT_MS,
    EGX_DEFAULT_TTL_MS,
    CRYPTO_MARKET_TTL_MS,
    RANGES,
    classify,
    formatDateUTC,
    getIndex,
    clearCache,
    getCache,
    getEgxIndex,
    getEGX30IndexData,
    getEGXBreadthData,
    getAlternativeMeBTCData,
    getGoldSentimentData,
    getDXYSentimentData,
    isEgxMarketOpen,
    isEgxClosedDay,
    clearEgxCache,
    getEgxCache,
    getCryptoMarketIndex,
    clearCryptoMarketCache,
    getCryptoMarketCache
  };
}));
