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
  const MANUAL_REFRESH_COOLDOWN_MS = 30000; // 30s cooldown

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
    rangesList: null,
    updateTimeText: null,
    refreshBtn: null,
    infoBtn: null
  };

  function $(id) {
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
    DOM.rangesList = $('fngRangesList');
    DOM.updateTimeText = $('fngUpdateTimeText');
    DOM.refreshBtn = $('fngRefreshBtn');
    DOM.infoBtn = $('fngInfoBtn');
  }

  function updateNeedle(score) {
    if (!DOM.needle) return;
    if (score === null || score === undefined || isNaN(score)) {
      DOM.needle.setAttribute('x2', '80');
      DOM.needle.setAttribute('y2', '80');
      DOM.needle.style.opacity = '0';
      return;
    }
    DOM.needle.style.opacity = '1';
    const clamped = Math.max(0, Math.min(100, Number(score)));
    // 0 -> 180 deg (left), 100 -> 0 deg (right)
    const deg = 180 - (clamped / 100 * 180);
    const rad = deg * Math.PI / 180;
    const cx = 80, cy = 80;
    const needleLen = 38;
    const x2 = (cx + needleLen * Math.cos(rad)).toFixed(1);
    const y2 = (cy - needleLen * Math.sin(rad)).toFixed(1);
    DOM.needle.setAttribute('x2', x2);
    DOM.needle.setAttribute('y2', y2);
  }

  function render(data) {
    getDOM();
    if (!DOM.chip) return;

    if (!data) {
      renderLoading();
      return;
    }

    if (data.error || data.value === null) {
      // Error state: Never show 0!
      DOM.chip.style.borderColor = 'var(--line, #15334A)';
      DOM.chip.style.color = '#8AA5BA';
      if (DOM.gaugeIcon) DOM.gaugeIcon.style.stroke = '#8AA5BA';
      if (DOM.chipVal) DOM.chipVal.textContent = 'N/A';
      if (DOM.chipLabel) DOM.chipLabel.textContent = '';
      DOM.chip.setAttribute('title', `Crypto Fear & Greed Index: Unavailable (${data.error || 'N/A'})`);

      if (DOM.scoreNum) {
        DOM.scoreNum.textContent = 'N/A';
        DOM.scoreNum.style.color = '#8AA5BA';
      }
      if (DOM.scoreLabel) {
        DOM.scoreLabel.textContent = 'Unavailable';
        DOM.scoreLabel.style.color = '#8AA5BA';
      }
      updateNeedle(null);

      if (DOM.updateTimeText) {
        DOM.updateTimeText.textContent = 'Last update: Unavailable';
      }

      // Remove active from all range rows
      if (DOM.card) {
        const rows = DOM.card.querySelectorAll('.fng-range-row');
        rows.forEach(r => r.classList.remove('active'));
      }
      return;
    }

    // Success state
    const color = data.color || '#2BD980';
    DOM.chip.style.borderColor = color;
    DOM.chip.style.color = color;
    if (DOM.gaugeIcon) DOM.gaugeIcon.style.stroke = color;
    if (DOM.chipVal) DOM.chipVal.textContent = String(data.value);
    if (DOM.chipLabel) DOM.chipLabel.textContent = data.valueClassification || '';
    DOM.chip.setAttribute('title', `Crypto Fear & Greed Index: ${data.value} ${data.valueClassification} (Alternative.me)`);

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
      DOM.updateTimeText.textContent = `Last update: ${data.formattedDate || 'N/A'}`;
    }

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

    try {
      const data = await FearAndGreedAPI.getIndex({ force: !!force });
      render(data);
    } catch (err) {
      render({ error: err.message, value: null });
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
    isOpen: () => _isOpen,
    getDOM
  };
}));
