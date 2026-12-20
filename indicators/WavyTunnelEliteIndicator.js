(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.WavyTunnelEliteIndicator = factory();
  }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  const DEFAULT_CONFIG = Object.freeze({
    enabled: false,
    filterPeriod: 12,
    wavePeriod: 34,
    tunnelFastPeriod: 144,
    tunnelSlowPeriod: 169,
    showMtfTunnel: false,
    showPivots: false,
    showCAO: true,
    showBungee: true,
    showSemaphores: true,
    filterColor: '#22c55e',
    filterWidth: 1.5,
    waveColor: '#a855f7',
    waveFillOpacity: 0.14,
    tunnelColorDark: '#94a3b8',
    tunnelColorLight: '#1e293b',
    mtfTunnelColorDark: '#64748b',
    mtfTunnelColorLight: '#334155',
    caoRisingColor: '#22c55e',
    caoFallingColor: '#ef4444',
    caoSignalColor: '#ef4444',
    bungeeGold: '#eab308',
    bungeeGreen: '#22c55e',
    bungeeBlue: '#3b82f6',
    bungeeRed: '#ef4444',
    bungeePurple: '#a855f7'
  });

  function calcSMA(values, period) {
    const n = values.length;
    const out = new Array(n).fill(null);
    if (period <= 0 || n < period) return out;
    let sum = 0;
    let count = 0;
    for (let i = 0; i < n; i++) {
      const v = values[i];
      if (v === null || v === undefined || Number.isNaN(v)) {
        sum = 0;
        count = 0;
        continue;
      }
      sum += v;
      count++;
      if (count > period) {
        const old = values[i - period];
        if (old !== null && old !== undefined && !Number.isNaN(old)) {
          sum -= old;
          count--;
        }
      }
      if (count === period) {
        out[i] = sum / period;
      }
    }
    return out;
  }

  function calcEMA(values, period) {
    const n = values.length;
    const out = new Array(n).fill(null);
    if (period <= 0 || n < period) return out;
    const k = 2 / (period + 1);
    let seedSum = 0;
    for (let i = 0; i < period; i++) {
      const v = values[i];
      if (v === null || v === undefined || Number.isNaN(v)) return out;
      seedSum += v;
    }
    let prev = seedSum / period;
    out[period - 1] = prev;
    for (let i = period; i < n; i++) {
      const v = values[i];
      if (v === null || v === undefined || Number.isNaN(v)) {
        out[i] = null;
        continue;
      }
      prev = (v - prev) * k + prev;
      out[i] = prev;
    }
    return out;
  }

  function calcStoch(candles, kPeriod, smoothK, smoothD) {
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
    const k = smoothK > 1 ? calcSMA(rawK, smoothK) : rawK;
    const d = smoothD > 1 ? calcSMA(k, smoothD) : k.slice();
    return { k, d };
  }

  function calcWilliamsR100(candles, period) {
    const n = candles.length;
    const out = new Array(n).fill(null);
    for (let i = period - 1; i < n; i++) {
      let hh = -Infinity;
      let ll = Infinity;
      for (let j = i - period + 1; j <= i; j++) {
        if (candles[j].high > hh) hh = candles[j].high;
        if (candles[j].low < ll) ll = candles[j].low;
      }
      const range = hh - ll;
      // Williams %R = ((hh - close) / (hh - ll)) * -100, shifted by +100 => 0..100
      out[i] = range === 0 ? 50 : ((hh - candles[i].close) / range) * -100 + 100;
    }
    return out;
  }

  function calcRSI(closes, period) {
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

  function getMtfTunnelPeriods(timeframe) {
    const tf = String(timeframe || '').trim().toUpperCase();
    if (tf === '4H' || tf === '240' || tf === '240M') {
      return [864, 1014];
    }
    // 1H or default 4x scaling of 144 / 169
    return [576, 676];
  }

  function _pivotBucketKey(timeSec, timeframe) {
    const tf = String(timeframe || '').trim().toUpperCase();
    const d = new Date((Number(timeSec) || 0) * 1000);
    if (tf === '1D' || tf === 'D' || tf === '1W' || tf === 'W' || tf === '1M') {
      // Monthly bucket for daily/weekly/monthly charts
      return `${d.getUTCFullYear()}-${d.getUTCMonth()}`;
    }
    if (tf === '4H' || tf === '240' || tf === '240M') {
      // Weekly bucket for 4H
      const day = d.getUTCDay();
      const diff = (day + 6) % 7;
      const mon = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - diff));
      return `W-${mon.getUTCFullYear()}-${mon.getUTCMonth()}-${mon.getUTCDate()}`;
    }
    // Daily bucket for intraday (< 4H)
    return `${d.getUTCFullYear()}-${d.getUTCMonth()}-${d.getUTCDate()}`;
  }

  function calcClassicPivotsFromHLC(h, l, c) {
    const P = (h + l + c) / 3;
    const R1 = 2 * P - l;
    const R2 = P + (h - l);
    const R3 = h + 2 * (P - l);
    const S1 = 2 * P - h;
    const S2 = P - (h - l);
    const S3 = l - 2 * (h - P);
    return { P, R1, R2, R3, S1, S2, S3 };
  }

  function calcClassicPivots(candles, timeframe) {
    if (!Array.isArray(candles) || candles.length === 0) return null;
    const buckets = new Map();
    const order = [];
    for (let i = 0; i < candles.length; i++) {
      const bar = candles[i];
      const key = _pivotBucketKey(bar.time, timeframe);
      if (!buckets.has(key)) {
        buckets.set(key, { high: bar.high, low: bar.low, close: bar.close });
        order.push(key);
      } else {
        const b = buckets.get(key);
        if (bar.high > b.high) b.high = bar.high;
        if (bar.low < b.low) b.low = bar.low;
        b.close = bar.close;
      }
    }
    if (order.length < 2) {
      const only = buckets.get(order[0]);
      return calcClassicPivotsFromHLC(only.high, only.low, only.close);
    }
    const prior = buckets.get(order[order.length - 2]);
    return calcClassicPivotsFromHLC(prior.high, prior.low, prior.close);
  }

  function calcCAO(candles) {
    const hl2 = candles.map(c => (c.high + c.low) / 2);
    const sma5 = calcSMA(hl2, 5);
    const sma34 = calcSMA(hl2, 34);
    const ao = candles.map((_, i) => (sma5[i] !== null && sma34[i] !== null ? sma5[i] - sma34[i] : null));
    const signal = calcSMA(ao, 5);
    const rising = ao.map((v, i) => {
      if (v === null || i === 0 || ao[i - 1] === null) return true;
      return v >= ao[i - 1];
    });
    return { ao, signal, rising };
  }

  function calcBungee(candles) {
    const closes = candles.map(c => c.close);
    return {
      gold: calcStoch(candles, 76, 4, 4),
      green: calcStoch(candles, 34, 3, 3),
      blue: calcStoch(candles, 16, 3, 3),
      red: calcStoch(candles, 8, 3, 3),
      purple: calcWilliamsR100(candles, 6),
      rsi2: calcRSI(closes, 2)
    };
  }

  function calcZigZagSemaphores(candles, depth, backstep, color, level, size) {
    const n = candles.length;
    const markers = [];
    if (n < depth * 2 + 1) return markers;
    const d = Math.max(1, Math.floor(depth));
    let lastType = 0; // 1 = high, -1 = low
    let lastIdx = -1;
    let lastPrice = 0;

    for (let i = d; i < n - d; i++) {
      let isHigh = true;
      let isLow = true;
      const hi = candles[i].high;
      const lo = candles[i].low;
      for (let j = i - d; j <= i + d; j++) {
        if (j === i) continue;
        if (candles[j].high >= hi) isHigh = false;
        if (candles[j].low <= lo) isLow = false;
      }
      if (isHigh) {
        if (lastType === 1) {
          if (hi > lastPrice) {
            markers.pop();
            lastIdx = i;
            lastPrice = hi;
            markers.push({ time: candles[i].time, position: 'aboveBar', color, shape: 'diamond', size, level, price: hi });
          }
        } else if (lastIdx === -1 || (i - lastIdx) >= Math.max(1, backstep || 1)) {
          lastType = 1;
          lastIdx = i;
          lastPrice = hi;
          markers.push({ time: candles[i].time, position: 'aboveBar', color, shape: 'diamond', size, level, price: hi });
        }
      } else if (isLow) {
        if (lastType === -1) {
          if (lo < lastPrice) {
            markers.pop();
            lastIdx = i;
            lastPrice = lo;
            markers.push({ time: candles[i].time, position: 'belowBar', color, shape: 'diamond', size, level, price: lo });
          }
        } else if (lastIdx === -1 || (i - lastIdx) >= Math.max(1, backstep || 1)) {
          lastType = -1;
          lastIdx = i;
          lastPrice = lo;
          markers.push({ time: candles[i].time, position: 'belowBar', color, shape: 'diamond', size, level, price: lo });
        }
      }
    }
    return markers;
  }

  function calcSemaphores(candles) {
    const arr = Array.isArray(candles) ? candles : [];
    const l1 = calcZigZagSemaphores(arr, 5, 1, '#3b82f6', 1, 1);
    const l2 = calcZigZagSemaphores(arr, 13, 5, '#ef4444', 2, 2);
    const l3 = calcZigZagSemaphores(arr, 34, 13, '#eab308', 3, 3);
    return l1.concat(l2, l3).sort((a, b) => (a.time - b.time) || (a.level - b.level));
  }

  function computeAll(candles, config, timeframe) {
    const cfg = Object.assign({}, DEFAULT_CONFIG, config || {});
    const arr = Array.isArray(candles) ? candles : [];
    const highs = arr.map(c => c.high);
    const lows = arr.map(c => c.low);
    const closes = arr.map(c => c.close);

    const [mtfFast, mtfSlow] = getMtfTunnelPeriods(timeframe);

    return {
      filter: calcEMA(closes, cfg.filterPeriod),
      waveHigh: calcEMA(highs, cfg.wavePeriod),
      waveClose: calcEMA(closes, cfg.wavePeriod),
      waveLow: calcEMA(lows, cfg.wavePeriod),
      tunnelFast: calcEMA(closes, cfg.tunnelFastPeriod),
      tunnelSlow: calcEMA(closes, cfg.tunnelSlowPeriod),
      mtfTunnelPeriods: [mtfFast, mtfSlow],
      mtfTunnelFast: cfg.showMtfTunnel ? calcEMA(closes, mtfFast) : [],
      mtfTunnelSlow: cfg.showMtfTunnel ? calcEMA(closes, mtfSlow) : [],
      pivots: cfg.showPivots ? calcClassicPivots(arr, timeframe) : null,
      cao: cfg.showCAO ? calcCAO(arr) : null,
      bungee: cfg.showBungee ? calcBungee(arr) : null,
      semaphores: cfg.showSemaphores ? calcSemaphores(arr) : []
    };
  }

  return {
    DEFAULT_CONFIG,
    calcSMA,
    calcEMA,
    calcStoch,
    calcWilliamsR100,
    calcRSI,
    getMtfTunnelPeriods,
    calcClassicPivotsFromHLC,
    calcClassicPivots,
    calcCAO,
    calcBungee,
    calcSemaphores,
    computeAll
  };
});
