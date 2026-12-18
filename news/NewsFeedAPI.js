(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.NewsFeedAPI = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const CACHE_KEY = 'cq_news_cache_v1';
  const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
  const FETCH_TIMEOUT_MS = 8000;

  const FEEDS = {
    EGX: {
      id: 'EGX',
      labelAr: 'البورصة المصرية',
      labelEn: 'EGX',
      ar: {
        query: '"البورصة المصرية" OR "EGX30" when:7d',
        hl: 'ar',
        gl: 'EG',
        ceid: 'EG:ar'
      },
      en: {
        query: '"Egyptian Exchange" OR "EGX30" when:7d',
        hl: 'en-US',
        gl: 'US',
        ceid: 'US:en'
      }
    },
    BTC: {
      id: 'BTC',
      labelAr: 'البيتكوين',
      labelEn: 'BTC',
      ar: {
        query: '"البيتكوين" OR "بيتكوين" OR "BTC" when:7d',
        hl: 'ar',
        gl: 'EG',
        ceid: 'EG:ar'
      },
      en: {
        query: 'Bitcoin OR BTC when:7d',
        hl: 'en-US',
        gl: 'US',
        ceid: 'US:en'
      }
    },
    Gold: {
      id: 'Gold',
      labelAr: 'الذهب',
      labelEn: 'Gold',
      ar: {
        query: '"سعر الذهب" OR "أسعار الذهب" OR "الذهب العالمي" when:7d',
        hl: 'ar',
        gl: 'EG',
        ceid: 'EG:ar'
      },
      en: {
        query: 'Gold XAUUSD price when:7d',
        hl: 'en-US',
        gl: 'US',
        ceid: 'US:en'
      }
    },
    DXY: {
      id: 'DXY',
      labelAr: 'الدولار',
      labelEn: 'DXY',
      ar: {
        query: '"مؤشر الدولار" OR "الدولار الأمريكي" OR "DXY" when:7d',
        hl: 'ar',
        gl: 'EG',
        ceid: 'EG:ar'
      },
      en: {
        query: 'DXY OR "US Dollar Index" when:7d',
        hl: 'en-US',
        gl: 'US',
        ceid: 'US:en'
      }
    }
  };

  function normalizeLang(lang) {
    return String(lang || '').trim().toLowerCase() === 'ar' ? 'ar' : 'en';
  }

  function getActiveLang() {
    try {
      if (typeof window !== 'undefined' && window.cqI18n && typeof window.cqI18n.getLang === 'function') {
        return normalizeLang(window.cqI18n.getLang());
      }
      if (typeof localStorage !== 'undefined') {
        return normalizeLang(localStorage.getItem('cq_lang') || 'en');
      }
    } catch (_) {}
    return 'en';
  }

  function getFeedConfig(category, lang) {
    const base = FEEDS[category];
    if (!base) return null;
    const l = normalizeLang(lang || getActiveLang());
    const localized = base[l] || base.en;
    return {
      id: base.id,
      lang: l,
      query: localized.query,
      hl: localized.hl,
      gl: localized.gl,
      ceid: localized.ceid
    };
  }

  function getCacheKey(category, lang) {
    return `${normalizeLang(lang || getActiveLang())}:${category}`;
  }

  const memoryCache = new Map();

  function buildGoogleNewsRssUrl(feedCfg) {
    return (
      'https://news.google.com/rss/search?q=' +
      encodeURIComponent(feedCfg.query) +
      '&hl=' + encodeURIComponent(feedCfg.hl) +
      '&gl=' + encodeURIComponent(feedCfg.gl) +
      '&ceid=' + encodeURIComponent(feedCfg.ceid)
    );
  }

  function decodeHtmlEntities(str) {
    if (!str) return '';
    return String(str)
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&apos;/g, "'")
      .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
      .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)))
      .replace(/<[^>]+>/g, '')
      .trim();
  }

  function hasArabic(text) {
    return /[\u0600-\u06FF]/.test(text || '');
  }

  function extractTag(block, tagName) {
    const re = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, 'i');
    const m = block.match(re);
    return m ? decodeHtmlEntities(m[1]) : '';
  }

  function extractThumbnail(block) {
    const mediaMatch =
      block.match(/<media:content[^>]+url=["']([^"']+)["']/i) ||
      block.match(/<media:thumbnail[^>]+url=["']([^"']+)["']/i) ||
      block.match(/<enclosure[^>]+url=["']([^"']+)["'][^>]+type=["']image\//i) ||
      block.match(/<img[^>]+src=["']([^"']+)["']/i);
    return mediaMatch ? mediaMatch[1].trim() : '';
  }

  function splitSourceFromTitle(rawTitle, explicitSource) {
    const title = (rawTitle || '').trim();
    if (explicitSource && explicitSource.trim()) {
      const cleanSrc = explicitSource.trim();
      const suffix = ' - ' + cleanSrc;
      const cleanTitle = title.endsWith(suffix) ? title.slice(0, -suffix.length).trim() : title;
      return { title: cleanTitle, source: cleanSrc };
    }
    const idx = title.lastIndexOf(' - ');
    if (idx > 0 && idx < title.length - 3) {
      return {
        title: title.slice(0, idx).trim(),
        source: title.slice(idx + 3).trim()
      };
    }
    return { title, source: 'Google News' };
  }

  function normalizeItem(raw, category) {
    const { title, source } = splitSourceFromTitle(raw.title, raw.source);
    const pubDateStr = raw.pubDate || '';
    const parsedTime = pubDateStr ? Date.parse(pubDateStr) : NaN;
    const timestamp = Number.isFinite(parsedTime) ? parsedTime : 0;
    return {
      title,
      link: (raw.link || '').trim(),
      source,
      pubDate: pubDateStr,
      timestamp,
      category: category || raw.category || 'EGX',
      thumbnail: (raw.thumbnail || '').trim(),
      isRtl: hasArabic(title)
    };
  }

  function parseRssXml(xmlText, category) {
    if (!xmlText || typeof xmlText !== 'string') return [];
    const items = [];
    const itemRe = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
    let match;
    while ((match = itemRe.exec(xmlText)) !== null) {
      const block = match[1];
      const title = extractTag(block, 'title');
      const link = extractTag(block, 'link');
      const pubDate = extractTag(block, 'pubDate');
      const source = extractTag(block, 'source');
      const thumbnail = extractThumbnail(block);
      if (!title || !link) continue;
      items.push(normalizeItem({ title, link, pubDate, source, thumbnail }, category));
    }
    return items;
  }

  function parseRssJson(jsonData, category) {
    if (!jsonData || !Array.isArray(jsonData.items)) return [];
    return jsonData.items
      .filter(it => it && it.title && it.link)
      .map(it =>
        normalizeItem(
          {
            title: decodeHtmlEntities(it.title),
            link: it.link,
            pubDate: it.pubDate || '',
            source: it.author || '',
            thumbnail: it.thumbnail || (it.enclosure && it.enclosure.link) || ''
          },
          category
        )
      );
  }

  function deduplicateItems(items) {
    const seenLinks = new Set();
    const seenTitles = new Set();
    const out = [];
    for (const item of items || []) {
      if (!item || !item.title) continue;
      const normLink = (item.link || '').trim().toLowerCase();
      const normTitle = item.title.trim().toLowerCase();
      if (normLink && seenLinks.has(normLink)) continue;
      if (seenTitles.has(normTitle)) continue;
      if (normLink) seenLinks.add(normLink);
      seenTitles.add(normTitle);
      out.push(item);
    }
    return out;
  }

  function sortItemsNewestFirst(items) {
    return [...(items || [])].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  }

  function filterItems(items, opts) {
    const { category = 'ALL', query = '' } = opts || {};
    const q = (query || '').trim().toLowerCase();
    return (items || []).filter(item => {
      if (category && category !== 'ALL' && item.category !== category) {
        return false;
      }
      if (!q) return true;
      const hay = `${item.title} ${item.source} ${item.category}`.toLowerCase();
      return hay.includes(q);
    });
  }

  function formatRelativeTime(timestamp, nowMs) {
    if (!timestamp) return '';
    const now = typeof nowMs === 'number' ? nowMs : Date.now();
    const diffSec = Math.max(0, Math.floor((now - timestamp) / 1000));
    if (diffSec < 60) return 'الآن';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `منذ ${diffMin} دقيقة`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `منذ ${diffHr} ساعة`;
    const diffDay = Math.floor(diffHr / 24);
    return `منذ ${diffDay} يوم`;
  }

  function readStorageCache(category) {
    try {
      if (typeof localStorage === 'undefined') return null;
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      const entry = parsed && parsed[category];
      if (!entry || !Array.isArray(entry.items)) return null;
      if (Date.now() - entry.savedAt > CACHE_TTL_MS) return null;
      return entry.items;
    } catch (_) {
      return null;
    }
  }

  function writeStorageCache(category, items) {
    try {
      if (typeof localStorage === 'undefined') return;
      const raw = localStorage.getItem(CACHE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      parsed[category] = { savedAt: Date.now(), items };
      localStorage.setItem(CACHE_KEY, JSON.stringify(parsed));
    } catch (_) {}
  }

  async function fetchWithTimeout(url, timeoutMs = FETCH_TIMEOUT_MS) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const res = await fetch(url, controller ? { signal: controller.signal } : undefined);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function fetchCategoryFeed(category, opts = {}) {
    const lang = normalizeLang(opts.lang || getActiveLang());
    const feedCfg = getFeedConfig(category, lang);
    if (!feedCfg) throw new Error(`Unknown news category: ${category}`);

    const cacheKey = getCacheKey(category, lang);

    if (!opts.forceRefresh) {
      const mem = memoryCache.get(cacheKey);
      if (mem && Date.now() - mem.savedAt <= CACHE_TTL_MS) {
        return mem.items;
      }
      const stored = readStorageCache(cacheKey);
      if (stored) {
        memoryCache.set(cacheKey, { savedAt: Date.now(), items: stored });
        return stored;
      }
    }

    const rssUrl = buildGoogleNewsRssUrl(feedCfg);
    const proxies = [
      {
        type: 'json',
        url: 'https://api.rss2json.com/v1/api.json?rss_url=' + encodeURIComponent(rssUrl)
      },
      {
        type: 'xml',
        url: 'https://api.allorigins.win/raw?url=' + encodeURIComponent(rssUrl)
      },
      {
        type: 'xml',
        url: 'https://corsproxy.io/?' + encodeURIComponent(rssUrl)
      }
    ];

    let lastErr = null;
    for (const proxy of proxies) {
      try {
        const res = await fetchWithTimeout(proxy.url);
        let items = [];
        if (proxy.type === 'json') {
          const data = await res.json();
          if (data && data.status && data.status !== 'ok') {
            throw new Error(data.message || 'rss2json error');
          }
          items = parseRssJson(data, category);
        } else {
          const text = await res.text();
          items = parseRssXml(text, category);
        }
        const cleaned = sortItemsNewestFirst(deduplicateItems(items));
        memoryCache.set(cacheKey, { savedAt: Date.now(), items: cleaned });
        writeStorageCache(cacheKey, cleaned);
        return cleaned;
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr || new Error('Failed to load news feed');
  }

  async function fetchAllFeeds(opts = {}) {
    const keys = Object.keys(FEEDS);
    const results = await Promise.allSettled(keys.map(k => fetchCategoryFeed(k, opts)));
    const allItems = [];
    const errors = {};
    results.forEach((r, idx) => {
      const cat = keys[idx];
      if (r.status === 'fulfilled') {
        allItems.push(...r.value);
      } else {
        errors[cat] = r.reason ? r.reason.message : 'Fetch failed';
      }
    });
    const merged = sortItemsNewestFirst(deduplicateItems(allItems));
    if (merged.length === 0 && Object.keys(errors).length === keys.length) {
      throw new Error('تعذر تحميل الأخبار حالياً. تحقق من الاتصال وحاول مجدداً.');
    }
    return { items: merged, errors };
  }

  return {
    FEEDS,
    CACHE_TTL_MS,
    getActiveLang,
    getFeedConfig,
    getCacheKey,
    buildGoogleNewsRssUrl,
    parseRssXml,
    parseRssJson,
    normalizeItem,
    deduplicateItems,
    sortItemsNewestFirst,
    filterItems,
    formatRelativeTime,
    fetchCategoryFeed,
    fetchAllFeeds
  };
});
