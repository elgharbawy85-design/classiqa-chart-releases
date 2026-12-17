/**
 * ClassiQa Script — Smart Auto-Placement Engine
 * Automatically determines whether an indicator renders as an Overlay on the
 * price chart or opens a dedicated Sub-Pane below the chart.
 */
(function (root) {
  'use strict';

  const OSCILLATOR_TAGS = new Set([
    'rsi', 'macd', 'stoch', 'atr', 'cci', 'mfi', 'obv',
    'roc', 'mom', 'stdev', 'highestbars', 'lowestbars', 'histogram'
  ]);

  function median(arr) {
    if (!arr.length) return NaN;
    const s = arr.slice().sort((a, b) => a - b);
    const mid = Math.floor(s.length / 2);
    return s.length % 2 === 0 ? (s[mid - 1] + s[mid]) * 0.5 : s[mid];
  }

  /**
   * @param {object} opts
   *   explicitOverlay: boolean | null
   *   plots: array of { data: [{ time, value }], style, provenanceTag? }
   *   levels: array of { price }
   *   signals: array
   *   backgrounds: array
   *   candles: array of { low, high, close }
   * @returns {{ overlay: boolean, mode: 'explicit'|'auto', reason: string }}
   */
  function resolvePlacement(opts) {
    const { explicitOverlay, plots = [], levels = [], signals = [], backgrounds = [], candles = [] } = opts || {};

    if (explicitOverlay === true) {
      return { overlay: true, mode: 'explicit', reason: 'Explicit overlay setting' };
    }
    if (explicitOverlay === false) {
      return { overlay: false, mode: 'explicit', reason: 'Explicit sub-pane setting' };
    }

    // Only signals/markers or background shading -> overlay on price chart
    if (plots.length === 0 && levels.length === 0 && (signals.length > 0 || backgrounds.length > 0)) {
      return { overlay: true, mode: 'auto', reason: 'Signals/background overlay' };
    }

    // Provenance check: if any plot is a known bounded oscillator or histogram and NO plot tracks price directly
    const hasOscillatorTag = plots.some(p => p.style === 'histogram' || OSCILLATOR_TAGS.has(p.provenanceTag));
    const hasPriceTag = plots.some(p => p.provenanceTag === 'price-overlay');
    if (hasOscillatorTag && !hasPriceTag) {
      return { overlay: false, mode: 'auto', reason: 'Oscillator / bounded values detected' };
    }

    // Candle price range stats
    if (!candles.length) {
      return { overlay: !hasOscillatorTag, mode: 'auto', reason: hasOscillatorTag ? 'Oscillator detected' : 'Default overlay' };
    }

    let minLow = Infinity;
    let maxHigh = -Infinity;
    const closes = [];
    for (let i = 0; i < candles.length; i++) {
      const l = Number(candles[i].low);
      const h = Number(candles[i].high);
      const c = Number(candles[i].close);
      if (Number.isFinite(l) && l < minLow) minLow = l;
      if (Number.isFinite(h) && h > maxHigh) maxHigh = h;
      if (Number.isFinite(c)) closes.push(c);
    }

    const medClose = median(closes);
    if (!Number.isFinite(medClose) || medClose <= 0) {
      return { overlay: true, mode: 'auto', reason: 'Fallback overlay' };
    }

    const span = Math.max(maxHigh - minLow, medClose * 0.25);
    const bandLo = minLow - span * 0.5;
    const bandHi = maxHigh + span * 0.5;

    // Collect finite plotted values + horizontal level prices
    const vals = [];
    let totalPts = 0;
    let inBandPts = 0;
    for (const p of plots) {
      const data = p.data || [];
      for (let i = 0; i < data.length; i++) {
        const v = data[i].value;
        if (typeof v !== 'number' || !Number.isFinite(v)) continue;
        totalPts++;
        vals.push(v);
        if (v >= bandLo && v <= bandHi) inBandPts++;
      }
    }
    if (totalPts === 0) {
      for (const lv of levels) {
        if (typeof lv.price === 'number' && Number.isFinite(lv.price)) {
          totalPts++;
          vals.push(lv.price);
          if (lv.price >= bandLo && lv.price <= bandHi) inBandPts++;
        }
      }
    }

    if (totalPts === 0) {
      return { overlay: true, mode: 'auto', reason: 'No numeric series values; defaulting to overlay' };
    }

    const inBandRatio = inBandPts / totalPts;
    const medVal = median(vals);
    const relDist = Math.abs(medVal - medClose) / medClose;

    if (inBandRatio >= 0.7 && relDist <= 0.65) {
      return { overlay: true, mode: 'auto', reason: 'Values track candle price scale' };
    }

    return { overlay: false, mode: 'auto', reason: 'Values outside candle price scale' };
  }

  const AutoPlacement = { resolvePlacement, OSCILLATOR_TAGS };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AutoPlacement;
  }
  root.ClassiQaScript = root.ClassiQaScript || {};
  root.ClassiQaScript.AutoPlacement = AutoPlacement;
})(typeof window !== 'undefined' ? window : globalThis);
