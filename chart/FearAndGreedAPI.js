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
      return { label: 'N/A', color: '#8AA5BA', key: 'na' };
    }
    const num = Number(val);
    if (num < 0 || num > 100) {
      return { label: 'N/A', color: '#8AA5BA', key: 'na' };
    }
    for (let i = 0; i < RANGES.length; i++) {
      const r = RANGES[i];
      if (num >= r.min && num <= r.max) {
        return { label: r.label, color: r.color, key: r.key };
      }
    }
    return { label: 'N/A', color: '#8AA5BA', key: 'na' };
  }

  function makeErrorState(msg) {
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

  return {
    API_ENDPOINT,
    DEFAULT_TTL_MS,
    DEFAULT_TIMEOUT_MS,
    RANGES,
    classify,
    formatDateUTC,
    getIndex,
    clearCache,
    getCache
  };
}));
