/**
 * OpportunityScanner.js
 * Modular, local-only Opportunity Scanner ("ماسح الفرص") for ClassiQa Chart.
 *
 * Strategy contract:
 *   {
 *     id: string,
 *     nameKey: string,
 *     evaluate(candles, context) -> {
 *       matched: boolean,
 *       direction: 'bullish' | 'bearish' | 'neutral',
 *       score: number,        // 0..100
 *       reasonKey: string,    // i18n key
 *       reasonParams?: object // interpolation params for i18n
 *     }
 *   }
 *
 * Zero DOM dependencies; works in both browser (window.OpportunityScanner)
 * and Node.js (module.exports).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.OpportunityScanner = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function getBuiltinHelpers(context) {
    if (context && context.indicators && context.indicators.helpers) {
      return context.indicators.helpers;
    }
    if (typeof rootBuiltinIndicators === 'function') {
      const bi = rootBuiltinIndicators();
      if (bi && bi.helpers) return bi.helpers;
    }
    if (typeof ClassiQaBuiltinIndicators !== 'undefined' && ClassiQaBuiltinIndicators && ClassiQaBuiltinIndicators.helpers) {
      return ClassiQaBuiltinIndicators.helpers;
    }
    if (typeof globalThis !== 'undefined' && globalThis.ClassiQaBuiltinIndicators && globalThis.ClassiQaBuiltinIndicators.helpers) {
      return globalThis.ClassiQaBuiltinIndicators.helpers;
    }
    if (typeof require === 'function') {
      try {
        const bi = require('../chart/BuiltinIndicators.js');
        if (bi && bi.helpers) return bi.helpers;
      } catch (_) {}
    }
    return null;
  }

  function rootBuiltinIndicators() {
    return (typeof window !== 'undefined' && window.ClassiQaBuiltinIndicators) ? window.ClassiQaBuiltinIndicators : null;
  }

  function getSmcModule(context) {
    if (context && context.smcIndicator) return context.smcIndicator;
    if (typeof window !== 'undefined' && window.SmcEmaPivotIndicator) return window.SmcEmaPivotIndicator;
    if (typeof globalThis !== 'undefined' && globalThis.SmcEmaPivotIndicator) return globalThis.SmcEmaPivotIndicator;
    if (typeof require === 'function') {
      try {
        return require('../indicators/SmcEmaPivotIndicator.js');
      } catch (_) {}
    }
    return null;
  }

  function getWteModule(context) {
    if (context && context.wteIndicator) return context.wteIndicator;
    if (typeof window !== 'undefined' && window.WavyTunnelEliteIndicator) return window.WavyTunnelEliteIndicator;
    if (typeof globalThis !== 'undefined' && globalThis.WavyTunnelEliteIndicator) return globalThis.WavyTunnelEliteIndicator;
    if (typeof require === 'function') {
      try {
        return require('../indicators/WavyTunnelEliteIndicator.js');
      } catch (_) {}
    }
    return null;
  }

  function computeAtrArray(candles, period = 14) {
    const n = Array.isArray(candles) ? candles.length : 0;
    const out = new Array(n).fill(null);
    if (n < period + 1) return out;
    const tr = new Array(n).fill(0);
    for (let i = 1; i < n; i++) {
      const h = Number(candles[i].high);
      const l = Number(candles[i].low);
      const pc = Number(candles[i - 1].close);
      if (![h, l, pc].every(Number.isFinite)) continue;
      tr[i] = Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc));
    }
    let sum = 0;
    for (let i = 1; i <= period; i++) sum += tr[i];
    let prev = sum / period;
    out[period] = prev;
    for (let i = period + 1; i < n; i++) {
      prev = (prev * (period - 1) + tr[i]) / period;
      out[i] = prev;
    }
    return out;
  }

  function localCalcSMA(values, period) {
    const n = values.length;
    const out = new Array(n).fill(null);
    if (period <= 0 || n < period) return out;
    let sum = 0;
    let count = 0;
    for (let i = 0; i < n; i++) {
      const v = values[i];
      if (v == null || !Number.isFinite(v)) {
        sum = 0;
        count = 0;
        continue;
      }
      sum += v;
      count++;
      if (count > period) {
        const old = values[i - period];
        if (old != null && Number.isFinite(old)) {
          sum -= old;
          count--;
        }
      }
      if (count === period) out[i] = sum / period;
    }
    return out;
  }

  function localCalcEMA(values, period) {
    const n = values.length;
    const out = new Array(n).fill(null);
    if (period <= 0 || n < period) return out;
    const k = 2 / (period + 1);
    let seed = 0;
    for (let i = 0; i < period; i++) {
      const v = values[i];
      if (v == null || !Number.isFinite(v)) return out;
      seed += v;
    }
    let prev = seed / period;
    out[period - 1] = prev;
    for (let i = period; i < n; i++) {
      const v = values[i];
      if (v == null || !Number.isFinite(v)) {
        out[i] = null;
        continue;
      }
      prev = (v - prev) * k + prev;
      out[i] = prev;
    }
    return out;
  }

  function localCalcRSI(closes, period) {
    const n = closes.length;
    const out = new Array(n).fill(null);
    if (period <= 0 || n <= period) return out;
    let gainSum = 0;
    let lossSum = 0;
    for (let i = 1; i <= period; i++) {
      const diff = closes[i] - closes[i - 1];
      if (diff >= 0) gainSum += diff;
      else lossSum -= diff;
    }
    let avgGain = gainSum / period;
    let avgLoss = lossSum / period;
    out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    for (let i = period + 1; i < n; i++) {
      const diff = closes[i] - closes[i - 1];
      const gain = diff > 0 ? diff : 0;
      const loss = diff < 0 ? -diff : 0;
      avgGain = (avgGain * (period - 1) + gain) / period;
      avgLoss = (avgLoss * (period - 1) + loss) / period;
      out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    }
    return out;
  }

  function localCalcStoch(candles, kPeriod, smoothK, smoothD) {
    const n = candles.length;
    const rawK = new Array(n).fill(null);
    for (let i = kPeriod - 1; i < n; i++) {
      let hh = -Infinity;
      let ll = Infinity;
      for (let j = i - kPeriod + 1; j <= i; j++) {
        if (candles[j].high > hh) hh = candles[j].high;
        if (candles[j].low < ll) ll = candles[j].low;
      }
      const range = hh - ll;
      rawK[i] = range === 0 ? 50 : ((candles[i].close - ll) / range) * 100;
    }
    const k = smoothK > 1 ? localCalcSMA(rawK, smoothK) : rawK;
    const d = smoothD > 1 ? localCalcSMA(k, smoothD) : k.slice();
    return { k, d };
  }

  function findConfirmedPivots(candles, endIdx, lookback = 60, left = 2, right = 2) {
    const start = Math.max(left, endIdx - lookback);
    const maxIdx = endIdx - right;
    const lows = [];
    const highs = [];
    for (let p = start; p <= maxIdx; p++) {
      let isLow = true;
      let isHigh = true;
      let strictlyLow = false;
      let strictlyHigh = false;
      const pl = Number(candles[p].low);
      const ph = Number(candles[p].high);
      for (let j = p - left; j <= p + right; j++) {
        if (j === p) continue;
        const jl = Number(candles[j].low);
        const jh = Number(candles[j].high);
        if (jl < pl) isLow = false;
        if (jl > pl) strictlyLow = true;
        if (jh > ph) isHigh = false;
        if (jh < ph) strictlyHigh = true;
      }
      if (isLow && strictlyLow) lows.push(p);
      if (isHigh && strictlyHigh) highs.push(p);
    }
    return { lows, highs };
  }

  function detectRegularDivergence(candles, pivots, endIdx, oscList) {
    const result = { bull: null, bear: null };
    const { lows, highs } = pivots;
    for (let o = 0; o < oscList.length; o++) {
      const { name, values } = oscList[o];
      if (!result.bull && lows.length >= 2) {
        const p2 = lows[lows.length - 1];
        for (let idx = lows.length - 2; idx >= 0; idx--) {
          const p1 = lows[idx];
          if (p2 - p1 < 3 || p2 - p1 > 50 || endIdx - p2 > 30) continue;
          const v1 = values[p1];
          const v2 = values[p2];
          if (v1 == null || v2 == null || !Number.isFinite(v1) || !Number.isFinite(v2)) continue;
          if (candles[p2].low < candles[p1].low && v2 > v1) {
            result.bull = { type: 'regular_bullish', oscName: name, p1, p2 };
            break;
          }
        }
      }
      if (!result.bear && highs.length >= 2) {
        const p2 = highs[highs.length - 1];
        for (let idx = highs.length - 2; idx >= 0; idx--) {
          const p1 = highs[idx];
          if (p2 - p1 < 3 || p2 - p1 > 50 || endIdx - p2 > 30) continue;
          const v1 = values[p1];
          const v2 = values[p2];
          if (v1 == null || v2 == null || !Number.isFinite(v1) || !Number.isFinite(v2)) continue;
          if (candles[p2].high > candles[p1].high && v2 < v1) {
            result.bear = { type: 'regular_bearish', oscName: name, p1, p2 };
            break;
          }
        }
      }
    }
    return result;
  }

  function detectHiddenDivergence(candles, pivots, endIdx, stochK) {
    const result = { bull: null, bear: null };
    const { lows, highs } = pivots;
    if (lows.length >= 2) {
      const p2 = lows[lows.length - 1];
      for (let idx = lows.length - 2; idx >= 0; idx--) {
        const p1 = lows[idx];
        if (p2 - p1 < 3 || p2 - p1 > 50 || endIdx - p2 > 30) continue;
        const v1 = stochK[p1];
        const v2 = stochK[p2];
        if (v1 == null || v2 == null || !Number.isFinite(v1) || !Number.isFinite(v2)) continue;
        if (candles[p2].low > candles[p1].low && v2 < v1) {
          result.bull = { type: 'hidden_bullish', oscName: 'Stoch(8,3,3)', p1, p2 };
          break;
        }
      }
    }
    if (highs.length >= 2) {
      const p2 = highs[highs.length - 1];
      for (let idx = highs.length - 2; idx >= 0; idx--) {
        const p1 = highs[idx];
        if (p2 - p1 < 3 || p2 - p1 > 50 || endIdx - p2 > 30) continue;
        const v1 = stochK[p1];
        const v2 = stochK[p2];
        if (v1 == null || v2 == null || !Number.isFinite(v1) || !Number.isFinite(v2)) continue;
        if (candles[p2].high < candles[p1].high && v2 > v1) {
          result.bear = { type: 'hidden_bearish', oscName: 'Stoch(8,3,3)', p1, p2 };
          break;
        }
      }
    }
    return result;
  }

  function detectReversalCandles(candles, i, atr) {
    if (i < 2) return { bull: null, bear: null };
    const c0 = candles[i];
    const c1 = candles[i - 1];
    const c2 = candles[i - 2];
    const range0 = c0.high - c0.low;
    const body0 = Math.abs(c0.close - c0.open);
    const upper0 = c0.high - Math.max(c0.open, c0.close);
    const lower0 = Math.min(c0.open, c0.close) - c0.low;

    let bull = null;
    let bear = null;

    if (range0 > 0) {
      // Engulfing
      if (c0.close > c0.open && c1.close < c1.open && c0.close >= c1.open && c0.open <= c1.close) {
        bull = 'bullish_engulfing';
      } else if (c0.close < c0.open && c1.close > c1.open && c0.close <= c1.open && c0.open >= c1.close) {
        bear = 'bearish_engulfing';
      }
      // Dragonfly / Gravestone Doji
      if (!bull && body0 <= 0.12 * range0 && lower0 >= 0.6 * range0 && upper0 <= 0.15 * range0 && range0 >= 0.3 * atr) {
        bull = 'dragonfly_doji';
      }
      if (!bear && body0 <= 0.12 * range0 && upper0 >= 0.6 * range0 && lower0 <= 0.15 * range0 && range0 >= 0.3 * atr) {
        bear = 'gravestone_doji';
      }
      // Hammer / Shooting Star
      if (!bull && body0 > 0 && lower0 >= 2 * body0 && upper0 <= 0.5 * body0 && range0 >= 0.3 * atr) {
        bull = 'hammer';
      }
      if (!bear && body0 > 0 && upper0 >= 2 * body0 && lower0 <= 0.5 * body0 && range0 >= 0.3 * atr) {
        bear = 'shooting_star';
      }
    }

    // Morning / Evening Star
    const range2 = c2.high - c2.low;
    const body1 = Math.abs(c1.close - c1.open);
    if (!bull && range2 > 0 && c2.close < c2.open && body1 <= 0.4 * range2 && c0.close > c0.open && c0.close >= (c2.open + c2.close) / 2) {
      bull = 'morning_star';
    }
    if (!bear && range2 > 0 && c2.close > c2.open && body1 <= 0.4 * range2 && c0.close < c0.open && c0.close <= (c2.open + c2.close) / 2) {
      bear = 'evening_star';
    }

    return { bull, bear };
  }

  function resolveStructuralPpa(direction, entry, risk, pivotsObj, mtfTunnelTop, mtfTunnelBot) {
    const minDist = 2.0 * risk;
    const maxDist = 5.0 * risk;
    const candidates = [];
    if (pivotsObj) {
      const keys = direction === 'bullish' ? ['R1', 'R2', 'R3'] : ['S1', 'S2', 'S3'];
      for (const k of keys) {
        const v = pivotsObj[k];
        if (Number.isFinite(v)) candidates.push(v);
      }
    }
    if (direction === 'bullish' && Number.isFinite(mtfTunnelBot)) candidates.push(mtfTunnelBot);
    if (direction === 'bullish' && Number.isFinite(mtfTunnelTop)) candidates.push(mtfTunnelTop);
    if (direction === 'bearish' && Number.isFinite(mtfTunnelTop)) candidates.push(mtfTunnelTop);
    if (direction === 'bearish' && Number.isFinite(mtfTunnelBot)) candidates.push(mtfTunnelBot);

    const valid = candidates.filter(p => {
      const d = direction === 'bullish' ? p - entry : entry - p;
      return d >= minDist && d <= maxDist;
    });
    if (valid.length > 0) {
      valid.sort((a, b) => Math.abs(a - entry) - Math.abs(b - entry));
      return valid[0];
    }
    return direction === 'bullish' ? entry + 3.2 * risk : entry - 3.2 * risk;
  }

  function buildThreeProfiteers(direction, entry, sl, ppa, atr, setupType) {
    const risk = Math.abs(entry - sl);
    if (!Number.isFinite(risk) || risk < 0.5 * atr) return null;
    if (direction === 'bullish' && sl >= entry) return null;
    if (direction === 'bearish' && sl <= entry) return null;
    const dist = direction === 'bullish' ? (ppa - entry) : (entry - ppa);
    if (!Number.isFinite(dist) || dist <= 0) return null;
    const rr = dist / risk;
    const minRr = (setupType === 'PW' || setupType === 'FG') ? 1.4 : 1.8;
    if (rr < minRr) return null;
    const sign = direction === 'bullish' ? 1 : -1;
    const tp1 = entry + sign * 0.382 * dist;
    const tp2 = entry + sign * 0.618 * dist;
    const tp3 = ppa;
    return {
      entry,
      sl,
      stopLoss: sl,
      ppa,
      tp1,
      tp2,
      tp3,
      target: tp3,
      risk,
      reward: dist,
      rr: Number(rr.toFixed(2))
    };
  }

  function computeAtr(candles, period = 14) {
    if (!Array.isArray(candles) || candles.length < period + 1) return null;
    const start = Math.max(1, candles.length - period);
    let sum = 0;
    let count = 0;
    for (let i = start; i < candles.length; i++) {
      const h = Number(candles[i].high);
      const l = Number(candles[i].low);
      const pc = Number(candles[i - 1].close);
      if (![h, l, pc].every(Number.isFinite)) continue;
      const tr = Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc));
      sum += tr;
      count++;
    }
    return count > 0 ? sum / count : null;
  }

  function deriveIndicativeLevels(candles, direction) {
    if (!Array.isArray(candles) || candles.length < 15 || (direction !== 'bullish' && direction !== 'bearish')) {
      return null;
    }
    const entry = Number(candles[candles.length - 1].close);
    const atr = computeAtr(candles, 14);
    if (!Number.isFinite(entry) || !Number.isFinite(atr) || atr <= 0) return null;
    if (direction === 'bullish') {
      const stopLoss = Math.max(0, entry - atr * 1.5);
      const risk = Math.abs(entry - stopLoss);
      return {
        entry,
        target: entry + 2 * risk,
        stopLoss
      };
    }
    const stopLoss = entry + atr * 1.5;
    const risk = Math.abs(stopLoss - entry);
    return {
      entry,
      target: Math.max(0, entry - 2 * risk),
      stopLoss
    };
  }

  function neutralResult(reasonKey, reasonParams) {
    return {
      matched: false,
      direction: 'neutral',
      score: 0,
      reasonKey: reasonKey || 'scanner.reason.no_setup',
      reasonParams: reasonParams || {}
    };
  }

  function createStrategyRegistry() {
    const strategies = new Map();

    function registerStrategy(strategy) {
      if (!strategy || typeof strategy !== 'object') {
        throw new Error('Strategy must be an object');
      }
      if (!strategy.id || typeof strategy.id !== 'string') {
        throw new Error('Strategy must have a string id');
      }
      if (!strategy.nameKey || typeof strategy.nameKey !== 'string') {
        throw new Error('Strategy must have a string nameKey');
      }
      if (typeof strategy.evaluate !== 'function') {
        throw new Error('Strategy must implement evaluate(candles, context)');
      }
      strategies.set(strategy.id, strategy);
      return strategy;
    }

    function unregisterStrategy(id) {
      return strategies.delete(id);
    }

    function getStrategy(id) {
      return strategies.get(id) || null;
    }

    function listStrategies() {
      return Array.from(strategies.values());
    }

    return {
      registerStrategy,
      unregisterStrategy,
      getStrategy,
      listStrategies
    };
  }

  const defaultRegistry = createStrategyRegistry();

  /* ---------------- Built-in Strategy 1: Wavy Tunnel ---------------- */
  defaultRegistry.registerStrategy({
    id: 'wavy_tunnel',
    nameKey: 'indicators.wavy_tunnel',
    evaluate(candles, context) {
      const MIN_BARS = 170;
      if (!Array.isArray(candles) || candles.length < MIN_BARS) {
        return neutralResult('scanner.reason.insufficient_data', { min: MIN_BARS });
      }

      const helpers = getBuiltinHelpers(context);
      if (!helpers || typeof helpers.emaArray !== 'function' || typeof helpers.smaArray !== 'function') {
        return neutralResult('scanner.reason.missing_indicator_lib');
      }

      const close = helpers.extractSource(candles, 'close');
      const high = helpers.extractSource(candles, 'high');
      const low = helpers.extractSource(candles, 'low');
      const hl2 = helpers.extractSource(candles, 'hl2');

      const ema10 = helpers.emaArray(close, 10);
      const waveHigh = helpers.emaArray(high, 34);
      const waveClose = helpers.emaArray(close, 34);
      const waveLow = helpers.emaArray(low, 34);
      const tunnelFast = helpers.emaArray(close, 144);
      const tunnelSlow = helpers.emaArray(close, 169);

      const ewoFast = helpers.smaArray(hl2, 5);
      const ewoSlow = helpers.smaArray(hl2, 34);

      const i = candles.length - 1;
      const p = i - 1;
      if (
        ema10[i] == null || waveHigh[i] == null || waveClose[i] == null || waveLow[i] == null ||
        tunnelFast[i] == null || tunnelSlow[i] == null || ewoFast[i] == null || ewoSlow[i] == null ||
        waveHigh[p] == null || waveLow[p] == null || ewoFast[p] == null || ewoSlow[p] == null
      ) {
        return neutralResult('scanner.reason.insufficient_data', { min: MIN_BARS });
      }

      const ewoCur = ewoFast[i] - ewoSlow[i];
      const ewoPrev = ewoFast[p] - ewoSlow[p];
      const c = close[i];
      const pc = close[p];
      const l = low[i];
      const pl = low[p];
      const h = high[i];
      const ph = high[p];

      // Golden tunnel alignment (EMA 144 vs EMA 169)
      const tunnelBull = tunnelFast[i] > tunnelSlow[i] && c > Math.min(tunnelFast[i], tunnelSlow[i]);
      const tunnelBear = tunnelFast[i] < tunnelSlow[i] && c < Math.max(tunnelFast[i], tunnelSlow[i]);

      // EMA 10 filter
      const filterBull = ema10[i] > waveClose[i] && c > ema10[i];
      const filterBear = ema10[i] < waveClose[i] && c < ema10[i];

      // Wave 34 H/C/L bounce or break
      const waveBullBreak = pc <= waveHigh[p] && c > waveHigh[i];
      const waveBullBounce = (l <= waveHigh[i] || pl <= waveHigh[p]) && c > waveClose[i] && c >= waveHigh[i] * 0.997;
      const waveBearBreak = pc >= waveLow[p] && c < waveLow[i];
      const waveBearBounce = (h >= waveLow[i] || ph >= waveLow[p]) && c < waveClose[i] && c <= waveLow[i] * 1.003;

      // EWO confirmation
      const ewoBull = ewoCur > 0;
      const ewoBear = ewoCur < 0;

      if (tunnelBull && filterBull && ewoBull && (waveBullBreak || waveBullBounce || c > waveHigh[i])) {
        let score = 65;
        if (waveBullBreak) score += 20;
        else if (waveBullBounce) score += 15;
        if (ewoCur > ewoPrev) score += 10;
        if (c > tunnelFast[i] && tunnelFast[i] > tunnelSlow[i]) score += 5;
        const reasonKey = waveBullBreak
          ? 'scanner.reason.wt_bull_break'
          : (waveBullBounce ? 'scanner.reason.wt_bull_bounce' : 'scanner.reason.wt_bull_trend');
        return {
          matched: true,
          direction: 'bullish',
          score: Math.min(100, score),
          reasonKey,
          reasonParams: {}
        };
      }

      if (tunnelBear && filterBear && ewoBear && (waveBearBreak || waveBearBounce || c < waveLow[i])) {
        let score = 65;
        if (waveBearBreak) score += 20;
        else if (waveBearBounce) score += 15;
        if (ewoCur < ewoPrev) score += 10;
        if (c < tunnelFast[i] && tunnelFast[i] < tunnelSlow[i]) score += 5;
        const reasonKey = waveBearBreak
          ? 'scanner.reason.wt_bear_break'
          : (waveBearBounce ? 'scanner.reason.wt_bear_bounce' : 'scanner.reason.wt_bear_trend');
        return {
          matched: true,
          direction: 'bearish',
          score: Math.min(100, score),
          reasonKey,
          reasonParams: {}
        };
      }

      return neutralResult('scanner.reason.no_setup');
    }
  });

  /* ---------------- Built-in Strategy: Wavy Tunnel Elite ---------------- */
  defaultRegistry.registerStrategy({
    id: 'wavy_tunnel_elite',
    nameKey: 'indicators.wavy_tunnel_elite',
    evaluate(candles, context) {
      const MIN_BARS = 175;
      if (!Array.isArray(candles) || candles.length < MIN_BARS) {
        return neutralResult('scanner.reason.insufficient_data', { min: MIN_BARS });
      }

      const wte = getWteModule(context);
      const smaFn = (wte && typeof wte.calcSMA === 'function') ? wte.calcSMA : localCalcSMA;
      const emaFn = (wte && typeof wte.calcEMA === 'function') ? wte.calcEMA : localCalcEMA;
      const rsiFn = (wte && typeof wte.calcRSI === 'function') ? wte.calcRSI : localCalcRSI;
      const stochFn = (wte && typeof wte.calcStoch === 'function') ? wte.calcStoch : localCalcStoch;

      const n = candles.length;
      const i = n - 1;
      const closes = candles.map(c => Number(c.close));
      const highs = candles.map(c => Number(c.high));
      const lows = candles.map(c => Number(c.low));
      const hl2 = candles.map(c => (Number(c.high) + Number(c.low)) / 2);

      const atrArr = computeAtrArray(candles, 14);
      const atr = atrArr[i];
      if (!Number.isFinite(atr) || atr <= 0) {
        return neutralResult('scanner.reason.no_setup');
      }

      const filter = emaFn(closes, 12);
      const waveUpper = emaFn(highs, 34);
      const waveMid = emaFn(closes, 34);
      const waveLower = emaFn(lows, 34);
      const ema144 = emaFn(closes, 144);
      const ema169 = emaFn(closes, 169);

      if (
        filter[i] == null || waveUpper[i] == null || waveMid[i] == null || waveLower[i] == null ||
        ema144[i] == null || ema169[i] == null || waveMid[i - 5] == null || ema144[i - 5] == null || ema169[i - 5] == null
      ) {
        return neutralResult('scanner.reason.insufficient_data', { min: MIN_BARS });
      }

      const tunnelTop = ema144.map((v, idx) => (v != null && ema169[idx] != null ? Math.max(v, ema169[idx]) : null));
      const tunnelBot = ema144.map((v, idx) => (v != null && ema169[idx] != null ? Math.min(v, ema169[idx]) : null));
      const tunnelMid = ema144.map((v, idx) => (v != null && ema169[idx] != null ? (v + ema169[idx]) / 2 : null));

      const slope = (series, idx, len = 3) => {
        const a = atrArr[idx];
        if (!Number.isFinite(a) || a <= 0 || idx < len) return 0;
        if (series[idx] == null || series[idx - len] == null) return 0;
        return (series[idx] - series[idx - len]) / (len * a);
      };

      const isChopZone =
        Math.abs(waveMid[i] - tunnelMid[i]) < 0.55 * atr &&
        Math.abs(slope(waveMid, i, 5)) < 0.04 &&
        Math.abs(slope(tunnelMid, i, 5)) < 0.03;

      // Oscillators
      const cao = (wte && typeof wte.calcCAO === 'function')
        ? wte.calcCAO(candles)
        : (() => {
            const s5 = smaFn(hl2, 5);
            const s34 = smaFn(hl2, 34);
            const ao = candles.map((_, idx) => (s5[idx] != null && s34[idx] != null ? s5[idx] - s34[idx] : null));
            const signal = smaFn(ao, 5);
            return { ao, signal };
          })();
      const ac = cao.ao.map((v, idx) => (v != null && cao.signal[idx] != null ? v - cao.signal[idx] : null));
      const sma3 = smaFn(closes, 3);
      const sma10 = smaFn(closes, 10);
      const osc3_10 = closes.map((_, idx) => (sma3[idx] != null && sma10[idx] != null ? sma3[idx] - sma10[idx] : null));

      const bungee = (wte && typeof wte.calcBungee === 'function')
        ? wte.calcBungee(candles)
        : {
            green: stochFn(candles, 34, 3, 3),
            blue: stochFn(candles, 16, 3, 3),
            red: stochFn(candles, 8, 3, 3)
          };
      const rsi3 = rsiFn(closes, 3);
      const stoch8 = bungee.red || stochFn(candles, 8, 3, 3);
      const blueK = (bungee.blue && bungee.blue.k) ? bungee.blue.k : [];
      const greenK = (bungee.green && bungee.green.k) ? bungee.green.k : [];
      const redK = (stoch8 && stoch8.k) ? stoch8.k : [];

      const pivots = findConfirmedPivots(candles, i, 60, 2, 2);
      const regDiv = detectRegularDivergence(candles, pivots, i, [
        { name: 'CAO', values: cao.ao },
        { name: 'AC', values: ac },
        { name: 'Osc3_10', values: osc3_10 }
      ]);
      const hidDiv = detectHiddenDivergence(candles, pivots, i, redK);
      const revCandle = detectReversalCandles(candles, i, atr);

      // Optional structural pivots / MTF tunnel for BO-1..4 targets
      const tf = (context && context.timeframe) ? context.timeframe : '1H';
      const classicPivots = (wte && typeof wte.calcClassicPivots === 'function')
        ? wte.calcClassicPivots(candles, tf)
        : null;
      let mtfTunnelTop = null;
      let mtfTunnelBot = null;
      if (wte && typeof wte.getMtfTunnelPeriods === 'function') {
        const [mf, ms] = wte.getMtfTunnelPeriods(tf);
        if (n >= ms) {
          const m1 = emaFn(closes, mf);
          const m2 = emaFn(closes, ms);
          if (m1[i] != null && m2[i] != null) {
            mtfTunnelTop = Math.max(m1[i], m2[i]);
            mtfTunnelBot = Math.min(m1[i], m2[i]);
          }
        }
      }

      const c = closes[i];
      const f = filter[i];
      const wu = waveUpper[i];
      const wm = waveMid[i];
      const wl = waveLower[i];
      const tt = tunnelTop[i];
      const tb = tunnelBot[i];
      const waveSlope3 = slope(waveMid, i, 3);
      const aoCur = cao.ao[i];
      const aoPrev = cao.ao[i - 1];
      const blueCur = blueK[i];
      const bluePrev = blueK[i - 1];

      const candidates = [];

      function pushCandidate(setupType, setupCategory, direction, sl, ppa, confidence, rationaleEn, rationaleAr, extra) {
        const levels = buildThreeProfiteers(direction, c, sl, ppa, atr, setupType);
        if (!levels) return;
        const clampedConf = Math.max(0, Math.min(100, Math.round(confidence)));
        candidates.push({
          matched: true,
          strategy: 'wavy_tunnel_elite',
          direction,
          score: clampedConf,
          confidence: clampedConf,
          setupType,
          setupCategory,
          entry: levels.entry,
          sl: levels.sl,
          ppa: levels.ppa,
          tp1: levels.tp1,
          tp2: levels.tp2,
          tp3: levels.tp3,
          rr: levels.rr,
          levels,
          isChopZone,
          divergence: (extra && extra.divergence) || null,
          reversalPattern: (extra && extra.reversalPattern) || null,
          rationaleEn,
          rationaleAr,
          reasonKey: `scanner.reason.wte_${setupType.toLowerCase().replace('-', '')}_${direction === 'bullish' ? 'buy' : 'sell'}`,
          reasonParams: { setupType, rr: levels.rr }
        });
      }

      const minLow = (bars) => {
        let m = Infinity;
        for (let k = Math.max(0, i - bars + 1); k <= i; k++) if (lows[k] < m) m = lows[k];
        return m;
      };
      const maxHigh = (bars) => {
        let m = -Infinity;
        for (let k = Math.max(0, i - bars + 1); k <= i; k++) if (highs[k] > m) m = highs[k];
        return m;
      };

      const caoCrossedZeroUp = (() => {
        for (let k = Math.max(1, i - 4); k <= i; k++) {
          if (cao.ao[k - 1] != null && cao.ao[k] != null && cao.ao[k - 1] <= 0 && cao.ao[k] > 0) return true;
        }
        return false;
      })();
      const caoCrossedZeroDown = (() => {
        for (let k = Math.max(1, i - 4); k <= i; k++) {
          if (cao.ao[k - 1] != null && cao.ao[k] != null && cao.ao[k - 1] >= 0 && cao.ao[k] < 0) return true;
        }
        return false;
      })();

      // 1. BO-1 (Tunnel Breakout)
      const waveCrossUp = (() => {
        for (let k = Math.max(1, i - 4); k <= i; k++) {
          if (waveMid[k - 1] != null && tunnelTop[k - 1] != null && waveMid[k] != null && tunnelTop[k] != null) {
            if (waveMid[k - 1] <= tunnelTop[k - 1] && waveMid[k] > tunnelTop[k]) return true;
          }
        }
        return false;
      })();
      const waveCrossDown = (() => {
        for (let k = Math.max(1, i - 4); k <= i; k++) {
          if (waveMid[k - 1] != null && tunnelBot[k - 1] != null && waveMid[k] != null && tunnelBot[k] != null) {
            if (waveMid[k - 1] >= tunnelBot[k - 1] && waveMid[k] < tunnelBot[k]) return true;
          }
        }
        return false;
      })();
      const recentBelowTunnelTop = (() => {
        for (let k = Math.max(0, i - 6); k < i; k++) {
          if (tunnelTop[k] != null && (closes[k] <= tunnelTop[k] || (waveLower[k] != null && waveLower[k] <= tunnelTop[k]))) return true;
        }
        return false;
      })();
      const recentAboveTunnelBot = (() => {
        for (let k = Math.max(0, i - 6); k < i; k++) {
          if (tunnelBot[k] != null && (closes[k] >= tunnelBot[k] || (waveUpper[k] != null && waveUpper[k] >= tunnelBot[k]))) return true;
        }
        return false;
      })();
      const blueNotFalling = blueCur == null || bluePrev == null || blueCur >= bluePrev;
      const blueNotRising = blueCur == null || bluePrev == null || blueCur <= bluePrev;
      const caoBullOk = aoCur != null && (aoCur > 0 || (aoPrev != null && aoCur > aoPrev));
      const caoBearOk = aoCur != null && (aoCur < 0 || (aoPrev != null && aoCur < aoPrev));

      if (!isChopZone && (waveCrossUp || (c > tt && f > tt && waveSlope3 >= 0.10 && recentBelowTunnelTop)) && c > f && caoBullOk && blueNotFalling) {
        const sl = wl - 0.15 * atr;
        const risk = Math.max(0.5 * atr, c - sl);
        const ppa = resolveStructuralPpa('bullish', c, risk, classicPivots, mtfTunnelTop, mtfTunnelBot);
        let conf = 70;
        if (waveCrossUp) conf += 8;
        if (waveSlope3 >= 0.10) conf += 8;
        if (aoCur > 0 && aoPrev != null && aoCur > aoPrev) conf += 6;
        if (blueCur != null && bluePrev != null && blueCur > bluePrev) conf += 4;
        pushCandidate(
          'BO-1', 'trend_following', 'bullish', sl, ppa, conf,
          'BO-1 bullish tunnel breakout above EMA 144/169 with rising CAO momentum.',
          'اختراق صاعد للقناة (BO-1) أعلى متوسطي 144/169 مع زخم CAO صاعد.',
          { reversalPattern: revCandle.bull }
        );
      }
      if (!isChopZone && (waveCrossDown || (c < tb && f < tb && waveSlope3 <= -0.10 && recentAboveTunnelBot)) && c < f && caoBearOk && blueNotRising) {
        const sl = wu + 0.15 * atr;
        const risk = Math.max(0.5 * atr, sl - c);
        const ppa = resolveStructuralPpa('bearish', c, risk, classicPivots, mtfTunnelTop, mtfTunnelBot);
        let conf = 70;
        if (waveCrossDown) conf += 8;
        if (waveSlope3 <= -0.10) conf += 8;
        if (aoCur < 0 && aoPrev != null && aoCur < aoPrev) conf += 6;
        if (blueCur != null && bluePrev != null && blueCur < bluePrev) conf += 4;
        pushCandidate(
          'BO-1', 'trend_following', 'bearish', sl, ppa, conf,
          'BO-1 bearish tunnel breakout below EMA 144/169 with falling CAO momentum.',
          'اختراق هابط للقناة (BO-1) أسفل متوسطي 144/169 مع زخم CAO هابط.',
          { reversalPattern: revCandle.bear }
        );
      }

      // 2. BO-2 (Tunnel Bounce)
      let huggedBull = false;
      let huggedBear = false;
      for (let k = Math.max(0, i - 15); k <= Math.max(0, i - 5); k++) {
        const ak = atrArr[k];
        if (!Number.isFinite(ak) || ak <= 0) continue;
        if (waveLower[k] != null && tunnelTop[k] != null && Math.abs(waveLower[k] - tunnelTop[k]) <= 0.75 * ak) huggedBull = true;
        if (waveUpper[k] != null && tunnelBot[k] != null && Math.abs(waveUpper[k] - tunnelBot[k]) <= 0.75 * ak) huggedBear = true;
      }
      if (huggedBull && waveSlope3 >= 0.10 && c > wu && c > f) {
        const sl = wl - 0.15 * atr;
        const risk = Math.max(0.5 * atr, c - sl);
        const ppa = resolveStructuralPpa('bullish', c, risk, classicPivots, mtfTunnelTop, mtfTunnelBot);
        let conf = 74;
        if (caoBullOk) conf += 8;
        if (revCandle.bull) conf += 6;
        pushCandidate(
          'BO-2', 'trend_following', 'bullish', sl, ppa, conf,
          'BO-2 bullish tunnel bounce after Wave hugged Tunnel with steep slope.',
          'ارتداد صاعد من القناة (BO-2) بعد تماسك الموجة حول القناة وميل حاد للأعلى.',
          { reversalPattern: revCandle.bull }
        );
      }
      if (huggedBear && waveSlope3 <= -0.10 && c < wl && c < f) {
        const sl = wu + 0.15 * atr;
        const risk = Math.max(0.5 * atr, sl - c);
        const ppa = resolveStructuralPpa('bearish', c, risk, classicPivots, mtfTunnelTop, mtfTunnelBot);
        let conf = 74;
        if (caoBearOk) conf += 8;
        if (revCandle.bear) conf += 6;
        pushCandidate(
          'BO-2', 'trend_following', 'bearish', sl, ppa, conf,
          'BO-2 bearish tunnel bounce after Wave hugged Tunnel with steep downward slope.',
          'ارتداد هابط من القناة (BO-2) بعد تماسك الموجة حول القناة وميل حاد للأسفل.',
          { reversalPattern: revCandle.bear }
        );
      }

      // 3. BO-3 (Wave Pullback)
      if (!isChopZone) {
        // BUY
        if (wl > tt && !regDiv.bear && c > f) {
          let pulledBack = false;
          let closedBelowWaveLower = false;
          let rsiOversoldBonus = false;
          for (let k = Math.max(0, i - 6); k < i; k++) {
            if (filter[k] != null && waveUpper[k] != null && lows[k] <= Math.max(filter[k], waveUpper[k])) {
              pulledBack = true;
            }
            if (waveLower[k] != null && closes[k] < waveLower[k]) {
              closedBelowWaveLower = true;
            }
            if (rsi3[k] != null && rsi3[k] < 50) rsiOversoldBonus = true;
          }
          if (closes[i] < wl) closedBelowWaveLower = true;
          if (pulledBack && !closedBelowWaveLower) {
            const sl = wl - 0.15 * atr;
            const risk = Math.max(0.5 * atr, c - sl);
            const ppa = resolveStructuralPpa('bullish', c, risk, classicPivots, mtfTunnelTop, mtfTunnelBot);
            let conf = 72;
            if (rsiOversoldBonus) conf += 8;
            if (hidDiv.bull) conf += 10;
            if (revCandle.bull) conf += 5;
            pushCandidate(
              'BO-3', 'trend_following', 'bullish', sl, ppa, conf,
              'BO-3 bullish Wave pullback continuation above EMA 12 without closing below Wave.',
              'استكمال صاعد بعد تراجع للموجة (BO-3) وإغلاق أعلى فلتر EMA 12.',
              { divergence: hidDiv.bull, reversalPattern: revCandle.bull }
            );
          }
        }
        // SELL
        if (wu < tb && !regDiv.bull && c < f) {
          let pulledBack = false;
          let closedAboveWaveUpper = false;
          let rsiOverboughtBonus = false;
          for (let k = Math.max(0, i - 6); k < i; k++) {
            if (filter[k] != null && waveLower[k] != null && highs[k] >= Math.min(filter[k], waveLower[k])) {
              pulledBack = true;
            }
            if (waveUpper[k] != null && closes[k] > waveUpper[k]) {
              closedAboveWaveUpper = true;
            }
            if (rsi3[k] != null && rsi3[k] > 50) rsiOverboughtBonus = true;
          }
          if (closes[i] > wu) closedAboveWaveUpper = true;
          if (pulledBack && !closedAboveWaveUpper) {
            const sl = wu + 0.15 * atr;
            const risk = Math.max(0.5 * atr, sl - c);
            const ppa = resolveStructuralPpa('bearish', c, risk, classicPivots, mtfTunnelTop, mtfTunnelBot);
            let conf = 72;
            if (rsiOverboughtBonus) conf += 8;
            if (hidDiv.bear) conf += 10;
            if (revCandle.bear) conf += 5;
            pushCandidate(
              'BO-3', 'trend_following', 'bearish', sl, ppa, conf,
              'BO-3 bearish Wave pullback continuation below EMA 12 without closing above Wave.',
              'استكمال هابط بعد ارتداد للموجة (BO-3) وإغلاق أسفل فلتر EMA 12.',
              { divergence: hidDiv.bear, reversalPattern: revCandle.bear }
            );
          }
        }
      }

      // 4. BO-4 (Wave 4 Tunnel Bounce)
      let priorBullTrend = false;
      let priorBearTrend = false;
      for (let k = Math.max(0, i - 35); k <= Math.max(0, i - 3); k++) {
        if (waveLower[k] != null && tunnelTop[k] != null && waveLower[k] > tunnelTop[k]) priorBullTrend = true;
        if (waveUpper[k] != null && tunnelBot[k] != null && waveUpper[k] < tunnelBot[k]) priorBearTrend = true;
      }
      const deepTestBull = (() => {
        for (let k = Math.max(0, i - 5); k <= i; k++) {
          const ak = atrArr[k] || atr;
          if (tunnelTop[k] != null && lows[k] <= tunnelTop[k] + 0.35 * ak) return true;
        }
        return false;
      })();
      const deepTestBear = (() => {
        for (let k = Math.max(0, i - 5); k <= i; k++) {
          const ak = atrArr[k] || atr;
          if (tunnelBot[k] != null && highs[k] >= tunnelBot[k] - 0.35 * ak) return true;
        }
        return false;
      })();
      const caoNearZero = aoCur != null && Math.abs(aoCur) <= 1.2 * atr;

      if (priorBullTrend && deepTestBull && (caoNearZero || caoCrossedZeroUp) && (revCandle.bull || (c > wu && c > f))) {
        const sl = tb - 0.2 * atr;
        const risk = Math.max(0.5 * atr, c - sl);
        const ppa = resolveStructuralPpa('bullish', c, risk, classicPivots, mtfTunnelTop, mtfTunnelBot);
        let conf = 73;
        if (revCandle.bull) conf += 8;
        if (caoCrossedZeroUp) conf += 7;
        pushCandidate(
          'BO-4', 'trend_following', 'bullish', sl, ppa, conf,
          'BO-4 bullish Wave 4 deep pullback bounce off Tunnel with CAO near zero.',
          'ارتداد الموجة الرابعة الصاعد من القناة (BO-4) مع اقتراب CAO من الصفر.',
          { reversalPattern: revCandle.bull }
        );
      }
      if (priorBearTrend && deepTestBear && (caoNearZero || caoCrossedZeroDown) && (revCandle.bear || (c < wl && c < f))) {
        const sl = tt + 0.2 * atr;
        const risk = Math.max(0.5 * atr, sl - c);
        const ppa = resolveStructuralPpa('bearish', c, risk, classicPivots, mtfTunnelTop, mtfTunnelBot);
        let conf = 73;
        if (revCandle.bear) conf += 8;
        if (caoCrossedZeroDown) conf += 7;
        pushCandidate(
          'BO-4', 'trend_following', 'bearish', sl, ppa, conf,
          'BO-4 bearish Wave 4 deep pullback rejection off Tunnel with CAO near zero.',
          'ارتداد الموجة الرابعة الهابط من القناة (BO-4) مع اقتراب CAO من الصفر.',
          { reversalPattern: revCandle.bear }
        );
      }

      // 5. PW (Price to Wave)
      const extBull = (() => {
        for (let k = Math.max(0, i - 2); k <= i; k++) {
          const ak = atrArr[k] || atr;
          if (waveLower[k] != null && (waveLower[k] - lows[k]) >= 1.5 * ak) return true;
        }
        return false;
      })();
      const extBear = (() => {
        for (let k = Math.max(0, i - 2); k <= i; k++) {
          const ak = atrArr[k] || atr;
          if (waveUpper[k] != null && (highs[k] - waveUpper[k]) >= 1.5 * ak) return true;
        }
        return false;
      })();
      const bungeeOversold = (() => {
        for (let k = Math.max(0, i - 2); k <= i; k++) {
          if ((blueK[k] != null && blueK[k] < 25) || (redK[k] != null && redK[k] < 25) || (greenK[k] != null && greenK[k] < 25)) return true;
        }
        return false;
      })();
      const bungeeOverbought = (() => {
        for (let k = Math.max(0, i - 2); k <= i; k++) {
          if ((blueK[k] != null && blueK[k] > 75) || (redK[k] != null && redK[k] > 75) || (greenK[k] != null && greenK[k] > 75)) return true;
        }
        return false;
      })();

      if (extBull && regDiv.bull && bungeeOversold && (revCandle.bull || c > f)) {
        const sl = minLow(5) - 0.15 * atr;
        const ppa = wm;
        let conf = 75;
        if (revCandle.bull) conf += 10;
        if (regDiv.bull.oscName === 'CAO') conf += 6;
        pushCandidate(
          'PW', 'end_of_trend', 'bullish', sl, ppa, conf,
          `PW bullish mean-reversion toward Wave after ${regDiv.bull.oscName} divergence and oversold Bungee.`,
          `ارتداد السعر نحو الموجة (PW) بعد دايفرجنس إيجابي على ${regDiv.bull.oscName} وتشبع بيعي.`,
          { divergence: regDiv.bull, reversalPattern: revCandle.bull }
        );
      }
      if (extBear && regDiv.bear && bungeeOverbought && (revCandle.bear || c < f)) {
        const sl = maxHigh(5) + 0.15 * atr;
        const ppa = wm;
        let conf = 75;
        if (revCandle.bear) conf += 10;
        if (regDiv.bear.oscName === 'CAO') conf += 6;
        pushCandidate(
          'PW', 'end_of_trend', 'bearish', sl, ppa, conf,
          `PW bearish mean-reversion toward Wave after ${regDiv.bear.oscName} divergence and overbought Bungee.`,
          `هبوط تصحيحي نحو الموجة (PW) بعد دايفرجنس سلبي على ${regDiv.bear.oscName} وتشبع شرائي.`,
          { divergence: regDiv.bear, reversalPattern: revCandle.bear }
        );
      }

      // 6. FG (Fill the Gap)
      if (regDiv.bull && wu < tb && (tb - c) >= 1.8 * atr && (revCandle.bull || (c > f && c > wu))) {
        const sl = minLow(10) - 0.15 * atr;
        const ppa = tb;
        let conf = 76;
        if (revCandle.bull) conf += 9;
        if (regDiv.bull.oscName === 'CAO') conf += 6;
        pushCandidate(
          'FG', 'end_of_trend', 'bullish', sl, ppa, conf,
          `FG bullish gap-fill setup targeting Tunnel bottom after ${regDiv.bull.oscName} divergence.`,
          `فرصة ملء الفجوة الصاعدة (FG) باستهداف قاع القناة بعد دايفرجنس إيجابي على ${regDiv.bull.oscName}.`,
          { divergence: regDiv.bull, reversalPattern: revCandle.bull }
        );
      }
      if (regDiv.bear && wl > tt && (c - tt) >= 1.8 * atr && (revCandle.bear || (c < f && c < wl))) {
        const sl = maxHigh(10) + 0.15 * atr;
        const ppa = tt;
        let conf = 76;
        if (revCandle.bear) conf += 9;
        if (regDiv.bear.oscName === 'CAO') conf += 6;
        pushCandidate(
          'FG', 'end_of_trend', 'bearish', sl, ppa, conf,
          `FG bearish gap-fill setup targeting Tunnel top after ${regDiv.bear.oscName} divergence.`,
          `فرصة ملء الفجوة الهابطة (FG) باستهداف قمة القناة بعد دايفرجنس سلبي على ${regDiv.bear.oscName}.`,
          { divergence: regDiv.bear, reversalPattern: revCandle.bear }
        );
      }

      if (!candidates.length) {
        return Object.assign(
          neutralResult(isChopZone ? 'scanner.reason.wte_chop_zone' : 'scanner.reason.no_setup'),
          { isChopZone }
        );
      }

      candidates.sort((a, b) => b.confidence - a.confidence);
      return candidates[0];
    }
  });
  defaultRegistry.registerStrategy({
    id: 'ema_stack',
    nameKey: 'indicators.ema_stack',
    evaluate(candles, context) {
      const MIN_BARS = 205;
      if (!Array.isArray(candles) || candles.length < MIN_BARS) {
        return Object.assign(neutralResult('scanner.reason.insufficient_data', { min: MIN_BARS }), {
          strategy: 'ema_stack',
          signalType: 'neutral',
          emaValues: null,
          spreadPct: 0
        });
      }

      const helpers = getBuiltinHelpers(context);
      if (!helpers || typeof helpers.emaArray !== 'function' || typeof helpers.extractSource !== 'function') {
        return Object.assign(neutralResult('scanner.reason.missing_indicator_lib'), {
          strategy: 'ema_stack',
          signalType: 'neutral',
          emaValues: null,
          spreadPct: 0
        });
      }

      const close = helpers.extractSource(candles, 'close');
      const ema10 = helpers.emaArray(close, 10);
      const ema20 = helpers.emaArray(close, 20);
      const ema50 = helpers.emaArray(close, 50);
      const ema100 = helpers.emaArray(close, 100);
      const ema200 = helpers.emaArray(close, 200);

      const last = candles.length - 1;
      const prev = last - 1;
      const prev2 = last - 2;
      const prev3 = last - 3;

      const c = Number(close[last]);
      const o = Number(candles[last].open);
      const h = Number(candles[last].high);
      const l = Number(candles[last].low);

      const e10 = ema10[last];
      const e20 = ema20[last];
      const e50 = ema50[last];
      const e100 = ema100[last];
      const e200 = ema200[last];

      if (![c, e10, e20, e50, e100, e200].every(Number.isFinite) || c <= 0) {
        return Object.assign(neutralResult('scanner.reason.no_setup'), {
          strategy: 'ema_stack',
          signalType: 'neutral',
          emaValues: null,
          spreadPct: 0
        });
      }

      const emaValues = { ema10: e10, ema20: e20, ema50: e50, ema100: e100, ema200: e200 };
      const maxEma = Math.max(e10, e20, e50, e100, e200);
      const minEma = Math.min(e10, e20, e50, e100, e200);
      const spreadPct = Number((((maxEma - minEma) / c) * 100).toFixed(2));

      if (spreadPct < 1.5) {
        return {
          matched: false,
          strategy: 'ema_stack',
          signalType: 'neutral',
          direction: 'neutral',
          score: 0,
          emaValues,
          spreadPct,
          reasonKey: 'scanner.reason.ema_compression',
          reasonParams: { spread: spreadPct }
        };
      }

      const fullBullAlign = c > e10 && e10 > e20 && e20 > e50 && e50 > e100 && e100 > e200;
      const fullBearAlign = c < e10 && e10 < e20 && e20 < e50 && e50 < e100 && e100 < e200;
      const bullSlope = Number.isFinite(ema10[prev]) && Number.isFinite(ema20[prev]) && e10 > ema10[prev] && e20 > ema20[prev];
      const bearSlope = Number.isFinite(ema10[prev]) && Number.isFinite(ema20[prev]) && e10 < ema10[prev] && e20 < ema20[prev];

      const bullPullbackAlign = e20 > e50 && e50 > e100 && e100 > e200;
      const bearPullbackAlign = e20 < e50 && e50 < e100 && e100 < e200;

      const prevLow = Number(candles[prev].low);
      const prevHigh = Number(candles[prev].high);
      const bullZoneTouch = (Number.isFinite(l) && l <= e20 * 1.002 && l >= e50 * 0.995) ||
        (Number.isFinite(prevLow) && Number.isFinite(ema20[prev]) && Number.isFinite(ema50[prev]) && prevLow <= ema20[prev] * 1.002 && prevLow >= ema50[prev] * 0.995);
      const bearZoneTouch = (Number.isFinite(h) && h >= e20 * 0.998 && h <= e50 * 1.005) ||
        (Number.isFinite(prevHigh) && Number.isFinite(ema20[prev]) && Number.isFinite(ema50[prev]) && prevHigh >= ema20[prev] * 0.998 && prevHigh <= ema50[prev] * 1.005);

      const bullConfirm = c > e20 || (Number.isFinite(o) && c > o);
      const bearConfirm = c < e20 || (Number.isFinite(o) && c < o);

      const isBullPullback = bullPullbackAlign && bullZoneTouch && bullConfirm;
      const isBearPullback = bearPullbackAlign && bearZoneTouch && bearConfirm;

      const bullCrossNow = Number.isFinite(ema10[prev]) && Number.isFinite(ema20[prev]) && ema10[prev] <= ema20[prev] && e10 > e20;
      const bullCrossPrev = Number.isFinite(ema10[prev2]) && Number.isFinite(ema20[prev2]) && ema10[prev2] <= ema20[prev2] && ema10[prev] > ema20[prev];
      const isBullCross = (bullCrossNow || bullCrossPrev) && c > e50;

      const bearCrossNow = Number.isFinite(ema10[prev]) && Number.isFinite(ema20[prev]) && ema10[prev] >= ema20[prev] && e10 < e20;
      const bearCrossPrev = Number.isFinite(ema10[prev2]) && Number.isFinite(ema20[prev2]) && ema10[prev2] >= ema20[prev2] && ema10[prev] < ema20[prev];
      const isBearCross = (bearCrossNow || bearCrossPrev) && c < e50;

      let signalType = 'neutral';
      let direction = 'neutral';
      let reasonKey = 'scanner.reason.no_setup';

      if (isBullPullback) {
        signalType = 'bullish_pullback';
        direction = 'bullish';
        reasonKey = 'scanner.reason.ema_bull_pullback';
      } else if (isBearPullback) {
        signalType = 'bearish_pullback';
        direction = 'bearish';
        reasonKey = 'scanner.reason.ema_bear_pullback';
      } else if (fullBullAlign && bullSlope) {
        signalType = 'bullish_stack';
        direction = 'bullish';
        reasonKey = 'scanner.reason.ema_bull_stack';
      } else if (fullBearAlign && bearSlope) {
        signalType = 'bearish_stack';
        direction = 'bearish';
        reasonKey = 'scanner.reason.ema_bear_stack';
      } else if (isBullCross) {
        signalType = 'bullish_cross';
        direction = 'bullish';
        reasonKey = 'scanner.reason.ema_bull_cross';
      } else if (isBearCross) {
        signalType = 'bearish_cross';
        direction = 'bearish';
        reasonKey = 'scanner.reason.ema_bear_cross';
      }

      if (signalType === 'neutral') {
        return Object.assign(neutralResult('scanner.reason.no_setup'), {
          strategy: 'ema_stack',
          signalType: 'neutral',
          emaValues,
          spreadPct
        });
      }

      let score = 0;
      if (fullBullAlign || fullBearAlign) score += 45;
      if (isBullPullback || isBearPullback) score += 30;
      if (isBullCross || isBearCross) score += 20;

      if (Number.isFinite(ema10[prev3]) && Number.isFinite(ema50[prev3])) {
        const distNow = Math.abs(e10 - e50);
        const distPrev3 = Math.abs(ema10[prev3] - ema50[prev3]);
        if (distNow > distPrev3) score += 15;
      }

      const lastVol = Number(candles[last].volume);
      if (Number.isFinite(lastVol) && lastVol > 0 && last >= 20) {
        let volSum = 0;
        let volCount = 0;
        for (let i = last - 20; i < last; i++) {
          const v = Number(candles[i].volume);
          if (Number.isFinite(v) && v > 0) {
            volSum += v;
            volCount++;
          }
        }
        if (volCount > 0 && lastVol > (volSum / volCount)) {
          score += 10;
        }
      }

      return {
        matched: true,
        strategy: 'ema_stack',
        signalType,
        direction,
        score: Math.min(100, score),
        emaValues,
        spreadPct,
        reasonKey,
        reasonParams: { spread: spreadPct }
      };
    }
  });

  /* ---------------- Built-in Strategy 2: SMC + EMA + Pivot Points ---------------- */
  defaultRegistry.registerStrategy({
    id: 'smc_ema_pp',
    nameKey: 'indicators.smc_ema_pp',
    evaluate(candles, context) {
      const MIN_BARS = 60;
      if (!Array.isArray(candles) || candles.length < MIN_BARS) {
        return neutralResult('scanner.reason.insufficient_data', { min: MIN_BARS });
      }

      const smcMod = getSmcModule(context);
      if (!smcMod || typeof smcMod.computeAll !== 'function') {
        return neutralResult('scanner.reason.missing_indicator_lib');
      }

      const cfg = Object.assign({}, smcMod.DEFAULT_CONFIG || {}, {
        enabled: true,
        show_internals: true,
        show_Structure: true,
        show_iob: true,
        show_ob: true,
        showD_fib: true,
        showW_fib: true
      });
      const res = smcMod.computeAll(candles, cfg);
      const n = candles.length;
      const lastBar = candles[n - 1];
      const close = Number(lastBar.close);
      if (!Number.isFinite(close) || close <= 0) {
        return neutralResult('scanner.reason.no_setup');
      }

      let bullScore = 0;
      let bearScore = 0;
      let bullReason = null;
      let bearReason = null;

      // 1. Recent BOS / CHoCH structure break (within last 5 bars)
      const structures = (res.smc && Array.isArray(res.smc.structures)) ? res.smc.structures : [];
      const recentCutoff = Math.max(0, n - 6);
      for (let idx = structures.length - 1; idx >= 0; idx--) {
        const st = structures[idx];
        if (st.endIdx < recentCutoff) continue;
        const pts = st.kind === 'CHoCH' ? 42 : 36;
        if (st.dir === 1 && pts > bullScore) {
          bullScore = Math.max(bullScore, pts);
          bullReason = {
            key: st.kind === 'CHoCH' ? 'scanner.reason.smc_bull_choch' : 'scanner.reason.smc_bull_bos',
            params: {}
          };
        } else if (st.dir === -1 && pts > bearScore) {
          bearScore = Math.max(bearScore, pts);
          bearReason = {
            key: st.kind === 'CHoCH' ? 'scanner.reason.smc_bear_choch' : 'scanner.reason.smc_bear_bos',
            params: {}
          };
        }
      }

      // 2. Order Block proximity (active internal + swing OBs within 1.5% of current price)
      const allOBs = [
        ...((res.smc && Array.isArray(res.smc.swingOBs)) ? res.smc.swingOBs : []),
        ...((res.smc && Array.isArray(res.smc.internalOBs)) ? res.smc.internalOBs : [])
      ];
      for (let idx = 0; idx < allOBs.length; idx++) {
        const ob = allOBs[idx];
        const inZone = close >= ob.bottom && close <= ob.top;
        const distPct = inZone
          ? 0
          : Math.min(Math.abs(close - ob.top), Math.abs(close - ob.bottom)) / close;
        if (distPct <= 0.015) {
          if (ob.dir === 1) {
            bullScore += inZone ? 35 : 25;
            if (!bullReason) bullReason = { key: 'scanner.reason.smc_bull_ob', params: {} };
          } else if (ob.dir === -1) {
            bearScore += inZone ? 35 : 25;
            if (!bearReason) bearReason = { key: 'scanner.reason.smc_bear_ob', params: {} };
          }
          break;
        }
      }

      // 3. Pivot Point reaction (D / W PP, S1, R1 within 0.8%)
      const pivots = Array.isArray(res.pivots) ? res.pivots : [];
      const emas = res.emas || {};
      const ema20Arr = Array.isArray(emas.ema20) ? emas.ema20 : [];
      const ema50Arr = Array.isArray(emas.ema50) ? emas.ema50 : [];
      const ema20 = ema20Arr.length ? ema20Arr[ema20Arr.length - 1].value : null;
      const ema50 = ema50Arr.length ? ema50Arr[ema50Arr.length - 1].value : null;

      for (let idx = 0; idx < pivots.length; idx++) {
        const pv = pivots[idx];
        if (!pv || !Number.isFinite(pv.price) || pv.price <= 0) continue;
        if (!/^(PP|S1|R1)\[(D|W)\]$/.test(pv.label)) continue;
        const near = Math.abs(close - pv.price) / close <= 0.008;
        const bullBounce = lastBar.low <= pv.price && close > pv.price;
        const bearReject = lastBar.high >= pv.price && close < pv.price;

        if (bullBounce || (near && close >= pv.price && (ema20 == null || ema50 == null || ema20 >= ema50))) {
          bullScore += bullBounce ? 28 : 18;
          if (!bullReason) bullReason = { key: 'scanner.reason.smc_bull_pivot', params: { level: pv.label } };
          break;
        }
        if (bearReject || (near && close <= pv.price && (ema20 == null || ema50 == null || ema20 <= ema50))) {
          bearScore += bearReject ? 28 : 18;
          if (!bearReason) bearReason = { key: 'scanner.reason.smc_bear_pivot', params: { level: pv.label } };
          break;
        }
      }

      // EMA alignment bonus
      if (ema20 != null && ema50 != null) {
        if (ema20 > ema50 && close > ema20 && bullScore > 0) bullScore += 15;
        if (ema20 < ema50 && close < ema20 && bearScore > 0) bearScore += 15;
      }

      const THRESHOLD = 25;
      if (bullScore >= THRESHOLD && bullScore >= bearScore) {
        return {
          matched: true,
          direction: 'bullish',
          score: Math.min(100, bullScore),
          reasonKey: bullReason ? bullReason.key : 'scanner.reason.smc_bull_bos',
          reasonParams: bullReason ? bullReason.params : {}
        };
      }
      if (bearScore >= THRESHOLD && bearScore > bullScore) {
        return {
          matched: true,
          direction: 'bearish',
          score: Math.min(100, bearScore),
          reasonKey: bearReason ? bearReason.key : 'scanner.reason.smc_bear_bos',
          reasonParams: bearReason ? bearReason.params : {}
        };
      }

      return neutralResult('scanner.reason.no_setup');
    }
  });

  defaultRegistry.registerStrategy({
    id: 'ema_stack',
    nameKey: 'indicators.ema_stack',
    evaluate(candles, context) {
      const MIN_BARS = 205;
      if (!Array.isArray(candles) || candles.length < MIN_BARS) {
        return Object.assign(neutralResult('scanner.reason.insufficient_data', { min: MIN_BARS }), {
          strategy: 'ema_stack',
          signalType: 'neutral',
          emaValues: null,
          spreadPct: 0
        });
      }

      const helpers = getBuiltinHelpers(context);
      if (!helpers || typeof helpers.emaArray !== 'function' || typeof helpers.extractSource !== 'function') {
        return Object.assign(neutralResult('scanner.reason.missing_indicator_lib'), {
          strategy: 'ema_stack',
          signalType: 'neutral',
          emaValues: null,
          spreadPct: 0
        });
      }

      const close = helpers.extractSource(candles, 'close');
      const ema10 = helpers.emaArray(close, 10);
      const ema20 = helpers.emaArray(close, 20);
      const ema50 = helpers.emaArray(close, 50);
      const ema100 = helpers.emaArray(close, 100);
      const ema200 = helpers.emaArray(close, 200);

      const last = candles.length - 1;
      const prev = last - 1;
      const prev2 = last - 2;
      const prev3 = last - 3;

      const c = Number(close[last]);
      const o = Number(candles[last].open);
      const h = Number(candles[last].high);
      const l = Number(candles[last].low);

      const e10 = ema10[last];
      const e20 = ema20[last];
      const e50 = ema50[last];
      const e100 = ema100[last];
      const e200 = ema200[last];

      if (![c, e10, e20, e50, e100, e200].every(Number.isFinite) || c <= 0) {
        return Object.assign(neutralResult('scanner.reason.no_setup'), {
          strategy: 'ema_stack',
          signalType: 'neutral',
          emaValues: null,
          spreadPct: 0
        });
      }

      const emaValues = { ema10: e10, ema20: e20, ema50: e50, ema100: e100, ema200: e200 };
      const maxEma = Math.max(e10, e20, e50, e100, e200);
      const minEma = Math.min(e10, e20, e50, e100, e200);
      const spreadPct = Number((((maxEma - minEma) / c) * 100).toFixed(2));

      if (spreadPct < 1.5) {
        return {
          matched: false,
          strategy: 'ema_stack',
          signalType: 'neutral',
          direction: 'neutral',
          score: 0,
          emaValues,
          spreadPct,
          reasonKey: 'scanner.reason.ema_compression',
          reasonParams: { spread: spreadPct }
        };
      }

      const fullBullAlign = c > e10 && e10 > e20 && e20 > e50 && e50 > e100 && e100 > e200;
      const fullBearAlign = c < e10 && e10 < e20 && e20 < e50 && e50 < e100 && e100 < e200;
      const bullSlope = Number.isFinite(ema10[prev]) && Number.isFinite(ema20[prev]) && e10 > ema10[prev] && e20 > ema20[prev];
      const bearSlope = Number.isFinite(ema10[prev]) && Number.isFinite(ema20[prev]) && e10 < ema10[prev] && e20 < ema20[prev];

      const bullPullbackAlign = e20 > e50 && e50 > e100 && e100 > e200;
      const bearPullbackAlign = e20 < e50 && e50 < e100 && e100 < e200;

      const prevLow = Number(candles[prev].low);
      const prevHigh = Number(candles[prev].high);
      const bullZoneTouch = (Number.isFinite(l) && l <= e20 * 1.002 && l >= e50 * 0.995) ||
        (Number.isFinite(prevLow) && Number.isFinite(ema20[prev]) && Number.isFinite(ema50[prev]) && prevLow <= ema20[prev] * 1.002 && prevLow >= ema50[prev] * 0.995);
      const bearZoneTouch = (Number.isFinite(h) && h >= e20 * 0.998 && h <= e50 * 1.005) ||
        (Number.isFinite(prevHigh) && Number.isFinite(ema20[prev]) && Number.isFinite(ema50[prev]) && prevHigh >= ema20[prev] * 0.998 && prevHigh <= ema50[prev] * 1.005);

      const bullConfirm = c > e20 || (Number.isFinite(o) && c > o);
      const bearConfirm = c < e20 || (Number.isFinite(o) && c < o);

      const isBullPullback = bullPullbackAlign && bullZoneTouch && bullConfirm;
      const isBearPullback = bearPullbackAlign && bearZoneTouch && bearConfirm;

      const bullCrossNow = Number.isFinite(ema10[prev]) && Number.isFinite(ema20[prev]) && ema10[prev] <= ema20[prev] && e10 > e20;
      const bullCrossPrev = Number.isFinite(ema10[prev2]) && Number.isFinite(ema20[prev2]) && ema10[prev2] <= ema20[prev2] && ema10[prev] > ema20[prev];
      const isBullCross = (bullCrossNow || bullCrossPrev) && c > e50;

      const bearCrossNow = Number.isFinite(ema10[prev]) && Number.isFinite(ema20[prev]) && ema10[prev] >= ema20[prev] && e10 < e20;
      const bearCrossPrev = Number.isFinite(ema10[prev2]) && Number.isFinite(ema20[prev2]) && ema10[prev2] >= ema20[prev2] && ema10[prev] < ema20[prev];
      const isBearCross = (bearCrossNow || bearCrossPrev) && c < e50;

      let signalType = 'neutral';
      let direction = 'neutral';
      let reasonKey = 'scanner.reason.no_setup';

      if (isBullPullback) {
        signalType = 'bullish_pullback';
        direction = 'bullish';
        reasonKey = 'scanner.reason.ema_bull_pullback';
      } else if (isBearPullback) {
        signalType = 'bearish_pullback';
        direction = 'bearish';
        reasonKey = 'scanner.reason.ema_bear_pullback';
      } else if (fullBullAlign && bullSlope) {
        signalType = 'bullish_stack';
        direction = 'bullish';
        reasonKey = 'scanner.reason.ema_bull_stack';
      } else if (fullBearAlign && bearSlope) {
        signalType = 'bearish_stack';
        direction = 'bearish';
        reasonKey = 'scanner.reason.ema_bear_stack';
      } else if (isBullCross) {
        signalType = 'bullish_cross';
        direction = 'bullish';
        reasonKey = 'scanner.reason.ema_bull_cross';
      } else if (isBearCross) {
        signalType = 'bearish_cross';
        direction = 'bearish';
        reasonKey = 'scanner.reason.ema_bear_cross';
      }

      if (signalType === 'neutral') {
        return Object.assign(neutralResult('scanner.reason.no_setup'), {
          strategy: 'ema_stack',
          signalType: 'neutral',
          emaValues,
          spreadPct
        });
      }

      let score = 0;
      if (fullBullAlign || fullBearAlign) score += 45;
      if (isBullPullback || isBearPullback) score += 30;
      if (isBullCross || isBearCross) score += 20;

      if (Number.isFinite(ema10[prev3]) && Number.isFinite(ema50[prev3])) {
        const distNow = Math.abs(e10 - e50);
        const distPrev3 = Math.abs(ema10[prev3] - ema50[prev3]);
        if (distNow > distPrev3) score += 15;
      }

      const lastVol = Number(candles[last].volume);
      if (Number.isFinite(lastVol) && lastVol > 0 && last >= 20) {
        let volSum = 0;
        let volCount = 0;
        for (let i = last - 20; i < last; i++) {
          const v = Number(candles[i].volume);
          if (Number.isFinite(v) && v > 0) {
            volSum += v;
            volCount++;
          }
        }
        if (volCount > 0 && lastVol > (volSum / volCount)) {
          score += 10;
        }
      }

      return {
        matched: true,
        strategy: 'ema_stack',
        signalType,
        direction,
        score: Math.min(100, score),
        emaValues,
        spreadPct,
        reasonKey,
        reasonParams: { spread: spreadPct }
      };
    }
  });

  function resolveMarketBiasDirection(breadthData) {
    if (!breadthData || !breadthData.available || !Number.isFinite(Number(breadthData.value))) {
      return 'neutral';
    }
    const v = Number(breadthData.value);
    if (v >= 55) return 'bullish';
    if (v <= 45) return 'bearish';
    return 'neutral';
  }

  /**
   * Evaluate a single symbol's candles across enabled strategies and optional Market Bias alignment.
   */
  function evaluateSymbol(params) {
    const opts = params || {};
    const registry = opts.registry || defaultRegistry;
    const candles = opts.candles || [];
    const context = opts.context || {};
    const matchMode = opts.matchMode === 'AND' ? 'AND' : 'OR';
    const directionFilter = opts.directionFilter || 'all'; // 'all' | 'bullish' | 'bearish'
    const useMarketBias = Boolean(opts.useMarketBias);
    const marketBiasDir = opts.marketBiasDir || resolveMarketBiasDirection(opts.marketBias);

    const allStrategies = registry.listStrategies();
    const enabledIds = Array.isArray(opts.enabledStrategyIds) && opts.enabledStrategyIds.length
      ? opts.enabledStrategyIds
      : allStrategies.map(s => s.id);

    const activeStrategies = allStrategies.filter(s => enabledIds.includes(s.id));
    if (!activeStrategies.length) {
      return { matched: false, direction: 'neutral', matchedStrategies: [], totalEnabled: 0, confluenceLabel: '0/0', confluencePct: 0, score: 0 };
    }

    const evaluations = activeStrategies.map(strategy => {
      let res;
      try {
        res = strategy.evaluate(candles, context) || neutralResult();
      } catch (_) {
        res = neutralResult('scanner.reason.eval_error');
      }
      return {
        id: strategy.id,
        nameKey: strategy.nameKey,
        matched: Boolean(res.matched),
        direction: res.direction || 'neutral',
        score: Number.isFinite(Number(res.score)) ? Number(res.score) : 0,
        signalType: res.signalType || null,
        emaValues: res.emaValues || null,
        spreadPct: Number.isFinite(Number(res.spreadPct)) ? Number(res.spreadPct) : null,
        levels: res.levels || null,
        setupType: res.setupType || null,
        setupCategory: res.setupCategory || null,
        confidence: Number.isFinite(Number(res.confidence)) ? Number(res.confidence) : null,
        rationaleEn: res.rationaleEn || null,
        rationaleAr: res.rationaleAr || null,
        entry: Number.isFinite(Number(res.entry)) ? Number(res.entry) : null,
        sl: Number.isFinite(Number(res.sl)) ? Number(res.sl) : null,
        ppa: Number.isFinite(Number(res.ppa)) ? Number(res.ppa) : null,
        tp1: Number.isFinite(Number(res.tp1)) ? Number(res.tp1) : null,
        tp2: Number.isFinite(Number(res.tp2)) ? Number(res.tp2) : null,
        tp3: Number.isFinite(Number(res.tp3)) ? Number(res.tp3) : null,
        rr: Number.isFinite(Number(res.rr)) ? Number(res.rr) : null,
        isChopZone: typeof res.isChopZone === 'boolean' ? res.isChopZone : null,
        divergence: res.divergence || null,
        reversalPattern: res.reversalPattern || null,
        reasonKey: res.reasonKey || 'scanner.reason.no_setup',
        reasonParams: res.reasonParams || {}
      };
    });

    const bullMatches = evaluations.filter(e => e.matched && e.direction === 'bullish');
    const bearMatches = evaluations.filter(e => e.matched && e.direction === 'bearish');

    let direction = 'neutral';
    let winningMatches = [];

    if (matchMode === 'AND') {
      if (bullMatches.length === activeStrategies.length) {
        direction = 'bullish';
        winningMatches = bullMatches;
      } else if (bearMatches.length === activeStrategies.length) {
        direction = 'bearish';
        winningMatches = bearMatches;
      }
    } else {
      const bullSum = bullMatches.reduce((a, b) => a + b.score, 0);
      const bearSum = bearMatches.reduce((a, b) => a + b.score, 0);
      if (bullMatches.length > 0 && (bullMatches.length > bearMatches.length || (bullMatches.length === bearMatches.length && bullSum >= bearSum))) {
        direction = 'bullish';
        winningMatches = bullMatches;
      } else if (bearMatches.length > 0) {
        direction = 'bearish';
        winningMatches = bearMatches;
      }
    }

    if (!winningMatches.length || direction === 'neutral') {
      return {
        matched: false,
        direction: 'neutral',
        matchedStrategies: [],
        totalEnabled: activeStrategies.length,
        confluenceLabel: `0/${activeStrategies.length}`,
        confluencePct: 0,
        score: 0,
        evaluations
      };
    }

    if (directionFilter !== 'all' && direction !== directionFilter) {
      return {
        matched: false,
        direction,
        filteredOutBy: 'direction',
        matchedStrategies: winningMatches,
        totalEnabled: activeStrategies.length,
        confluenceLabel: `${winningMatches.length}/${activeStrategies.length}`,
        confluencePct: Math.round((winningMatches.length / activeStrategies.length) * 100),
        score: 0,
        evaluations
      };
    }

    if (useMarketBias && marketBiasDir !== 'neutral' && direction !== marketBiasDir) {
      return {
        matched: false,
        direction,
        filteredOutBy: 'market_bias',
        matchedStrategies: winningMatches,
        totalEnabled: activeStrategies.length,
        confluenceLabel: `${winningMatches.length}/${activeStrategies.length}`,
        confluencePct: Math.round((winningMatches.length / activeStrategies.length) * 100),
        score: 0,
        evaluations
      };
    }

    const avgScore = Math.round(winningMatches.reduce((sum, m) => sum + m.score, 0) / winningMatches.length);
    const confluencePct = Math.round((winningMatches.length / activeStrategies.length) * 100);
    const primary = winningMatches.slice().sort((a, b) => b.score - a.score)[0];
    const sparkline = candles.slice(-24).map(c => Number(c.close)).filter(Number.isFinite);
    const smcMatch = winningMatches.find(m => m.id === 'smc_ema_pp' && m.levels);
    const wteMatch = winningMatches.find(m => m.id === 'wavy_tunnel_elite' && m.levels);
    const levels = (wteMatch && wteMatch.levels) || (smcMatch && smcMatch.levels) || deriveIndicativeLevels(candles, direction);
    const marketBiasAligned = marketBiasDir !== 'neutral' && direction === marketBiasDir;

    return {
      matched: true,
      symbol: opts.symbol || '',
      name: opts.name || opts.symbol || '',
      yahooSymbol: opts.yahooSymbol || '',
      lastPrice: candles.length ? Number(candles[candles.length - 1].close) : null,
      direction,
      matchedStrategies: winningMatches,
      totalEnabled: activeStrategies.length,
      confluenceCount: winningMatches.length,
      confluenceLabel: `${winningMatches.length}/${activeStrategies.length}`,
      confluencePct,
      score: avgScore,
      sparkline,
      levels,
      marketBiasAligned,
      reasonKey: primary.reasonKey,
      reasonParams: primary.reasonParams,
      evaluations
    };
  }

  return {
    createStrategyRegistry,
    registerStrategy: defaultRegistry.registerStrategy,
    unregisterStrategy: defaultRegistry.unregisterStrategy,
    getStrategy: defaultRegistry.getStrategy,
    listStrategies: defaultRegistry.listStrategies,
    resolveMarketBiasDirection,
    evaluateSymbol,
    _wteHelpers: {
      computeAtrArray,
      findConfirmedPivots,
      detectRegularDivergence,
      detectHiddenDivergence,
      detectReversalCandles,
      buildThreeProfiteers,
      resolveStructuralPpa
    }
  };
}));
