/**
 * ClassiQa Chart - HtfBias: higher-timeframe market bias (Weekly / Daily / 4H -> Up / Down / Range).
 *
 * Pure functions, no DOM, no network, no clock of its own: every function that needs "now" takes it as an argument,
 * so the result is a deterministic function of (bars, nowMs, config). Loadable in Node (`require`) and in the browser
 * (`window.HtfBias`). Design: docs/HTF_BIAS_DESIGN.md (definition C).
 *
 * Definition C = structure AND trend, on CLOSED bars only:
 *   structure  fractal swing pivots (CONFIG.structure.pivotBars bars each side, confirmed that many bars LATE):
 *              the last two confirmed swing highs and lows -> HH+HL = up, LH+LL = down, anything else = range.
 *              Levels within CONFIG.structure.equalTolAtr * ATR(14) of each other count as equal.
 *   trend      EMA fast/slow (21/55) with a slope band: up = close > EMA21, EMA21 > EMA55 and EMA21 rising by more than
 *              slopeBand ATR over slopeBars bars; down is the mirror image; anything else = range.
 *   result     up / down only when BOTH agree; one directional and the other range -> range; opposite -> range ("conflict").
 *              If either half cannot be computed (too little history, fewer than 2 swings) the result is 'insufficient'
 *              with the reason - never a guess.
 *
 * The parameters are UNTUNED STARTING VALUES (docs/HTF_BIAS_DESIGN.md section 1): they are examined on fixtures and real
 * history, not claimed to be optimal, and no indicator provenance is claimed. They live in CONFIG below, nowhere else.
 *
 * Public API
 *   CONFIG                       the parameters (frozen). Every function that takes `cfg` accepts a partial override.
 *   ORDER, TIMEFRAMES            ['1w','1d','4h'] and { '1w': { label, ms }, ... } (also the momentum timeframes' ms)
 *   openOfMs(tf, ms)             open time (ms) of the candle containing `ms` on Binance's UTC grid (weeks open Monday 00:00 UTC)
 *   nextCloseMs(tf, nowMs)       when the candle containing `nowMs` closes (= the next candle's open time), in ms
 *   formatCountdown(ms)          '3h 09m' | '2d 4h' | '45m 12s' | 'closing now'
 *   parseKlines(rows)            Binance kline rows -> [{ time (s, open), open, high, low, close, volume, closeTimeMs }]
 *   closedBars(bars, nowMs, tf)  bars whose close time is before nowMs (a bar without closeTimeMs gets open + interval - 1 ms)
 *   ema(values, p), rma(values, p), atr(bars, p)   same seeding / warm-up semantics as the chart page's ema() / rma()
 *   swings(bars, n)              { highs: [{ index, time, price }], lows: [...] } - CONFIRMED pivots only
 *   biasStructure(closed, cfg)   { state, reason, ... evidence }
 *   biasTrend(closed, cfg)       { state, reason, ... evidence }
 *   biasCombined(closed, cfg)    { state, structure, trend, reason, detail }
 *   computeTimeframe(tf, rawBars, nowMs, cfg)
 *                                biasCombined on the closed part of rawBars + { tf, label, closedCount, forming, lastClosedTime, nextCloseMs }
 *   overall(w, d, h4)            { id, text, detail } - the one-line summary (all 27 up/down/range combinations + insufficient)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HtfBias = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /** Untuned starting values (see header). Change them here only; tests read this object. */
  const CONFIG = Object.freeze({
    atrPeriod: 14,                                   // Wilder ATR on closed bars: the only scale unit
    structure: Object.freeze({
      pivotBars: 2,                                  // n bars each side of a swing; a swing is confirmed n bars late
      equalTolAtr: 0.25,                             // two swing levels within 0.25 ATR count as equal
      minBars: 30                                    // floor for the closed-bar count (ATR + a few swings); also >= 3 * (2n + 1)
    }),
    trend: Object.freeze({
      fast: 21,                                      // EMA fast period
      slow: 55,                                      // EMA slow period
      slopeBars: 5,                                  // slope = (EMAfast[t] - EMAfast[t - slopeBars]) / ATR[t]
      slopeBand: 0.15,                               // |slope| must exceed this (ATR per slopeBars bars) to count as trending
      warmupMult: 3                                  // need warmupMult * slow closed bars so the EMA seed no longer matters (165)
    }),
    history: Object.freeze({ limit: 500 })           // klines requested per timeframe by the page (Binance allows up to 1000)
  });

  const MIN = 60000, HOUR = 3600000, DAY = 86400000, WEEK = 7 * DAY;
  const WEEK_ANCHOR = 4 * DAY;                       // 1970-01-01 is a Thursday; Binance weeks open Monday 00:00 UTC (1970-01-05)
  const ORDER = Object.freeze(['1w', '1d', '4h']);
  const TIMEFRAMES = Object.freeze({
    '1w': Object.freeze({ label: 'Weekly', ms: WEEK }),
    '1d': Object.freeze({ label: 'Daily', ms: DAY }),
    '4h': Object.freeze({ label: '4H', ms: 4 * HOUR }),
    '1h': Object.freeze({ label: '1H', ms: HOUR }),
    '15m': Object.freeze({ label: '15M', ms: 15 * MIN }),
    '5m': Object.freeze({ label: '5M', ms: 5 * MIN })
  });

  function merge(base, over) {
    if (!over) return base;
    const out = {};
    for (const k of Object.keys(base)) {
      const b = base[k], o = over[k];
      out[k] = (b && typeof b === 'object' && !Array.isArray(b)) ? merge(b, o) : (o !== undefined ? o : b);
    }
    return out;
  }
  const isNum = x => typeof x === 'number' && Number.isFinite(x);
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  /* ---------------------------------------------------------------- time grid */
  function intervalMs(tf) { const t = TIMEFRAMES[tf]; if (!t) throw new Error('HtfBias: unknown timeframe ' + tf); return t.ms; }
  function openOfMs(tf, ms) {
    const iv = intervalMs(tf);
    return tf === '1w' ? Math.floor((ms - WEEK_ANCHOR) / WEEK) * WEEK + WEEK_ANCHOR : Math.floor(ms / iv) * iv;
  }
  function nextCloseMs(tf, nowMs) { return openOfMs(tf, nowMs) + intervalMs(tf); }
  function formatCountdown(ms) {
    if (!isNum(ms)) return '-';
    if (ms <= 0) return 'closing now';
    const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
    const p2 = n => String(n).padStart(2, '0');
    if (d >= 1) return d + 'd ' + h + 'h';
    if (h >= 1) return h + 'h ' + p2(m) + 'm';
    return m + 'm ' + p2(s % 60) + 's';
  }

  /* ---------------------------------------------------------------- bars */
  function parseKlines(rows) {
    if (!Array.isArray(rows)) return [];
    return rows.map(r => ({
      time: Math.floor(r[0] / 1000), open: +r[1], high: +r[2], low: +r[3], close: +r[4], volume: +r[5], closeTimeMs: r[6]
    }));
  }
  function closeTimeOf(bar, tf) { return isNum(bar.closeTimeMs) ? bar.closeTimeMs : bar.time * 1000 + intervalMs(tf) - 1; }
  /** Bars whose close time is strictly before nowMs (chronological input; stops at the first bar that is not closed). */
  function closedBars(bars, nowMs, tf) {
    const out = [];
    for (let i = 0; i < bars.length; i++) {
      if (closeTimeOf(bars[i], tf) < nowMs) out.push(bars[i]); else break;
    }
    return out;
  }
  function validateBars(bars) {
    for (let i = 0; i < bars.length; i++) {
      const b = bars[i];
      if (!b || !isNum(b.open) || !isNum(b.high) || !isNum(b.low) || !isNum(b.close)) return 'candle ' + (i + 1) + ' has a non-finite price';
      if (b.high < b.low) return 'candle ' + (i + 1) + ' has high below low';
      if (i > 0 && !(b.time > bars[i - 1].time)) return 'candles are not in time order at ' + (i + 1);
    }
    return null;
  }

  /* ---------------------------------------------------------------- indicators (same semantics as the page's ema() / rma()) */
  function ema(values, period) {
    const out = new Array(values.length).fill(null), k = 2 / (period + 1);
    let prev = null;
    for (let i = 0; i < values.length; i++) {
      if (values[i] == null || !Number.isFinite(values[i])) continue;
      prev = prev == null ? values[i] : values[i] * k + prev * (1 - k);
      if (i >= period - 1) out[i] = prev;
    }
    return out;
  }
  function rma(values, period) {
    const out = new Array(values.length).fill(null), alpha = 1 / period;
    let prev = null;
    for (let i = 0; i < values.length; i++) {
      if (values[i] == null || !Number.isFinite(values[i])) continue;
      prev = prev == null ? values[i] : alpha * values[i] + (1 - alpha) * prev;
      if (i >= period - 1) out[i] = prev;
    }
    return out;
  }
  /** Wilder ATR: true range smoothed with rma(). True range of the first bar is high - low. */
  function atr(bars, period) {
    const tr = bars.map((b, i) => i === 0 ? b.high - b.low
      : Math.max(b.high - b.low, Math.abs(b.high - bars[i - 1].close), Math.abs(b.low - bars[i - 1].close)));
    return rma(tr, period);
  }

  /* ---------------------------------------------------------------- swings */
  /**
   * Fractal pivots. Bar i is a swing high if high[i] > high[j] for j in [i-n, i-1] and high[i] >= high[j] for j in [i+1, i+n]
   * (ties go to the earlier bar); a swing low symmetrically on low. A pivot at i needs n bars after it, so it is only
   * returned once i + n <= last index: the newest n closed bars never contain a confirmed pivot (that is the no-repaint price).
   */
  function swings(bars, n) {
    const highs = [], lows = [], last = bars.length - 1;
    for (let i = n; i + n <= last; i++) {
      let isH = true, isL = true;
      for (let j = i - n; j < i && (isH || isL); j++) {
        if (!(bars[i].high > bars[j].high)) isH = false;
        if (!(bars[i].low < bars[j].low)) isL = false;
      }
      for (let j = i + 1; j <= i + n && (isH || isL); j++) {
        if (!(bars[i].high >= bars[j].high)) isH = false;
        if (!(bars[i].low <= bars[j].low)) isL = false;
      }
      if (isH) highs.push({ index: i, time: bars[i].time, price: bars[i].high });
      if (isL) lows.push({ index: i, time: bars[i].time, price: bars[i].low });
    }
    return { highs, lows };
  }

  /* ---------------------------------------------------------------- A: structure */
  function biasStructure(closed, cfgIn) {
    const cfg = merge(CONFIG, cfgIn), sc = cfg.structure, n = sc.pivotBars;
    const need = Math.max(3 * (2 * n + 1), sc.minBars);
    if (closed.length < need) {
      return { state: 'insufficient', reason: 'only ' + closed.length + ' closed candles, structure needs ' + need, need };
    }
    const sw = swings(closed, n);
    if (sw.highs.length < 2 || sw.lows.length < 2) {
      return {
        state: 'insufficient', need, swings: sw,
        reason: 'fewer than 2 confirmed swing highs and lows (' + sw.highs.length + ' highs, ' + sw.lows.length + ' lows in ' + closed.length + ' candles)'
      };
    }
    const a = atr(closed, cfg.atrPeriod)[closed.length - 1];
    const tol = sc.equalTolAtr * (isNum(a) ? a : 0);
    const [H1, H2] = sw.highs.slice(-2).map(p => p.price), [L1, L2] = sw.lows.slice(-2).map(p => p.price);
    const hh = H2 > H1 + tol, lh = H2 < H1 - tol, hl = L2 > L1 + tol, ll = L2 < L1 - tol;
    const state = hh && hl ? 'up' : (lh && ll ? 'down' : 'range');
    const highWord = hh ? 'higher high' : (lh ? 'lower high' : 'equal highs');
    const lowWord = hl ? 'higher low' : (ll ? 'lower low' : 'equal lows');
    let reason;
    if (state === 'up') reason = 'higher high and higher low';
    else if (state === 'down') reason = 'lower high and lower low';
    else reason = highWord + ' with ' + lowWord + (hh && ll ? ' (expanding)' : (lh && hl ? ' (contracting)' : ''));
    const mixedText = highWord + ', ' + lowWord;    // e.g. "higher high, lower low"
    return {
      state, reason, mixedText, need, atr: a, tol, highs: [H1, H2], lows: [L1, L2], hh, lh, hl, ll, highWord, lowWord,
      lastHighIndex: sw.highs[sw.highs.length - 1].index, lastLowIndex: sw.lows[sw.lows.length - 1].index
    };
  }

  /* ---------------------------------------------------------------- B: trend (EMAs + slope band) */
  function biasTrend(closed, cfgIn) {
    const cfg = merge(CONFIG, cfgIn), tc = cfg.trend, last = closed.length - 1;
    const need = tc.warmupMult * tc.slow;
    if (closed.length < need) {
      return { state: 'insufficient', need, reason: 'only ' + closed.length + ' closed candles, the EMA ' + tc.fast + '/' + tc.slow + ' check needs ' + need };
    }
    const closes = closed.map(b => b.close);
    const f = ema(closes, tc.fast), s = ema(closes, tc.slow), a = atr(closed, cfg.atrPeriod);
    const fNow = f[last], sNow = s[last], fPrev = f[last - tc.slopeBars], aNow = a[last], close = closes[last];
    if (![fNow, sNow, fPrev, close].every(isNum)) return { state: 'insufficient', need, reason: 'moving averages not available' };
    const slope = aNow > 0 ? (fNow - fPrev) / aNow : 0;
    const above = close > fNow, below = close < fNow, rising = slope > tc.slopeBand, falling = slope < -tc.slopeBand;
    const stacked = fNow > sNow, stackedDown = fNow < sNow;
    const state = (above && stacked && rising) ? 'up' : ((below && stackedDown && falling) ? 'down' : 'range');
    const F = 'EMA' + tc.fast, S = 'EMA' + tc.slow;
    let reason;
    if (state === 'up') reason = 'price above rising ' + F + ', ' + F + ' over ' + S;
    else if (state === 'down') reason = 'price below falling ' + F + ', ' + F + ' under ' + S;
    else if (!rising && !falling) reason = F + ' is flat';
    else reason = 'price and EMAs not aligned';
    return { state, reason, need, close, fast: fNow, slow: sNow, slope, atr: aNow, above, below, rising, falling, stacked, stackedDown, fastName: F, slowName: S };
  }

  /* ---------------------------------------------------------------- C: combination */
  function whyTrendNotConfirming(structureState, t) {
    const F = t.fastName, S = t.slowName;
    if (structureState === 'up') {
      if (!t.above) return 'price below ' + F + ' (pullback)';
      if (!t.stacked) return F + ' not above ' + S;
      return F + ' not rising enough';
    }
    if (!t.below) return 'price above ' + F + ' (bounce)';
    if (!t.stackedDown) return F + ' not below ' + S;
    return F + ' not falling enough';
  }

  function biasCombined(closed, cfgIn) {
    const A = biasStructure(closed, cfgIn), B = biasTrend(closed, cfgIn);
    const out = { structure: A, trend: B };
    if (A.state === 'insufficient' || B.state === 'insufficient') {
      // Never a guess: one half missing means the two measures cannot agree, so no direction is called. The half that
      // could be computed is still named, so the reader sees why.
      const missing = A.state === 'insufficient' ? 'structure: ' + A.reason : 'EMA check: ' + B.reason;
      const other = A.state === 'insufficient'
        ? (B.state === 'insufficient' ? '' : ' (EMAs say ' + B.state + ', not enough on their own)')
        : ' (structure says ' + A.state + ', not enough on its own)';
      out.state = 'insufficient';
      out.detail = (A.state === 'insufficient' && B.state === 'insufficient' ? A.reason + '; ' + B.reason : missing) + other;
      out.reason = 'Insufficient data — ' + out.detail;
      return out;
    }
    let detail, state;
    if (A.state === B.state && A.state !== 'range') {
      state = A.state; detail = A.reason + '; ' + B.reason;
    } else if (A.state !== 'range' && B.state !== 'range') {
      state = 'range'; detail = 'conflict: structure ' + A.state + ', moving averages ' + B.state;
    } else if (A.state !== 'range') {
      state = 'range'; detail = 'structure ' + A.state + ', ' + whyTrendNotConfirming(A.state, B);
    } else if (B.state !== 'range') {
      state = 'range'; detail = 'structure mixed (' + A.mixedText + '), EMA trend ' + B.state;
    } else {
      state = 'range'; detail = 'structure mixed (' + A.mixedText + '), ' + B.reason;
    }
    out.state = state; out.detail = detail; out.reason = cap(state) + ' — ' + detail;
    return out;
  }

  /** Full result for one timeframe from raw (possibly forming-last) bars. */
  function computeTimeframe(tf, rawBars, nowMs, cfgIn) {
    const label = TIMEFRAMES[tf].label;
    const raw = Array.isArray(rawBars) ? rawBars : [];
    const closed = closedBars(raw, nowMs, tf);
    const forming = raw.length > closed.length ? raw[closed.length] : null;
    const base = {
      tf, label, closedCount: closed.length, forming,
      lastClosedTime: closed.length ? closed[closed.length - 1].time : null,
      nextCloseMs: nextCloseMs(tf, nowMs)
    };
    const bad = validateBars(closed);
    if (bad) {
      const detail = 'bad data: ' + bad;
      return Object.assign(base, {
        state: 'insufficient', detail, reason: 'Insufficient data — ' + detail,
        structure: { state: 'insufficient', reason: detail }, trend: { state: 'insufficient', reason: detail }
      });
    }
    const res = biasCombined(closed, cfgIn);
    if (res.state === 'insufficient') {
      res.detail = label + ': ' + res.detail;
      res.reason = 'Insufficient data — ' + res.detail;
    }
    return Object.assign(base, res);
  }

  /* ---------------------------------------------------------------- overall line (docs/HTF_BIAS_DESIGN.md section 6) */
  function stateOf(x) { return x && typeof x === 'object' ? x.state : x; }
  function listJoin(a) { return a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function overall(wIn, dIn, hIn) {
    const W = stateOf(wIn), D = stateOf(dIn), H = stateOf(hIn), names = ['Weekly', 'Daily', '4H'];
    const st = [W, D, H], valid = s => s === 'up' || s === 'down' || s === 'range';
    const missing = names.filter((n, i) => !valid(st[i]));
    if (missing.length) return { id: 'insufficient', text: 'Not enough data for ' + listJoin(missing), detail: '' };
    const dir = s => s === 'up' || s === 'down';
    if (W === D && D === H && dir(W)) return { id: 'all_agree', text: 'Weekly, Daily and 4H ' + W, detail: '' };
    if (W === D && dir(W)) {
      if (H === 'range') return { id: 'wd_h4_range', text: 'Weekly and Daily ' + W + ', 4H ranging', detail: '' };
      return { id: 'wd_h4_counter', text: 'Weekly and Daily ' + W + ', 4H counter-trend', detail: '' };
    }
    if (dir(W) && dir(D)) return { id: 'wd_disagree', text: 'Weekly and Daily disagree', detail: '' };
    if (dir(W) && D === 'range') return { id: 'w_dir_d_range', text: 'Weekly ' + W + ', Daily ranging', detail: '' };
    if (W === 'range' && dir(D)) return { id: 'w_range_d_dir', text: 'Weekly ranging, Daily ' + D, detail: '' };
    if (W === 'range' && D === 'range' && H === 'range') return { id: 'all_range', text: 'Weekly, Daily and 4H ranging', detail: '' };
    return { id: 'mixed', text: 'Mixed', detail: 'Weekly and Daily ranging, 4H ' + H };
  }

  return {
    CONFIG, ORDER, TIMEFRAMES, DAY, WEEK,
    openOfMs, nextCloseMs, formatCountdown,
    parseKlines, closedBars, validateBars,
    ema, rma, atr, swings,
    biasStructure, biasTrend, biasCombined, computeTimeframe, overall
  };
});
