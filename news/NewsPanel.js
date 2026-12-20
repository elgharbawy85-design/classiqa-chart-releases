(function (root) {
  'use strict';

  function tr(key, fallback) {
    return root.cqI18n && typeof root.cqI18n.t === 'function' ? root.cqI18n.t(key, fallback) : fallback;
  }

  function getCategories() {
    return [
      { id: 'ALL', label: tr('news.cat_all', 'All') },
      { id: 'EGX', label: tr('news.cat_egx', 'EGX') },
      { id: 'BTC', label: tr('news.cat_btc', 'Bitcoin BTC') },
      { id: 'Gold', label: tr('news.cat_gold', 'Gold') },
      { id: 'DXY', label: tr('news.cat_dxy', 'USD DXY') }
    ];
  }

  let initialized = false;
  let activeCategory = 'ALL';
  let searchQuery = '';
  let allItems = [];
  let isLoading = false;
  let errorMessage = '';
  let hasLoadedOnce = false;
  let loadedLang = '';

  function getActiveLang() {
    try {
      if (root.cqI18n && typeof root.cqI18n.getLang === 'function') {
        return root.cqI18n.getLang() === 'ar' ? 'ar' : 'en';
      }
      if (typeof localStorage !== 'undefined') {
        return (localStorage.getItem('cq_lang') || 'en') === 'ar' ? 'ar' : 'en';
      }
    } catch (_) {}
    return 'en';
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getContainer() {
    return document.getElementById('mobileNewsRoot');
  }

  function openExternalUrl(url) {
    if (!url) return;
    try {
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (_) {
      window.location.href = url;
    }
  }

  function renderLoadingSkeleton() {
    return Array.from({ length: 4 })
      .map(
        () => `
        <div class="cq-news-card cq-news-skeleton" aria-hidden="true">
          <div class="cq-news-skel-line short"></div>
          <div class="cq-news-skel-line"></div>
          <div class="cq-news-skel-line medium"></div>
        </div>`
      )
      .join('');
  }

  function renderCards() {
    const listEl = document.getElementById('cqNewsList');
    if (!listEl) return;

    if (isLoading && allItems.length === 0) {
      listEl.innerHTML = renderLoadingSkeleton();
      return;
    }

    if (errorMessage && allItems.length === 0) {
      listEl.innerHTML = `
        <div class="cq-news-state">
          <div class="cq-news-state-title">${escapeHtml(tr('news.error_title', 'Failed to load news'))}</div>
          <div class="cq-news-state-desc">${escapeHtml(errorMessage)}</div>
          <button type="button" class="cq-news-retry-btn" id="cqNewsRetryBtn">${escapeHtml(tr('news.retry', 'Retry'))}</button>
        </div>`;
      const retryBtn = document.getElementById('cqNewsRetryBtn');
      if (retryBtn) retryBtn.addEventListener('click', () => loadNews(true));
      return;
    }

    const api = root.NewsFeedAPI;
    const filtered = api
      ? api.filterItems(allItems, { category: activeCategory, query: searchQuery })
      : allItems;

    if (filtered.length === 0) {
      listEl.innerHTML = `
        <div class="cq-news-state">
          <div class="cq-news-state-title">${escapeHtml(tr('news.empty_title', 'No matching news'))}</div>
          <div class="cq-news-state-desc">${escapeHtml(tr('news.empty_desc', 'Try changing the category or search query, or tap refresh.'))}</div>
        </div>`;
      return;
    }

    listEl.innerHTML = filtered
      .map((item, idx) => {
        const badgeClass = 'cq-news-badge-' + escapeHtml((item.category || 'EGX').toLowerCase());
        const relTime = api ? api.formatRelativeTime(item.timestamp) : '';
        const thumbHtml = item.thumbnail
          ? `<img class="cq-news-thumb" src="${escapeHtml(item.thumbnail)}" alt="" loading="lazy" onerror="this.style.display='none'">`
          : '';
        return `
          <article class="cq-news-card" role="button" tabindex="0" data-news-idx="${idx}" data-news-url="${escapeHtml(item.link)}">
            <div class="cq-news-card-body">
              <div class="cq-news-meta-top">
                <span class="cq-news-badge ${badgeClass}">${escapeHtml(item.category)}</span>
                ${relTime ? `<span class="cq-news-time">${escapeHtml(relTime)}</span>` : ''}
              </div>
              <h3 class="cq-news-title" dir="auto">${escapeHtml(item.title)}</h3>
              <div class="cq-news-source">${escapeHtml(item.source)}</div>
            </div>
            ${thumbHtml}
          </article>`;
      })
      .join('');

    listEl.querySelectorAll('.cq-news-card[data-news-url]').forEach(card => {
      const open = () => openExternalUrl(card.dataset.newsUrl);
      card.addEventListener('click', open);
      card.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      });
    });
  }

  function updateRefreshBtn() {
    const btn = document.getElementById('cqNewsRefreshBtn');
    if (!btn) return;
    btn.disabled = isLoading;
    btn.classList.toggle('spinning', isLoading);
  }

  async function loadNews(forceRefresh = false) {
    const api = root.NewsFeedAPI;
    if (!api) return;
    isLoading = true;
    errorMessage = '';
    updateRefreshBtn();
    renderCards();

    try {
      if (activeCategory === 'ALL') {
        const res = await api.fetchAllFeeds({ forceRefresh });
        allItems = res.items;
      } else {
        const catItems = await api.fetchCategoryFeed(activeCategory, { forceRefresh });
        const others = allItems.filter(it => it.category !== activeCategory);
        allItems = api.sortItemsNewestFirst(api.deduplicateItems([...others, ...catItems]));
      }
      hasLoadedOnce = true;
    } catch (err) {
      errorMessage = err && err.message ? err.message : 'Network error';
    } finally {
      isLoading = false;
      updateRefreshBtn();
      renderCards();
    }
  }

  function renderShell() {
    const container = getContainer();
    if (!container) return;

    const pillsHtml = getCategories().map(
      cat => `
        <button type="button"
          class="cq-news-pill${cat.id === activeCategory ? ' active' : ''}"
          data-news-cat="${escapeHtml(cat.id)}"
          aria-pressed="${cat.id === activeCategory ? 'true' : 'false'}">
          ${escapeHtml(cat.label)}
        </button>`
    ).join('');

    container.innerHTML = `
      <div class="cq-news-header">
        <div class="cq-news-header-title">${escapeHtml(tr('news.header_title', 'Market News'))}</div>
        <button type="button" class="cq-news-refresh-btn" id="cqNewsRefreshBtn" title="${escapeHtml(tr('news.refresh', 'Refresh news'))}" aria-label="${escapeHtml(tr('news.refresh', 'Refresh news'))}">
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <path d="M17.65 6.35A7.958 7.958 0 0 0 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0 1 12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z" fill="currentColor"/>
          </svg>
        </button>
      </div>
      <div class="cq-news-search-wrap">
        <input type="search" id="cqNewsSearchInput" class="cq-news-search-input"
          placeholder="${escapeHtml(tr('news.search_placeholder', 'Search news...'))}"
          aria-label="${escapeHtml(tr('news.search_placeholder', 'Search news...'))}" value="${escapeHtml(searchQuery)}">
      </div>
      <div class="cq-news-pills" role="tablist" aria-label="${escapeHtml(tr('news.header_title', 'Market News'))}">
        ${pillsHtml}
      </div>
      <div class="cq-news-list" id="cqNewsList"></div>
    `;

    const refreshBtn = document.getElementById('cqNewsRefreshBtn');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => loadNews(true));
    }

    const searchInput = document.getElementById('cqNewsSearchInput');
    if (searchInput) {
      searchInput.addEventListener('input', e => {
        searchQuery = e.target.value || '';
        renderCards();
      });
    }

    container.querySelectorAll('.cq-news-pill[data-news-cat]').forEach(pill => {
      pill.addEventListener('click', () => {
        const nextCat = pill.dataset.newsCat;
        if (nextCat === activeCategory) return;
        activeCategory = nextCat;
        container.querySelectorAll('.cq-news-pill').forEach(p => {
          const act = p.dataset.newsCat === activeCategory;
          p.classList.toggle('active', act);
          p.setAttribute('aria-pressed', act ? 'true' : 'false');
        });
        if (activeCategory !== 'ALL' && !allItems.some(it => it.category === activeCategory)) {
          loadNews(false);
        } else {
          renderCards();
        }
      });
    });
  }

  function init() {
    if (!initialized) {
      renderShell();
      initialized = true;
    }
    if (!hasLoadedOnce && !isLoading) {
      loadNews(false);
    } else {
      renderCards();
    }
  }

  function refreshUI() {
    if (!initialized) return;
    const nextLang = getActiveLang();
    renderShell();
    if (loadedLang && nextLang !== loadedLang) {
      allItems = [];
      errorMessage = '';
      hasLoadedOnce = false;
      loadedLang = nextLang;
      loadNews(false);
    } else {
      loadedLang = nextLang;
      renderCards();
    }
  }

  root.cqNewsPanel = {
    init,
    refresh: () => loadNews(true),
    refreshUI
  };
})(typeof window !== 'undefined' ? window : globalThis);
