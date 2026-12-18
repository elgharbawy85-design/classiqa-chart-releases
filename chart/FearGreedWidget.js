// chart/FearGreedWidget.js
// UI Controller for the Crypto Fear & Greed Index widget and dropdown card
// Purely informational sentiment indicator — never trading advice.

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./FearAndGreedAPI.js'));
  } else {
    root.FearGreedWidget = factory(root.FearAndGreedAPI);
  }
}(typeof self !== 'undefined' ? self : this, function (FearAndGreedAPI) {
  'use strict';

  let _initialized = false;
  let _isOpen = false;
  let _lastManualRefresh = 0;
  let _globalFngData = null;
  let _lastSymbolData = null;
  let _lastMarketData = null;
  let _market3Data = { egx30: null, breadth: null, btc: null, gold: null, dxy: null };
  let _activeTab = 'market';
  let _activeMarket = 'crypto'; // 'crypto' | 'egx' | 'hidden'
  let _marketGen = 0;
  const MANUAL_REFRESH_COOLDOWN_MS = 30000; // 30s cooldown

  function injectDualViewStyles() {
    if (typeof document === 'undefined' || !document.head) return;
    if (document.getElementById('fngDualViewStyles')) return;
    const style = document.createElement('style');
    style.id = 'fngDualViewStyles';
    style.textContent = `
      .fng-market-panel { display: none; padding: 6px 0 4px; width: 100%; box-sizing: border-box; }
      .fng-market-panel.active { display: block; }
      .fng-market-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; width: 100%; box-sizing: border-box; }
      .fng-market-grid-row2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; margin-top: 6px; width: 100%; box-sizing: border-box; }
      .fng-mp-card {
        background: #0B2032; border: 1px solid #15334A; border-radius: 6px;
        padding: 6px 5px; display: flex; flex-direction: column; align-items: center;
        min-width: 0; overflow: hidden; box-sizing: border-box;
      }
      .fng-mp-title { font-size: 10px; font-weight: 600; color: #EAF6FF; margin-bottom: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
      .fng-mp-gauge { width: 76px; height: 44px; max-width: 100%; overflow: visible; }
      .fng-mp-score-row { display: flex; align-items: baseline; justify-content: center; gap: 3px; margin: 2px 0 5px; flex-wrap: wrap; text-align: center; }
      .fng-mp-score { font-size: 15px; font-weight: 700; font-variant-numeric: tabular-nums; line-height: 1.1; }
      .fng-mp-zone { font-size: 9.5px; font-weight: 600; line-height: 1.1; }
      .fng-mp-metrics { width: 100%; border-top: 1px solid #15334A; padding-top: 4px; display: flex; flex-direction: column; gap: 2px; }
      .fng-mp-metric { display: flex; justify-content: space-between; gap: 2px; font-size: 9px; color: #8AA5BA; line-height: 1.25; }
      .fng-mp-metric span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .fng-mp-metric strong { color: #EAF6FF; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; flex-shrink: 0; }
      .fng-mp-foot { margin-top: 5px; font-size: 8.5px; color: #8AA5BA; opacity: 0.85; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
    `;
    document.head.appendChild(style);
  }

  function buildMiniGaugeSvg(score) {
    const hasScore = score !== null && score !== undefined && !isNaN(score);
    const clamped = hasScore ? Math.max(0, Math.min(100, Number(score))) : 50;
    const deg = 180 - (clamped / 100 * 180);
    const rad = deg * Math.PI / 180;
    const cx = 60, cy = 60, r = 44;
    const dotX = (cx + r * Math.cos(rad)).toFixed(1);
    const dotY = (cy - r * Math.sin(rad)).toFixed(1);
    const dotHtml = hasScore
      ? `<circle class="fng-mp-dot" cx="${dotX}" cy="${dotY}" r="5" fill="#ffffff" stroke="#0b0e14" stroke-width="1.5"/>`
      : '';
    return `<svg class="fng-mp-gauge" viewBox="0 0 120 68" overflow="visible" aria-hidden="true">
      <path d="M 16 60 A 44 44 0 0 1 104 60" fill="none" stroke="#15334A" stroke-width="8" stroke-linecap="round"/>
      <path d="M 16 60 A 44 44 0 0 1 38 22" fill="none" stroke="#FF495F" stroke-width="8" stroke-linecap="round"/>
      <path d="M 38 22 A 44 44 0 0 1 60 16" fill="none" stroke="#FF8833" stroke-width="8"/>
      <path d="M 60 16 A 44 44 0 0 1 82 22" fill="none" stroke="#2BD980" stroke-width="8"/>
      <path d="M 82 22 A 44 44 0 0 1 104 60" fill="none" stroke="#00B060" stroke-width="8" stroke-linecap="round"/>
      ${dotHtml}
    </svg>`;
  }

  function detectMarket(symbolOrMarket) {
    if (!symbolOrMarket || typeof symbolOrMarket !== 'string') return 'crypto';
    const s = symbolOrMarket.trim();
    const upper = s.toUpperCase();
    if (upper === 'EGX' || upper.startsWith('EGX:')) return 'egx';
    if (upper === 'FOREX' || upper === 'METALS' || upper === 'HIDDEN' || upper.startsWith('FX:') || upper.startsWith('METALS:')) {
      return 'hidden';
    }
    if (upper === 'CRYPTO' || upper === 'ALL') return 'crypto';
    const prov = typeof window !== 'undefined' ? window.cqEgxProvider : null;
    if (prov) {
      if (typeof prov.isEgxSymbol === 'function' && prov.isEgxSymbol(s)) return 'egx';
      if (typeof prov.getEntry === 'function') {
        const entry = prov.getEntry(s);
        if (entry && (entry.category === 'forex' || entry.category === 'metals')) return 'hidden';
      }
    }
    return 'crypto';
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function classifyScore(score) {
    if (score === null || score === undefined || isNaN(score)) {
      return { valueClassification: 'Neutral', key: 'neutral', color: '#FFD700' };
    }
    const v = Math.round(clamp(score, 0, 100));
    if (v <= 24) return { valueClassification: 'Extreme Fear', key: 'extreme-fear', color: '#FF495F' };
    if (v <= 49) return { valueClassification: 'Fear', key: 'fear', color: '#FF8833' };
    if (v === 50) return { valueClassification: 'Neutral', key: 'neutral', color: '#FFD700' };
    if (v <= 74) return { valueClassification: 'Greed', key: 'greed', color: '#2BD980' };
    return { valueClassification: 'Extreme Greed', key: 'extreme-greed', color: '#00B060' };
  }

  function calcRSI14(closes) {
    const period = 14;
    if (closes.length <= period) return 50;
    let gains = 0, losses = 0;
    for (let i = 1; i <= period; i++) {
      const diff = closes[i] - closes[i - 1];
      if (diff >= 0) gains += diff;
      else losses -= diff;
    }
    let avgGain = gains / period;
    let avgLoss = losses / period;
    for (let i = period + 1; i < closes.length; i++) {
      const diff = closes[i] - closes[i - 1];
      const gain = diff > 0 ? diff : 0;
      const loss = diff < 0 ? -diff : 0;
      avgGain = (avgGain * (period - 1) + gain) / period;
      avgLoss = (avgLoss * (period - 1) + loss) / period;
    }
    if (avgLoss === 0) return avgGain === 0 ? 50 : 100;
    const rs = avgGain / avgLoss;
    return 100 - (100 / (1 + rs));
  }

  function calcEMA(values, period) {
    if (!values.length) return 0;
    const k = 2 / (period + 1);
    let ema = values[0];
    for (let i = 1; i < values.length; i++) {
      ema = values[i] * k + ema * (1 - k);
    }
    return ema;
  }

  function calcATRSeries(candles, period) {
    const n = candles.length;
    if (n < period + 1) return [];
    const tr = new Array(n).fill(0);
    for (let i = 1; i < n; i++) {
      const h = Number(candles[i].high);
      const l = Number(candles[i].low);
      const pc = Number(candles[i - 1].close);
      tr[i] = Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc));
    }
    const atr = new Array(n).fill(null);
    let sum = 0;
    for (let i = 1; i <= period; i++) sum += tr[i];
    atr[period] = sum / period;
    for (let i = period + 1; i < n; i++) {
      atr[i] = (atr[i - 1] * (period - 1) + tr[i]) / period;
    }
    return atr;
  }

  function computeSymbolSentiment(candles, symbol, interval) {
    if (!Array.isArray(candles) || candles.length < 15) {
      return {
        value: null,
        valueClassification: 'Neutral',
        key: 'neutral',
        color: '#FFD700',
        insufficient: true,
        symbol: symbol || '',
        interval: interval || '',
        factors: null
      };
    }

    const closes = candles.map(c => Number(c.close));
    const lastClose = closes[closes.length - 1];
    const n = candles.length;

    // 1. Momentum (25%): RSI(14) (requires >= 15 candles)
    const rsiAvailable = n >= 15;
    const rsiScore = rsiAvailable ? clamp(calcRSI14(closes), 0, 100) : null;

    // 2. Trend (25%): EMA20 vs EMA200 distance, +-10% -> 0..100 (requires >= 200 candles)
    const trendAvailable = n >= 200;
    let trendScore = null;
    if (trendAvailable) {
      const ema20 = calcEMA(closes, 20);
      const ema200 = calcEMA(closes, 200);
      const dist = ema200 > 0 ? (ema20 - ema200) / ema200 : 0;
      trendScore = clamp(50 + (dist / 0.10) * 50, 0, 100);
    }

    // 3. Range position (15%): close within last 50 candles' high-low range (requires >= 50 candles)
    const rangeAvailable = n >= 50;
    let rangeScore = null;
    if (rangeAvailable) {
      const lookback = candles.slice(-50);
      let hi = -Infinity, lo = Infinity;
      for (let i = 0; i < lookback.length; i++) {
        const h = Number(lookback[i].high);
        const l = Number(lookback[i].low);
        if (h > hi) hi = h;
        if (l < lo) lo = l;
      }
      rangeScore = (hi > lo) ? clamp(((lastClose - lo) / (hi - lo)) * 100, 0, 100) : 50;
    }

    // 4. Volatility (20%): ATR(14)/close vs its own 100-candle average (requires >= 115 candles)
    const volaAvailable = n >= 115;
    let volaScore = null;
    if (volaAvailable) {
      const atrSeries = calcATRSeries(candles, 14);
      const atrPct = [];
      for (let i = n - 100; i < n; i++) {
        const a = atrSeries[i];
        const c = closes[i];
        if (Number.isFinite(a) && Number.isFinite(c) && c > 0) {
          atrPct.push(a / c);
        }
      }
      if (atrPct.length > 0) {
        const avgAtrPct = atrPct.reduce((s, v) => s + v, 0) / atrPct.length;
        const curAtrPct = atrPct[atrPct.length - 1];
        const relVol = avgAtrPct > 0 ? curAtrPct / avgAtrPct : 1;
        if (relVol <= 1) {
          volaScore = clamp(50 + (1 - relVol) * 100, 50, 100);
        } else {
          const falling = lastClose < closes[n - 15];
          const penalty = falling ? 50 : 15;
          volaScore = clamp(50 - (relVol - 1) * penalty, 0, 50);
        }
      }
    }

    // 5. Directional volume (15%): green candle volume / total volume over last 20 candles
    const dirVolAvailableBase = n >= 20;
    let dirVolScore = null;
    let dirVolAvailable = false;
    if (dirVolAvailableBase) {
      const volWindow = candles.slice(-20);
      let greenVol = 0, totalVol = 0;
      for (let i = 0; i < volWindow.length; i++) {
        const v = Number(volWindow[i].volume);
        if (Number.isFinite(v) && v > 0) {
          totalVol += v;
          if (Number(volWindow[i].close) >= Number(volWindow[i].open)) greenVol += v;
        }
      }
      if (totalVol > 0) {
        dirVolAvailable = true;
        dirVolScore = clamp((greenVol / totalVol) * 100, 0, 100);
      }
    }

    const components = [
      { key: 'momentum', label: 'Momentum (RSI 14)', baseWeight: 0.25, available: rsiAvailable && Number.isFinite(rsiScore), score: rsiScore },
      { key: 'trend', label: 'Trend (EMA 20/200)', baseWeight: 0.25, available: trendAvailable && Number.isFinite(trendScore), score: trendScore },
      { key: 'range', label: 'Range (50)', baseWeight: 0.15, available: rangeAvailable && Number.isFinite(rangeScore), score: rangeScore },
      { key: 'volatility', label: 'Volatility (ATR 14)', baseWeight: 0.20, available: volaAvailable && Number.isFinite(volaScore), score: volaScore },
      { key: 'volume', label: 'Directional Volume (20)', baseWeight: 0.15, available: dirVolAvailable && Number.isFinite(dirVolScore), score: dirVolScore }
    ];

    const totalAvailWeight = components.reduce((s, c) => s + (c.available ? c.baseWeight : 0), 0);
    if (totalAvailWeight <= 0) {
      return {
        value: null,
        valueClassification: 'Neutral',
        key: 'neutral',
        color: '#FFD700',
        insufficient: true,
        symbol: symbol || '',
        interval: interval || '',
        factors: null
      };
    }

    let rawScore = 0;
    const factors = {};
    for (const c of components) {
      if (c.available) {
        const effWeight = c.baseWeight / totalAvailWeight;
        rawScore += c.score * effWeight;
        factors[c.key] = {
          label: c.label,
          score: Math.round(c.score),
          weight: Math.round(effWeight * 100),
          baseWeight: Math.round(c.baseWeight * 100),
          available: true
        };
      } else {
        factors[c.key] = {
          label: c.label,
          score: null,
          weight: 0,
          baseWeight: Math.round(c.baseWeight * 100),
          available: false
        };
      }
    }

    const value = Math.round(clamp(rawScore, 0, 100));
    const cls = classifyScore(value);

    return {
      value,
      valueClassification: cls.valueClassification,
      key: cls.key,
      color: cls.color,
      insufficient: false,
      symbol: symbol || '',
      interval: interval || '',
      factors
    };
  }

  const DOM = {
    wrap: null,
    chip: null,
    chipVal: null,
    chipLabel: null,
    gaugeIcon: null,
    card: null,
    scoreNum: null,
    scoreLabel: null,
    needle: null,
    gaugeDot: null,
    rangesList: null,
    updateTimeText: null,
    refreshBtn: null,
    infoBtn: null
  };

  function $(id) {
    if (typeof document === 'undefined') return null;
    return document.getElementById(id);
  }

  function getDOM() {
    DOM.wrap = $('fngWidgetWrap');
    DOM.chip = $('fngChip');
    DOM.chipVal = $('fngChipVal');
    DOM.chipLabel = $('fngChipLabel');
    DOM.gaugeIcon = DOM.chip ? DOM.chip.querySelector('.fng-gauge-icon') : null;
    DOM.card = $('fngCard');
    DOM.scoreNum = $('fngScoreNum');
    DOM.scoreLabel = $('fngScoreLabel');
    DOM.needle = $('fngNeedle');
    const gaugeSvg = $('fngGaugeSvg');
    if (gaugeSvg) {
      if (DOM.needle && DOM.needle.parentNode === gaugeSvg) {
        gaugeSvg.removeChild(DOM.needle);
      }
      DOM.needle = null;
      const pivot = gaugeSvg.querySelector('circle[cx="80"][cy="80"]');
      if (pivot && pivot.id !== 'fngGaugeDot') {
        gaugeSvg.removeChild(pivot);
      }
      let dot = $('fngGaugeDot');
      if (!dot) {
        dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        dot.setAttribute('id', 'fngGaugeDot');
        dot.setAttribute('r', '7');
        dot.setAttribute('fill', '#ffffff');
        dot.setAttribute('stroke', '#0b0e14');
        dot.setAttribute('stroke-width', '2');
        dot.style.filter = 'drop-shadow(0 1px 2px rgba(0, 0, 0, 0.55))';
        dot.style.opacity = '0';
        gaugeSvg.appendChild(dot);
      }
      DOM.gaugeDot = dot;
    }
    DOM.rangesList = $('fngRangesList');
    DOM.updateTimeText = $('fngUpdateTimeText');
    DOM.refreshBtn = $('fngRefreshBtn');
    DOM.infoBtn = $('fngInfoBtn');
  }

  function updateNeedle(score) {
    if (!DOM.gaugeDot) return;
    if (score === null || score === undefined || isNaN(score)) {
      DOM.gaugeDot.setAttribute('cx', '80');
      DOM.gaugeDot.setAttribute('cy', '24');
      DOM.gaugeDot.style.opacity = '0';
      return;
    }
    DOM.gaugeDot.style.opacity = '1';
    const clamped = Math.max(0, Math.min(100, Number(score)));
    // 0 -> 180 deg (left), 100 -> 0 deg (right)
    const deg = 180 - (clamped / 100 * 180);
    const rad = deg * Math.PI / 180;
    const cx = 80, cy = 80, arcRadius = 56;
    const dotX = (cx + arcRadius * Math.cos(rad)).toFixed(1);
    const dotY = (cy - arcRadius * Math.sin(rad)).toFixed(1);
    DOM.gaugeDot.setAttribute('cx', dotX);
    DOM.gaugeDot.setAttribute('cy', dotY);
  }

  function renderHeaderChip(marketData) {
    getDOM();
    if (!DOM.chip) return;
    if (_activeMarket === 'hidden') {
      if (DOM.wrap) DOM.wrap.hidden = true;
      if (_isOpen) closeCard(false);
      return;
    }
    if (DOM.wrap) DOM.wrap.hidden = false;

    const marketLabel = _activeMarket === 'egx' ? 'EGX30 F&G' : 'BTC F&G';
    if (!marketData) {
      DOM.chip.style.borderColor = 'var(--line, #15334A)';
      DOM.chip.style.color = 'var(--muted, #8AA5BA)';
      if (DOM.gaugeIcon) DOM.gaugeIcon.style.stroke = 'var(--muted, #8AA5BA)';
      if (DOM.chipVal) DOM.chipVal.textContent = '…';
      if (DOM.chipLabel) DOM.chipLabel.textContent = marketLabel;
      return;
    }

    if (marketData.error || marketData.value === null || marketData.available === false) {
      DOM.chip.style.borderColor = 'var(--line, #15334A)';
      DOM.chip.style.color = '#8AA5BA';
      if (DOM.gaugeIcon) DOM.gaugeIcon.style.stroke = '#8AA5BA';
      if (DOM.chipVal) DOM.chipVal.textContent = '—';
      if (DOM.chipLabel) DOM.chipLabel.textContent = _activeMarket === 'egx' ? 'EGX F&G unavailable' : 'BTC F&G unavailable';
      DOM.chip.setAttribute('title', _activeMarket === 'egx' ? 'EGX F&G unavailable' : 'BTC F&G unavailable');
      return;
    }

    const color = marketData.color || '#2BD980';
    DOM.chip.style.borderColor = color;
    DOM.chip.style.color = color;
    if (DOM.gaugeIcon) DOM.gaugeIcon.style.stroke = color;
    if (DOM.chipVal) DOM.chipVal.textContent = String(marketData.value);
    if (DOM.chipLabel) DOM.chipLabel.textContent = marketLabel;
    const titleSuffix = _activeMarket === 'egx'
      ? (marketData.delayed ? '(Delayed data)' : '')
      : '(Alternative.me)';
    DOM.chip.setAttribute('title', `${marketLabel}: ${marketData.value} ${marketData.valueClassification || ''} ${titleSuffix}`.trim());
  }

  function ensureMarketPanel() {
    if (!DOM.card || typeof document === 'undefined') return null;
    injectDualViewStyles();
    let panel = $('fngMarketPanel');
    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'fngMarketPanel';
      panel.className = 'fng-market-panel';
      const tabsEl = DOM.card.querySelector('.fng-tabs');
      if (tabsEl && tabsEl.parentNode) {
        tabsEl.parentNode.insertBefore(panel, tabsEl.nextSibling);
      } else {
        const anchor = DOM.card.querySelector('.fng-gauge-section, .fng-main-row, .fng-footer, .fng-disclaimer');
        if (anchor && anchor.parentNode) {
          anchor.parentNode.insertBefore(panel, anchor);
        } else {
          DOM.card.appendChild(panel);
        }
      }
    }
    return panel;
  }

  function toggleViewSections(isMarket) {
    if (!DOM.card) return;
    const panel = ensureMarketPanel();
    if (panel) panel.classList.toggle('active', isMarket);
    const hideSelectors = ['.fng-card-body', '.fng-gauge-col', '.fng-gauge-section', '.fng-main-row', '#fngRangesList', '#fngFactorsList', '#fngGlobalSecondary'];
    hideSelectors.forEach((sel) => {
      const el = sel.startsWith('#') ? $(sel.slice(1)) : DOM.card.querySelector(sel);
      if (el) el.style.display = isMarket ? 'none' : '';
    });
  }

  function tr(key, fallback) {
    return (typeof window !== 'undefined' && window.cqI18n && typeof window.cqI18n.t === 'function')
      ? window.cqI18n.t(key, fallback)
      : fallback;
  }

  function translateZone(label) {
    const map = {
      'Extreme Fear': 'sentiment.extreme_fear',
      'Fear': 'sentiment.fear',
      'Neutral': 'sentiment.neutral',
      'Greed': 'sentiment.greed',
      'Extreme Greed': 'sentiment.extreme_greed'
    };
    const k = map[String(label || '').trim()];
    return k ? tr(k, label) : label;
  }

  function translateFactorName(name) {
    const map = {
      'Momentum (RSI 14)': 'sentiment.momentum_rsi',
      'Trend (EMA 20/200)': 'sentiment.trend_ema',
      'Range (50)': 'sentiment.range_50',
      'Volatility (ATR 14)': 'sentiment.volatility_atr',
      'Directional Volume (20)': 'sentiment.dir_volume'
    };
    const k = map[String(name || '').trim()];
    return k ? tr(k, name) : name;
  }

  function renderMarket3Panel() {
    getDOM();
    if (!DOM.card) return;
    toggleViewSections(true);
    const panel = ensureMarketPanel();
    if (!panel) return;

    const cardTitle = DOM.card.querySelector('.fng-card-title');
    if (cardTitle) cardTitle.textContent = tr('sentiment.market_title', 'Market Sentiment F&G');
    if (DOM.updateTimeText) {
      DOM.updateTimeText.textContent = tr('sentiment.footer_feeds', 'EGX: Delayed (Cairo) • BTC: Live • Gold/DXY: Daily');
    }
    const disclaimer = DOM.card.querySelector('.fng-disclaimer');
    if (disclaimer) {
      disclaimer.textContent = tr('sentiment.disclaimer', 'Market-wide sentiment indices, informational only. Not trading advice.');
    }

    const egx30 = _market3Data.egx30;
    const breadth = _market3Data.breadth;
    const btc = _market3Data.btc;
    const gold = _market3Data.gold;
    const dxy = _market3Data.dxy;

    const fmtVal = (d) => (d && d.available && d.value !== null && !isNaN(d.value)) ? String(d.value) : '—';
    const fmtZone = (d) => (d && d.available && d.valueClassification) ? translateZone(d.valueClassification) : 'N/A';
    const fmtColor = (d) => (d && d.available && d.color) ? d.color : '#8AA5BA';
    const fmtMetric = (v) => (v !== null && v !== undefined && v !== '') ? String(v) : '—';

    const m1 = egx30 && egx30.metrics ? egx30.metrics : {};
    const m2 = breadth && breadth.metrics ? breadth.metrics : {};
    const m4 = gold && gold.metrics ? gold.metrics : {};
    const m5 = dxy && dxy.metrics ? dxy.metrics : {};

    panel.innerHTML = `<div class="fng-market-grid">
      <div class="fng-mp-card">
        <div class="fng-mp-title">${tr('sentiment.egx30_index', 'EGX30 Index')}</div>
        ${buildMiniGaugeSvg(egx30 && egx30.available ? egx30.value : null)}
        <div class="fng-mp-score-row">
          <span class="fng-mp-score" style="color:${fmtColor(egx30)}">${fmtVal(egx30)}</span>
          <span class="fng-mp-zone" style="color:${fmtColor(egx30)}">${fmtZone(egx30)}</span>
        </div>
        <div class="fng-mp-metrics">
          <div class="fng-mp-metric"><span>${tr('sentiment.momentum', 'Momentum')}</span><strong>${fmtMetric(m1.momentum)}</strong></div>
          <div class="fng-mp-metric"><span>${tr('sentiment.trend', 'Trend')}</span><strong>${fmtMetric(m1.trend)}</strong></div>
          <div class="fng-mp-metric"><span>${tr('sentiment.range', 'Range')}</span><strong>${fmtMetric(m1.range)}</strong></div>
          <div class="fng-mp-metric"><span>${tr('sentiment.volatility', 'Volatility')}</span><strong>${fmtMetric(m1.volatility)}</strong></div>
        </div>
        <div class="fng-mp-foot">${tr('sentiment.egx30_only', 'EGX30 Index Only')}</div>
      </div>
      <div class="fng-mp-card">
        <div class="fng-mp-title">${tr('sentiment.egx_breadth', 'EGX Breadth')}</div>
        ${buildMiniGaugeSvg(breadth && breadth.available ? breadth.value : null)}
        <div class="fng-mp-score-row">
          <span class="fng-mp-score" style="color:${fmtColor(breadth)}">${fmtVal(breadth)}</span>
          <span class="fng-mp-zone" style="color:${fmtColor(breadth)}">${fmtZone(breadth)}</span>
        </div>
        <div class="fng-mp-metrics">
          <div class="fng-mp-metric"><span>${tr('sentiment.above_ema50', 'Above EMA50')}</span><strong>${fmtMetric(m2.aboveEma50)}</strong></div>
          <div class="fng-mp-metric"><span>${tr('sentiment.advancing', 'Advancing')}</span><strong>${fmtMetric(m2.advancing)}</strong></div>
          <div class="fng-mp-metric"><span>${tr('sentiment.highs_30d', '30D Highs')}</span><strong>${fmtMetric(m2.highs30d)}</strong></div>
        </div>
        <div class="fng-mp-foot">${tr('sentiment.egx_stocks_30', 'EGX Stocks 30')}</div>
      </div>
      <div class="fng-mp-card">
        <div class="fng-mp-title">${tr('sentiment.btc_global', 'BTC Global')}</div>
        ${buildMiniGaugeSvg(btc && btc.available ? btc.value : null)}
        <div class="fng-mp-score-row">
          <span class="fng-mp-score" style="color:${fmtColor(btc)}">${fmtVal(btc)}</span>
          <span class="fng-mp-zone" style="color:${fmtColor(btc)}">${fmtZone(btc)}</span>
        </div>
        <div class="fng-mp-metrics">
          <div class="fng-mp-metric"><span>${tr('sentiment.score', 'Score')}</span><strong>${btc && btc.available ? `${btc.value} / 100` : '—'}</strong></div>
          <div class="fng-mp-metric"><span>${tr('sentiment.zone', 'Zone')}</span><strong>${btc && btc.available ? translateZone(btc.valueClassification) : '—'}</strong></div>
          <div class="fng-mp-metric"><span>${tr('sentiment.source', 'Source')}</span><strong>Alt.me</strong></div>
        </div>
        <div class="fng-mp-foot">${tr('sentiment.bitcoin_index', 'Bitcoin Index')}</div>
      </div>
    </div>
    <div class="fng-market-grid-row2">
      <div class="fng-mp-card">
        <div class="fng-mp-title">${tr('sentiment.gold_xau', 'Gold (XAU)')}</div>
        ${buildMiniGaugeSvg(gold && gold.available ? gold.value : null)}
        <div class="fng-mp-score-row">
          <span class="fng-mp-score" style="color:${fmtColor(gold)}">${fmtVal(gold)}</span>
          <span class="fng-mp-zone" style="color:${fmtColor(gold)}">${fmtZone(gold)}</span>
        </div>
        <div class="fng-mp-metrics">
          <div class="fng-mp-metric"><span>${tr('sentiment.momentum', 'Momentum')}</span><strong>${fmtMetric(m4.momentum)}</strong></div>
          <div class="fng-mp-metric"><span>${tr('sentiment.trend', 'Trend')}</span><strong>${fmtMetric(m4.trend)}</strong></div>
          <div class="fng-mp-metric"><span>${tr('sentiment.range', 'Range')}</span><strong>${fmtMetric(m4.range)}</strong></div>
          <div class="fng-mp-metric"><span>${tr('sentiment.volatility', 'Volatility')}</span><strong>${fmtMetric(m4.volatility)}</strong></div>
        </div>
        <div class="fng-mp-foot">${tr('sentiment.xauusd_daily', 'XAUUSD Daily')}</div>
      </div>
      <div class="fng-mp-card">
        <div class="fng-mp-title">${tr('sentiment.dxy_usd', 'DXY (USD)')}</div>
        ${buildMiniGaugeSvg(dxy && dxy.available ? dxy.value : null)}
        <div class="fng-mp-score-row">
          <span class="fng-mp-score" style="color:${fmtColor(dxy)}">${fmtVal(dxy)}</span>
          <span class="fng-mp-zone" style="color:${fmtColor(dxy)}">${fmtZone(dxy)}</span>
        </div>
        <div class="fng-mp-metrics">
          <div class="fng-mp-metric"><span>${tr('sentiment.momentum', 'Momentum')}</span><strong>${fmtMetric(m5.momentum)}</strong></div>
          <div class="fng-mp-metric"><span>${tr('sentiment.trend', 'Trend')}</span><strong>${fmtMetric(m5.trend)}</strong></div>
          <div class="fng-mp-metric"><span>${tr('sentiment.range', 'Range')}</span><strong>${fmtMetric(m5.range)}</strong></div>
          <div class="fng-mp-metric"><span>${tr('sentiment.volatility', 'Volatility')}</span><strong>${fmtMetric(m5.volatility)}</strong></div>
        </div>
        <div class="fng-mp-foot">${tr('sentiment.us_dollar_index', 'US Dollar Index')}</div>
      </div>
    </div>`;
  }

  function render(data) {
    getDOM();
    if (!DOM.chip) return;

    if (!data || !data.symbol) {
      renderHeaderChip(data);
    }

    if (!data) {
      renderLoading();
      return;
    }

    if (data.insufficient) {
      const color = data.color || '#FFD700';

      if (DOM.scoreNum) {
        DOM.scoreNum.textContent = '--';
        DOM.scoreNum.style.color = '#8AA5BA';
      }
      if (DOM.scoreLabel) {
        DOM.scoreLabel.textContent = 'Neutral';
        DOM.scoreLabel.style.color = color;
      }
      updateNeedle(null);
      if (DOM.updateTimeText) {
        DOM.updateTimeText.textContent = `${data.symbol || 'Symbol'} · ${data.interval || ''} (< 20 candles)`.trim();
      }
      if (DOM.card) {
        const rows = DOM.card.querySelectorAll('.fng-range-row');
        rows.forEach(r => r.classList.remove('active'));
      }
      renderFactors(null);
      renderGlobalSecondary();
      return;
    }

    if (data.error || data.value === null || data.available === false) {
      // Error state: Never show 0!
      const isEgxErr = _activeMarket === 'egx' || data.label === 'EGX F&G';

      if (DOM.scoreNum) {
        DOM.scoreNum.textContent = '—';
        DOM.scoreNum.style.color = '#8AA5BA';
      }
      if (DOM.scoreLabel) {
        DOM.scoreLabel.textContent = isEgxErr ? 'EGX F&G unavailable' : 'BTC F&G unavailable';
        DOM.scoreLabel.style.color = '#8AA5BA';
      }
      updateNeedle(null);

      if (DOM.updateTimeText) {
        DOM.updateTimeText.textContent = isEgxErr ? 'EGX F&G unavailable' : 'BTC F&G unavailable';
      }

      if (DOM.card) {
        const cardTitle = DOM.card.querySelector('.fng-card-title');
        const disclaimer = DOM.card.querySelector('.fng-disclaimer');
        if (isEgxErr) {
          if (cardTitle) cardTitle.textContent = 'EGX F&G';
          if (disclaimer) disclaimer.textContent = 'EGX market sentiment, informational only. Delayed data. Not trading advice.';
        } else {
          if (cardTitle) cardTitle.textContent = 'BTC Fear & Greed';
          if (disclaimer) disclaimer.textContent = 'Bitcoin market sentiment · Source: Alternative.me. Informational only, not trading advice.';
        }
        const rows = DOM.card.querySelectorAll('.fng-range-row');
        rows.forEach(r => r.classList.remove('active'));
      }
      renderFactors(null);
      renderGlobalSecondary();
      return;
    }

    // Success state
    const color = data.color || '#2BD980';

    if (DOM.scoreNum) {
      DOM.scoreNum.textContent = String(data.value);
      DOM.scoreNum.style.color = '#EAF6FF';
    }
    if (DOM.scoreLabel) {
      DOM.scoreLabel.textContent = data.valueClassification || '';
      DOM.scoreLabel.style.color = color;
    }
    updateNeedle(data.value);

    if (DOM.updateTimeText) {
      if (data.label === 'EGX F&G') {
        const dateStr = data.asOf || data.formattedDate || 'N/A';
        DOM.updateTimeText.innerHTML = '';
        if (data.summaryLine) {
          const line1 = document.createElement('div');
          line1.textContent = data.summaryLine;
          DOM.updateTimeText.appendChild(line1);
        }
        const line2 = document.createElement('div');
        line2.textContent = data.delayed ? `Delayed data · As of ${dateStr}` : `As of ${dateStr}`;
        DOM.updateTimeText.appendChild(line2);
      } else if (data.symbol) {
        DOM.updateTimeText.textContent = `${data.symbol}${data.interval ? ' · ' + data.interval : ''} · Local`;
      } else {
        DOM.updateTimeText.textContent = data.formattedDate ? `Last update: ${data.formattedDate}` : 'Source: Alternative.me';
      }
    }

    if (DOM.card) {
      const cardTitle = DOM.card.querySelector('.fng-card-title');
      const disclaimer = DOM.card.querySelector('.fng-disclaimer');
      if (data.symbol) {
        if (cardTitle) cardTitle.textContent = tr('sentiment.local_title', 'Local Sentiment');
        if (disclaimer) disclaimer.textContent = tr('sentiment.local_desc', 'For the selected symbol and timeframe.');
      } else if (data.label === 'EGX F&G' || _activeMarket === 'egx') {
        if (cardTitle) cardTitle.textContent = 'EGX F&G';
        if (disclaimer) disclaimer.textContent = 'EGX market sentiment, informational only. Delayed data. Not trading advice.';
      } else {
        if (cardTitle) cardTitle.textContent = 'BTC Fear & Greed';
        if (disclaimer) disclaimer.textContent = 'Bitcoin market sentiment · Source: Alternative.me. Informational only, not trading advice.';
      }
    }

    renderFactors(data.factors || null);
    renderGlobalSecondary();

    // Highlight matching range row
    if (DOM.card) {
      const rows = DOM.card.querySelectorAll('.fng-range-row');
      rows.forEach(r => {
        if (r.getAttribute('data-range') === data.key) {
          r.classList.add('active');
        } else {
          r.classList.remove('active');
        }
      });
    }
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      window.dispatchEvent(new CustomEvent('classiqa:fng-updated', { detail: data }));
    }
  }

  function renderLoading() {
    getDOM();
    if (!DOM.chip) return;
    DOM.chip.style.borderColor = 'var(--line, #15334A)';
    DOM.chip.style.color = 'var(--muted, #8AA5BA)';
    if (DOM.gaugeIcon) DOM.gaugeIcon.style.stroke = 'var(--muted, #8AA5BA)';
    if (DOM.chipVal) DOM.chipVal.textContent = '…';
    if (DOM.chipLabel) DOM.chipLabel.textContent = '';
    if (DOM.scoreNum) DOM.scoreNum.textContent = '…';
    if (DOM.scoreLabel) DOM.scoreLabel.textContent = 'Loading…';
    if (DOM.updateTimeText) DOM.updateTimeText.textContent = 'Last update: Loading…';
    updateNeedle(null);
  }

  let _anchorEl = null;

  function openCard(anchorEl) {
    getDOM();
    if (!DOM.card || !DOM.chip) return;
    _anchorEl = anchorEl || null;
    // Close other menus if cqLayout is present
    if (window.cqLayout && typeof window.cqLayout.closeMenu === 'function') {
      window.cqLayout.closeMenu(false);
    }
    if (DOM.wrap && DOM.wrap.getClientRects().length === 0 && DOM.card.parentNode !== document.body) {
      document.body.appendChild(DOM.card);
    }
    DOM.card.hidden = false;
    DOM.chip.setAttribute('aria-expanded', 'true');
    _isOpen = true;

    // Position card directly below active anchor (chip on desktop, dashboard gauge on mobile)
    positionCard(_anchorEl);
  }

  function closeCard(returnFocus) {
    getDOM();
    if (!DOM.card || !DOM.chip) return;
    DOM.card.hidden = true;
    DOM.chip.setAttribute('aria-expanded', 'false');
    _isOpen = false;
    _anchorEl = null;
    if (DOM.wrap && DOM.card.parentNode === document.body) {
      DOM.wrap.appendChild(DOM.card);
    }
    if (returnFocus && DOM.chip) {
      DOM.chip.focus();
    }
  }

  function toggleCard(anchorEl) {
    if (_isOpen) {
      closeCard(false);
    } else {
      openCard(anchorEl);
    }
  }

  function positionCard(anchorEl) {
    if (!DOM.card || !DOM.chip) return;
    let targetEl = anchorEl || _anchorEl || DOM.chip;
    let chipRect = targetEl.getBoundingClientRect();
    if ((!chipRect || chipRect.width === 0) && typeof document !== 'undefined') {
      const mobBtn = document.getElementById('mobileDashboardFngBtn');
      if (mobBtn && mobBtn.getBoundingClientRect().width > 0) {
        targetEl = mobBtn;
        chipRect = mobBtn.getBoundingClientRect();
      }
    }
    const cardWidth = DOM.card.offsetWidth || 340;
    const viewportWidth = window.innerWidth;

    // Left position: align left edge of card with chip, clamp inside viewport
    let left = chipRect.left;
    if (left + cardWidth > viewportWidth - 12) {
      left = viewportWidth - cardWidth - 12;
    }
    if (left < 12) left = 12;

    const top = Math.round(chipRect.bottom + 6);
    DOM.card.style.left = `${left}px`;
    DOM.card.style.top = `${top}px`;

    // Adjust arrow offset so it points to center of chip
    const arrow = DOM.card.querySelector('.fng-card-arrow');
    if (arrow) {
      const chipCenter = chipRect.left + (chipRect.width / 2);
      const arrowLeft = Math.max(16, Math.min(cardWidth - 24, chipCenter - left - 6));
      arrow.style.left = `${arrowLeft}px`;
    }
  }

  function renderFactors(factors) {
    const el = $('fngFactors');
    if (!el) return;
    if (!factors) {
      el.innerHTML = '';
      el.hidden = true;
      return;
    }
    el.hidden = false;
    if (Array.isArray(factors)) {
      if (factors.length === 0) {
        el.innerHTML = '';
        el.hidden = true;
        return;
      }
      el.innerHTML = factors.map(f => {
        const mainRow = `<div class="fng-factor-row"><span>${translateFactorName(f.name)}</span><span>${f.score} (${f.weight}%)</span></div>`;
        const subRows = Array.isArray(f.subComponents)
          ? f.subComponents.map(s => `<div class="fng-factor-row fng-factor-sub" style="padding-left:12px;opacity:0.85;font-size:11px;"><span>${translateFactorName(s.name)}</span><span>${s.score} (${s.weight}%)</span></div>`).join('')
          : '';
        return mainRow + subRows;
      }).join('');
      return;
    }
    const keys = ['momentum', 'trend', 'range', 'volatility', 'volume'];
    el.innerHTML = keys.map(k => {
      const f = factors[k];
      if (!f) return '';
      const valText = f.available ? `${f.score} (${f.weight}%)` : 'N/A (skipped)';
      return `<div class="fng-factor-row"><span>${translateFactorName(f.label)}</span><span>${valText}</span></div>`;
    }).join('');
  }

  function updateSymbolBadge(data) {
    const badge = $('symbolSentimentBadge');
    if (!badge) return;
    if (!data || data.insufficient || data.value === null || data.value === undefined) {
      badge.hidden = true;
      return;
    }
    const sym = data.symbol || '';
    badge.textContent = sym ? `${sym} · ${data.value}` : `${data.value}`;
    badge.style.color = data.color || '#EAF6FF';
    badge.style.borderColor = data.color ? `${data.color}55` : 'var(--line)';
    badge.setAttribute('title', `Local Sentiment: ${data.value} (${data.valueClassification}) — ${data.interval || ''}`);
    badge.hidden = false;
  }

  function renderGlobalSecondary() {
    const el = $('fngGlobalSecondary');
    if (!el) return;
    el.hidden = true;
    el.textContent = '';
  }

  function setMarket(symbolOrMarket) {
    const nextMarket = detectMarket(symbolOrMarket);
    if (nextMarket === _activeMarket) return _activeMarket;
    _activeMarket = nextMarket;
    _marketGen += 1;
    _lastMarketData = null;

    if (_activeMarket === 'hidden') {
      renderHeaderChip(null);
      return _activeMarket;
    }

    renderHeaderChip(null);
    if (_activeTab === 'market') {
      render(null);
    }
    refresh(false);
    return _activeMarket;
  }

  function updateFromCandles(candles, symbol, interval) {
    const nextMarket = detectMarket(symbol);
    if (nextMarket !== _activeMarket) {
      setMarket(nextMarket);
    }
    _lastSymbolData = computeSymbolSentiment(candles, symbol, interval);
    updateSymbolBadge(_lastSymbolData);
    if (_activeTab === 'symbol') {
      render(_lastSymbolData);
    }
    return _lastSymbolData;
  }

  async function refresh(force) {
    getDOM();
    const now = Date.now();
    if (force && (now - _lastManualRefresh < MANUAL_REFRESH_COOLDOWN_MS)) {
      const remainingSec = Math.ceil((MANUAL_REFRESH_COOLDOWN_MS - (now - _lastManualRefresh)) / 1000);
      if (DOM.refreshBtn) {
        DOM.refreshBtn.setAttribute('title', `Please wait ${remainingSec}s before refreshing again`);
      }
      return;
    }

    if (DOM.refreshBtn) {
      DOM.refreshBtn.classList.add('fng-spinning');
      DOM.refreshBtn.disabled = true;
    }

    if (force) {
      _lastManualRefresh = now;
    }

    const gen = _marketGen;
    const targetMarket = _activeMarket;
    if (targetMarket === 'hidden') {
      renderHeaderChip(null);
      if (DOM.refreshBtn) {
        DOM.refreshBtn.classList.remove('fng-spinning');
        DOM.refreshBtn.disabled = false;
      }
      return;
    }

    try {
      const has3Panel = typeof FearAndGreedAPI.getEGX30IndexData === 'function'
        && typeof FearAndGreedAPI.getEGXBreadthData === 'function'
        && typeof FearAndGreedAPI.getAlternativeMeBTCData === 'function';

      if (has3Panel) {
        const goldFn = typeof FearAndGreedAPI.getGoldSentimentData === 'function'
          ? FearAndGreedAPI.getGoldSentimentData({ force: !!force }).catch(e => ({ available: false, value: null, error: e.message }))
          : Promise.resolve({ available: false, value: null, error: 'Unavailable' });
        const dxyFn = typeof FearAndGreedAPI.getDXYSentimentData === 'function'
          ? FearAndGreedAPI.getDXYSentimentData({ force: !!force }).catch(e => ({ available: false, value: null, error: e.message }))
          : Promise.resolve({ available: false, value: null, error: 'Unavailable' });

        const [egx30Res, breadthRes, btcRes, goldRes, dxyRes] = await Promise.all([
          FearAndGreedAPI.getEGX30IndexData({ force: !!force }).catch(e => ({ available: false, value: null, error: e.message })),
          FearAndGreedAPI.getEGXBreadthData({ force: !!force }).catch(e => ({ available: false, value: null, error: e.message })),
          FearAndGreedAPI.getAlternativeMeBTCData({ force: !!force }).catch(e => ({ available: false, value: null, error: e.message })),
          goldFn,
          dxyFn
        ]);
        if (gen !== _marketGen || targetMarket !== _activeMarket) return;

        _market3Data = { egx30: egx30Res, breadth: breadthRes, btc: btcRes, gold: goldRes, dxy: dxyRes };
        _globalFngData = btcRes;
        const pinnedData = targetMarket === 'egx' ? egx30Res : btcRes;
        _lastMarketData = pinnedData;
        renderHeaderChip(pinnedData);
        if (_activeTab === 'market') {
          renderMarket3Panel();
        }
      } else if (targetMarket === 'egx') {
        if (typeof FearAndGreedAPI.getEgxIndex !== 'function') {
          const unavail = { label: 'EGX30 F&G', available: false, value: null, error: 'EGX provider unavailable' };
          if (gen !== _marketGen || targetMarket !== _activeMarket) return;
          _lastMarketData = unavail;
          renderHeaderChip(unavail);
          renderGlobalSecondary();
          if (_activeTab === 'market' || !_lastSymbolData) render(unavail);
          return;
        }
        const data = await FearAndGreedAPI.getEgxIndex({ force: !!force });
        if (gen !== _marketGen || targetMarket !== _activeMarket) return;
        _lastMarketData = data;
        renderHeaderChip(data);
        renderGlobalSecondary();
        if (_activeTab === 'market' || !_lastSymbolData) {
          render(data);
        }
      } else {
        const globalData = await FearAndGreedAPI.getIndex({ force: !!force });
        if (gen !== _marketGen || targetMarket !== _activeMarket) return;
        _globalFngData = globalData;
        _lastMarketData = globalData;
        renderHeaderChip(globalData);
        renderGlobalSecondary();
        if (_activeTab === 'market' || !_lastSymbolData) {
          render(globalData);
        }
      }
    } catch (err) {
      if (gen !== _marketGen || targetMarket !== _activeMarket) return;
      const errData = targetMarket === 'egx'
        ? { label: 'EGX F&G', available: false, error: err.message, value: null }
        : { error: err.message, value: null };
      if (targetMarket !== 'egx') _globalFngData = errData;
      _lastMarketData = errData;
      renderHeaderChip(errData);
      renderGlobalSecondary();
      if (_activeTab === 'market' || !_lastSymbolData) {
        render(errData);
      }
    } finally {
      if (DOM.refreshBtn) {
        DOM.refreshBtn.classList.remove('fng-spinning');
        DOM.refreshBtn.disabled = false;
        DOM.refreshBtn.setAttribute('title', 'Refresh Fear & Greed Index');
      }
    }
  }

  function init() {
    if (_initialized) return;
    getDOM();
    if (!DOM.chip) return;
    _initialized = true;

    // Click handler on chip
    DOM.chip.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleCard();
    });

    // Keyboard on chip
    DOM.chip.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggleCard();
      } else if (e.key === 'Escape' && _isOpen) {
        e.preventDefault();
        closeCard(true);
      }
    });

    const tabMarket = $('fngTabMarket');
    const tabSymbol = $('fngTabSymbol');
    function setTab(tab) {
      _activeTab = tab === 'market' ? 'market' : 'symbol';
      if (tabMarket) {
        tabMarket.classList.toggle('active', _activeTab === 'market');
        tabMarket.setAttribute('aria-selected', _activeTab === 'market' ? 'true' : 'false');
      }
      if (tabSymbol) {
        tabSymbol.classList.toggle('active', _activeTab === 'symbol');
        tabSymbol.setAttribute('aria-selected', _activeTab === 'symbol' ? 'true' : 'false');
      }
      if (_activeTab === 'symbol') {
        toggleViewSections(false);
        if (_lastSymbolData) render(_lastSymbolData);
      } else if (_activeTab === 'market') {
        renderMarket3Panel();
      }
    }
    if (tabMarket) tabMarket.addEventListener('click', (e) => { e.stopPropagation(); setTab('market'); });
    if (tabSymbol) tabSymbol.addEventListener('click', (e) => { e.stopPropagation(); setTab('symbol'); });

    const symbolBadge = $('symbolSentimentBadge');
    if (symbolBadge) {
      symbolBadge.addEventListener('click', (e) => {
        e.stopPropagation();
        setTab('symbol');
        if (!_isOpen) openCard();
      });
    }

    // Refresh button
    if (DOM.refreshBtn) {
      DOM.refreshBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        refresh(true);
      });
    }

    // Click outside to close
    document.addEventListener('pointerdown', (e) => {
      if (!_isOpen) return;
      if (DOM.card && DOM.card.contains(e.target)) return;
      if (DOM.chip && DOM.chip.contains(e.target)) return;
      const mobFng = $('mobileDashboardFngBtn');
      if (mobFng && mobFng.contains(e.target)) return;
      closeCard(false);
    });

    // Escape key closes card and returns focus
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && _isOpen) {
        e.preventDefault();
        closeCard(true);
      }
    });

    // Reposition on window resize / scroll
    window.addEventListener('resize', () => {
      if (_isOpen) positionCard();
    });

    // Initial load
    renderLoading();
    refresh(false);
  }

  // Auto-init on DOMContentLoaded or if document already ready
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      setTimeout(init, 50);
    }
  }

  return {
    init,
    render,
    openCard,
    closeCard,
    toggleCard,
    refresh,
    updateFromCandles,
    setMarket,
    detectMarket,
    getActiveMarket: () => _activeMarket,
    computeSymbolSentiment,
    isOpen: () => _isOpen,
    getDOM
  };
}));
