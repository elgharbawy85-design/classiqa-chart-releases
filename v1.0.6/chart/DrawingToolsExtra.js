/**
 * ClassiQa Chart — DrawingToolsExtra.js
 * Lightweight, dependency-free helper shared between v1.1.2 and v1.0.6.
 * Unlocks already-implemented drawing tools on desktop (clearing desktopSoon)
 * and wires the Measure / Ruler utility button (#toolMeasure) to measure_ruler.
 */
(function (root) {
  'use strict';

  function unlockImplementedTools() {
    var reg = root.ToolRegistry;
    if (!reg || typeof reg.getAll !== 'function') return 0;
    var unlocked = 0;
    var all = reg.getAll();
    for (var i = 0; i < all.length; i++) {
      var t = all[i];
      if (t && t.implemented !== false && typeof t.render === 'function' && t.desktopSoon) {
        t.desktopSoon = false;
        unlocked++;
      }
    }
    if (unlocked > 0 && typeof reg._notify === 'function') {
      try { reg._notify(); } catch (e) {}
    }
    return unlocked;
  }

  function wireMeasureButton() {
    var btn = typeof document !== 'undefined' ? document.getElementById('toolMeasure') : null;
    var eng = root.drawingEngine;
    if (!btn || !eng || typeof eng.setTool !== 'function') return false;

    if (btn.dataset.cqMeasureWired === '1') return true;
    btn.dataset.cqMeasureWired = '1';

    btn.disabled = false;
    btn.removeAttribute('aria-disabled');
    btn.classList.remove('disabled');
    btn.title = 'Measure (Ruler)';
    btn.setAttribute('aria-label', 'Measure (Ruler)');

    var badges = btn.querySelectorAll('.utility-soon-badge, .flyout-soon-badge');
    for (var i = 0; i < badges.length; i++) {
      badges[i].remove();
    }

    btn.addEventListener('click', function () {
      var next = eng.activeToolId === 'measure_ruler' ? 'crosshair' : 'measure_ruler';
      eng.setTool(next);
      btn.classList.toggle('active', eng.activeToolId === 'measure_ruler');
    });

    return true;
  }

  function init() {
    unlockImplementedTools();
    wireMeasureButton();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () {
        init();
        setTimeout(init, 250);
      });
    } else {
      init();
      setTimeout(init, 250);
    }
  }

  root.DrawingToolsExtra = {
    version: '1.0.0',
    init: init,
    unlockImplementedTools: unlockImplementedTools,
    wireMeasureButton: wireMeasureButton
  };
})(typeof window !== 'undefined' ? window : this);
