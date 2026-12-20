/**
 * SmcEmaPivotIndicator.js
 * Pure OHLC calculation module for:
 *   - Smart Money Concepts (SMC): Swing/Internal BOS & CHoCH, Strong/Weak H/L,
 *     Internal & Swing Order Blocks (with close-breach removal), EQH/EQL, FVG, Trend.
 *   - 5 EMAs: 10, 20, 50, 100, 200.
 *   - Pivot Points: Classic & Fibonacci from prior completed D / W / M periods.
 *
 * Zero DOM dependencies; works in both browser (window.SmcEmaPivotIndicator)
 * and Node.js (module.exports).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SmcEmaPivotIndicator = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const STORAGE_KEY = 'cq_default_smcEmaPivot';

  const DEFAULT_CONFIG = {
    enabled: false,
    // SMC
    mode: 'Historical',          // 'Historical' | 'Present'
    style: 'Colored',            // 'Colored' | 'Monochrome'
    show_trend: false,
    show_internals: true,
    show_ibull: 'All',           // 'All' | 'BOS' | 'CHoCH'
    show_ibear: 'All',           // 'All' | 'BOS' | 'CHoCH'
    ifilter_confluence: false,
    ibullColor: '#089981',
    ibearColor: '#f23645',
    internalLength: 5,
    show_Structure: true,
    show_bull: 'All',            // 'All' | 'BOS' | 'CHoCH'
    show_bear: 'All',            // 'All' | 'BOS' | 'CHoCH'
    bullColor: '#089981',
    bearColor: '#f23645',
    swingLength: 50,
    show_swings: false,
    show_hl_swings: true,
    show_iob: true,
    iob_showlast: 5,
    iobBullColor: '#3179f5',
    iobBearColor: '#f77c80',
    show_ob: false,
    ob_showlast: 5,
    obBullColor: '#1848cc',
    obBearColor: '#b22833',
    ob_filter: 'Atr',            // 'Atr' | 'Cumulative Mean Range'
    show_eq: true,
    eq_len: 3,
    eq_threshold: 0.1,
    show_fvg: false,
    fvg_auto: true,
    fvg_extend: 1,
    fvgBullColor: '#00ff68',
    fvgBearColor: '#ff0008',
    // EMAs
    emaWidth: 2,
    showEma10: true,
    ema10Color: '#ef4444',
    showEma20: true,
    ema20Color: '#22c55e',
    showEma50: true,
    ema50Color: '#3b82f6',
    showEma100: true,
    ema100Color: '#a855f7',
    showEma200: true,
    ema200Color: '#f97316',
    // Pivot Points
    showD_classic: false,
    showW_classic: false,
    showM_classic: false,
    showD_fib: true,
    showW_fib: true,
    showM_fib: false,
    pivotDColor: '#38bdf8',
    pivotWColor: '#f59e0b',
    pivotMColor: '#c084fc'
  };

  function cloneConfig(cfg) {
    return Object.assign({}, DEFAULT_CONFIG, cfg || {});
  }

  function validateConfig(raw) {
    const c = cloneConfig(raw);
    c.enabled = Boolean(c.enabled);
    c.mode = c.mode === 'Present' ? 'Present' : 'Historical';
    c.style = c.style === 'Monochrome' ? 'Monochrome' : 'Colored';
    c.ob_filter = c.ob_filter === 'Cumulative Mean Range' ? 'Cumulative Mean Range' : 'Atr';
    c.internalLength = Math.max(2, Math.min(50, Math.round(Number(c.internalLength) || 5)));
    c.swingLength = Math.max(5, Math.min(200, Math.round(Number(c.swingLength) || 50)));
    c.iob_showlast = Math.max(1, Math.min(25, Math.round(Number(c.iob_showlast) || 5)));
    c.ob_showlast = Math.max(1, Math.min(25, Math.round(Number(c.ob_showlast) || 5)));
    c.eq_len = Math.max(1, Math.min(20, Math.round(Number(c.eq_len) || 3)));
    c.eq_threshold = Math.max(0.01, Math.min(2.0, Number(c.eq_threshold) || 0.1));
    c.fvg_extend = Math.max(0, Math.min(20, Math.round(Number(c.fvg_extend) || 1)));
    c.emaWidth = Math.max(1, Math.min(6, Math.round(Number(c.emaWidth) || 2)));
    return c;
  }

  function saveDefaultConfig(cfg, storage) {
    const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!store) return false;
    const clean = validateConfig(cfg);
    store.setItem(STORAGE_KEY, JSON.stringify(clean));
    return true;
  }

  function loadDefaultConfig(storage) {
    const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!store) return cloneConfig();
    try {
      const raw = store.getItem(STORAGE_KEY);
      if (!raw) return cloneConfig();
      return validateConfig(JSON.parse(raw));
    } catch (_) {
      return cloneConfig();
    }
  }

  // ---------------- EMAs ----------------
  function calcEmaSeries(candles, period) {
    const out = [];
    if (!Array.isArray(candles) || candles.length < period || period < 1) return out;
    let sum = 0;
    for (let i = 0; i < period; i++) sum += candles[i].close;
    let ema = sum / period;
    out.push({ time: candles[period - 1].time, value: ema });
    const k = 2 / (period + 1);
    for (let i = period; i < candles.length; i++) {
      ema = candles[i].close * k + ema * (1 - k);
      out.push({ time: candles[i].time, value: ema });
    }
    return out;
  }

  function computeEMAs(candles, cfg) {
    const c = validateConfig(cfg);
    return {
      ema10: c.showEma10 ? calcEmaSeries(candles, 10) : [],
      ema20: c.showEma20 ? calcEmaSeries(candles, 20) : [],
      ema50: c.showEma50 ? calcEmaSeries(candles, 50) : [],
      ema100: c.showEma100 ? calcEmaSeries(candles, 100) : [],
      ema200: c.showEma200 ? calcEmaSeries(candles, 200) : []
    };
  }

  // ---------------- Pivot Points ----------------
  function getPeriodKey(timeSec, tf) {
    const d = new Date(timeSec * 1000);
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth();
    const day = d.getUTCDate();
    if (tf === 'D') return `${y}-${m}-${day}`;
    if (tf === 'M') return `${y}-${m}`;
    // ISO week key (Monday-based UTC)
    const utcDay = d.getUTCDay() || 7;
    const monday = new Date(Date.UTC(y, m, day - utcDay + 1));
    return `${monday.getUTCFullYear()}-${monday.getUTCMonth()}-${monday.getUTCDate()}`;
  }

  function getPriorCompletedPeriodOHLC(candles, tf) {
    if (!Array.isArray(candles) || candles.length === 0) return null;
    const groups = [];
    let curKey = null;
    let cur = null;
    for (let i = 0; i < candles.length; i++) {
      const bar = candles[i];
      const key = getPeriodKey(bar.time, tf);
      if (key !== curKey) {
        if (cur) groups.push(cur);
        curKey = key;
        cur = { key, high: bar.high, low: bar.low, close: bar.close, startTime: bar.time };
      } else {
        if (bar.high > cur.high) cur.high = bar.high;
        if (bar.low < cur.low) cur.low = bar.low;
        cur.close = bar.close;
      }
    }
    if (cur) groups.push(cur);
    if (groups.length < 2) return null;
    return groups[groups.length - 2]; // prior completed period
  }

  function calcClassicLevels(ohlc, tf, color) {
    const pp = (ohlc.high + ohlc.low + ohlc.close) / 3;
    const r1 = 2 * pp - ohlc.low;
    const s1 = 2 * pp - ohlc.high;
    const r2 = pp + (ohlc.high - ohlc.low);
    const s2 = pp - (ohlc.high - ohlc.low);
    const r3 = ohlc.high + 2 * (pp - ohlc.low);
    const s3 = ohlc.low - 2 * (ohlc.high - pp);
    return [
      { label: `PP[${tf}]`, price: pp, color, tf, kind: 'classic' },
      { label: `R1[${tf}]`, price: r1, color, tf, kind: 'classic' },
      { label: `R2[${tf}]`, price: r2, color, tf, kind: 'classic' },
      { label: `R3[${tf}]`, price: r3, color, tf, kind: 'classic' },
      { label: `S1[${tf}]`, price: s1, color, tf, kind: 'classic' },
      { label: `S2[${tf}]`, price: s2, color, tf, kind: 'classic' },
      { label: `S3[${tf}]`, price: s3, color, tf, kind: 'classic' }
    ];
  }

  function calcFibLevels(ohlc, tf, color) {
    const pp = (ohlc.high + ohlc.low + ohlc.close) / 3;
    const rng = ohlc.high - ohlc.low;
    return [
      { label: `PP[${tf}]`, price: pp, color, tf, kind: 'fib' },
      { label: `R1[${tf}]`, price: pp + 0.382 * rng, color, tf, kind: 'fib' },
      { label: `R2[${tf}]`, price: pp + 0.618 * rng, color, tf, kind: 'fib' },
      { label: `R3[${tf}]`, price: pp + 1.0 * rng, color, tf, kind: 'fib' },
      { label: `S1[${tf}]`, price: pp - 0.382 * rng, color, tf, kind: 'fib' },
      { label: `S2[${tf}]`, price: pp - 0.618 * rng, color, tf, kind: 'fib' },
      { label: `S3[${tf}]`, price: pp - 1.0 * rng, color, tf, kind: 'fib' }
    ];
  }

  function computePivots(candles, cfg) {
    const c = validateConfig(cfg);
    const levels = [];
    const specs = [
      { tf: 'D', classic: c.showD_classic, fib: c.showD_fib, color: c.pivotDColor },
      { tf: 'W', classic: c.showW_classic, fib: c.showW_fib, color: c.pivotWColor },
      { tf: 'M', classic: c.showM_classic, fib: c.showM_fib, color: c.pivotMColor }
    ];
    for (const s of specs) {
      if (!s.classic && !s.fib) continue;
      const ohlc = getPriorCompletedPeriodOHLC(candles, s.tf);
      if (!ohlc) continue;
      if (s.classic) levels.push(...calcClassicLevels(ohlc, s.tf, s.color));
      if (s.fib) levels.push(...calcFibLevels(ohlc, s.tf, s.color));
    }
    return levels;
  }

  // ---------------- SMC Helpers ----------------
  function calcAtrSeries(candles, period) {
    const n = candles.length;
    const atr = new Array(n).fill(0);
    if (n === 0) return atr;
    let sumTr = 0;
    for (let i = 0; i < n; i++) {
      const prevClose = i > 0 ? candles[i - 1].close : candles[i].close;
      const tr = Math.max(
        candles[i].high - candles[i].low,
        Math.abs(candles[i].high - prevClose),
        Math.abs(candles[i].low - prevClose)
      );
      if (i < period) {
        sumTr += tr;
        atr[i] = sumTr / (i + 1);
      } else {
        atr[i] = (atr[i - 1] * (period - 1) + tr) / period;
      }
    }
    return atr;
  }

  function calcCumMeanRange(candles) {
    const n = candles.length;
    const out = new Array(n).fill(0);
    let sum = 0;
    for (let i = 0; i < n; i++) {
      sum += (candles[i].high - candles[i].low);
      out[i] = sum / (i + 1);
    }
    return out;
  }

  /**
   * Detects swing legs (leg = 0 for high, leg = 1 for low) at bar i - length.
   */
  function detectSwings(candles, length) {
    const n = candles.length;
    const legs = new Array(n).fill(0);
    const pivots = []; // { index, time, price, isHigh }
    let prevLeg = 0;
    for (let i = length; i < n; i++) {
      const idx = i - length;
      const h = candles[idx].high;
      const l = candles[idx].low;
      let isHighest = true;
      let isLowest = true;
      for (let j = idx + 1; j <= i; j++) {
        if (candles[j].high >= h) isHighest = false;
        if (candles[j].low <= l) isLowest = false;
        if (!isHighest && !isLowest) break;
      }
      let leg = prevLeg;
      if (isHighest) leg = 0;
      else if (isLowest) leg = 1;
      legs[i] = leg;
      if (leg !== prevLeg) {
        pivots.push({
          index: idx,
          time: candles[idx].time,
          price: leg === 0 ? h : l,
          isHigh: leg === 0
        });
        prevLeg = leg;
      }
    }
    return pivots;
  }

  function computeSMC(candles, cfg) {
    const c = validateConfig(cfg);
    const n = candles.length;
    const result = {
      structures: [],     // { kind: 'BOS'|'CHoCH', isInternal, dir: 1|-1, startIdx, endIdx, startTime, endTime, price, color }
      swingLabels: [],    // { index, time, price, text: 'HH'|'LH'|'HL'|'LL', isHigh }
      hlSwings: [],       // { text: 'Strong High'|'Weak High'|'Strong Low'|'Weak Low', price, startIdx, startTime, isHigh }
      internalOBs: [],    // { dir: 1|-1, top, bottom, startIdx, startTime, color }
      swingOBs: [],       // { dir: 1|-1, top, bottom, startIdx, startTime, color }
      eqLevels: [],       // { text: 'EQH'|'EQL', startIdx, endIdx, startTime, endTime, price }
      fvgs: [],           // { dir: 1|-1, top, bottom, startIdx, startTime, endIdx, endTime, color }
      trendColors: []     // { time, color }
    };
    if (n < 5) return result;

    const atr200 = calcAtrSeries(candles, 200);
    const cmr = calcCumMeanRange(candles);
    const volatility = c.ob_filter === 'Atr' ? atr200 : cmr;

    const monoBull = '#b2b5be';
    const monoBear = '#5d606b';
    const ibullColor = c.style === 'Monochrome' ? monoBull : c.ibullColor;
    const ibearColor = c.style === 'Monochrome' ? monoBear : c.ibearColor;
    const bullColor = c.style === 'Monochrome' ? monoBull : c.bullColor;
    const bearColor = c.style === 'Monochrome' ? monoBear : c.bearColor;

    // --- Helper to process structure + OBs for a given pivot list ---
    function processStructure(pivots, isInternal) {
      let lastHigh = null;
      let lastLow = null;
      let prevHigh = null;
      let prevLow = null;
      let trend = 0; // 1 = bull, -1 = bear
      const activeOBs = [];
      const structures = [];
      const swingLabels = [];

      let pIdx = 0;
      for (let i = 1; i < n; i++) {
        while (pIdx < pivots.length && pivots[pIdx].index <= i) {
          const p = pivots[pIdx++];
          if (p.isHigh) {
            if (!isInternal && c.show_swings) {
              const lbl = !lastHigh || p.price > lastHigh.price ? 'HH' : 'LH';
              swingLabels.push({ index: p.index, time: p.time, price: p.price, text: lbl, isHigh: true });
            }
            prevHigh = lastHigh;
            lastHigh = { ...p, crossed: false };
          } else {
            if (!isInternal && c.show_swings) {
              const lbl = !lastLow || p.price < lastLow.price ? 'LL' : 'HL';
              swingLabels.push({ index: p.index, time: p.time, price: p.price, text: lbl, isHigh: false });
            }
            prevLow = lastLow;
            lastLow = { ...p, crossed: false };
          }
        }

        const close = candles[i].close;
        const prevClose = candles[i - 1].close;

        // Break existing OBs on close breach
        for (let k = activeOBs.length - 1; k >= 0; k--) {
          const ob = activeOBs[k];
          if (ob.dir === 1 && close < ob.bottom) activeOBs.splice(k, 1);
          else if (ob.dir === -1 && close > ob.top) activeOBs.splice(k, 1);
        }

        // Bullish break
        if (lastHigh && !lastHigh.crossed && close > lastHigh.price && prevClose <= lastHigh.price) {
          const kind = trend === -1 ? 'CHoCH' : 'BOS';
          trend = 1;
          lastHigh.crossed = true;

          const allow = isInternal
            ? (c.show_internals && (c.show_ibull === 'All' || c.show_ibull === kind))
            : (c.show_Structure && (c.show_bull === 'All' || c.show_bull === kind));

          if (allow) {
            structures.push({
              kind,
              isInternal,
              dir: 1,
              startIdx: lastHigh.index,
              endIdx: i,
              startTime: lastHigh.time,
              endTime: candles[i].time,
              price: lastHigh.price,
              color: isInternal ? ibullColor : bullColor
            });
          }

          // Store Order Block (lowest candle between lastHigh.index and i)
          if ((isInternal && c.show_iob) || (!isInternal && c.show_ob)) {
            let minIdx = lastHigh.index;
            for (let j = lastHigh.index; j < i; j++) {
              if (candles[j].low < candles[minIdx].low) minIdx = j;
            }
            const bar = candles[minIdx];
            const vol = volatility[minIdx] || 0;
            const highVal = (bar.high - bar.low) >= 2 * vol ? bar.low + vol : bar.high;
            activeOBs.push({
              dir: 1,
              top: highVal,
              bottom: bar.low,
              startIdx: minIdx,
              startTime: bar.time,
              color: isInternal ? c.iobBullColor : c.obBullColor
            });
          }
        }

        // Bearish break
        if (lastLow && !lastLow.crossed && close < lastLow.price && prevClose >= lastLow.price) {
          const kind = trend === 1 ? 'CHoCH' : 'BOS';
          trend = -1;
          lastLow.crossed = true;

          const allow = isInternal
            ? (c.show_internals && (c.show_ibear === 'All' || c.show_ibear === kind))
            : (c.show_Structure && (c.show_bear === 'All' || c.show_bear === kind));

          if (allow) {
            structures.push({
              kind,
              isInternal,
              dir: -1,
              startIdx: lastLow.index,
              endIdx: i,
              startTime: lastLow.time,
              endTime: candles[i].time,
              price: lastLow.price,
              color: isInternal ? ibearColor : bearColor
            });
          }

          // Store Order Block (highest candle between lastLow.index and i)
          if ((isInternal && c.show_iob) || (!isInternal && c.show_ob)) {
            let maxIdx = lastLow.index;
            for (let j = lastLow.index; j < i; j++) {
              if (candles[j].high > candles[maxIdx].high) maxIdx = j;
            }
            const bar = candles[maxIdx];
            const vol = volatility[maxIdx] || 0;
            const lowVal = (bar.high - bar.low) >= 2 * vol ? bar.high - vol : bar.low;
            activeOBs.push({
              dir: -1,
              top: bar.high,
              bottom: lowVal,
              startIdx: maxIdx,
              startTime: bar.time,
              color: isInternal ? c.iobBearColor : c.obBearColor
            });
          }
        }
      }

      return { structures, swingLabels, activeOBs, lastHigh, lastLow, trend };
    }

    const internalPivots = detectSwings(candles, c.internalLength);
    const swingPivots = detectSwings(candles, c.swingLength);

    const intRes = processStructure(internalPivots, true);
    const swgRes = processStructure(swingPivots, false);

    if (c.mode === 'Present') {
      if (intRes.structures.length) result.structures.push(intRes.structures[intRes.structures.length - 1]);
      if (swgRes.structures.length) result.structures.push(swgRes.structures[swgRes.structures.length - 1]);
    } else {
      result.structures.push(...intRes.structures, ...swgRes.structures);
    }

    result.swingLabels = swgRes.swingLabels;

    if (c.show_hl_swings) {
      if (swgRes.lastHigh) {
        result.hlSwings.push({
          text: swgRes.trend === -1 ? 'Strong High' : 'Weak High',
          price: swgRes.lastHigh.price,
          startIdx: swgRes.lastHigh.index,
          startTime: swgRes.lastHigh.time,
          isHigh: true
        });
      }
      if (swgRes.lastLow) {
        result.hlSwings.push({
          text: swgRes.trend === 1 ? 'Strong Low' : 'Weak Low',
          price: swgRes.lastLow.price,
          startIdx: swgRes.lastLow.index,
          startTime: swgRes.lastLow.time,
          isHigh: false
        });
      }
    }

    result.internalOBs = intRes.activeOBs.slice(-c.iob_showlast);
    result.swingOBs = swgRes.activeOBs.slice(-c.ob_showlast);

    // EQH / EQL
    if (c.show_eq) {
      const eqPivots = detectSwings(candles, c.eq_len);
      let prevH = null;
      let prevL = null;
      for (const p of eqPivots) {
        const tol = (atr200[p.index] || 0) * c.eq_threshold;
        if (p.isHigh) {
          if (prevH && Math.abs(p.price - prevH.price) <= tol) {
            result.eqLevels.push({
              text: 'EQH',
              startIdx: prevH.index,
              endIdx: p.index,
              startTime: prevH.time,
              endTime: p.time,
              price: p.price
            });
          }
          prevH = p;
        } else {
          if (prevL && Math.abs(p.price - prevL.price) <= tol) {
            result.eqLevels.push({
              text: 'EQL',
              startIdx: prevL.index,
              endIdx: p.index,
              startTime: prevL.time,
              endTime: p.time,
              price: p.price
            });
          }
          prevL = p;
        }
      }
    }

    // FVG (3-candle imbalance)
    if (c.show_fvg) {
      const fvgs = [];
      for (let i = 2; i < n; i++) {
        const c0 = candles[i - 2];
        const c2 = candles[i];
        if (c2.low > c0.high) {
          fvgs.push({
            dir: 1,
            top: c2.low,
            bottom: c0.high,
            startIdx: i - 2,
            startTime: c0.time,
            endIdx: Math.min(n - 1, i + c.fvg_extend),
            endTime: candles[Math.min(n - 1, i + c.fvg_extend)].time,
            color: c.fvgBullColor
          });
        } else if (c2.high < c0.low) {
          fvgs.push({
            dir: -1,
            top: c0.low,
            bottom: c2.high,
            startIdx: i - 2,
            startTime: c0.time,
            endIdx: Math.min(n - 1, i + c.fvg_extend),
            endTime: candles[Math.min(n - 1, i + c.fvg_extend)].time,
            color: c.fvgBearColor
          });
        }
      }
      result.fvgs = fvgs.slice(-20);
    }

    // Trend candle coloring
    if (c.show_trend) {
      const dir = intRes.trend || swgRes.trend || 0;
      const col = dir === 1 ? bullColor : dir === -1 ? bearColor : null;
      if (col) {
        result.trendColors = candles.map(bar => ({ time: bar.time, color: col }));
      }
    }

    return result;
  }

  function computeAll(candles, cfg) {
    const c = validateConfig(cfg);
    return {
      emas: computeEMAs(candles, c),
      pivots: computePivots(candles, c),
      smc: computeSMC(candles, c)
    };
  }

  return {
    STORAGE_KEY,
    DEFAULT_CONFIG,
    cloneConfig,
    validateConfig,
    saveDefaultConfig,
    loadDefaultConfig,
    computeEMAs,
    computePivots,
    computeSMC,
    computeAll
  };
}));
