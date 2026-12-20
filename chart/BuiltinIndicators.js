/**
 * ClassiQa Chart — Built-in Technical Indicator Library
 * Universal module (Browser window.ClassiQaBuiltinIndicators + Node module.exports)
 * containing pure calculation primitives, 10 new standard indicator definitions,
 * and unified catalog/settings schemas for all 15 built-in indicators.
 */
(function (root) {
  'use strict';

  const HEX_COLOR_RE = /^#([0-9A-Fa-f]{6})$/;
  const ALL_SOURCES = ['close', 'open', 'high', 'low', 'hl2', 'hlc3', 'ohlc4', 'hlcc4'];
  const CCI_SOURCES = ['hlc3', 'close', 'hl2', 'ohlc4'];
  const VWAP_ANCHORS = ['session', 'week', 'month', 'all'];
  const SMOOTHING_TYPES = ['none', 'sma', 'sma_bb', 'ema', 'smma', 'wma', 'vwma'];
  const TIMEFRAME_VALUES = ['chart', '1m', '3m', '5m', '15m', '30m', '1h', '4h', '1d', '1w'];
  const PRECISION_VALUES = ['default', '0', '1', '2', '3', '4', '5', '6', '7', '8'];
  const LINE_STYLES = ['solid', 'dashed', 'dotted'];
  const PLOT_TYPES = [
    'line',
    'line_breaks',
    'step_line',
    'step_line_breaks',
    'step_line_diamonds',
    'histogram',
    'cross',
    'area',
    'area_breaks',
    'columns',
    'circles'
  ];

  const SOURCE_OPTIONS = [
    { value: 'close', label: 'Close' },
    { value: 'open', label: 'Open' },
    { value: 'high', label: 'High' },
    { value: 'low', label: 'Low' },
    { value: 'hl2', label: 'HL2' },
    { value: 'hlc3', label: 'HLC3' },
    { value: 'ohlc4', label: 'OHLC4' },
    { value: 'hlcc4', label: 'HLCC4' }
  ];

  const SMOOTHING_TYPE_OPTIONS = [
    { value: 'none', label: 'None' },
    { value: 'sma', label: 'SMA' },
    { value: 'sma_bb', label: 'SMA + Bollinger Bands' },
    { value: 'ema', label: 'EMA' },
    { value: 'smma', label: 'SMMA (RMA)' },
    { value: 'wma', label: 'WMA' },
    { value: 'vwma', label: 'VWMA' }
  ];

  const TIMEFRAME_OPTIONS = [
    { value: 'chart', label: 'Chart' },
    { value: '1m', label: '1m' },
    { value: '3m', label: '3m' },
    { value: '5m', label: '5m' },
    { value: '15m', label: '15m' },
    { value: '30m', label: '30m' },
    { value: '1h', label: '1H' },
    { value: '4h', label: '4H' },
    { value: '1d', label: '1D' },
    { value: '1w', label: '1W' }
  ];

  const PRECISION_OPTIONS = [
    { value: 'default', label: 'Default' },
    { value: '0', label: '1/1' },
    { value: '1', label: '1/10' },
    { value: '2', label: '1/100' },
    { value: '3', label: '1/1000' },
    { value: '4', label: '1/10000' },
    { value: '5', label: '1/100000' },
    { value: '6', label: '1/1000000' },
    { value: '7', label: '1/10000000' },
    { value: '8', label: '1/100000000' }
  ];

  const CCI_SOURCE_OPTIONS = [
    { value: 'hlc3', label: 'HLC3: (H + L + C) / 3' },
    { value: 'close', label: 'Close' },
    { value: 'hl2', label: 'HL2: (H + L) / 2' },
    { value: 'ohlc4', label: 'OHLC4: (O + H + L + C) / 4' }
  ];

  const VWAP_ANCHOR_OPTIONS = [
    { value: 'session', label: 'Session (Daily UTC)' },
    { value: 'week', label: 'Week (Monday UTC)' },
    { value: 'month', label: 'Month (UTC)' },
    { value: 'all', label: 'All Loaded Bars' }
  ];

  function clampWidth(val, fallback) {
    const n = parseInt(val, 10);
    return Number.isFinite(n) ? Math.min(4, Math.max(1, n)) : fallback;
  }

  function clampOpacity(val, fallback = 100) {
    const n = parseInt(val, 10);
    return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : fallback;
  }

  function validHex(val, fallback) {
    return (typeof val === 'string' && HEX_COLOR_RE.test(val)) ? val : fallback;
  }

  function hexToRgba(hex, alpha) {
    const clean = validHex(hex, '#26B8FF');
    const r = parseInt(clean.slice(1, 3), 16);
    const g = parseInt(clean.slice(3, 5), 16);
    const b = parseInt(clean.slice(5, 7), 16);
    const a = Math.max(0, Math.min(1, Number.isFinite(alpha) ? alpha : 0.1));
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  }

  function formatColorWithOpacity(hex, opacity) {
    const clean = validHex(hex, '#26B8FF');
    const op = clampOpacity(opacity, 100);
    if (op >= 100) return clean;
    const alpha = Math.round(op) / 100;
    return hexToRgba(clean, alpha);
  }

  function formatValueWithPrecision(val, precision, fallbackFmt) {
    const num = Number(val);
    if (!Number.isFinite(num)) return '—';
    const pStr = precision == null ? 'default' : String(precision);
    if (pStr !== 'default' && PRECISION_VALUES.includes(pStr)) {
      const p = parseInt(pStr, 10);
      return num.toLocaleString('en-US', { minimumFractionDigits: p, maximumFractionDigits: p });
    }
    if (typeof fallbackFmt === 'function') return fallbackFmt(num);
    return num.toFixed(2);
  }

  function extractSource(candles, source) {
    const src = String(source || 'close').toLowerCase();
    switch (src) {
      case 'open': return candles.map(c => Number(c.open));
      case 'high': return candles.map(c => Number(c.high));
      case 'low': return candles.map(c => Number(c.low));
      case 'hl2': return candles.map(c => (Number(c.high) + Number(c.low)) * 0.5);
      case 'hlc3': return candles.map(c => (Number(c.high) + Number(c.low) + Number(c.close)) / 3);
      case 'ohlc4': return candles.map(c => (Number(c.open) + Number(c.high) + Number(c.low) + Number(c.close)) * 0.25);
      case 'hlcc4': return candles.map(c => (Number(c.high) + Number(c.low) + Number(c.close) * 2) * 0.25);
      case 'close':
      default:
        return candles.map(c => Number(c.close));
    }
  }

  function smaArray(values, period) {
    const n = values.length;
    const L = Math.max(1, Math.floor(period));
    const out = new Array(n).fill(null);
    if (!n) return out;
    let sum = 0;
    let invalidCount = 0;
    for (let i = 0; i < n; i++) {
      const v = values[i];
      if (v == null || !Number.isFinite(v)) invalidCount++;
      else sum += v;
      if (i >= L) {
        const old = values[i - L];
        if (old == null || !Number.isFinite(old)) invalidCount--;
        else sum -= old;
      }
      if (i >= L - 1 && invalidCount === 0) {
        out[i] = sum / L;
      }
    }
    return out;
  }

  function emaArray(values, period) {
    const n = values.length;
    const L = Math.max(1, Math.floor(period));
    const out = new Array(n).fill(null);
    if (!n) return out;
    const k = 2 / (L + 1);
    let prev = null;
    let seedSum = 0;
    let seedCount = 0;
    for (let i = 0; i < n; i++) {
      const v = values[i];
      if (v == null || !Number.isFinite(v)) continue;
      if (prev === null) {
        seedSum += v;
        seedCount++;
        if (seedCount === L) {
          prev = seedSum / L;
          out[i] = prev;
        }
      } else {
        prev = v * k + prev * (1 - k);
        out[i] = prev;
      }
    }
    return out;
  }

  function rmaArray(values, period) {
    const n = values.length;
    const L = Math.max(1, Math.floor(period));
    const out = new Array(n).fill(null);
    if (!n) return out;
    const alpha = 1 / L;
    let prev = null;
    let seedSum = 0;
    let seedCount = 0;
    for (let i = 0; i < n; i++) {
      const v = values[i];
      if (v == null || !Number.isFinite(v)) continue;
      if (prev === null) {
        seedSum += v;
        seedCount++;
        if (seedCount === L) {
          prev = seedSum / L;
          out[i] = prev;
        }
      } else {
        prev = alpha * v + (1 - alpha) * prev;
        out[i] = prev;
      }
    }
    return out;
  }

  function trueRangeArray(candles) {
    const n = candles.length;
    const out = new Array(n).fill(null);
    for (let i = 0; i < n; i++) {
      const h = Number(candles[i].high);
      const l = Number(candles[i].low);
      if (!Number.isFinite(h) || !Number.isFinite(l)) continue;
      if (i === 0) {
        out[i] = h - l;
      } else {
        const pc = Number(candles[i - 1].close);
        out[i] = Number.isFinite(pc)
          ? Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc))
          : (h - l);
      }
    }
    return out;
  }

  function toSeriesData(times, vals) {
    const res = [];
    for (let i = 0; i < vals.length; i++) {
      if (vals[i] !== null && vals[i] !== undefined && Number.isFinite(vals[i])) {
        res.push({ time: times[i], value: vals[i] });
      }
    }
    return res;
  }

  function getVwapBucket(timeSec, anchor) {
    if (anchor === 'all') return 0;
    const t = Number(timeSec) || 0;
    if (anchor === 'week') {
      // Unix epoch 1970-01-01 was Thursday; +3 days aligns bucket boundary to Monday 00:00 UTC.
      return Math.floor((t + 3 * 86400) / (7 * 86400));
    }
    if (anchor === 'month') {
      const d = new Date(t * 1000);
      return d.getUTCFullYear() * 12 + d.getUTCMonth();
    }
    return Math.floor(t / 86400);
  }

  function wmaArray(values, period) {
    const n = values.length;
    const L = Math.max(1, Math.floor(period));
    const out = new Array(n).fill(null);
    if (!n) return out;
    const denom = (L * (L + 1)) / 2;
    for (let i = L - 1; i < n; i++) {
      let wSum = 0;
      let ok = true;
      for (let j = 0; j < L; j++) {
        const v = values[i - L + 1 + j];
        if (v == null || !Number.isFinite(v)) { ok = false; break; }
        wSum += v * (j + 1);
      }
      if (ok) out[i] = wSum / denom;
    }
    return out;
  }

  function vwmaArray(values, volumes, period) {
    const n = values.length;
    const L = Math.max(1, Math.floor(period));
    const out = new Array(n).fill(null);
    if (!n) return out;
    for (let i = L - 1; i < n; i++) {
      let sumPV = 0;
      let sumV = 0;
      let sumVal = 0;
      let ok = true;
      for (let j = 0; j < L; j++) {
        const idx = i - j;
        const v = values[idx];
        if (v == null || !Number.isFinite(v)) { ok = false; break; }
        const vol = volumes && Number.isFinite(Number(volumes[idx])) ? Math.max(0, Number(volumes[idx])) : 0;
        sumPV += v * vol;
        sumV += vol;
        sumVal += v;
      }
      if (ok) out[i] = sumV > 0 ? (sumPV / sumV) : (sumVal / L);
    }
    return out;
  }

  function stdevArray(values, period, meanArr) {
    const n = values.length;
    const L = Math.max(1, Math.floor(period));
    const means = meanArr || smaArray(values, L);
    const out = new Array(n).fill(null);
    for (let i = L - 1; i < n; i++) {
      const m = means[i];
      if (m == null || !Number.isFinite(m)) continue;
      let acc = 0;
      let ok = true;
      for (let j = 0; j < L; j++) {
        const v = values[i - j];
        if (v == null || !Number.isFinite(v)) { ok = false; break; }
        const d = v - m;
        acc += d * d;
      }
      if (ok) out[i] = Math.sqrt(acc / L);
    }
    return out;
  }

  function computeSmoothing(baseVals, volumes, smoothingType, smoothingLength, bbStdDev) {
    const type = SMOOTHING_TYPES.includes(smoothingType) ? smoothingType : 'none';
    const L = Math.max(1, Math.floor(Number(smoothingLength) || 14));
    const mult = Number.isFinite(Number(bbStdDev)) ? Number(bbStdDev) : 2;
    if (type === 'none') {
      return { smoothingVals: null, bbUpperVals: null, bbLowerVals: null };
    }
    if (type === 'sma') {
      return { smoothingVals: smaArray(baseVals, L), bbUpperVals: null, bbLowerVals: null };
    }
    if (type === 'ema') {
      return { smoothingVals: emaArray(baseVals, L), bbUpperVals: null, bbLowerVals: null };
    }
    if (type === 'smma') {
      return { smoothingVals: rmaArray(baseVals, L), bbUpperVals: null, bbLowerVals: null };
    }
    if (type === 'wma') {
      return { smoothingVals: wmaArray(baseVals, L), bbUpperVals: null, bbLowerVals: null };
    }
    if (type === 'vwma') {
      return { smoothingVals: vwmaArray(baseVals, volumes, L), bbUpperVals: null, bbLowerVals: null };
    }
    // sma_bb
    const basis = smaArray(baseVals, L);
    const sd = stdevArray(baseVals, L, basis);
    const upper = new Array(baseVals.length).fill(null);
    const lower = new Array(baseVals.length).fill(null);
    for (let i = 0; i < baseVals.length; i++) {
      if (basis[i] != null && sd[i] != null) {
        upper[i] = basis[i] + mult * sd[i];
        lower[i] = basis[i] - mult * sd[i];
      }
    }
    return { smoothingVals: basis, bbUpperVals: upper, bbLowerVals: lower };
  }

  function detectBarStep(times) {
    if (!Array.isArray(times) || times.length < 2) return 60;
    const diffs = [];
    const limit = Math.min(times.length, 64);
    for (let i = 1; i < limit; i++) {
      const d = Number(times[i]) - Number(times[i - 1]);
      if (Number.isFinite(d) && d > 0) diffs.push(d);
    }
    if (!diffs.length) return 60;
    diffs.sort((a, b) => a - b);
    return diffs[Math.floor(diffs.length / 2)];
  }

  function applyOffset(times, vals, offset, preserveBreaks) {
    const res = [];
    if (!Array.isArray(times) || !Array.isArray(vals) || !times.length) return res;
    const off = Math.max(-500, Math.min(500, parseInt(offset, 10) || 0));
    const n = times.length;
    const step = detectBarStep(times);
    const lastTime = Number(times[n - 1]);
    let hasStarted = false;
    for (let i = 0; i < n; i++) {
      const j = i + off;
      if (j < 0) continue;
      const t = j < n ? times[j] : lastTime + (j - (n - 1)) * step;
      const v = vals[i];
      if (v !== null && v !== undefined && Number.isFinite(v)) {
        hasStarted = true;
        res.push({ time: t, value: v });
      } else if (preserveBreaks && hasStarted) {
        res.push({ time: t });
      }
    }
    return res;
  }

  function timeframeToSeconds(tf) {
    const s = String(tf || '').trim();
    if (!s || s.toLowerCase() === 'chart') return null;
    const low = s.toLowerCase();
    const table = {
      '1m': 60, '3m': 180, '5m': 300, '15m': 900, '30m': 1800,
      '1h': 3600, '4h': 14400, '1d': 86400, '1w': 604800
    };
    if (table[low]) return table[low];
    const m = /^(\d+)([mhdw])$/.exec(low);
    if (!m) return null;
    const mult = { m: 60, h: 3600, d: 86400, w: 604800 }[m[2]];
    return mult ? parseInt(m[1], 10) * mult : null;
  }

  function getTfBucketKey(timeSec, tfSec) {
    const t = Number(timeSec) || 0;
    if (tfSec === 604800) {
      return Math.floor((t + 3 * 86400) / 604800);
    }
    return Math.floor(t / tfSec);
  }

  function resampleCandlesToTimeframe(candles, targetTf) {
    const tfSec = timeframeToSeconds(targetTf);
    if (!tfSec || !Array.isArray(candles) || !candles.length) return null;
    const htfCandles = [];
    const barBucketIdx = new Array(candles.length);
    let curBucket = null;
    for (let i = 0; i < candles.length; i++) {
      const c = candles[i];
      const bk = getTfBucketKey(c.time, tfSec);
      if (curBucket === null || bk !== curBucket) {
        curBucket = bk;
        htfCandles.push({
          time: c.time,
          open: Number(c.open),
          high: Number(c.high),
          low: Number(c.low),
          close: Number(c.close),
          volume: Number(c.volume) || 0
        });
      } else {
        const cur = htfCandles[htfCandles.length - 1];
        const h = Number(c.high);
        const l = Number(c.low);
        if (h > cur.high) cur.high = h;
        if (l < cur.low) cur.low = l;
        cur.close = Number(c.close);
        cur.volume += Number(c.volume) || 0;
      }
      barBucketIdx[i] = htfCandles.length - 1;
    }
    return { htfCandles, barBucketIdx, tfSec };
  }

  function evalWindowMA(closedArr, closedVols, curVal, curVol, k, mode, len, prevClosedOut) {
    if (curVal == null || !Number.isFinite(curVal)) return null;
    const L = Math.max(1, Math.floor(len));
    if (mode === 'ema' || mode === 'smma') {
      const alpha = mode === 'ema' ? (2 / (L + 1)) : (1 / L);
      const prev = k > 0 ? prevClosedOut[k - 1] : null;
      if (prev !== null && prev !== undefined && Number.isFinite(prev)) {
        return alpha * curVal + (1 - alpha) * prev;
      }
      // Check if we can seed right now at k (count of valid values in 0..k equals L)
      let sum = curVal;
      let validCount = 1;
      for (let i = 0; i < k; i++) {
        const v = closedArr[i];
        if (v != null && Number.isFinite(v)) {
          sum += v;
          validCount++;
        }
      }
      return validCount === L ? (sum / L) : null;
    }
    // Window-based (sma, sma_bb, wma, vwma)
    if (k < L - 1) return null;
    if (mode === 'wma') {
      const denom = (L * (L + 1)) / 2;
      let wSum = curVal * L;
      for (let j = 0; j < L - 1; j++) {
        const v = closedArr[k - (L - 1) + j];
        if (v == null || !Number.isFinite(v)) return null;
        wSum += v * (j + 1);
      }
      return wSum / denom;
    }
    if (mode === 'vwma') {
      let sumPV = curVal * (Math.max(0, Number(curVol) || 0));
      let sumV = Math.max(0, Number(curVol) || 0);
      let sumVal = curVal;
      for (let j = 1; j < L; j++) {
        const idx = k - j;
        const v = closedArr[idx];
        if (v == null || !Number.isFinite(v)) return null;
        const vol = closedVols ? Math.max(0, Number(closedVols[idx]) || 0) : 0;
        sumPV += v * vol;
        sumV += vol;
        sumVal += v;
      }
      return sumV > 0 ? (sumPV / sumV) : (sumVal / L);
    }
    // sma or sma_bb basis
    let sum = curVal;
    for (let j = 1; j < L; j++) {
      const v = closedArr[k - j];
      if (v == null || !Number.isFinite(v)) return null;
      sum += v;
    }
    return sum / L;
  }

  function evalWindowStdev(closedArr, curVal, k, len, meanVal) {
    if (meanVal == null || !Number.isFinite(meanVal) || curVal == null || !Number.isFinite(curVal)) return null;
    const L = Math.max(1, Math.floor(len));
    if (k < L - 1) return null;
    let acc = (curVal - meanVal) * (curVal - meanVal);
    for (let j = 1; j < L; j++) {
      const v = closedArr[k - j];
      if (v == null || !Number.isFinite(v)) return null;
      const d = v - meanVal;
      acc += d * d;
    }
    return Math.sqrt(acc / L);
  }

  function calcMovingAverage(candles, config, kind) {
    if (!candles || !candles.length) return null;
    const cfg = config || {};
    const period = Math.max(1, Math.floor(Number(cfg.period) || (kind === 'ema' ? 9 : 20)));
    const source = cfg.source || 'close';
    const offset = parseInt(cfg.offset, 10) || 0;
    const smoothingType = SMOOTHING_TYPES.includes(cfg.smoothingType) ? cfg.smoothingType : 'none';
    const smoothingLength = Math.max(1, Math.floor(Number(cfg.smoothingLength) || 14));
    const bbStdDev = Number.isFinite(Number(cfg.bbStdDev)) ? Number(cfg.bbStdDev) : 2;
    const waitForClose = cfg.waitForClose !== false;
    const tfSec = timeframeToSeconds(cfg.timeframe);

    const times = candles.map(c => c.time);
    const chartStep = detectBarStep(times);
    const n = candles.length;

    let baseVals;
    let smoothingVals = null;
    let bbUpperVals = null;
    let bbLowerVals = null;

    if (tfSec && tfSec > chartStep) {
      const resampled = resampleCandlesToTimeframe(candles, cfg.timeframe);
      const htfCandles = resampled.htfCandles;
      const barBucketIdx = resampled.barBucketIdx;
      const htfSrc = extractSource(htfCandles, source);
      const htfVols = htfCandles.map(c => Number(c.volume) || 0);
      const htfBase = kind === 'ema' ? emaArray(htfSrc, period) : smaArray(htfSrc, period);
      const htfSmooth = computeSmoothing(htfBase, htfVols, smoothingType, smoothingLength, bbStdDev);

      baseVals = new Array(n).fill(null);
      if (smoothingType !== 'none') smoothingVals = new Array(n).fill(null);
      if (smoothingType === 'sma_bb') {
        bbUpperVals = new Array(n).fill(null);
        bbLowerVals = new Array(n).fill(null);
      }

      if (waitForClose) {
        for (let i = 0; i < n; i++) {
          const k = barBucketIdx[i];
          if (k > 0) {
            baseVals[i] = htfBase[k - 1];
            if (smoothingVals && htfSmooth.smoothingVals) smoothingVals[i] = htfSmooth.smoothingVals[k - 1];
            if (bbUpperVals && htfSmooth.bbUpperVals) bbUpperVals[i] = htfSmooth.bbUpperVals[k - 1];
            if (bbLowerVals && htfSmooth.bbLowerVals) bbLowerVals[i] = htfSmooth.bbLowerVals[k - 1];
          }
        }
      } else {
        let curBucket = -1;
        let devCandle = null;
        for (let i = 0; i < n; i++) {
          const k = barBucketIdx[i];
          const c = candles[i];
          if (k !== curBucket) {
            curBucket = k;
            devCandle = {
              time: c.time,
              open: Number(c.open),
              high: Number(c.high),
              low: Number(c.low),
              close: Number(c.close),
              volume: Number(c.volume) || 0
            };
          } else {
            const h = Number(c.high);
            const l = Number(c.low);
            if (h > devCandle.high) devCandle.high = h;
            if (l < devCandle.low) devCandle.low = l;
            devCandle.close = Number(c.close);
            devCandle.volume += Number(c.volume) || 0;
          }
          const devSrc = extractSource([devCandle], source)[0];
          const curBase = evalWindowMA(htfSrc, htfVols, devSrc, devCandle.volume, k, kind, period, htfBase);
          baseVals[i] = curBase;
          if (smoothingType !== 'none' && curBase != null) {
            const curSmooth = evalWindowMA(htfBase, htfVols, curBase, devCandle.volume, k, smoothingType, smoothingLength, htfSmooth.smoothingVals);
            smoothingVals[i] = curSmooth;
            if (smoothingType === 'sma_bb' && curSmooth != null) {
              const sd = evalWindowStdev(htfBase, curBase, k, smoothingLength, curSmooth);
              if (sd != null) {
                bbUpperVals[i] = curSmooth + bbStdDev * sd;
                bbLowerVals[i] = curSmooth - bbStdDev * sd;
              }
            }
          }
        }
      }
    } else {
      const src = extractSource(candles, source);
      const vols = candles.map(c => Number(c.volume) || 0);
      baseVals = kind === 'ema' ? emaArray(src, period) : smaArray(src, period);
      const smoothObj = computeSmoothing(baseVals, vols, smoothingType, smoothingLength, bbStdDev);
      smoothingVals = smoothObj.smoothingVals;
      bbUpperVals = smoothObj.bbUpperVals;
      bbLowerVals = smoothObj.bbLowerVals;
    }

    const preserveMainBreaks = String(cfg.plotType || '').endsWith('_breaks');
    const preserveSmoothBreaks = String(cfg.smoothingPlotType || '').endsWith('_breaks');
    const line = applyOffset(times, baseVals, offset, preserveMainBreaks);
    const smoothingLine = smoothingVals ? applyOffset(times, smoothingVals, offset, preserveSmoothBreaks) : [];
    const bbUpper = bbUpperVals ? applyOffset(times, bbUpperVals, offset, false) : [];
    const bbLower = bbLowerVals ? applyOffset(times, bbLowerVals, offset, false) : [];

    const bbFillPairs = [];
    if (smoothingType === 'sma_bb' && bbUpper.length && bbLower.length) {
      const fillRgba = hexToRgba(cfg.bbFillColor || cfg.bbUpperColor || '#08D7B0', clampOpacity(cfg.bbFillOpacity, 10) / 100);
      const len = Math.min(bbUpper.length, bbLower.length);
      for (let i = 0; i < len; i++) {
        const u = bbUpper[i];
        const l = bbLower[i];
        if (u && l && Number.isFinite(u.value) && Number.isFinite(l.value)) {
          bbFillPairs.push({ time: u.time, a: u.value, b: l.value, color: fillRgba });
        }
      }
    }

    const lastFinite = arr => {
      for (let i = arr.length - 1; i >= 0; i--) {
        if (arr[i] && Number.isFinite(arr[i].value)) return arr[i].value;
      }
      return null;
    };

    return {
      line,
      smoothingLine,
      bbUpper,
      bbLower,
      bbFillPairs,
      lastValue: lastFinite(line),
      lastSmoothing: lastFinite(smoothingLine),
      lastBbUpper: lastFinite(bbUpper),
      lastBbLower: lastFinite(bbLower)
    };
  }

  // --- Indicator Calculations ---

  function calcSMA(candles, config) {
    return calcMovingAverage(candles, config, 'sma');
  }

  function calcEMA(candles, config) {
    return calcMovingAverage(candles, config, 'ema');
  }

  function calcBB(candles, config) {
    if (!candles || !candles.length) return null;
    const period = config.period || 20;
    const mult = Number.isFinite(Number(config.mult)) ? Number(config.mult) : 2;
    const times = candles.map(c => c.time);
    const src = extractSource(candles, config.source);
    const mid = smaArray(src, period);
    const fillColorRgba = hexToRgba(config.fillColor || config.upperColor || '#26B8FF', 0.10);

    const basis = [];
    const upper = [];
    const lower = [];
    const fillPairs = [];
    let lastBasis = null;
    let lastUpper = null;
    let lastLower = null;

    for (let i = 0; i < src.length; i++) {
      const m = mid[i];
      if (m == null || !Number.isFinite(m)) continue;
      let acc = 0;
      let ok = true;
      for (let j = 0; j < period; j++) {
        const d = src[i - j] - m;
        if (!Number.isFinite(d)) { ok = false; break; }
        acc += d * d;
      }
      if (!ok) continue;
      const sd = Math.sqrt(acc / period);
      const u = m + mult * sd;
      const l = m - mult * sd;
      const t = times[i];
      basis.push({ time: t, value: m });
      upper.push({ time: t, value: u });
      lower.push({ time: t, value: l });
      fillPairs.push({ time: t, a: u, b: l, color: fillColorRgba });
      lastBasis = m;
      lastUpper = u;
      lastLower = l;
    }

    return { basis, upper, lower, fillPairs, lastBasis, lastUpper, lastLower };
  }

  function calcVWAP(candles, config) {
    if (!candles || !candles.length) return null;
    const anchor = config.anchor || 'session';
    let cumPV = 0;
    let cumV = 0;
    let prevBucket = null;
    const line = [];
    let lastValue = null;

    for (let i = 0; i < candles.length; i++) {
      const c = candles[i];
      const bucket = getVwapBucket(c.time, anchor);
      if (prevBucket === null || bucket !== prevBucket) {
        cumPV = 0;
        cumV = 0;
        prevBucket = bucket;
      }
      const tp = (Number(c.high) + Number(c.low) + Number(c.close)) / 3;
      const vol = Number(c.volume) || 0;
      cumPV += tp * vol;
      cumV += vol;
      const v = cumV > 0 ? (cumPV / cumV) : tp;
      if (Number.isFinite(v)) {
        line.push({ time: c.time, value: v });
        lastValue = v;
      }
    }

    return { line, lastValue };
  }

  function calcSupertrend(candles, config) {
    if (!candles || !candles.length) return null;
    const atrPeriod = config.atrPeriod || 10;
    const mult = Number.isFinite(Number(config.multiplier)) ? Number(config.multiplier) : 3;
    const atrVals = rmaArray(trueRangeArray(candles), atrPeriod);

    const upLine = [];
    const downLine = [];
    const line = [];
    let finalUpper = null;
    let finalLower = null;
    let prevDir = 1;
    let lastValue = null;
    let lastDir = null;

    for (let i = 0; i < candles.length; i++) {
      const c = candles[i];
      const a = atrVals[i];
      if (a == null || !Number.isFinite(a)) continue;

      const h = Number(c.high);
      const l = Number(c.low);
      const cl = Number(c.close);
      const hl2 = (h + l) * 0.5;
      const basicUpper = hl2 + mult * a;
      const basicLower = hl2 - mult * a;

      let curDir;
      if (finalUpper === null) {
        finalUpper = basicUpper;
        finalLower = basicLower;
        curDir = cl >= hl2 ? 1 : -1;
      } else {
        const prevClose = Number(candles[i - 1].close);
        finalLower = (basicLower > finalLower || prevClose < finalLower) ? basicLower : finalLower;
        finalUpper = (basicUpper < finalUpper || prevClose > finalUpper) ? basicUpper : finalUpper;

        curDir = prevDir;
        if (prevDir < 0 && cl > finalUpper) curDir = 1;
        else if (prevDir > 0 && cl < finalLower) curDir = -1;
      }

      prevDir = curDir;
      const stVal = curDir > 0 ? finalLower : finalUpper;
      lastValue = stVal;
      lastDir = curDir;

      line.push({ time: c.time, value: stVal, dir: curDir });
      if (curDir > 0) {
        upLine.push({ time: c.time, value: stVal });
        downLine.push({ time: c.time });
      } else {
        upLine.push({ time: c.time });
        downLine.push({ time: c.time, value: stVal });
      }
    }

    return { upLine, downLine, line, lastValue, lastDir };
  }

  function calcStoch(candles, config) {
    if (!candles || !candles.length) return null;
    const kPeriod = config.kPeriod || 14;
    const smoothK = config.smoothK || 3;
    const dPeriod = config.dPeriod || 3;
    const upperLevel = Number.isFinite(Number(config.upperBound)) ? Number(config.upperBound) : 80;
    const lowerLevel = Number.isFinite(Number(config.lowerBound)) ? Number(config.lowerBound) : 20;

    const n = candles.length;
    const times = candles.map(c => c.time);
    const rawK = new Array(n).fill(null);

    for (let i = kPeriod - 1; i < n; i++) {
      let hh = -Infinity;
      let ll = Infinity;
      for (let j = 0; j < kPeriod; j++) {
        const h = Number(candles[i - j].high);
        const l = Number(candles[i - j].low);
        if (h > hh) hh = h;
        if (l < ll) ll = l;
      }
      const span = hh - ll;
      const cl = Number(candles[i].close);
      rawK[i] = span === 0 ? 50 : ((cl - ll) / span) * 100;
    }

    const kArr = smaArray(rawK, smoothK);
    const dArr = smaArray(kArr, dPeriod);
    const k = toSeriesData(times, kArr);
    const d = toSeriesData(times, dArr);

    return {
      k,
      d,
      upperBound: times.map(t => ({ time: t, value: upperLevel })),
      lowerBound: times.map(t => ({ time: t, value: lowerLevel })),
      lastK: k.length ? k[k.length - 1].value : null,
      lastD: d.length ? d[d.length - 1].value : null
    };
  }

  function calcATR(candles, config) {
    if (!candles || !candles.length) return null;
    const times = candles.map(c => c.time);
    const vals = rmaArray(trueRangeArray(candles), config.period || 14);
    const line = toSeriesData(times, vals);
    return {
      line,
      lastValue: line.length ? line[line.length - 1].value : null
    };
  }

  function calcADX(candles, config) {
    if (!candles || !candles.length) return null;
    const diPeriod = config.diPeriod || 14;
    const adxSmooth = config.adxSmooth || 14;
    const n = candles.length;
    const times = candles.map(c => c.time);

    const trArr = trueRangeArray(candles);
    const plusDM = new Array(n).fill(0);
    const minusDM = new Array(n).fill(0);

    for (let i = 1; i < n; i++) {
      const upMove = Number(candles[i].high) - Number(candles[i - 1].high);
      const downMove = Number(candles[i - 1].low) - Number(candles[i].low);
      if (upMove > downMove && upMove > 0) plusDM[i] = upMove;
      if (downMove > upMove && downMove > 0) minusDM[i] = downMove;
    }

    const smoothTR = rmaArray(trArr, diPeriod);
    const smoothPlus = rmaArray(plusDM, diPeriod);
    const smoothMinus = rmaArray(minusDM, diPeriod);

    const plusDIArr = new Array(n).fill(null);
    const minusDIArr = new Array(n).fill(null);
    const dxArr = new Array(n).fill(null);

    for (let i = 0; i < n; i++) {
      const trVal = smoothTR[i];
      if (trVal == null || smoothPlus[i] == null || smoothMinus[i] == null) continue;
      const pdi = trVal > 0 ? (100 * smoothPlus[i]) / trVal : 0;
      const mdi = trVal > 0 ? (100 * smoothMinus[i]) / trVal : 0;
      plusDIArr[i] = pdi;
      minusDIArr[i] = mdi;
      const sum = pdi + mdi;
      dxArr[i] = sum > 0 ? (100 * Math.abs(pdi - mdi)) / sum : 0;
    }

    const adxArr = rmaArray(dxArr, adxSmooth);
    const adx = toSeriesData(times, adxArr);
    const plusDI = toSeriesData(times, plusDIArr);
    const minusDI = toSeriesData(times, minusDIArr);

    return {
      adx,
      plusDI,
      minusDI,
      lastADX: adx.length ? adx[adx.length - 1].value : null,
      lastPlusDI: plusDI.length ? plusDI[plusDI.length - 1].value : null,
      lastMinusDI: minusDI.length ? minusDI[minusDI.length - 1].value : null
    };
  }

  function calcCCI(candles, config) {
    if (!candles || !candles.length) return null;
    const period = config.period || 20;
    const upperLevel = Number.isFinite(Number(config.upperBound)) ? Number(config.upperBound) : 100;
    const lowerLevel = Number.isFinite(Number(config.lowerBound)) ? Number(config.lowerBound) : -100;
    const times = candles.map(c => c.time);
    const src = extractSource(candles, config.source || 'hlc3');
    const mean = smaArray(src, period);

    const line = [];
    let lastValue = null;
    for (let i = 0; i < src.length; i++) {
      const m = mean[i];
      if (m == null || !Number.isFinite(m)) continue;
      let md = 0;
      let ok = true;
      for (let j = 0; j < period; j++) {
        const v = src[i - j];
        if (!Number.isFinite(v)) { ok = false; break; }
        md += Math.abs(v - m);
      }
      if (!ok) continue;
      md /= period;
      const val = md === 0 ? 0 : (src[i] - m) / (0.015 * md);
      line.push({ time: times[i], value: val });
      lastValue = val;
    }

    return {
      line,
      upperBound: times.map(t => ({ time: t, value: upperLevel })),
      lowerBound: times.map(t => ({ time: t, value: lowerLevel })),
      lastValue
    };
  }

  function calcOBV(candles) {
    if (!candles || !candles.length) return null;
    const line = [];
    let acc = 0;
    for (let i = 0; i < candles.length; i++) {
      if (i > 0) {
        const cur = Number(candles[i].close);
        const prev = Number(candles[i - 1].close);
        const vol = Number(candles[i].volume) || 0;
        if (cur > prev) acc += vol;
        else if (cur < prev) acc -= vol;
      }
      line.push({ time: candles[i].time, value: acc });
    }
    return {
      line,
      lastValue: line.length ? line[line.length - 1].value : null
    };
  }

  // --- Shared Validation Helpers ---

  function validateCommonSinglePlotStyle(raw, d, errors) {
    const ls = String(raw.lineStyle || d.lineStyle || 'solid').toLowerCase();
    const pt = String(raw.plotType || d.plotType || 'line').toLowerCase();
    const prec = raw.precision === undefined ? (d.precision || 'default') : String(raw.precision);
    if (raw.lineStyle !== undefined && !LINE_STYLES.includes(ls)) {
      errors.lineStyle = 'Invalid line style.';
    }
    if (raw.plotType !== undefined && !PLOT_TYPES.includes(pt)) {
      errors.plotType = 'Invalid plot type.';
    }
    if (raw.precision !== undefined && !PRECISION_VALUES.includes(prec)) {
      errors.precision = 'Invalid precision.';
    }
    return {
      lineVisible: raw.lineVisible === undefined ? (d.lineVisible !== false) : Boolean(raw.lineVisible),
      lineColor: validHex(raw.lineColor, d.lineColor),
      lineOpacity: clampOpacity(raw.lineOpacity, d.lineOpacity ?? 100),
      lineWidth: clampWidth(raw.lineWidth, d.lineWidth),
      lineStyle: LINE_STYLES.includes(ls) ? ls : (d.lineStyle || 'solid'),
      plotType: PLOT_TYPES.includes(pt) ? pt : (d.plotType || 'line'),
      priceLineVisible: raw.priceLineVisible === undefined ? Boolean(d.priceLineVisible) : Boolean(raw.priceLineVisible),
      precision: PRECISION_VALUES.includes(prec) ? prec : (d.precision || 'default'),
      labelsOnPriceScale: raw.labelsOnPriceScale === undefined ? (d.labelsOnPriceScale !== false) : Boolean(raw.labelsOnPriceScale),
      valuesInStatusLine: raw.valuesInStatusLine === undefined ? (d.valuesInStatusLine !== false) : Boolean(raw.valuesInStatusLine),
      inputsInStatusLine: raw.inputsInStatusLine === undefined ? (d.inputsInStatusLine !== false) : Boolean(raw.inputsInStatusLine)
    };
  }

  // --- Multi-plot style helpers (shared IndicatorSettingsUI tvPlot / tvFill rows) ---
  // Keys per plot prefix p: <p>Visible, <p>Opacity, <p>LineStyle (the main 'line' plot keeps lineVisible/lineOpacity/lineStyle).
  function plotKeys(p) {
    return p === 'line'
      ? { vis: 'lineVisible', op: 'lineOpacity', ls: 'lineStyle' }
      : { vis: p + 'Visible', op: p + 'Opacity', ls: p + 'LineStyle' };
  }

  function linePlotDefaults(specs) {
    const out = {};
    specs.forEach(s => {
      const k = plotKeys(s.p);
      out[k.vis] = true;
      out[k.op] = 100;
      out[k.ls] = s.ls || 'solid';
    });
    return out;
  }

  function validateLinePlots(raw, d, specs) {
    const out = {};
    specs.forEach(s => {
      const k = plotKeys(s.p);
      const ls = String(raw[k.ls] === undefined ? (d[k.ls] || s.ls || 'solid') : raw[k.ls]).toLowerCase();
      out[k.vis] = raw[k.vis] === undefined ? (d[k.vis] !== false) : Boolean(raw[k.vis]);
      out[k.op] = clampOpacity(raw[k.op], d[k.op] ?? 100);
      out[k.ls] = LINE_STYLES.includes(ls) ? ls : (d[k.ls] || s.ls || 'solid');
    });
    return out;
  }

  // Fill/histogram colour rows: only <vis> + <op> keys (colour key is validated by the owning definition).
  function validateFillToggles(raw, d, pairs) {
    const out = {};
    pairs.forEach(([vis, op]) => {
      out[vis] = raw[vis] === undefined ? (d[vis] !== false) : Boolean(raw[vis]);
      out[op] = clampOpacity(raw[op], d[op] ?? 100);
    });
    return out;
  }

  function validateMAStyleAndExtras(raw, d, errors) {
    const offset = raw.offset === undefined ? (d.offset || 0) : parseInt(raw.offset, 10);
    if (raw.offset !== undefined && (!Number.isInteger(offset) || offset < -500 || offset > 500)) {
      errors.offset = 'Offset must be an integer between -500 and 500.';
    }
    const smType = String(raw.smoothingType || d.smoothingType || 'none').toLowerCase();
    if (raw.smoothingType !== undefined && !SMOOTHING_TYPES.includes(smType)) {
      errors.smoothingType = 'Invalid smoothing type.';
    }
    const smLen = raw.smoothingLength === undefined ? (d.smoothingLength || 14) : parseInt(raw.smoothingLength, 10);
    if (raw.smoothingLength !== undefined && (!Number.isInteger(smLen) || smLen < 1 || smLen > 500)) {
      errors.smoothingLength = 'Smoothing length must be an integer between 1 and 500.';
    }
    const bbStd = raw.bbStdDev === undefined ? (d.bbStdDev ?? 2) : parseFloat(raw.bbStdDev);
    if (raw.bbStdDev !== undefined && (!Number.isFinite(bbStd) || bbStd < 0.1 || bbStd > 10)) {
      errors.bbStdDev = 'BB StdDev must be between 0.1 and 10.';
    }
    const tf = String(raw.timeframe || d.timeframe || 'chart').toLowerCase();
    if (raw.timeframe !== undefined && !TIMEFRAME_VALUES.includes(tf)) {
      errors.timeframe = 'Invalid timeframe.';
    }
    const smLs = String(raw.smoothingLineStyle || d.smoothingLineStyle || 'solid').toLowerCase();
    const smPt = String(raw.smoothingPlotType || d.smoothingPlotType || 'line').toLowerCase();
    const bbULs = String(raw.bbUpperLineStyle || d.bbUpperLineStyle || 'solid').toLowerCase();
    const bbLLs = String(raw.bbLowerLineStyle || d.bbLowerLineStyle || 'solid').toLowerCase();

    return Object.assign(
      {
        offset: (Number.isInteger(offset) && offset >= -500 && offset <= 500) ? offset : (d.offset || 0),
        smoothingType: SMOOTHING_TYPES.includes(smType) ? smType : (d.smoothingType || 'none'),
        smoothingLength: (Number.isInteger(smLen) && smLen >= 1 && smLen <= 500) ? smLen : (d.smoothingLength || 14),
        bbStdDev: (Number.isFinite(bbStd) && bbStd >= 0.1 && bbStd <= 10) ? bbStd : (d.bbStdDev ?? 2),
        timeframe: TIMEFRAME_VALUES.includes(tf) ? tf : (d.timeframe || 'chart'),
        waitForClose: raw.waitForClose === undefined ? (d.waitForClose !== false) : Boolean(raw.waitForClose),
        smoothingVisible: raw.smoothingVisible === undefined ? (d.smoothingVisible !== false) : Boolean(raw.smoothingVisible),
        smoothingColor: validHex(raw.smoothingColor, d.smoothingColor),
        smoothingOpacity: clampOpacity(raw.smoothingOpacity, d.smoothingOpacity ?? 100),
        smoothingWidth: clampWidth(raw.smoothingWidth, d.smoothingWidth ?? 1),
        smoothingLineStyle: LINE_STYLES.includes(smLs) ? smLs : (d.smoothingLineStyle || 'solid'),
        smoothingPlotType: PLOT_TYPES.includes(smPt) ? smPt : (d.smoothingPlotType || 'line'),
        smoothingPriceLineVisible: raw.smoothingPriceLineVisible === undefined ? Boolean(d.smoothingPriceLineVisible) : Boolean(raw.smoothingPriceLineVisible),
        bbUpperVisible: raw.bbUpperVisible === undefined ? (d.bbUpperVisible !== false) : Boolean(raw.bbUpperVisible),
        bbUpperColor: validHex(raw.bbUpperColor, d.bbUpperColor),
        bbUpperOpacity: clampOpacity(raw.bbUpperOpacity, d.bbUpperOpacity ?? 100),
        bbUpperWidth: clampWidth(raw.bbUpperWidth, d.bbUpperWidth ?? 1),
        bbUpperLineStyle: LINE_STYLES.includes(bbULs) ? bbULs : 'solid',
        bbLowerVisible: raw.bbLowerVisible === undefined ? (d.bbLowerVisible !== false) : Boolean(raw.bbLowerVisible),
        bbLowerColor: validHex(raw.bbLowerColor, d.bbLowerColor),
        bbLowerOpacity: clampOpacity(raw.bbLowerOpacity, d.bbLowerOpacity ?? 100),
        bbLowerWidth: clampWidth(raw.bbLowerWidth, d.bbLowerWidth ?? 1),
        bbLowerLineStyle: LINE_STYLES.includes(bbLLs) ? bbLLs : 'solid',
        bbShowFill: raw.bbShowFill === undefined ? (d.bbShowFill !== false) : Boolean(raw.bbShowFill),
        bbFillColor: validHex(raw.bbFillColor, d.bbFillColor),
        bbFillOpacity: clampOpacity(raw.bbFillOpacity, d.bbFillOpacity ?? 10)
      },
      validateCommonSinglePlotStyle(raw, d, errors)
    );
  }

  // --- IndicatorRegistry Definitions (10 New Built-ins; default enabled = false) ---

  const smaDef = {
    id: 'sma',
    name: 'Simple Moving Average',
    shortName: 'SMA',
    pane: 'overlay',
    category: 'trend',
    categories: ['trend'],
    provenance: 'Simple Moving Average (arithmetic mean)',
    defaultConfig: {
      enabled: false,
      period: 20,
      source: 'close',
      offset: 0,
      smoothingType: 'none',
      smoothingLength: 14,
      bbStdDev: 2,
      timeframe: 'chart',
      waitForClose: true,
      lineVisible: true,
      lineColor: '#26B8FF',
      lineOpacity: 100,
      lineWidth: 2,
      lineStyle: 'solid',
      plotType: 'line',
      priceLineVisible: false,
      smoothingVisible: true,
      smoothingColor: '#FFB547',
      smoothingOpacity: 100,
      smoothingWidth: 1,
      smoothingLineStyle: 'solid',
      smoothingPlotType: 'line',
      smoothingPriceLineVisible: false,
      bbUpperVisible: true,
      bbUpperColor: '#08D7B0',
      bbUpperOpacity: 100,
      bbUpperWidth: 1,
      bbUpperLineStyle: 'solid',
      bbLowerVisible: true,
      bbLowerColor: '#08D7B0',
      bbLowerOpacity: 100,
      bbLowerWidth: 1,
      bbLowerLineStyle: 'solid',
      bbShowFill: true,
      bbFillColor: '#08D7B0',
      bbFillOpacity: 10,
      precision: 'default',
      labelsOnPriceScale: true,
      valuesInStatusLine: true,
      inputsInStatusLine: true
    },
    validate(raw) {
      const errors = {};
      const d = this.defaultConfig;
      const p = parseInt(raw.period, 10);
      if (!Number.isInteger(p) || p < 1 || p > 500) {
        errors.smaPeriod = 'Must be an integer between 1 and 500.';
      }
      const src = String(raw.source || d.source).toLowerCase();
      if (!ALL_SOURCES.includes(src)) {
        errors.smaSource = 'Invalid price source.';
      }
      if (raw.lineColor && !HEX_COLOR_RE.test(raw.lineColor)) {
        errors.smaColor = 'Must be a valid 6-character hex color.';
      }
      const clean = Object.assign({
        enabled: Boolean(raw.enabled ?? d.enabled),
        period: (Number.isInteger(p) && p >= 1 && p <= 500) ? p : d.period,
        source: ALL_SOURCES.includes(src) ? src : d.source
      }, validateMAStyleAndExtras(raw, d, errors));
      return { valid: Object.keys(errors).length === 0, errors, clean };
    },
    calculate: calcSMA
  };

  const emaDef = {
    id: 'ema',
    name: 'Exponential Moving Average',
    shortName: 'EMA',
    pane: 'overlay',
    category: 'trend',
    categories: ['trend'],
    provenance: 'Exponential Moving Average (SMA-seeded)',
    defaultConfig: {
      enabled: false,
      period: 9,
      source: 'close',
      offset: 0,
      smoothingType: 'none',
      smoothingLength: 14,
      bbStdDev: 2,
      timeframe: 'chart',
      waitForClose: true,
      lineVisible: true,
      lineColor: '#FFB547',
      lineOpacity: 100,
      lineWidth: 2,
      lineStyle: 'solid',
      plotType: 'line',
      priceLineVisible: false,
      smoothingVisible: true,
      smoothingColor: '#F5EB52',
      smoothingOpacity: 100,
      smoothingWidth: 1,
      smoothingLineStyle: 'solid',
      smoothingPlotType: 'line',
      smoothingPriceLineVisible: false,
      bbUpperVisible: true,
      bbUpperColor: '#08D7B0',
      bbUpperOpacity: 100,
      bbUpperWidth: 1,
      bbUpperLineStyle: 'solid',
      bbLowerVisible: true,
      bbLowerColor: '#08D7B0',
      bbLowerOpacity: 100,
      bbLowerWidth: 1,
      bbLowerLineStyle: 'solid',
      bbShowFill: true,
      bbFillColor: '#08D7B0',
      bbFillOpacity: 10,
      precision: 'default',
      labelsOnPriceScale: true,
      valuesInStatusLine: true,
      inputsInStatusLine: true
    },
    validate(raw) {
      const errors = {};
      const d = this.defaultConfig;
      const p = parseInt(raw.period, 10);
      if (!Number.isInteger(p) || p < 1 || p > 500) {
        errors.emaPeriod = 'Must be an integer between 1 and 500.';
      }
      const src = String(raw.source || d.source).toLowerCase();
      if (!ALL_SOURCES.includes(src)) {
        errors.emaSource = 'Invalid price source.';
      }
      if (raw.lineColor && !HEX_COLOR_RE.test(raw.lineColor)) {
        errors.emaColor = 'Must be a valid 6-character hex color.';
      }
      const clean = Object.assign({
        enabled: Boolean(raw.enabled ?? d.enabled),
        period: (Number.isInteger(p) && p >= 1 && p <= 500) ? p : d.period,
        source: ALL_SOURCES.includes(src) ? src : d.source
      }, validateMAStyleAndExtras(raw, d, errors));
      return { valid: Object.keys(errors).length === 0, errors, clean };
    },
    calculate: calcEMA
  };

  const bbDef = {
    id: 'bb',
    name: 'Bollinger Bands',
    shortName: 'BB',
    pane: 'overlay',
    category: 'trend',
    categories: ['trend'],
    provenance: 'Bollinger Bands (SMA basis +/- population stdev)',
    defaultConfig: {
      enabled: false,
      period: 20,
      mult: 2,
      source: 'close',
      basisColor: '#FFB547',
      basisWidth: 1,
      upperColor: '#26B8FF',
      upperWidth: 1,
      lowerColor: '#26B8FF',
      lowerWidth: 1,
      showFill: true,
      fillColor: '#26B8FF',
      fillOpacity: 10,
      ...linePlotDefaults([{ p: 'basis' }, { p: 'upper' }, { p: 'lower' }])
    },
    validate(raw) {
      const errors = {};
      const d = this.defaultConfig;
      const p = parseInt(raw.period, 10);
      if (!Number.isInteger(p) || p < 2 || p > 500) {
        errors.bbPeriod = 'Must be an integer between 2 and 500.';
      }
      const mult = parseFloat(raw.mult);
      if (!Number.isFinite(mult) || mult < 0.1 || mult > 10) {
        errors.bbMult = 'Must be a number between 0.1 and 10.';
      }
      const src = String(raw.source || d.source).toLowerCase();
      if (!ALL_SOURCES.includes(src)) {
        errors.bbSource = 'Invalid price source.';
      }
      ['basisColor', 'upperColor', 'lowerColor', 'fillColor'].forEach(k => {
        if (raw[k] && !HEX_COLOR_RE.test(raw[k])) {
          errors[k] = 'Must be a valid 6-character hex color.';
        }
      });
      const clean = {
        enabled: Boolean(raw.enabled ?? d.enabled),
        period: (Number.isInteger(p) && p >= 2 && p <= 500) ? p : d.period,
        mult: (Number.isFinite(mult) && mult >= 0.1 && mult <= 10) ? mult : d.mult,
        source: ALL_SOURCES.includes(src) ? src : d.source,
        basisColor: validHex(raw.basisColor, d.basisColor),
        basisWidth: clampWidth(raw.basisWidth, d.basisWidth),
        upperColor: validHex(raw.upperColor, d.upperColor),
        upperWidth: clampWidth(raw.upperWidth, d.upperWidth),
        lowerColor: validHex(raw.lowerColor, d.lowerColor),
        lowerWidth: clampWidth(raw.lowerWidth, d.lowerWidth),
        showFill: raw.showFill === undefined ? d.showFill : Boolean(raw.showFill),
        fillColor: validHex(raw.fillColor, d.fillColor),
        fillOpacity: clampOpacity(raw.fillOpacity, d.fillOpacity),
        ...validateLinePlots(raw, d, [{ p: 'basis' }, { p: 'upper' }, { p: 'lower' }])
      };
      return { valid: Object.keys(errors).length === 0, errors, clean };
    },
    calculate: calcBB
  };

  const vwapDef = {
    id: 'vwap',
    name: 'Volume Weighted Average Price',
    shortName: 'VWAP',
    pane: 'overlay',
    category: 'trend',
    categories: ['trend', 'volume'],
    provenance: 'Cumulative HLC3*Volume / Volume per anchor period',
    defaultConfig: {
      enabled: false,
      anchor: 'session',
      lineVisible: true,
      lineColor: '#12D6E8',
      lineOpacity: 100,
      lineWidth: 2,
      lineStyle: 'solid',
      plotType: 'line',
      priceLineVisible: false,
      precision: 'default',
      labelsOnPriceScale: true,
      valuesInStatusLine: true,
      inputsInStatusLine: true
    },
    validate(raw) {
      const errors = {};
      const d = this.defaultConfig;
      const anchor = String(raw.anchor || d.anchor).toLowerCase();
      if (!VWAP_ANCHORS.includes(anchor)) {
        errors.vwapAnchor = 'Anchor must be session, week, month, or all.';
      }
      if (raw.lineColor && !HEX_COLOR_RE.test(raw.lineColor)) {
        errors.vwapColor = 'Must be a valid 6-character hex color.';
      }
      const clean = Object.assign({
        enabled: Boolean(raw.enabled ?? d.enabled),
        anchor: VWAP_ANCHORS.includes(anchor) ? anchor : d.anchor
      }, validateCommonSinglePlotStyle(raw, d, errors));
      return { valid: Object.keys(errors).length === 0, errors, clean };
    },
    calculate: calcVWAP
  };

  const supertrendDef = {
    id: 'supertrend',
    name: 'Supertrend',
    shortName: 'ST',
    pane: 'overlay',
    category: 'trend',
    categories: ['trend'],
    provenance: 'ATR-based trailing trend bands',
    defaultConfig: {
      enabled: false,
      atrPeriod: 10,
      multiplier: 3,
      upColor: '#08D7B0',
      downColor: '#FF5268',
      lineWidth: 2,
      downWidth: 2,
      ...linePlotDefaults([{ p: 'up' }, { p: 'down' }])
    },
    validate(raw) {
      const errors = {};
      const d = this.defaultConfig;
      const p = parseInt(raw.atrPeriod, 10);
      if (!Number.isInteger(p) || p < 1 || p > 200) {
        errors.supertrendPeriod = 'Must be an integer between 1 and 200.';
      }
      const mult = parseFloat(raw.multiplier);
      if (!Number.isFinite(mult) || mult < 0.1 || mult > 20) {
        errors.supertrendMult = 'Must be a number between 0.1 and 20.';
      }
      ['upColor', 'downColor'].forEach(k => {
        if (raw[k] && !HEX_COLOR_RE.test(raw[k])) {
          errors[k] = 'Must be a valid 6-character hex color.';
        }
      });
      const clean = {
        enabled: Boolean(raw.enabled ?? d.enabled),
        atrPeriod: (Number.isInteger(p) && p >= 1 && p <= 200) ? p : d.atrPeriod,
        multiplier: (Number.isFinite(mult) && mult >= 0.1 && mult <= 20) ? mult : d.multiplier,
        upColor: validHex(raw.upColor, d.upColor),
        downColor: validHex(raw.downColor, d.downColor),
        lineWidth: clampWidth(raw.lineWidth, d.lineWidth),
        downWidth: clampWidth(raw.downWidth !== undefined ? raw.downWidth : raw.lineWidth, d.downWidth),
        ...validateLinePlots(raw, d, [{ p: 'up' }, { p: 'down' }])
      };
      return { valid: Object.keys(errors).length === 0, errors, clean };
    },
    calculate: calcSupertrend
  };

  const stochDef = {
    id: 'stoch',
    name: 'Stochastic',
    shortName: 'STOCH',
    pane: 'subpane',
    category: 'momentum',
    categories: ['momentum'],
    provenance: 'Stochastic Oscillator (%K, %D)',
    defaultConfig: {
      enabled: false,
      kPeriod: 14,
      smoothK: 3,
      dPeriod: 3,
      upperBound: 80,
      lowerBound: 20,
      kColor: '#26B8FF',
      kWidth: 2,
      dColor: '#FFB547',
      dWidth: 2,
      boundColor: '#416382',
      boundWidth: 1,
      ...linePlotDefaults([{ p: 'k' }, { p: 'd' }, { p: 'bound', ls: 'dashed' }])
    },
    validate(raw) {
      const errors = {};
      const d = this.defaultConfig;
      const kp = parseInt(raw.kPeriod, 10);
      if (!Number.isInteger(kp) || kp < 1 || kp > 200) errors.stochK = 'Must be 1..200.';
      const sk = parseInt(raw.smoothK, 10);
      if (!Number.isInteger(sk) || sk < 1 || sk > 50) errors.stochSmooth = 'Must be 1..50.';
      const dp = parseInt(raw.dPeriod, 10);
      if (!Number.isInteger(dp) || dp < 1 || dp > 50) errors.stochD = 'Must be 1..50.';
      const up = parseInt(raw.upperBound, 10);
      if (!Number.isInteger(up) || up < 50 || up > 99) errors.stochUpper = 'Must be 50..99.';
      const low = parseInt(raw.lowerBound, 10);
      if (!Number.isInteger(low) || low < 1 || low > 50) errors.stochLower = 'Must be 1..50.';
      ['kColor', 'dColor', 'boundColor'].forEach(k => {
        if (raw[k] && !HEX_COLOR_RE.test(raw[k])) errors[k] = 'Must be a valid 6-character hex color.';
      });
      const clean = {
        enabled: Boolean(raw.enabled ?? d.enabled),
        kPeriod: (Number.isInteger(kp) && kp >= 1 && kp <= 200) ? kp : d.kPeriod,
        smoothK: (Number.isInteger(sk) && sk >= 1 && sk <= 50) ? sk : d.smoothK,
        dPeriod: (Number.isInteger(dp) && dp >= 1 && dp <= 50) ? dp : d.dPeriod,
        upperBound: (Number.isInteger(up) && up >= 50 && up <= 99) ? up : d.upperBound,
        lowerBound: (Number.isInteger(low) && low >= 1 && low <= 50) ? low : d.lowerBound,
        kColor: validHex(raw.kColor, d.kColor),
        kWidth: clampWidth(raw.kWidth, d.kWidth),
        dColor: validHex(raw.dColor, d.dColor),
        dWidth: clampWidth(raw.dWidth, d.dWidth),
        boundColor: validHex(raw.boundColor, d.boundColor),
        boundWidth: clampWidth(raw.boundWidth, d.boundWidth),
        ...validateLinePlots(raw, d, [{ p: 'k' }, { p: 'd' }, { p: 'bound', ls: 'dashed' }])
      };
      return { valid: Object.keys(errors).length === 0, errors, clean };
    },
    calculate: calcStoch
  };

  const atrDef = {
    id: 'atr',
    name: 'Average True Range',
    shortName: 'ATR',
    pane: 'subpane',
    category: 'momentum',
    categories: ['momentum'],
    provenance: "Wilder's Average True Range (RMA of True Range)",
    defaultConfig: {
      enabled: false,
      period: 14,
      lineVisible: true,
      lineColor: '#FF9800',
      lineOpacity: 100,
      lineWidth: 2,
      lineStyle: 'solid',
      plotType: 'line',
      priceLineVisible: false,
      precision: 'default',
      labelsOnPriceScale: true,
      valuesInStatusLine: true,
      inputsInStatusLine: true
    },
    validate(raw) {
      const errors = {};
      const d = this.defaultConfig;
      const p = parseInt(raw.period, 10);
      if (!Number.isInteger(p) || p < 1 || p > 200) {
        errors.atrPeriod = 'Must be an integer between 1 and 200.';
      }
      if (raw.lineColor && !HEX_COLOR_RE.test(raw.lineColor)) {
        errors.atrColor = 'Must be a valid 6-character hex color.';
      }
      const clean = Object.assign({
        enabled: Boolean(raw.enabled ?? d.enabled),
        period: (Number.isInteger(p) && p >= 1 && p <= 200) ? p : d.period
      }, validateCommonSinglePlotStyle(raw, d, errors));
      return { valid: Object.keys(errors).length === 0, errors, clean };
    },
    calculate: calcATR
  };

  const adxDef = {
    id: 'adx',
    name: 'Average Directional Index',
    shortName: 'ADX',
    pane: 'subpane',
    category: 'momentum',
    categories: ['momentum'],
    provenance: "Wilder's Directional Movement Index (ADX, +DI, -DI)",
    defaultConfig: {
      enabled: false,
      diPeriod: 14,
      adxSmooth: 14,
      adxColor: '#FF5268',
      adxWidth: 2,
      plusDiColor: '#08D7B0',
      plusDiWidth: 1,
      minusDiColor: '#FFB547',
      minusDiWidth: 1,
      ...linePlotDefaults([{ p: 'adx' }, { p: 'plusDi' }, { p: 'minusDi' }])
    },
    validate(raw) {
      const errors = {};
      const d = this.defaultConfig;
      const dp = parseInt(raw.diPeriod, 10);
      if (!Number.isInteger(dp) || dp < 2 || dp > 100) errors.adxDiPeriod = 'Must be 2..100.';
      const sm = parseInt(raw.adxSmooth, 10);
      if (!Number.isInteger(sm) || sm < 1 || sm > 100) errors.adxSmooth = 'Must be 1..100.';
      ['adxColor', 'plusDiColor', 'minusDiColor'].forEach(k => {
        if (raw[k] && !HEX_COLOR_RE.test(raw[k])) errors[k] = 'Must be a valid 6-character hex color.';
      });
      const clean = {
        enabled: Boolean(raw.enabled ?? d.enabled),
        diPeriod: (Number.isInteger(dp) && dp >= 2 && dp <= 100) ? dp : d.diPeriod,
        adxSmooth: (Number.isInteger(sm) && sm >= 1 && sm <= 100) ? sm : d.adxSmooth,
        adxColor: validHex(raw.adxColor, d.adxColor),
        adxWidth: clampWidth(raw.adxWidth, d.adxWidth),
        plusDiColor: validHex(raw.plusDiColor, d.plusDiColor),
        plusDiWidth: clampWidth(raw.plusDiWidth, d.plusDiWidth),
        minusDiColor: validHex(raw.minusDiColor, d.minusDiColor),
        minusDiWidth: clampWidth(raw.minusDiWidth, d.minusDiWidth),
        ...validateLinePlots(raw, d, [{ p: 'adx' }, { p: 'plusDi' }, { p: 'minusDi' }])
      };
      return { valid: Object.keys(errors).length === 0, errors, clean };
    },
    calculate: calcADX
  };

  const cciDef = {
    id: 'cci',
    name: 'Commodity Channel Index',
    shortName: 'CCI',
    pane: 'subpane',
    category: 'momentum',
    categories: ['momentum'],
    provenance: 'Commodity Channel Index (0.015 mean deviation)',
    defaultConfig: {
      enabled: false,
      period: 20,
      source: 'hlc3',
      upperBound: 100,
      lowerBound: -100,
      lineVisible: true,
      lineColor: '#12D6E8',
      lineOpacity: 100,
      lineWidth: 2,
      lineStyle: 'solid',
      plotType: 'line',
      priceLineVisible: false,
      boundColor: '#416382',
      boundWidth: 1,
      ...linePlotDefaults([{ p: 'bound', ls: 'dashed' }]),
      precision: 'default',
      labelsOnPriceScale: true,
      valuesInStatusLine: true,
      inputsInStatusLine: true
    },
    validate(raw) {
      const errors = {};
      const d = this.defaultConfig;
      const p = parseInt(raw.period, 10);
      if (!Number.isInteger(p) || p < 2 || p > 200) errors.cciPeriod = 'Must be 2..200.';
      const src = String(raw.source || d.source).toLowerCase();
      if (!CCI_SOURCES.includes(src)) errors.cciSource = 'Invalid source.';
      const up = parseInt(raw.upperBound, 10);
      if (!Number.isInteger(up) || up < 20 || up > 500) errors.cciUpper = 'Must be 20..500.';
      const low = parseInt(raw.lowerBound, 10);
      if (!Number.isInteger(low) || low < -500 || low > -20) errors.cciLower = 'Must be -500..-20.';
      ['lineColor', 'boundColor'].forEach(k => {
        if (raw[k] && !HEX_COLOR_RE.test(raw[k])) errors[k] = 'Must be a valid 6-character hex color.';
      });
      const clean = Object.assign({
        enabled: Boolean(raw.enabled ?? d.enabled),
        period: (Number.isInteger(p) && p >= 2 && p <= 200) ? p : d.period,
        source: CCI_SOURCES.includes(src) ? src : d.source,
        upperBound: (Number.isInteger(up) && up >= 20 && up <= 500) ? up : d.upperBound,
        lowerBound: (Number.isInteger(low) && low >= -500 && low <= -20) ? low : d.lowerBound,
        boundColor: validHex(raw.boundColor, d.boundColor),
        boundWidth: clampWidth(raw.boundWidth, d.boundWidth),
        ...validateLinePlots(raw, d, [{ p: 'bound', ls: 'dashed' }])
      }, validateCommonSinglePlotStyle(raw, d, errors));
      return { valid: Object.keys(errors).length === 0, errors, clean };
    },
    calculate: calcCCI
  };

  const obvDef = {
    id: 'obv',
    name: 'On-Balance Volume',
    shortName: 'OBV',
    pane: 'subpane',
    category: 'volume',
    categories: ['volume'],
    provenance: 'Cumulative signed volume flow',
    defaultConfig: {
      enabled: false,
      lineVisible: true,
      lineColor: '#26B8FF',
      lineOpacity: 100,
      lineWidth: 2,
      lineStyle: 'solid',
      plotType: 'line',
      priceLineVisible: false,
      precision: 'default',
      labelsOnPriceScale: true,
      valuesInStatusLine: true,
      inputsInStatusLine: true
    },
    validate(raw) {
      const errors = {};
      const d = this.defaultConfig;
      if (raw.lineColor && !HEX_COLOR_RE.test(raw.lineColor)) {
        errors.obvColor = 'Must be a valid 6-character hex color.';
      }
      const clean = Object.assign({
        enabled: Boolean(raw.enabled ?? d.enabled)
      }, validateCommonSinglePlotStyle(raw, d, errors));
      return { valid: Object.keys(errors).length === 0, errors, clean };
    },
    calculate: calcOBV
  };

  const emaStackDef = {
    id: 'emaStack',
    name: 'Ramy85 EMA 10 / 20 / 50 / 100 / 200',
    short: 'Ramy85 EMA',
    pane: 'overlay',
    category: 'classiqa',
    defaultConfig: {
      enabled: false,
      showEMA10: true,
      showEMA20: true,
      showEMA50: true,
      showEMA100: true,
      showEMA200: true,
      emaWidth: 3,
      ema1Period: 10,
      ema2Period: 20,
      ema3Period: 50,
      ema4Period: 100,
      ema5Period: 200,
      ema1Color: '#FF3B30',
      ema2Color: '#22C55E',
      ema3Color: '#3B82F6',
      ema4Color: '#A855F7',
      ema5Color: '#F97316'
    },
    validate(raw) {
      const d = this.defaultConfig;
      const c = (raw && typeof raw === 'object') ? raw : {};
      const clampI = (v, lo, hi, fb) => (Number.isFinite(Number(v)) ? Math.max(lo, Math.min(hi, Math.round(Number(v)))) : fb);
      const hexC = (v, fb) => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v.trim()) ? v.trim() : fb);
      const clean = {
        enabled: Boolean(c.enabled),
        showEMA10: c.showEMA10 !== undefined ? Boolean(c.showEMA10) : d.showEMA10,
        showEMA20: c.showEMA20 !== undefined ? Boolean(c.showEMA20) : d.showEMA20,
        showEMA50: c.showEMA50 !== undefined ? Boolean(c.showEMA50) : d.showEMA50,
        showEMA100: c.showEMA100 !== undefined ? Boolean(c.showEMA100) : d.showEMA100,
        showEMA200: c.showEMA200 !== undefined ? Boolean(c.showEMA200) : d.showEMA200,
        emaWidth: clampI(c.emaWidth, 1, 4, d.emaWidth),
        ema1Period: clampI(c.ema1Period, 1, 500, d.ema1Period),
        ema2Period: clampI(c.ema2Period, 1, 500, d.ema2Period),
        ema3Period: clampI(c.ema3Period, 1, 500, d.ema3Period),
        ema4Period: clampI(c.ema4Period, 1, 500, d.ema4Period),
        ema5Period: clampI(c.ema5Period, 1, 500, d.ema5Period),
        ema1Color: hexC(c.ema1Color, d.ema1Color),
        ema2Color: hexC(c.ema2Color, d.ema2Color),
        ema3Color: hexC(c.ema3Color, d.ema3Color),
        ema4Color: hexC(c.ema4Color, d.ema4Color),
        ema5Color: hexC(c.ema5Color, d.ema5Color)
      };
      return { clean, errors: [] };
    },
    calculate(candles, rawConfig) {
      const { clean: cfg } = this.validate(rawConfig);
      if (!Array.isArray(candles) || !candles.length) {
        return { series: {} };
      }
      const close = extractSource(candles, 'close');
      const toLine = (arr) => candles.map((c, i) => (Number.isFinite(arr[i]) ? { time: c.time, value: arr[i] } : null)).filter(Boolean);
      const e1 = cfg.showEMA10 ? toLine(emaArray(close, cfg.ema1Period)) : [];
      const e2 = cfg.showEMA20 ? toLine(emaArray(close, cfg.ema2Period)) : [];
      const e3 = cfg.showEMA50 ? toLine(emaArray(close, cfg.ema3Period)) : [];
      const e4 = cfg.showEMA100 ? toLine(emaArray(close, cfg.ema4Period)) : [];
      const e5 = cfg.showEMA200 ? toLine(emaArray(close, cfg.ema5Period)) : [];
      return {
        series: {
          ema1: e1,
          ema2: e2,
          ema3: e3,
          ema4: e4,
          ema5: e5
        },
        styles: {
          ema1: { visible: cfg.showEMA10, color: cfg.ema1Color, lineWidth: cfg.emaWidth, lineStyle: 0 },
          ema2: { visible: cfg.showEMA20, color: cfg.ema2Color, lineWidth: cfg.emaWidth, lineStyle: 0 },
          ema3: { visible: cfg.showEMA50, color: cfg.ema3Color, lineWidth: cfg.emaWidth, lineStyle: 0 },
          ema4: { visible: cfg.showEMA100, color: cfg.ema4Color, lineWidth: cfg.emaWidth, lineStyle: 0 },
          ema5: { visible: cfg.showEMA200, color: cfg.ema5Color, lineWidth: cfg.emaWidth, lineStyle: 0 }
        }
      };
    }
  };

  const definitions = [
    smaDef,
    emaDef,
    emaStackDef,
    bbDef,
    vwapDef,
    supertrendDef,
    stochDef,
    atrDef,
    adxDef,
    cciDef,
    obvDef
  ];

  // --- Unified Categories & Catalog (All 15 Built-in Indicators) ---

  const CATEGORIES = [
    { id: 'all', label: 'All' },
    { id: 'classiqa', label: 'ClassiQa Indicators' },
    { id: 'trend', label: 'Trend / Overlays' },
    { id: 'momentum', label: 'Momentum / Oscillators' },
    { id: 'volume', label: 'Volume' }
  ];

  // Note: keep "macd" strictly on the macd entry so searching "MACD" matches exactly 1 indicator.
  const CATALOG = [
    {
      id: 'wavyTunnel',
      name: 'Wavy Tunnel',
      short: 'Wavy Tunnel',
      sub: 'EMA 34 · 144 · 169 · Overlay',
      pane: 'overlay',
      category: 'classiqa',
      categories: ['classiqa'],
      keywords: ['wt', 'wavy', 'tunnel', 'ema', 'band'],
      isCore: true,
      inputsSchema: [
        { key: 'wavePeriod', label: 'Wave Period (H/C/L)', type: 'int', min: 2, max: 200, step: 1 },
        { key: 'tunnelFastPeriod', label: 'Tunnel Fast EMA', type: 'int', min: 5, max: 500, step: 1 },
        { key: 'tunnelSlowPeriod', label: 'Tunnel Slow EMA', type: 'int', min: 5, max: 500, step: 1 }
      ],
      styleSchema: [
        { type: 'tvPlot', label: 'Wave Close', visibleKey: 'waveCloseVisible', colorKey: 'waveCloseColor', opacityKey: 'waveCloseOpacity', widthKey: 'waveCloseWidth', lineStyleKey: 'waveCloseLineStyle' },
        { type: 'tvPlot', label: 'Wave High/Low Band', visibleKey: 'waveBandVisible', colorKey: 'waveBandColor', opacityKey: 'waveBandOpacity', widthKey: 'waveBandWidth', lineStyleKey: 'waveBandLineStyle' },
        { type: 'tvPlot', label: 'Tunnel Fast EMA', visibleKey: 'tunnelFastVisible', colorKey: 'tunnelFastColor', opacityKey: 'tunnelFastOpacity', widthKey: 'tunnelFastWidth', lineStyleKey: 'tunnelFastLineStyle' },
        { type: 'tvPlot', label: 'Tunnel Slow EMA', visibleKey: 'tunnelSlowVisible', colorKey: 'tunnelSlowColor', opacityKey: 'tunnelSlowOpacity', widthKey: 'tunnelSlowWidth', lineStyleKey: 'tunnelSlowLineStyle' }
      ]
    },
    {
      id: 'wavyTunnelElite',
      name: 'Wavy Tunnel Elite',
      short: 'WT Elite',
      sub: 'EMA 12 · 34 Wave · 144/169 · MTF · Pivots · CAO · Bungee',
      pane: 'overlay',
      category: 'classiqa',
      categories: ['classiqa'],
      keywords: ['wt', 'wavy', 'tunnel', 'elite', 'vegas', 'raghee', 'cao', 'bungee', 'pivots', 'mtf'],
      isCore: true,
      inputsSchema: [
        { key: 'showMtfTunnel', label: 'Show MTF Tunnel (576/676 · 864/1014)', type: 'bool' },
        { key: 'showPivots', label: 'Show Classic 7-Point Pivots', type: 'bool' },
        { key: 'showCAO', label: 'Show CAO Sub-Pane', type: 'bool' },
        { key: 'showBungee', label: 'Show Bungee Sub-Pane', type: 'bool' },
        { key: 'showSemaphores', label: 'Show 3-Level Semaphores (visual cycle markers, may repaint on live bar)', type: 'bool' }
      ],
      styleSchema: []
    },
    {
      id: 'smcEmaPivot',
      name: 'SMC + EMA + Pivot Points Ramy85',
      short: 'SMC+EMA+PP',
      sub: 'SMC · 5 EMAs · D/W/M Pivots · Overlay',
      pane: 'overlay',
      category: 'classiqa',
      categories: ['classiqa'],
      keywords: ['smc', 'ema', 'pivot', 'ramy85', 'order block', 'bos', 'choch', 'fvg'],
      isCore: true,
      inputsSchema: [],
      styleSchema: []
    },
    {
      id: 'emaStack',
      name: 'Ramy85 EMA 10 / 20 / 50 / 100 / 200',
      short: 'Ramy85 EMA',
      sub: 'EMA 10 · 20 · 50 · 100 · 200 · Overlay',
      pane: 'overlay',
      category: 'classiqa',
      categories: ['classiqa'],
      keywords: ['ramy85', 'ema', 'stack', '10', '20', '50', '100', '200', 'ribbon'],
      isCore: false,
      inputsSchema: [
        { key: 'showEMA10', label: 'Show EMA 10', type: 'bool' },
        { key: 'showEMA20', label: 'Show EMA 20', type: 'bool' },
        { key: 'showEMA50', label: 'Show EMA 50', type: 'bool' },
        { key: 'showEMA100', label: 'Show EMA 100', type: 'bool' },
        { key: 'showEMA200', label: 'Show EMA 200', type: 'bool' },
        { key: 'emaWidth', label: 'Line Width', type: 'int', min: 1, max: 4, step: 1 },
        { key: 'ema1Period', label: 'EMA 1 Length', type: 'int', min: 1, max: 500, step: 1 },
        { key: 'ema2Period', label: 'EMA 2 Length', type: 'int', min: 1, max: 500, step: 1 },
        { key: 'ema3Period', label: 'EMA 3 Length', type: 'int', min: 1, max: 500, step: 1 },
        { key: 'ema4Period', label: 'EMA 4 Length', type: 'int', min: 1, max: 500, step: 1 },
        { key: 'ema5Period', label: 'EMA 5 Length', type: 'int', min: 1, max: 500, step: 1 }
      ],
      styleSchema: [
        { type: 'tvPlot', label: 'EMA 10', visibleKey: 'showEMA10', colorKey: 'ema1Color', widthKey: 'emaWidth' },
        { type: 'tvPlot', label: 'EMA 20', visibleKey: 'showEMA20', colorKey: 'ema2Color', widthKey: 'emaWidth' },
        { type: 'tvPlot', label: 'EMA 50', visibleKey: 'showEMA50', colorKey: 'ema3Color', widthKey: 'emaWidth' },
        { type: 'tvPlot', label: 'EMA 100', visibleKey: 'showEMA100', colorKey: 'ema4Color', widthKey: 'emaWidth' },
        { type: 'tvPlot', label: 'EMA 200', visibleKey: 'showEMA200', colorKey: 'ema5Color', widthKey: 'emaWidth' }
      ]
    },
    {
      id: 'sma',
      name: 'Simple Moving Average (SMA)',
      short: 'SMA',
      sub: 'SMA 20 Close · Overlay',
      pane: 'overlay',
      category: 'trend',
      categories: ['trend'],
      keywords: ['sma', 'moving average', 'simple', 'ma'],
      hasOutputInputSections: true,
      inputsSchema: [
        { key: 'period', label: 'Length', type: 'int', min: 1, max: 500, step: 1 },
        { key: 'source', label: 'Source', type: 'select', options: SOURCE_OPTIONS },
        { key: 'offset', label: 'Offset', type: 'int', min: -500, max: 500, step: 1 },
        { type: 'section', label: 'SMOOTHING' },
        { key: 'smoothingType', label: 'Type', type: 'select', options: SMOOTHING_TYPE_OPTIONS },
        { key: 'smoothingLength', label: 'Length', type: 'int', min: 1, max: 500, step: 1, disabledWhen: 'smoothingNone' },
        { key: 'bbStdDev', label: 'BB StdDev', type: 'float', min: 0.1, max: 10, step: 0.1, disabledWhen: 'notSmaBb', tooltipIcon: 'info', tooltip: 'Standard deviation multiplier for Bollinger Bands around the smoothed SMA.' },
        { type: 'section', label: 'CALCULATION' },
        { key: 'timeframe', label: 'Timeframe', type: 'select', options: TIMEFRAME_OPTIONS, tooltipIcon: 'help', tooltip: "Timeframe used for indicator calculation. 'Chart' matches the current chart timeframe." },
        { key: 'waitForClose', label: 'Wait for timeframe closes', type: 'checkbox' }
      ],
      styleSchema: [
        { type: 'tvPlot', label: 'SMA', visibleKey: 'lineVisible', colorKey: 'lineColor', opacityKey: 'lineOpacity', widthKey: 'lineWidth', lineStyleKey: 'lineStyle', plotTypeKey: 'plotType', priceLineKey: 'priceLineVisible' },
        { type: 'tvPlot', label: 'Smoothing Line', visibleKey: 'smoothingVisible', colorKey: 'smoothingColor', opacityKey: 'smoothingOpacity', widthKey: 'smoothingWidth', lineStyleKey: 'smoothingLineStyle', plotTypeKey: 'smoothingPlotType', priceLineKey: 'smoothingPriceLineVisible', showWhen: 'hasSmoothing' },
        { type: 'tvPlot', label: 'Upper Bollinger Band', visibleKey: 'bbUpperVisible', colorKey: 'bbUpperColor', opacityKey: 'bbUpperOpacity', widthKey: 'bbUpperWidth', lineStyleKey: 'bbUpperLineStyle', showWhen: 'isSmaBb' },
        { type: 'tvPlot', label: 'Lower Bollinger Band', visibleKey: 'bbLowerVisible', colorKey: 'bbLowerColor', opacityKey: 'bbLowerOpacity', widthKey: 'bbLowerWidth', lineStyleKey: 'bbLowerLineStyle', showWhen: 'isSmaBb' },
        { type: 'tvFill', label: 'BB Background', visibleKey: 'bbShowFill', colorKey: 'bbFillColor', opacityKey: 'bbFillOpacity', showWhen: 'isSmaBb' }
      ]
    },
    {
      id: 'ema',
      name: 'Exponential Moving Average (EMA)',
      short: 'EMA',
      sub: 'EMA 9 Close · Overlay',
      pane: 'overlay',
      category: 'trend',
      categories: ['trend'],
      keywords: ['ema', 'exponential', 'moving average', 'ma'],
      hasOutputInputSections: true,
      inputsSchema: [
        { key: 'period', label: 'Length', type: 'int', min: 1, max: 500, step: 1 },
        { key: 'source', label: 'Source', type: 'select', options: SOURCE_OPTIONS },
        { key: 'offset', label: 'Offset', type: 'int', min: -500, max: 500, step: 1 },
        { type: 'section', label: 'SMOOTHING' },
        { key: 'smoothingType', label: 'Type', type: 'select', options: SMOOTHING_TYPE_OPTIONS },
        { key: 'smoothingLength', label: 'Length', type: 'int', min: 1, max: 500, step: 1, disabledWhen: 'smoothingNone' },
        { key: 'bbStdDev', label: 'BB StdDev', type: 'float', min: 0.1, max: 10, step: 0.1, disabledWhen: 'notSmaBb', tooltipIcon: 'info', tooltip: 'Standard deviation multiplier for Bollinger Bands around the smoothed SMA.' },
        { type: 'section', label: 'CALCULATION' },
        { key: 'timeframe', label: 'Timeframe', type: 'select', options: TIMEFRAME_OPTIONS, tooltipIcon: 'help', tooltip: "Timeframe used for indicator calculation. 'Chart' matches the current chart timeframe." },
        { key: 'waitForClose', label: 'Wait for timeframe closes', type: 'checkbox' }
      ],
      styleSchema: [
        { type: 'tvPlot', label: 'EMA', visibleKey: 'lineVisible', colorKey: 'lineColor', opacityKey: 'lineOpacity', widthKey: 'lineWidth', lineStyleKey: 'lineStyle', plotTypeKey: 'plotType', priceLineKey: 'priceLineVisible' },
        { type: 'tvPlot', label: 'Smoothing Line', visibleKey: 'smoothingVisible', colorKey: 'smoothingColor', opacityKey: 'smoothingOpacity', widthKey: 'smoothingWidth', lineStyleKey: 'smoothingLineStyle', plotTypeKey: 'smoothingPlotType', priceLineKey: 'smoothingPriceLineVisible', showWhen: 'hasSmoothing' },
        { type: 'tvPlot', label: 'Upper Bollinger Band', visibleKey: 'bbUpperVisible', colorKey: 'bbUpperColor', opacityKey: 'bbUpperOpacity', widthKey: 'bbUpperWidth', lineStyleKey: 'bbUpperLineStyle', showWhen: 'isSmaBb' },
        { type: 'tvPlot', label: 'Lower Bollinger Band', visibleKey: 'bbLowerVisible', colorKey: 'bbLowerColor', opacityKey: 'bbLowerOpacity', widthKey: 'bbLowerWidth', lineStyleKey: 'bbLowerLineStyle', showWhen: 'isSmaBb' },
        { type: 'tvFill', label: 'BB Background', visibleKey: 'bbShowFill', colorKey: 'bbFillColor', opacityKey: 'bbFillOpacity', showWhen: 'isSmaBb' }
      ]
    },
    {
      id: 'bb',
      name: 'Bollinger Bands (BB)',
      short: 'BB',
      sub: 'BB 20 · 2 · Overlay',
      pane: 'overlay',
      category: 'trend',
      categories: ['trend'],
      keywords: ['bb', 'bollinger', 'bands', 'volatility', 'stdev'],
      inputsSchema: [
        { key: 'period', label: 'Length', type: 'int', min: 2, max: 500, step: 1 },
        { key: 'mult', label: 'StdDev Multiplier', type: 'float', min: 0.1, max: 10, step: 0.1 },
        { key: 'source', label: 'Source', type: 'select', options: SOURCE_OPTIONS }
      ],
      styleSchema: [
        { type: 'tvPlot', label: 'Basis', visibleKey: 'basisVisible', colorKey: 'basisColor', opacityKey: 'basisOpacity', widthKey: 'basisWidth', lineStyleKey: 'basisLineStyle' },
        { type: 'tvPlot', label: 'Upper Band', visibleKey: 'upperVisible', colorKey: 'upperColor', opacityKey: 'upperOpacity', widthKey: 'upperWidth', lineStyleKey: 'upperLineStyle' },
        { type: 'tvPlot', label: 'Lower Band', visibleKey: 'lowerVisible', colorKey: 'lowerColor', opacityKey: 'lowerOpacity', widthKey: 'lowerWidth', lineStyleKey: 'lowerLineStyle' },
        { type: 'tvFill', label: 'Background', visibleKey: 'showFill', colorKey: 'fillColor', opacityKey: 'fillOpacity' }
      ]
    },
    {
      id: 'vwap',
      name: 'Volume Weighted Average Price (VWAP)',
      short: 'VWAP',
      sub: 'Session VWAP · Overlay',
      pane: 'overlay',
      category: 'trend',
      categories: ['trend', 'volume'],
      keywords: ['vwap', 'volume weighted', 'session', 'anchor'],
      hasOutputInputSections: true,
      inputsSchema: [
        { key: 'anchor', label: 'Anchor Period', type: 'select', options: VWAP_ANCHOR_OPTIONS }
      ],
      styleSchema: [
        { type: 'tvPlot', label: 'VWAP', visibleKey: 'lineVisible', colorKey: 'lineColor', opacityKey: 'lineOpacity', widthKey: 'lineWidth', lineStyleKey: 'lineStyle', plotTypeKey: 'plotType', priceLineKey: 'priceLineVisible' }
      ]
    },
    {
      id: 'supertrend',
      name: 'Supertrend',
      short: 'Supertrend',
      sub: 'ATR 10 · Mult 3 · Overlay',
      pane: 'overlay',
      category: 'trend',
      categories: ['trend'],
      keywords: ['supertrend', 'st', 'atr', 'trend', 'trailing'],
      inputsSchema: [
        { key: 'atrPeriod', label: 'ATR Length', type: 'int', min: 1, max: 200, step: 1 },
        { key: 'multiplier', label: 'Factor / Multiplier', type: 'float', min: 0.1, max: 20, step: 0.1 }
      ],
      styleSchema: [
        { type: 'tvPlot', label: 'Up Trend', visibleKey: 'upVisible', colorKey: 'upColor', opacityKey: 'upOpacity', widthKey: 'lineWidth', lineStyleKey: 'upLineStyle' },
        { type: 'tvPlot', label: 'Down Trend', visibleKey: 'downVisible', colorKey: 'downColor', opacityKey: 'downOpacity', widthKey: 'downWidth', lineStyleKey: 'downLineStyle' }
      ]
    },
    {
      id: 'ewo',
      name: 'Elliott Wave Oscillator (EWO)',
      short: 'EWO',
      sub: 'SMA(5) - SMA(34) · Sub-pane',
      pane: 'subpane',
      category: 'momentum',
      categories: ['momentum'],
      keywords: ['ewo', 'elliott', 'wave', 'oscillator'],
      isCore: true,
      inputsSchema: [
        { key: 'fastPeriod', label: 'Fast SMA Period', type: 'int', min: 1, max: 100, step: 1 },
        { key: 'slowPeriod', label: 'Slow SMA Period', type: 'int', min: 2, max: 300, step: 1 },
        {
          key: 'source',
          label: 'Source',
          type: 'select',
          options: [
            { value: 'hl2', label: 'HL2: (H + L) / 2' },
            { value: 'close', label: 'Close' },
            { value: 'hlc3', label: 'HLC3: (H + L + C) / 3' }
          ]
        }
      ],
      styleSchema: [
        { type: 'tvFill', label: 'Bullish Bar', visibleKey: 'upVisible', colorKey: 'upColor', opacityKey: 'upOpacity' },
        { type: 'tvFill', label: 'Bearish Bar', visibleKey: 'downVisible', colorKey: 'downColor', opacityKey: 'downOpacity' }
      ]
    },
    {
      id: 'rsi',
      name: 'Relative Strength Index (RSI)',
      short: 'RSI',
      sub: 'Wilder RSI 14 · Sub-pane',
      pane: 'subpane',
      category: 'momentum',
      categories: ['momentum'],
      keywords: ['rsi', 'relative strength', 'wilder', 'oscillator'],
      isCore: true,
      inputsSchema: [
        { key: 'period', label: 'RSI Length', type: 'int', min: 2, max: 100, step: 1 }
      ],
      styleSchema: [
        { type: 'tvPlot', label: 'RSI Line', visibleKey: 'lineVisible', colorKey: 'lineColor', opacityKey: 'lineOpacity', widthKey: 'lineWidth', lineStyleKey: 'lineStyle' },
        { type: 'num', key: 'upperBound', label: 'RSI Upper Band', min: 50, max: 95, step: 1 },
        { type: 'num', key: 'lowerBound', label: 'RSI Lower Band', min: 5, max: 50, step: 1 },
        { type: 'tvPlot', label: 'Band Lines', visibleKey: 'boundVisible', colorKey: 'boundColor', opacityKey: 'boundOpacity', widthKey: 'boundWidth', lineStyleKey: 'boundLineStyle' }
      ]
    },
    {
      id: 'macd',
      name: 'MACD',
      short: 'MACD',
      sub: '12 26 close 9 · Sub-pane',
      pane: 'subpane',
      category: 'momentum',
      categories: ['momentum'],
      keywords: ['macd', 'moving average convergence divergence'],
      isCore: true,
      inputsSchema: [
        { key: 'fastPeriod', label: 'Fast Length', type: 'int', min: 2, max: 100, step: 1 },
        { key: 'slowPeriod', label: 'Slow Length', type: 'int', min: 2, max: 200, step: 1 },
        { key: 'signalPeriod', label: 'Signal Smoothing', type: 'int', min: 1, max: 100, step: 1 }
      ],
      styleSchema: [
        { type: 'tvPlot', label: 'MACD', visibleKey: 'macdVisible', colorKey: 'macdColor', opacityKey: 'macdOpacity', widthKey: 'macdWidth', lineStyleKey: 'macdLineStyle' },
        { type: 'tvPlot', label: 'Signal', visibleKey: 'signalVisible', colorKey: 'signalColor', opacityKey: 'signalOpacity', widthKey: 'signalWidth', lineStyleKey: 'signalLineStyle' },
        { type: 'tvFill', label: 'Histogram Grow', visibleKey: 'histUpVisible', colorKey: 'histUpColor', opacityKey: 'histUpOpacity' },
        { type: 'tvFill', label: 'Histogram Fall', visibleKey: 'histDownVisible', colorKey: 'histDownColor', opacityKey: 'histDownOpacity' }
      ]
    },
    {
      id: 'stoch',
      name: 'Stochastic (STOCH)',
      short: 'Stochastic',
      sub: '%K 14 · Smooth 3 · %D 3 · Sub-pane',
      pane: 'subpane',
      category: 'momentum',
      categories: ['momentum'],
      keywords: ['stoch', 'stochastic', '%k', '%d', 'oscillator'],
      inputsSchema: [
        { key: 'kPeriod', label: '%K Length', type: 'int', min: 1, max: 200, step: 1 },
        { key: 'smoothK', label: '%K Smoothing', type: 'int', min: 1, max: 50, step: 1 },
        { key: 'dPeriod', label: '%D Smoothing', type: 'int', min: 1, max: 50, step: 1 }
      ],
      styleSchema: [
        { type: 'tvPlot', label: '%K Line', visibleKey: 'kVisible', colorKey: 'kColor', opacityKey: 'kOpacity', widthKey: 'kWidth', lineStyleKey: 'kLineStyle' },
        { type: 'tvPlot', label: '%D Line', visibleKey: 'dVisible', colorKey: 'dColor', opacityKey: 'dOpacity', widthKey: 'dWidth', lineStyleKey: 'dLineStyle' },
        { type: 'num', key: 'upperBound', label: 'Overbought Level', min: 50, max: 99, step: 1 },
        { type: 'num', key: 'lowerBound', label: 'Oversold Level', min: 1, max: 50, step: 1 },
        { type: 'tvPlot', label: 'Band Lines', visibleKey: 'boundVisible', colorKey: 'boundColor', opacityKey: 'boundOpacity', widthKey: 'boundWidth', lineStyleKey: 'boundLineStyle' }
      ]
    },
    {
      id: 'atr',
      name: 'Average True Range (ATR)',
      short: 'ATR',
      sub: 'ATR 14 · Sub-pane',
      pane: 'subpane',
      category: 'momentum',
      categories: ['momentum'],
      keywords: ['atr', 'average true range', 'volatility', 'range'],
      hasOutputInputSections: true,
      inputsSchema: [
        { key: 'period', label: 'Length', type: 'int', min: 1, max: 200, step: 1 }
      ],
      styleSchema: [
        { type: 'tvPlot', label: 'ATR', visibleKey: 'lineVisible', colorKey: 'lineColor', opacityKey: 'lineOpacity', widthKey: 'lineWidth', lineStyleKey: 'lineStyle', plotTypeKey: 'plotType', priceLineKey: 'priceLineVisible' }
      ]
    },
    {
      id: 'adx',
      name: 'Average Directional Index (ADX)',
      short: 'ADX',
      sub: 'DI 14 · ADX 14 · Sub-pane',
      pane: 'subpane',
      category: 'momentum',
      categories: ['momentum'],
      keywords: ['adx', 'dmi', '+di', '-di', 'directional'],
      inputsSchema: [
        { key: 'diPeriod', label: 'DI Length', type: 'int', min: 2, max: 100, step: 1 },
        { key: 'adxSmooth', label: 'ADX Smoothing', type: 'int', min: 1, max: 100, step: 1 }
      ],
      styleSchema: [
        { type: 'tvPlot', label: 'ADX Line', visibleKey: 'adxVisible', colorKey: 'adxColor', opacityKey: 'adxOpacity', widthKey: 'adxWidth', lineStyleKey: 'adxLineStyle' },
        { type: 'tvPlot', label: '+DI Line', visibleKey: 'plusDiVisible', colorKey: 'plusDiColor', opacityKey: 'plusDiOpacity', widthKey: 'plusDiWidth', lineStyleKey: 'plusDiLineStyle' },
        { type: 'tvPlot', label: '-DI Line', visibleKey: 'minusDiVisible', colorKey: 'minusDiColor', opacityKey: 'minusDiOpacity', widthKey: 'minusDiWidth', lineStyleKey: 'minusDiLineStyle' }
      ]
    },
    {
      id: 'cci',
      name: 'Commodity Channel Index (CCI)',
      short: 'CCI',
      sub: 'CCI 20 HLC3 · Sub-pane',
      pane: 'subpane',
      category: 'momentum',
      categories: ['momentum'],
      keywords: ['cci', 'commodity channel', 'oscillator'],
      hasOutputInputSections: true,
      inputsSchema: [
        { key: 'period', label: 'Length', type: 'int', min: 2, max: 200, step: 1 },
        { key: 'source', label: 'Source', type: 'select', options: CCI_SOURCE_OPTIONS }
      ],
      styleSchema: [
        { type: 'tvPlot', label: 'CCI', visibleKey: 'lineVisible', colorKey: 'lineColor', opacityKey: 'lineOpacity', widthKey: 'lineWidth', lineStyleKey: 'lineStyle', plotTypeKey: 'plotType', priceLineKey: 'priceLineVisible' },
        { type: 'num', key: 'upperBound', label: 'Upper Level', min: 20, max: 500, step: 1 },
        { type: 'num', key: 'lowerBound', label: 'Lower Level', min: -500, max: -20, step: 1 },
        { type: 'tvPlot', label: 'Level Lines', visibleKey: 'boundVisible', colorKey: 'boundColor', opacityKey: 'boundOpacity', widthKey: 'boundWidth', lineStyleKey: 'boundLineStyle' }
      ]
    },
    {
      id: 'volume',
      name: 'Volume',
      short: 'Vol',
      sub: 'Volume & MA · Overlay',
      pane: 'overlay',
      category: 'volume',
      categories: ['volume'],
      keywords: ['vol', 'volume', 'ma'],
      isCore: true,
      inputsSchema: [
        { key: 'maPeriod', label: 'Volume MA Length', type: 'int', min: 2, max: 200, step: 1 }
      ],
      styleSchema: [
        { type: 'tvPlot', label: 'Volume MA', visibleKey: 'maVisible', colorKey: 'maColor', opacityKey: 'maOpacity', widthKey: 'maWidth', lineStyleKey: 'maLineStyle' }
      ]
    },
    {
      id: 'obv',
      name: 'On-Balance Volume (OBV)',
      short: 'OBV',
      sub: 'On-Balance Volume · Sub-pane',
      pane: 'subpane',
      category: 'volume',
      categories: ['volume'],
      keywords: ['obv', 'on-balance volume', 'on balance', 'volume'],
      hasOutputInputSections: true,
      inputsSchema: [],
      styleSchema: [
        { type: 'tvPlot', label: 'OBV', visibleKey: 'lineVisible', colorKey: 'lineColor', opacityKey: 'lineOpacity', widthKey: 'lineWidth', lineStyleKey: 'lineStyle', plotTypeKey: 'plotType', priceLineKey: 'priceLineVisible' }
      ]
    }
  ];

  function formatOverlaySummary(id, cfg) {
    if (!cfg) return '';
    switch (id) {
      case 'sma': return `${cfg.period} ${cfg.source || 'close'}`;
      case 'ema': return `${cfg.period} ${cfg.source || 'close'}`;
      case 'bb': return `${cfg.period} ${cfg.mult}`;
      case 'vwap': return `${cfg.anchor || 'session'}`;
      case 'supertrend': return `${cfg.atrPeriod} ${cfg.multiplier}`;
      default: return '';
    }
  }

  function matchesCatalogQuery(entry, query) {
    const q = String(query || '').trim().toLowerCase();
    if (!q) return true;
    if (entry.name.toLowerCase().includes(q)) return true;
    if (entry.short.toLowerCase().includes(q)) return true;
    if (entry.sub.toLowerCase().includes(q)) return true;
    if (entry.id.toLowerCase().includes(q)) return true;
    if (Array.isArray(entry.keywords)) {
      return entry.keywords.some(k => String(k).toLowerCase().includes(q));
    }
    return false;
  }

  // --- Multi-Instance Architecture Helpers ---

  const CORE_IDS = ['wavyTunnel', 'volume', 'ewo', 'rsi', 'macd'];
  const INSTANCE_COLOR_PALETTE = ['#FFB547', '#26B8FF', '#B66CFF', '#08D7B0', '#FF5268', '#12D6E8', '#F58B46', '#A3E635'];
  const PRIMARY_COLOR_KEY = {
    sma: 'lineColor',
    ema: 'lineColor',
    bb: 'upperColor',
    vwap: 'lineColor',
    supertrend: 'upColor',
    wavyTunnel: 'waveCloseColor',
    volume: 'maColor',
    ewo: 'upColor',
    rsi: 'lineColor',
    macd: 'macdColor',
    stoch: 'kColor',
    atr: 'lineColor',
    adx: 'adxColor',
    cci: 'lineColor',
    obv: 'lineColor'
  };

  function cloneJson(obj) {
    return obj === undefined ? undefined : JSON.parse(JSON.stringify(obj));
  }

  function getPrimaryColor(type, cfg) {
    const key = PRIMARY_COLOR_KEY[type];
    if (key && cfg && typeof cfg[key] === 'string' && cfg[key]) {
      return cfg[key];
    }
    return '#26B8FF';
  }

  function isOnChartInstance(inst) {
    return Boolean(inst && (inst.id !== inst.type || (inst.config && inst.config.enabled)));
  }

  function countInstancesByType(instances, type) {
    if (!Array.isArray(instances)) return 0;
    let count = 0;
    for (const inst of instances) {
      if (inst && inst.type === type && isOnChartInstance(inst)) count++;
    }
    return count;
  }

  function pickDistinctColor(type, existingInstances, defaultColor) {
    const onChart = Array.isArray(existingInstances)
      ? existingInstances.filter(inst => inst && inst.type === type && isOnChartInstance(inst))
      : [];
    if (onChart.length === 0) return defaultColor || INSTANCE_COLOR_PALETTE[0];
    const used = new Set(onChart.map(inst => String(getPrimaryColor(type, inst.config) || '').toLowerCase()));
    for (const color of INSTANCE_COLOR_PALETTE) {
      if (!used.has(color.toLowerCase())) return color;
    }
    return INSTANCE_COLOR_PALETTE[onChart.length % INSTANCE_COLOR_PALETTE.length];
  }

  function generateInstanceId(type, existingIds, nextSeq) {
    const existingSet = new Set(existingIds || []);
    let seq = Math.max(1, parseInt(nextSeq, 10) || 1);
    while (existingSet.has(`${type}_${seq}`)) {
      seq++;
    }
    return { id: `${type}_${seq}`, nextSeq: seq + 1 };
  }

  function formatInstanceLabel(type, cfg) {
    const c = cfg || {};
    switch (type) {
      case 'sma': return `SMA ${c.period ?? 20}`;
      case 'ema': return `EMA ${c.period ?? 9}`;
      case 'bb': return `BB ${c.period ?? 20} (${c.mult ?? 2})`;
      case 'vwap': return `VWAP (${c.anchor || 'session'})`;
      case 'supertrend': return `ST ${c.atrPeriod ?? 10} (${c.multiplier ?? 3})`;
      case 'wavyTunnel': return `Wavy Tunnel (${c.wavePeriod ?? 34}/${c.tunnelFastPeriod ?? 144}/${c.tunnelSlowPeriod ?? 169})`;
      case 'volume': return `Vol (MA ${c.maPeriod ?? 20})`;
      case 'ewo': return `EWO ${c.fastPeriod ?? 5} ${c.slowPeriod ?? 34}`;
      case 'rsi': return `RSI ${c.period ?? 14}`;
      case 'macd': return `MACD ${c.fastPeriod ?? 12} ${c.slowPeriod ?? 26} ${c.signalPeriod ?? 9}`;
      case 'stoch': return `Stoch ${c.kPeriod ?? 14} ${c.smoothK ?? 3} ${c.dPeriod ?? 3}`;
      case 'atr': return `ATR ${c.period ?? 14}`;
      case 'adx': return `ADX ${c.diPeriod ?? 14} ${c.adxSmooth ?? 14}`;
      case 'cci': return `CCI ${c.period ?? 20}`;
      case 'obv': return 'OBV';
      default: return String(type || '').toUpperCase();
    }
  }

  function formatStatusLabel(type, cfg) {
    const c = cfg || {};
    if (c.inputsInStatusLine === false) {
      const cat = CATALOG.find(x => x.id === type);
      return cat ? cat.short : String(type || '').toUpperCase();
    }
    return formatInstanceLabel(type, c);
  }

  function normalizeDefsMap(defsOrRegistry) {
    const map = new Map();
    if (!defsOrRegistry) {
      definitions.forEach(d => map.set(d.id, d));
      return map;
    }
    if (typeof defsOrRegistry.getAll === 'function') {
      defsOrRegistry.getAll().forEach(d => { if (d && d.id) map.set(d.id, d); });
      return map;
    }
    if (defsOrRegistry instanceof Map) {
      defsOrRegistry.forEach((d, k) => { if (d) map.set(d.id || k, d); });
      return map;
    }
    if (Array.isArray(defsOrRegistry)) {
      defsOrRegistry.forEach(d => { if (d && d.id) map.set(d.id, d); });
      return map;
    }
    if (typeof defsOrRegistry === 'object') {
      Object.keys(defsOrRegistry).forEach(k => {
        const d = defsOrRegistry[k];
        if (d) map.set(d.id || k, d);
      });
    }
    return map;
  }

  function validateInstanceConfig(def, rawCfg) {
    const src = (rawCfg && typeof rawCfg === 'object') ? rawCfg : cloneJson(def.defaultConfig);
    const res = def.validate(src);
    const clean = (res && res.clean) ? res.clean : cloneJson(def.defaultConfig);
    if (src && src.visibility && typeof src.visibility === 'object') {
      clean.visibility = cloneJson(src.visibility);
    }
    return clean;
  }

  function extractNumericSuffix(id) {
    const m = /_(\d+)$/.exec(String(id || ''));
    return m ? parseInt(m[1], 10) : 0;
  }

  function migrateStoredState(raw, defsOrRegistry) {
    const defsMap = normalizeDefsMap(defsOrRegistry);
    const coreSet = new Set(CORE_IDS);
    const instances = [];
    const seenIds = new Set();
    let maxSuffix = 0;

    if (!raw || typeof raw !== 'object') {
      for (const coreId of CORE_IDS) {
        const def = defsMap.get(coreId);
        if (!def) continue;
        instances.push({ id: coreId, type: coreId, config: validateInstanceConfig(def, def.defaultConfig) });
      }
      return { version: 2, nextSeq: 1, instances };
    }

    if (!Array.isArray(raw.instances)) {
      // Legacy v1 single-instance object: migrate cores + any enabled non-core built-ins
      for (const coreId of CORE_IDS) {
        const def = defsMap.get(coreId);
        if (!def) continue;
        const rawCfg = (raw[coreId] && typeof raw[coreId] === 'object') ? raw[coreId] : def.defaultConfig;
        instances.push({ id: coreId, type: coreId, config: validateInstanceConfig(def, rawCfg) });
        seenIds.add(coreId);
      }
      for (const [defId, def] of defsMap) {
        if (coreSet.has(defId)) continue;
        const rawCfg = raw[defId];
        if (rawCfg && typeof rawCfg === 'object' && rawCfg.enabled === true) {
          const gen = generateInstanceId(defId, seenIds, 1);
          const clean = validateInstanceConfig(def, rawCfg);
          clean.enabled = true;
          instances.push({ id: gen.id, type: defId, config: clean });
          seenIds.add(gen.id);
          maxSuffix = Math.max(maxSuffix, extractNumericSuffix(gen.id));
        }
      }
      return { version: 2, nextSeq: Math.max(1, maxSuffix + 1), instances };
    }

    // v2 state load
    for (const item of raw.instances) {
      if (!item || typeof item !== 'object') continue;
      const type = item.type || item.id;
      const def = defsMap.get(type);
      if (!def) continue;
      const mergedRaw = Object.assign({}, (item.config && typeof item.config === 'object') ? item.config : {});
      if (item.enabled !== undefined) mergedRaw.enabled = Boolean(item.enabled);
      const clean = validateInstanceConfig(def, mergedRaw);
      let id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : '';
      if (!id || seenIds.has(id)) {
        const gen = generateInstanceId(type, seenIds, Math.max(1, maxSuffix + 1));
        id = gen.id;
      }
      seenIds.add(id);
      maxSuffix = Math.max(maxSuffix, extractNumericSuffix(id));
      instances.push({ id, type, config: clean });
    }

    // Ensure all registered core primary instances exist
    const missingCores = [];
    for (const coreId of CORE_IDS) {
      const def = defsMap.get(coreId);
      if (!def || seenIds.has(coreId)) continue;
      const fallbackRaw = (raw[coreId] && typeof raw[coreId] === 'object')
        ? raw[coreId]
        : Object.assign({}, cloneJson(def.defaultConfig), { enabled: false });
      missingCores.push({ id: coreId, type: coreId, config: validateInstanceConfig(def, fallbackRaw) });
      seenIds.add(coreId);
    }
    const finalInstances = missingCores.length ? missingCores.concat(instances) : instances;
    const rawSeq = parseInt(raw.nextSeq, 10);
    const nextSeq = Math.max(Number.isFinite(rawSeq) ? rawSeq : 1, maxSuffix + 1);

    return { version: 2, nextSeq, instances: finalInstances };
  }

  function cloneInstanceData(sourceInst, existingIds, nextSeq) {
    if (!sourceInst || !sourceInst.type) return null;
    const clonedConfig = cloneJson(sourceInst.config || {});
    clonedConfig.enabled = true;
    const gen = generateInstanceId(sourceInst.type, existingIds, nextSeq);
    return {
      instance: {
        id: gen.id,
        type: sourceInst.type,
        config: clonedConfig
      },
      nextSeq: gen.nextSeq
    };
  }

  function serializeState(state) {
    const instances = Array.isArray(state && state.instances) ? state.instances : [];
    const payload = {
      version: 2,
      nextSeq: Math.max(1, parseInt(state && state.nextSeq, 10) || 1),
      instances: instances.map(inst => ({
        id: inst.id,
        type: inst.type,
        enabled: Boolean(inst.config && inst.config.enabled),
        config: cloneJson(inst.config || {})
      }))
    };
    for (const coreId of CORE_IDS) {
      const primary = instances.find(i => i.id === coreId);
      if (primary) {
        payload[coreId] = cloneJson(primary.config);
      }
    }
    return payload;
  }

  const api = {
    definitions,
    CATALOG,
    CATEGORIES,
    CORE_IDS,
    INSTANCE_COLOR_PALETTE,
    PRIMARY_COLOR_KEY,
    PRECISION_OPTIONS,
    PLOT_TYPES,
    LINE_STYLES,
    SMOOTHING_TYPE_OPTIONS,
    TIMEFRAME_OPTIONS,
    SOURCE_OPTIONS,
    getPrimaryColor,
    pickDistinctColor,
    generateInstanceId,
    formatInstanceLabel,
    formatStatusLabel,
    migrateStoredState,
    cloneInstanceData,
    serializeState,
    countInstancesByType,
    formatOverlaySummary,
    matchesCatalogQuery,
    helpers: {
      extractSource,
      smaArray,
      emaArray,
      rmaArray,
      wmaArray,
      vwmaArray,
      stdevArray,
      computeSmoothing,
      applyOffset,
      detectBarStep,
      timeframeToSeconds,
      resampleCandlesToTimeframe,
      trueRangeArray,
      hexToRgba,
      clampOpacity,
      formatColorWithOpacity,
      formatValueWithPrecision,
      toSeriesData,
      getVwapBucket,
      linePlotDefaults,
      validateLinePlots,
      validateFillToggles
    },
    calc: {
      sma: calcSMA,
      ema: calcEMA,
      bb: calcBB,
      vwap: calcVWAP,
      supertrend: calcSupertrend,
      stoch: calcStoch,
      atr: calcATR,
      adx: calcADX,
      cci: calcCCI,
      obv: calcOBV
    }
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.ClassiQaBuiltinIndicators = api;
})(typeof window !== 'undefined' ? window : globalThis);
