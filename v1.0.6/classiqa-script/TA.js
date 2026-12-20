/**
 * ClassiQa Script — Vectorized TA & Color Engine
 * Zero-dependency Float64Array technical analysis indicators + ClassiQa/Pine color system.
 * Works identically in Browser (window.ClassiQaScript.TA) and Node (module.exports).
 */
(function (root) {
  'use strict';

  const CLASSIQA_COLORS = {
    // ClassiQa signature palette
    cyan: '#12D6E8',
    teal: '#08D7B0',
    red: '#FF5268',
    violet: '#B66CFF',
    amber: '#FFB547',
    blue: '#26B8FF',
    // Standard Pine / CSS names
    aqua: '#00BCD4',
    green: '#08D7B0',
    lime: '#00E676',
    yellow: '#FFEB3B',
    orange: '#FF9800',
    purple: '#B66CFF',
    fuchsia: '#E040FB',
    magenta: '#E040FB',
    maroon: '#880E4F',
    navy: '#1A237E',
    olive: '#808000',
    gray: '#787B86',
    grey: '#787B86',
    silver: '#B2B5BE',
    white: '#EAF6FF',
    black: '#000000'
  };

  function isNa(v) {
    return v === null || v === undefined || typeof v === 'number' && Number.isNaN(v);
  }

  function nz(v, rep) {
    const r = rep === undefined ? 0 : rep;
    if (v === null || v === undefined) return r;
    if (typeof v === 'number' && !Number.isFinite(v)) return r;
    return v;
  }

  function parseColor(c) {
    if (typeof c !== 'string') return null;
    const s = c.trim().toLowerCase();
    if (s === 'transparent' || s === 'na') return { r: 0, g: 0, b: 0, a: 0 };
    if (CLASSIQA_COLORS[s]) return parseColor(CLASSIQA_COLORS[s]);
    let m = /^#([0-9a-f]{3})$/.exec(s);
    if (m) {
      return {
        r: parseInt(m[1][0] + m[1][0], 16),
        g: parseInt(m[1][1] + m[1][1], 16),
        b: parseInt(m[1][2] + m[1][2], 16),
        a: 1
      };
    }
    m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/.exec(s);
    if (m) {
      return {
        r: parseInt(m[1].slice(0, 2), 16),
        g: parseInt(m[1].slice(2, 4), 16),
        b: parseInt(m[1].slice(4, 6), 16),
        a: m[2] ? parseInt(m[2], 16) / 255 : 1
      };
    }
    m = /^rgba?\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*(?:,\s*(\d*\.?\d+)\s*)?\)$/.exec(s);
    if (m) {
      return {
        r: +m[1],
        g: +m[2],
        b: +m[3],
        a: m[4] === undefined ? 1 : Math.max(0, Math.min(1, +m[4]))
      };
    }
    return null;
  }

  function toCss(c) {
    const r = Math.round(c.r);
    const g = Math.round(c.g);
    const b = Math.round(c.b);
    return c.a >= 1
      ? `rgb(${r}, ${g}, ${b})`
      : `rgba(${r}, ${g}, ${b}, ${Math.round(c.a * 1000) / 1000})`;
  }

  function resolveColor(c, fallback = '#12D6E8') {
    if (c === null || c === undefined || Number.isNaN(c)) return null;
    if (typeof c === 'string') {
      const s = c.trim();
      if (!s) return fallback;
      const low = s.toLowerCase();
      if (low === 'na' || low === 'none') return null;
      if (low === 'transparent') return 'rgba(0, 0, 0, 0)';
      if (CLASSIQA_COLORS[low]) return CLASSIQA_COLORS[low];
      if (s.startsWith('#') || low.startsWith('rgb')) return s;
      return fallback;
    }
    if (typeof c === 'object') {
      if (c.color !== undefined) return resolveColor(c.color, fallback);
      if (c.value !== undefined) return resolveColor(c.value, fallback);
    }
    return fallback;
  }

  function colorNew(base, transp = 0) {
    const css = resolveColor(base, null);
    if (!css) return null;
    const p = parseColor(css);
    if (!p) return css;
    const t = Math.max(0, Math.min(100, Number(transp) || 0));
    const alpha = Math.max(0, Math.min(1, p.a * (1 - t / 100)));
    return toCss({ r: p.r, g: p.g, b: p.b, a: alpha });
  }

  function colorWithOpacity(base, opacity = 1) {
    const css = resolveColor(base, null);
    if (!css) return null;
    const p = parseColor(css);
    if (!p) return css;
    const op = Math.max(0, Math.min(1, Number(opacity)));
    return toCss({ r: p.r, g: p.g, b: p.b, a: op });
  }

  function luminance(c) {
    const f = v => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  }

  function contrastRatio(a, b) {
    const pa = typeof a === 'string' ? parseColor(a) : a;
    const pb = typeof b === 'string' ? parseColor(b) : b;
    if (!pa || !pb) return null;
    const la = luminance(pa);
    const lb = luminance(pb);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  }

  function safeColor(css, bg, fg, minRatio = 2) {
    const p = parseColor(css);
    const pb = parseColor(bg);
    const pf = parseColor(fg);
    if (!p || !pb || !pf || p.a === 0) return { css, adjusted: false };
    const ratio = contrastRatio(p, pb);
    if (ratio === null || ratio >= minRatio) return { css, adjusted: false };
    return { css: toCss({ r: pf.r, g: pf.g, b: pf.b, a: p.a }), adjusted: true };
  }

  // --- Vectorized Series Helpers ---

  function makeNaNArray(n) {
    const out = new Float64Array(n);
    out.fill(NaN);
    return out;
  }

  function toSeries(val, n) {
    if (val instanceof Float64Array) return val;
    if (Array.isArray(val)) {
      const out = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        const v = val[i];
        out[i] = (v === null || v === undefined) ? NaN : Number(v);
      }
      return out;
    }
    const out = new Float64Array(n);
    const num = (val === null || val === undefined) ? NaN : Number(val);
    out.fill(num);
    return out;
  }

  function buildColumnarCandles(candles) {
    const n = Array.isArray(candles) ? candles.length : 0;
    const time = new Float64Array(n);
    const open = new Float64Array(n);
    const high = new Float64Array(n);
    const low = new Float64Array(n);
    const close = new Float64Array(n);
    const volume = new Float64Array(n);
    const hl2 = new Float64Array(n);
    const hlc3 = new Float64Array(n);
    const ohlc4 = new Float64Array(n);
    const bar_index = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const c = candles[i];
      const o = Number(c.open);
      const h = Number(c.high);
      const l = Number(c.low);
      const cl = Number(c.close);
      time[i] = Number(c.time);
      open[i] = o;
      high[i] = h;
      low[i] = l;
      close[i] = cl;
      volume[i] = Number(c.volume || 0);
      hl2[i] = (h + l) * 0.5;
      hlc3[i] = (h + l + cl) / 3;
      ohlc4[i] = (o + h + l + cl) * 0.25;
      bar_index[i] = i;
    }
    return { length: n, time, open, high, low, close, volume, hl2, hlc3, ohlc4, bar_index };
  }

  function sma(src, len) {
    const n = src.length;
    const L = Math.max(1, Math.floor(len));
    const out = makeNaNArray(n);
    if (L === 1) {
      for (let i = 0; i < n; i++) out[i] = src[i];
      return out;
    }
    let sum = 0;
    let naCount = 0;
    for (let i = 0; i < n; i++) {
      const v = src[i];
      if (!Number.isFinite(v)) naCount++;
      else sum += v;
      if (i >= L) {
        const old = src[i - L];
        if (!Number.isFinite(old)) naCount--;
        else sum -= old;
      }
      if (i >= L - 1 && naCount === 0) {
        out[i] = sum / L;
      }
    }
    return out;
  }

  function ema(src, len) {
    const n = src.length;
    const L = Math.max(1, Math.floor(len));
    const out = makeNaNArray(n);
    const k = 2 / (L + 1);
    let prev = NaN;
    let seedSum = 0;
    let seedCount = 0;
    for (let i = 0; i < n; i++) {
      const v = src[i];
      if (!Number.isFinite(v)) {
        if (Number.isFinite(prev)) out[i] = prev;
        continue;
      }
      if (!Number.isFinite(prev)) {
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

  function rma(src, len) {
    const n = src.length;
    const L = Math.max(1, Math.floor(len));
    const out = makeNaNArray(n);
    const alpha = 1 / L;
    let prev = NaN;
    let seedSum = 0;
    let seedCount = 0;
    for (let i = 0; i < n; i++) {
      const v = src[i];
      if (!Number.isFinite(v)) continue;
      if (!Number.isFinite(prev)) {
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

  function wma(src, len) {
    const n = src.length;
    const L = Math.max(1, Math.floor(len));
    const out = makeNaNArray(n);
    const denom = (L * (L + 1)) / 2;
    for (let i = L - 1; i < n; i++) {
      let sum = 0;
      let valid = true;
      for (let j = 0; j < L; j++) {
        const v = src[i - j];
        if (!Number.isFinite(v)) { valid = false; break; }
        sum += v * (L - j);
      }
      if (valid) out[i] = sum / denom;
    }
    return out;
  }

  function rsi(src, len = 14) {
    const n = src.length;
    const L = Math.max(1, Math.floor(len));
    const out = makeNaNArray(n);
    if (n <= L) return out;
    const gains = makeNaNArray(n);
    const losses = makeNaNArray(n);
    for (let i = 1; i < n; i++) {
      if (Number.isFinite(src[i]) && Number.isFinite(src[i - 1])) {
        const d = src[i] - src[i - 1];
        gains[i] = d > 0 ? d : 0;
        losses[i] = d < 0 ? -d : 0;
      }
    }
    const avgG = rma(gains, L);
    const avgL = rma(losses, L);
    for (let i = 0; i < n; i++) {
      const g = avgG[i];
      const l = avgL[i];
      if (!Number.isFinite(g) || !Number.isFinite(l)) continue;
      if (l === 0) out[i] = g === 0 ? 50 : 100;
      else if (g === 0) out[i] = 0;
      else {
        const rs = g / l;
        out[i] = 100 - 100 / (1 + rs);
      }
    }
    return out;
  }

  function macd(src, fastLen = 12, slowLen = 26, signalLen = 9) {
    const fast = ema(src, fastLen);
    const slow = ema(src, slowLen);
    const n = src.length;
    const macdLine = makeNaNArray(n);
    for (let i = 0; i < n; i++) {
      if (Number.isFinite(fast[i]) && Number.isFinite(slow[i])) {
        macdLine[i] = fast[i] - slow[i];
      }
    }
    const signal = ema(macdLine, signalLen);
    const hist = makeNaNArray(n);
    for (let i = 0; i < n; i++) {
      if (Number.isFinite(macdLine[i]) && Number.isFinite(signal[i])) {
        hist[i] = macdLine[i] - signal[i];
      }
    }
    return { macd: macdLine, signal, hist };
  }

  function stdev(src, len = 20) {
    const n = src.length;
    const L = Math.max(1, Math.floor(len));
    const out = makeNaNArray(n);
    const mean = sma(src, L);
    for (let i = L - 1; i < n; i++) {
      const m = mean[i];
      if (!Number.isFinite(m)) continue;
      let acc = 0;
      let valid = true;
      for (let j = 0; j < L; j++) {
        const d = src[i - j] - m;
        if (!Number.isFinite(d)) { valid = false; break; }
        acc += d * d;
      }
      if (valid) out[i] = Math.sqrt(acc / L);
    }
    return out;
  }

  function bb(src, len = 20, mult = 2) {
    const n = src.length;
    const mid = sma(src, len);
    const sd = stdev(src, len);
    const upper = makeNaNArray(n);
    const lower = makeNaNArray(n);
    for (let i = 0; i < n; i++) {
      if (Number.isFinite(mid[i]) && Number.isFinite(sd[i])) {
        upper[i] = mid[i] + mult * sd[i];
        lower[i] = mid[i] - mult * sd[i];
      }
    }
    return { mid, upper, lower };
  }

  function tr(col) {
    const n = col.length;
    const out = makeNaNArray(n);
    for (let i = 0; i < n; i++) {
      const h = col.high[i];
      const l = col.low[i];
      if (i === 0) {
        out[i] = h - l;
      } else {
        const pc = col.close[i - 1];
        out[i] = Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc));
      }
    }
    return out;
  }

  function atr(col, len = 14) {
    return rma(tr(col), len);
  }

  function highest(src, len) {
    const n = src.length;
    const L = Math.max(1, Math.floor(len));
    const out = makeNaNArray(n);
    for (let i = 0; i < n; i++) {
      if (i < L - 1) continue;
      let mx = -Infinity;
      let ok = true;
      for (let j = 0; j < L; j++) {
        const v = src[i - j];
        if (!Number.isFinite(v)) { ok = false; break; }
        if (v > mx) mx = v;
      }
      if (ok) out[i] = mx;
    }
    return out;
  }

  function lowest(src, len) {
    const n = src.length;
    const L = Math.max(1, Math.floor(len));
    const out = makeNaNArray(n);
    for (let i = 0; i < n; i++) {
      if (i < L - 1) continue;
      let mn = Infinity;
      let ok = true;
      for (let j = 0; j < L; j++) {
        const v = src[i - j];
        if (!Number.isFinite(v)) { ok = false; break; }
        if (v < mn) mn = v;
      }
      if (ok) out[i] = mn;
    }
    return out;
  }

  function highestbars(src, len) {
    const n = src.length;
    const L = Math.max(1, Math.floor(len));
    const out = makeNaNArray(n);
    for (let i = L - 1; i < n; i++) {
      let mx = -Infinity;
      let idx = 0;
      let ok = true;
      for (let j = 0; j < L; j++) {
        const v = src[i - j];
        if (!Number.isFinite(v)) { ok = false; break; }
        if (v > mx) { mx = v; idx = -j; }
      }
      if (ok) out[i] = idx;
    }
    return out;
  }

  function lowestbars(src, len) {
    const n = src.length;
    const L = Math.max(1, Math.floor(len));
    const out = makeNaNArray(n);
    for (let i = L - 1; i < n; i++) {
      let mn = Infinity;
      let idx = 0;
      let ok = true;
      for (let j = 0; j < L; j++) {
        const v = src[i - j];
        if (!Number.isFinite(v)) { ok = false; break; }
        if (v < mn) { mn = v; idx = -j; }
      }
      if (ok) out[i] = idx;
    }
    return out;
  }

  function stoch(high, low, close, kLen = 14, smoothK = 3, dLen = 3) {
    const n = close.length;
    const hh = highest(high, kLen);
    const ll = lowest(low, kLen);
    const rawK = makeNaNArray(n);
    for (let i = 0; i < n; i++) {
      if (Number.isFinite(hh[i]) && Number.isFinite(ll[i]) && Number.isFinite(close[i])) {
        const span = hh[i] - ll[i];
        rawK[i] = span === 0 ? 50 : ((close[i] - ll[i]) / span) * 100;
      }
    }
    const k = sma(rawK, smoothK);
    const d = sma(k, dLen);
    return { k, d };
  }

  function supertrend(col, factor = 3, atrLen = 10) {
    const n = col.length;
    const atrArr = atr(col, atrLen);
    const st = makeNaNArray(n);
    const dir = makeNaNArray(n);
    let finalUpper = NaN;
    let finalLower = NaN;
    let prevDir = 1;
    for (let i = 0; i < n; i++) {
      const a = atrArr[i];
      if (!Number.isFinite(a)) continue;
      const mid = col.hl2[i];
      const upper = mid + factor * a;
      const lower = mid - factor * a;
      if (!Number.isFinite(finalUpper)) {
        finalUpper = upper;
        finalLower = lower;
        prevDir = col.close[i] >= mid ? -1 : 1;
        dir[i] = prevDir;
        st[i] = prevDir < 0 ? finalLower : finalUpper;
        continue;
      }
      const prevClose = col.close[i - 1];
      finalLower = (lower > finalLower || prevClose < finalLower) ? lower : finalLower;
      finalUpper = (upper < finalUpper || prevClose > finalUpper) ? upper : finalUpper;
      let curDir = prevDir;
      if (prevDir > 0 && col.close[i] > finalUpper) curDir = -1;
      else if (prevDir < 0 && col.close[i] < finalLower) curDir = 1;
      prevDir = curDir;
      dir[i] = curDir;
      st[i] = curDir < 0 ? finalLower : finalUpper;
    }
    return { value: st, direction: dir };
  }

  function vwap(col) {
    const n = col.length;
    const out = makeNaNArray(n);
    let cumPV = 0;
    let cumV = 0;
    let lastDay = -1;
    for (let i = 0; i < n; i++) {
      const day = Math.floor(col.time[i] / 86400);
      if (day !== lastDay) {
        cumPV = 0;
        cumV = 0;
        lastDay = day;
      }
      const v = col.volume[i];
      cumPV += col.hlc3[i] * v;
      cumV += v;
      out[i] = cumV > 0 ? cumPV / cumV : col.hlc3[i];
    }
    return out;
  }

  function pivothigh(src, left, right) {
    const n = src.length;
    const L = Math.max(0, Math.floor(left));
    const R = Math.max(0, Math.floor(right));
    const out = makeNaNArray(n);
    for (let i = L + R; i < n; i++) {
      const pIdx = i - R;
      const pv = src[pIdx];
      if (!Number.isFinite(pv)) continue;
      let ok = true;
      for (let j = pIdx - L; j < pIdx; j++) {
        if (!Number.isFinite(src[j]) || src[j] > pv) { ok = false; break; }
      }
      if (!ok) continue;
      for (let j = pIdx + 1; j <= pIdx + R; j++) {
        if (!Number.isFinite(src[j]) || src[j] >= pv) { ok = false; break; }
      }
      if (ok) out[i] = pv;
    }
    return out;
  }

  function pivotlow(src, left, right) {
    const n = src.length;
    const L = Math.max(0, Math.floor(left));
    const R = Math.max(0, Math.floor(right));
    const out = makeNaNArray(n);
    for (let i = L + R; i < n; i++) {
      const pIdx = i - R;
      const pv = src[pIdx];
      if (!Number.isFinite(pv)) continue;
      let ok = true;
      for (let j = pIdx - L; j < pIdx; j++) {
        if (!Number.isFinite(src[j]) || src[j] < pv) { ok = false; break; }
      }
      if (!ok) continue;
      for (let j = pIdx + 1; j <= pIdx + R; j++) {
        if (!Number.isFinite(src[j]) || src[j] <= pv) { ok = false; break; }
      }
      if (ok) out[i] = pv;
    }
    return out;
  }

  function crossover(a, b) {
    const n = a.length;
    const bArr = toSeries(b, n);
    const out = new Uint8Array(n);
    for (let i = 1; i < n; i++) {
      if (Number.isFinite(a[i]) && Number.isFinite(bArr[i]) && Number.isFinite(a[i - 1]) && Number.isFinite(bArr[i - 1])) {
        if (a[i] > bArr[i] && a[i - 1] <= bArr[i - 1]) out[i] = 1;
      }
    }
    return out;
  }

  function crossunder(a, b) {
    const n = a.length;
    const bArr = toSeries(b, n);
    const out = new Uint8Array(n);
    for (let i = 1; i < n; i++) {
      if (Number.isFinite(a[i]) && Number.isFinite(bArr[i]) && Number.isFinite(a[i - 1]) && Number.isFinite(bArr[i - 1])) {
        if (a[i] < bArr[i] && a[i - 1] >= bArr[i - 1]) out[i] = 1;
      }
    }
    return out;
  }

  function change(src, len = 1) {
    const n = src.length;
    const L = Math.max(1, Math.floor(len));
    const out = makeNaNArray(n);
    for (let i = L; i < n; i++) {
      if (Number.isFinite(src[i]) && Number.isFinite(src[i - L])) {
        out[i] = src[i] - src[i - L];
      }
    }
    return out;
  }

  function roc(src, len = 9) {
    const n = src.length;
    const L = Math.max(1, Math.floor(len));
    const out = makeNaNArray(n);
    for (let i = L; i < n; i++) {
      if (Number.isFinite(src[i]) && Number.isFinite(src[i - L]) && src[i - L] !== 0) {
        out[i] = ((src[i] - src[i - L]) / src[i - L]) * 100;
      }
    }
    return out;
  }

  function mom(src, len = 10) {
    return change(src, len);
  }

  function rising(src, len = 1) {
    const n = src.length;
    const L = Math.max(1, Math.floor(len));
    const out = new Uint8Array(n);
    for (let i = L; i < n; i++) {
      let ok = true;
      for (let j = 0; j < L; j++) {
        if (!Number.isFinite(src[i - j]) || !Number.isFinite(src[i - j - 1]) || src[i - j] <= src[i - j - 1]) {
          ok = false; break;
        }
      }
      out[i] = ok ? 1 : 0;
    }
    return out;
  }

  function falling(src, len = 1) {
    const n = src.length;
    const L = Math.max(1, Math.floor(len));
    const out = new Uint8Array(n);
    for (let i = L; i < n; i++) {
      let ok = true;
      for (let j = 0; j < L; j++) {
        if (!Number.isFinite(src[i - j]) || !Number.isFinite(src[i - j - 1]) || src[i - j] >= src[i - j - 1]) {
          ok = false; break;
        }
      }
      out[i] = ok ? 1 : 0;
    }
    return out;
  }

  function obv(close, volume) {
    const n = close.length;
    const out = makeNaNArray(n);
    let acc = 0;
    for (let i = 0; i < n; i++) {
      if (i > 0) {
        if (close[i] > close[i - 1]) acc += volume[i];
        else if (close[i] < close[i - 1]) acc -= volume[i];
      }
      out[i] = acc;
    }
    return out;
  }

  function cci(src, len = 20) {
    const n = src.length;
    const L = Math.max(1, Math.floor(len));
    const out = makeNaNArray(n);
    const mean = sma(src, L);
    for (let i = L - 1; i < n; i++) {
      const m = mean[i];
      if (!Number.isFinite(m)) continue;
      let md = 0;
      let ok = true;
      for (let j = 0; j < L; j++) {
        const v = src[i - j];
        if (!Number.isFinite(v)) { ok = false; break; }
        md += Math.abs(v - m);
      }
      if (!ok) continue;
      md /= L;
      out[i] = md === 0 ? 0 : (src[i] - m) / (0.015 * md);
    }
    return out;
  }

  function mfi(hlc3, volume, len = 14) {
    const n = hlc3.length;
    const L = Math.max(1, Math.floor(len));
    const out = makeNaNArray(n);
    const pos = new Float64Array(n);
    const neg = new Float64Array(n);
    for (let i = 1; i < n; i++) {
      const mf = hlc3[i] * volume[i];
      if (hlc3[i] > hlc3[i - 1]) pos[i] = mf;
      else if (hlc3[i] < hlc3[i - 1]) neg[i] = mf;
    }
    for (let i = L; i < n; i++) {
      let pSum = 0;
      let nSum = 0;
      for (let j = 0; j < L; j++) {
        pSum += pos[i - j];
        nSum += neg[i - j];
      }
      if (nSum === 0) out[i] = pSum === 0 ? 50 : 100;
      else out[i] = 100 - 100 / (1 + pSum / nSum);
    }
    return out;
  }

  function cum(src) {
    const n = src.length;
    const out = makeNaNArray(n);
    let acc = 0;
    for (let i = 0; i < n; i++) {
      if (Number.isFinite(src[i])) acc += src[i];
      out[i] = acc;
    }
    return out;
  }

  function barssince(cond) {
    const n = cond.length;
    const out = makeNaNArray(n);
    let lastTrue = -1;
    for (let i = 0; i < n; i++) {
      if (cond[i]) lastTrue = i;
      if (lastTrue >= 0) out[i] = i - lastTrue;
    }
    return out;
  }

  function valuewhen(cond, src, occ = 0) {
    const n = src.length;
    const out = makeNaNArray(n);
    const hits = [];
    for (let i = 0; i < n; i++) {
      if (cond[i]) hits.push(src[i]);
      const idx = hits.length - 1 - occ;
      if (idx >= 0) out[i] = hits[idx];
    }
    return out;
  }

  const TA = {
    CLASSIQA_COLORS,
    isNa,
    nz,
    parseColor,
    resolveColor,
    colorNew,
    colorWithOpacity,
    contrastRatio,
    safeColor,
    makeNaNArray,
    toSeries,
    buildColumnarCandles,
    sma,
    ema,
    rma,
    wma,
    rsi,
    macd,
    bb,
    stdev,
    tr,
    atr,
    stoch,
    supertrend,
    vwap,
    highest,
    lowest,
    highestbars,
    lowestbars,
    pivothigh,
    pivotlow,
    crossover,
    crossunder,
    change,
    roc,
    mom,
    rising,
    falling,
    obv,
    cci,
    mfi,
    cum,
    barssince,
    valuewhen
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TA;
  }
  root.ClassiQaScript = root.ClassiQaScript || {};
  root.ClassiQaScript.TA = TA;
})(typeof window !== 'undefined' ? window : globalThis);
