/* ClassiQa Chart — Mobile App Runtime Enhancements (Capacitor / Touch / TradingView Drawing UX) */
(() => {
  'use strict';

  if (window.__cqMobileInitialized) return;
  window.__cqMobileInitialized = true;

  const TEMPLATES_STORAGE_KEY = 'classiqa_drawing_templates_v1';
  const SWATCH_COLORS = [
    '#2962ff', '#12D6E8', '#089981', '#f23645',
    '#ff9800', '#f59e0b', '#b66cff', '#ec4899',
    '#ffffff', '#b2b5be', '#787b86', '#131722'
  ];

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showMobileToast(msg) {
    let toast = document.getElementById('mobileDrawingToast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'mobileDrawingToast';
      toast.style.cssText = [
        'position:fixed',
        'left:50%',
        'bottom:132px',
        'transform:translateX(-50%)',
        'z-index:95',
        'padding:8px 14px',
        'border-radius:8px',
        'background:rgba(19,23,34,0.92)',
        'color:#ffffff',
        'font-size:12.5px',
        'font-weight:500',
        'box-shadow:0 4px 16px rgba(0,0,0,0.35)',
        'pointer-events:none',
        'max-width:calc(100vw - 32px)',
        'text-align:center',
        'transition:opacity 0.2s ease'
      ].join(';');
      document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.style.opacity = '1';
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => {
      toast.style.opacity = '0';
    }, 2200);
  }

  function loadTemplates() {
    try {
      const raw = localStorage.getItem(TEMPLATES_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function saveTemplates(all) {
    try {
      localStorage.setItem(TEMPLATES_STORAGE_KEY, JSON.stringify(all));
    } catch (e) {}
  }

  function initMobileDrawingController(retryCount = 0) {
    const engine = window.drawingEngine;
    if (!engine) {
      if (retryCount < 20) setTimeout(() => initMobileDrawingController(retryCount + 1), 50);
      return;
    }

    const chartBar = document.getElementById('mobileChartBar');
    const quickDock = document.getElementById('mobileDrawingQuickDock');
    const dockToolBtn = document.getElementById('mobileDockToolBtn');
    const dockToolIcon = document.getElementById('mobileDockToolIcon');
    const dockMagnetBtn = document.getElementById('mobileDockMagnetBtn');
    const dockMagnetBadge = document.getElementById('mobileDockMagnetBadge');
    const dockStayBtn = document.getElementById('mobileDockStayBtn');
    const dockHideBtn = document.getElementById('mobileDockHideBtn');
    const dockTreeBtn = document.getElementById('mobileDockTreeBtn');
    const dockExitBtn = document.getElementById('mobileDockExitBtn');

    const flBar = document.getElementById('mobileDrawingToolbar');
    const flDrag = document.getElementById('mobileFlDrag');
    const flTemplateBtn = document.getElementById('mobileFlTemplateBtn');
    const flColorBtn = document.getElementById('mobileFlColorBtn');
    const flColorBar = document.getElementById('mobileFlColorBar');
    const flTextColorBtn = document.getElementById('mobileFlTextColorBtn');
    const flTextColorBar = document.getElementById('mobileFlTextColorBar');
    const flWidthBtn = document.getElementById('mobileFlWidthBtn');
    const flWidthLabel = document.getElementById('mobileFlWidthLabel');
    const flStyleBtn = document.getElementById('mobileFlStyleBtn');
    const flStyleIcon = document.getElementById('mobileFlStyleIcon');
    const flExtendBtn = document.getElementById('mobileFlExtendBtn');
    const flDeleteBtn = document.getElementById('mobileFlDeleteBtn');
    const flMoreBtn = document.getElementById('mobileFlMoreBtn');
    const flPopover = document.getElementById('mobileDrawingPopover');

    const ctxBackdrop = document.getElementById('mobileDrawingContextBackdrop');
    const ctxSheet = document.getElementById('mobileDrawingContextSheet');
    const ctxHandle = document.getElementById('mobileDrawingContextHandle');
    const ctxSubhead = document.getElementById('mobileCtxSubhead');
    const ctxBackBtn = document.getElementById('mobileCtxBackBtn');
    const ctxSubheadTitle = document.getElementById('mobileCtxSubheadTitle');
    const ctxMainList = document.getElementById('mobileCtxMainList');
    const ctxSubList = document.getElementById('mobileCtxSubList');
    const ctxAlertLabel = document.getElementById('mobileCtxAlertLabel');
    const ctxLockLabel = document.getElementById('mobileCtxLockLabel');
    const ctxHideLabel = document.getElementById('mobileCtxHideLabel');

    const treeBackdrop = document.getElementById('mobileObjectTreeBackdrop');
    const treeSheet = document.getElementById('mobileObjectTreeSheet');
    const treeHandle = document.getElementById('mobileObjectTreeHandle');
    const treeList = document.getElementById('mobileObjectTreeList');
    const treeCloseBtn = document.getElementById('mobileObjectTreeCloseBtn');

    const setBackdrop = document.getElementById('mobileSettingsBackdrop');
    const setModal = document.getElementById('mobileDrawingSettingsModal');
    const setTitle = document.getElementById('mobileSettingsTitle');
    const setTitleInput = document.getElementById('mobileSettingsTitleInput');
    const setRenameBtn = document.getElementById('mobileSettingsRenameBtn');
    const setCloseBtn = document.getElementById('mobileSettingsCloseBtn');
    const setMoreBtn = document.getElementById('mobileSettingsMoreBtn');
    const setCancelBtn = document.getElementById('mobileSettingsCancelBtn');
    const setOkBtn = document.getElementById('mobileSettingsOkBtn');

    const EYE_OPEN_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="2.8" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';
    const EYE_OFF_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.9 17.9A10.9 10.9 0 0 1 12 19c-7 0-11-7-11-7a21.5 21.5 0 0 1 5.1-5.9M9.9 4.2A9.1 9.1 0 0 1 12 4c7 0 11 7 11 7a21.8 21.8 0 0 1-2.2 3.2M1 1l22 22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
    const LOCK_CLOSED_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';
    const LOCK_OPEN_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 10V7a4 4 0 0 1 7.4-2" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';
    const TRASH_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M9 6V4h6v2M7 6l1 14h8l1-14M10 10.5v5.5M14 10.5v5.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const END_NORMAL_SVG = '<svg viewBox="0 0 28 18" aria-hidden="true"><line x1="4" y1="9" x2="22" y2="9" stroke="currentColor" stroke-width="2"/><circle cx="22" cy="9" r="3" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';
    const END_ARROW_LEFT_SVG = '<svg viewBox="0 0 28 18" aria-hidden="true"><line x1="6" y1="9" x2="24" y2="9" stroke="currentColor" stroke-width="2"/><path d="M10 4L4 9l6 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const END_ARROW_RIGHT_SVG = '<svg viewBox="0 0 28 18" aria-hidden="true"><line x1="4" y1="9" x2="22" y2="9" stroke="currentColor" stroke-width="2"/><path d="M18 4l6 5-6 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

    let lastToolId = 'trendline';
    let customToolbarPos = null; // { left, top }
    let activePopoverKind = null;
    let contextTargetId = null;
    let settingsTargetId = null;
    let settingsSnapshot = null;

    function isMobile() {
      return window.innerWidth < 768;
    }

    function getSelectedDrawing() {
      const id = engine.getSelectedDrawingId();
      return id ? engine.drawings.find(d => d.id === id) || null : null;
    }

    function getDrawingDisplayName(d) {
      if (!d) return 'Drawing';
      if (d.props && d.props.title && String(d.props.title).trim()) {
        return String(d.props.title).trim();
      }
      const t = engine.tools.get(d.toolId);
      return (t && t.label) ? t.label : d.toolId;
    }

    function closePopover() {
      activePopoverKind = null;
      if (flPopover) {
        flPopover.hidden = true;
        flPopover.innerHTML = '';
      }
      flBar?.querySelectorAll('.mobile-fl-btn').forEach(b => b.classList.remove('is-active'));
    }

    function clampToolbarPosition(left, top) {
      const hdr = document.getElementById('mobileHeader')?.getBoundingClientRect();
      const dock = (quickDock && !quickDock.hidden ? quickDock : chartBar)?.getBoundingClientRect();
      const minY = (hdr ? hdr.bottom : 54) + 4;
      const barW = flBar?.offsetWidth || 336;
      const barH = flBar?.offsetHeight || 42;
      const maxY = Math.max(minY, (dock ? dock.top : window.innerHeight - 100) - barH - 6);
      const maxX = Math.max(8, window.innerWidth - barW - 8);
      return {
        left: Math.round(Math.max(8, Math.min(maxX, left))),
        top: Math.round(Math.max(minY, Math.min(maxY, top)))
      };
    }

    function positionFloatingToolbar() {
      if (!flBar || flBar.hidden) return;
      const hdr = document.getElementById('mobileHeader')?.getBoundingClientRect();
      const barW = flBar.offsetWidth || 336;
      const defLeft = Math.max(8, Math.round((window.innerWidth - barW) / 2));
      const defTop = (hdr ? hdr.bottom : 56) + 8;
      const pos = clampToolbarPosition(
        customToolbarPos ? customToolbarPos.left : defLeft,
        customToolbarPos ? customToolbarPos.top : defTop
      );
      flBar.style.left = pos.left + 'px';
      flBar.style.top = pos.top + 'px';
    }

    function syncUI() {
      if (!isMobile()) {
        if (chartBar) chartBar.hidden = false;
        if (quickDock) quickDock.hidden = true;
        if (flBar) flBar.hidden = true;
        closePopover();
        return;
      }

      if (engine.activeToolId && engine.activeToolId !== 'crosshair') {
        lastToolId = engine.activeToolId;
      }
      const selected = getSelectedDrawing();
      if (selected && selected.toolId) {
        lastToolId = selected.toolId;
      }

      const activeMode = engine.activeToolId !== 'crosshair' || engine.selectedIds.size > 0;
      if (chartBar) chartBar.hidden = activeMode;
      if (quickDock) quickDock.hidden = !activeMode;

      if (activeMode) {
        const displayToolId = engine.activeToolId !== 'crosshair'
          ? engine.activeToolId
          : (selected?.toolId || lastToolId || 'trendline');
        const toolDef = engine.tools.get(displayToolId) || engine.tools.get('trendline');
        if (dockToolIcon && toolDef?.icon) {
          dockToolIcon.innerHTML = toolDef.icon;
        }
        if (dockMagnetBtn) {
          const mOn = engine.magnetMode && engine.magnetMode !== 'none';
          dockMagnetBtn.setAttribute('aria-pressed', mOn ? 'true' : 'false');
          dockMagnetBtn.title = engine.magnetMode === 'strong'
            ? 'Magnet Mode: Strong'
            : (engine.magnetMode === 'weak' ? 'Magnet Mode: Weak' : 'Magnet Mode: Off');
          if (dockMagnetBadge) {
            dockMagnetBadge.hidden = !mOn;
            dockMagnetBadge.textContent = engine.magnetMode === 'strong' ? 'S' : 'W';
          }
        }
        if (dockStayBtn) {
          dockStayBtn.setAttribute('aria-pressed', engine.stayInDrawingMode ? 'true' : 'false');
        }
        if (dockHideBtn) {
          dockHideBtn.setAttribute('aria-pressed', engine.hideAll ? 'true' : 'false');
          dockHideBtn.innerHTML = engine.hideAll ? EYE_OFF_SVG : EYE_OPEN_SVG;
        }
      }

      // Floating Selection Toolbar
      const showFl = !!(selected && !engine.hideAll);
      if (flBar) {
        flBar.hidden = !showFl;
        if (showFl) {
          const lineColor = selected.style?.color || '#2962ff';
          const txtColor = selected.style?.textColor || lineColor;
          const lw = Number(selected.style?.lineWidth) || 2;
          const ls = selected.style?.lineStyle || 'solid';
          if (flColorBar) flColorBar.style.background = lineColor;
          if (flTextColorBar) flTextColorBar.style.background = txtColor;
          if (flWidthLabel) flWidthLabel.textContent = lw + 'px';
          if (flStyleIcon) {
            const line = flStyleIcon.querySelector('line');
            if (line) {
              if (ls === 'dashed') line.setAttribute('stroke-dasharray', '4 3');
              else if (ls === 'dotted') line.setAttribute('stroke-dasharray', '1.5 3');
              else line.removeAttribute('stroke-dasharray');
            }
          }
          flExtendBtn?.classList.toggle('is-active', !!(selected.style?.extendLeft || selected.style?.extendRight));
          requestAnimationFrame(positionFloatingToolbar);
        } else {
          closePopover();
        }
      }
    }

    // Subscribe to DrawingEngine changes
    if (typeof engine.subscribe === 'function') {
      engine.subscribe(syncUI);
    }
    window.addEventListener('classiqa:drawing-autolocked', (e) => {
      if (!isMobile()) return;
      const lbl = e?.detail?.label || 'Fibonacci';
      showMobileToast(`🔒 ${lbl} auto-locked (double-tap to unlock)`);
    });
    window.addEventListener('classiqa:drawing-lock-toggled', (e) => {
      if (!isMobile()) return;
      const lbl = e?.detail?.label || 'Drawing';
      const locked = !!e?.detail?.locked;
      showMobileToast(locked ? `🔒 ${lbl} locked (double-tap to unlock)` : `🔓 ${lbl} unlocked`);
    });

    /* ---------------- Quick-Dock Bindings ---------------- */
    dockToolBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      document.getElementById('mobileDrawBtn')?.click();
    });

    dockMagnetBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (typeof engine.cycleMagnetMode === 'function') engine.cycleMagnetMode();
      else {
        engine.magnetMode = engine.magnetMode === 'none' ? 'weak' : (engine.magnetMode === 'weak' ? 'strong' : 'none');
        syncUI();
      }
      showMobileToast(
        engine.magnetMode === 'strong' ? 'Magnet: Strong' :
        (engine.magnetMode === 'weak' ? 'Magnet: Weak' : 'Magnet: Off')
      );
    });

    dockStayBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (typeof engine.toggleStayInDrawingMode === 'function') engine.toggleStayInDrawingMode();
      else {
        engine.stayInDrawingMode = !engine.stayInDrawingMode;
        syncUI();
      }
      showMobileToast(engine.stayInDrawingMode ? 'Stay in drawing mode: On' : 'Stay in drawing mode: Off');
    });

    dockHideBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (typeof engine.toggleHideAll === 'function') engine.toggleHideAll();
      else {
        engine.hideAll = !engine.hideAll;
        engine.render();
      }
    });

    dockTreeBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      openObjectTree();
    });

    dockExitBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      closePopover();
      if (engine.activeToolId !== 'crosshair') {
        engine.tempAnchors = [];
        engine.hoverPos = null;
        engine.setTool('crosshair');
      }
      if (engine.selectedIds.size > 0) {
        engine.deselectAll();
      }
      syncUI();
    });

    /* ---------------- Floating Toolbar Drag Grip ---------------- */
    let gripDrag = null;
    flDrag?.addEventListener('pointerdown', (e) => {
      if (!flBar) return;
      e.preventDefault();
      e.stopPropagation();
      const rect = flBar.getBoundingClientRect();
      gripDrag = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        origLeft: rect.left,
        origTop: rect.top
      };
      try { flDrag.setPointerCapture(e.pointerId); } catch (err) {}
    });
    window.addEventListener('pointermove', (e) => {
      if (!gripDrag || e.pointerId !== gripDrag.pointerId || !flBar) return;
      e.preventDefault();
      const pos = clampToolbarPosition(
        gripDrag.origLeft + (e.clientX - gripDrag.startX),
        gripDrag.origTop + (e.clientY - gripDrag.startY)
      );
      customToolbarPos = pos;
      flBar.style.left = pos.left + 'px';
      flBar.style.top = pos.top + 'px';
      closePopover();
    }, { passive: false });
    const endGripDrag = (e) => {
      if (!gripDrag || e.pointerId !== gripDrag.pointerId) return;
      gripDrag = null;
    };
    window.addEventListener('pointerup', endGripDrag);
    window.addEventListener('pointercancel', endGripDrag);

    /* ---------------- Floating Toolbar Popovers ---------------- */
    function openPopover(kind, anchorBtn, buildContentFn) {
      if (!flPopover || !anchorBtn) return;
      if (activePopoverKind === kind && !flPopover.hidden) {
        closePopover();
        return;
      }
      closePopover();
      activePopoverKind = kind;
      anchorBtn.classList.add('is-active');
      flPopover.innerHTML = '';
      buildContentFn(flPopover);
      flPopover.hidden = false;

      const br = anchorBtn.getBoundingClientRect();
      const pr = flPopover.getBoundingClientRect();
      const pw = pr.width || 180;
      const ph = pr.height || 140;
      const left = Math.max(8, Math.min(window.innerWidth - pw - 8, br.left + br.width / 2 - pw / 2));
      let top = (flBar?.getBoundingClientRect().bottom || br.bottom) + 6;
      if (top + ph > window.innerHeight - 110) {
        top = Math.max(56, (flBar?.getBoundingClientRect().top || br.top) - ph - 6);
      }
      flPopover.style.left = Math.round(left) + 'px';
      flPopover.style.top = Math.round(top) + 'px';
    }

    function openColorPopover(kind, anchorBtn, currentColor, onPick) {
      openPopover(kind, anchorBtn, (pop) => {
        const grid = document.createElement('div');
        grid.className = 'mob-pop-swatches';
        SWATCH_COLORS.forEach(hex => {
          const sw = document.createElement('button');
          sw.type = 'button';
          sw.className = 'mob-pop-swatch' + (String(currentColor).toLowerCase() === hex.toLowerCase() ? ' is-selected' : '');
          sw.style.background = hex;
          if (hex.toLowerCase() === '#ffffff') sw.style.borderColor = '#cbd5e1';
          sw.setAttribute('aria-label', 'Color ' + hex);
          sw.addEventListener('click', (e) => {
            e.stopPropagation();
            onPick(hex);
            closePopover();
          });
          grid.appendChild(sw);
        });
        pop.appendChild(grid);

        const row = document.createElement('label');
        row.className = 'mob-pop-custom-row';
        row.innerHTML = `<span>Custom color</span><input type="color" value="${escapeHtml(currentColor || '#2962ff')}" aria-label="Custom color picker" />`;
        row.querySelector('input').addEventListener('input', (e) => {
          onPick(e.target.value);
        });
        pop.appendChild(row);
      });
    }

    function applyStyleUpdate(updater) {
      const d = getSelectedDrawing();
      if (!d) return;
      engine.pushUndo();
      updater(d);
      engine.saveDrawings();
      engine.render();
    }

    flColorBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const d = getSelectedDrawing();
      if (!d) return;
      openColorPopover('color', flColorBtn, d.style?.color || '#2962ff', (hex) => {
        applyStyleUpdate(drw => { drw.style.color = hex; });
      });
    });

    flTextColorBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const d = getSelectedDrawing();
      if (!d) return;
      openColorPopover('textColor', flTextColorBtn, d.style?.textColor || d.style?.color || '#2962ff', (hex) => {
        applyStyleUpdate(drw => { drw.style.textColor = hex; });
      });
    });

    flWidthBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const d = getSelectedDrawing();
      if (!d) return;
      const curW = Number(d.style?.lineWidth) || 2;
      openPopover('width', flWidthBtn, (pop) => {
        const list = document.createElement('div');
        list.className = 'mob-pop-list';
        [1, 2, 3, 4].forEach(w => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'mob-pop-item' + (curW === w ? ' is-selected' : '');
          btn.innerHTML = `<span>${w}px</span><span class="mob-pop-line-preview" style="border-top-width:${w}px"></span>`;
          btn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            applyStyleUpdate(drw => { drw.style.lineWidth = w; });
            closePopover();
          });
          list.appendChild(btn);
        });
        pop.appendChild(list);
      });
    });

    flStyleBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const d = getSelectedDrawing();
      if (!d) return;
      const curS = d.style?.lineStyle || 'solid';
      openPopover('lineStyle', flStyleBtn, (pop) => {
        const list = document.createElement('div');
        list.className = 'mob-pop-list';
        [
          { id: 'solid', label: 'Solid', border: 'solid' },
          { id: 'dashed', label: 'Dashed', border: 'dashed' },
          { id: 'dotted', label: 'Dotted', border: 'dotted' }
        ].forEach(opt => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'mob-pop-item' + (curS === opt.id ? ' is-selected' : '');
          btn.innerHTML = `<span>${opt.label}</span><span class="mob-pop-line-preview" style="border-top-width:2px;border-top-style:${opt.border}"></span>`;
          btn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            applyStyleUpdate(drw => { drw.style.lineStyle = opt.id; });
            closePopover();
          });
          list.appendChild(btn);
        });
        pop.appendChild(list);
      });
    });

    flExtendBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const d = getSelectedDrawing();
      if (!d) return;
      closePopover();
      openSettings(d.id, 'style');
    });

    function saveTemplateForDrawing(d, name) {
      if (!d) return;
      const all = loadTemplates();
      const list = Array.isArray(all[d.toolId]) ? all[d.toolId] : [];
      const tpl = {
        name: name || (getDrawingDisplayName(d) + ' preset ' + (list.length + 1)),
        style: JSON.parse(JSON.stringify(d.style || {})),
        props: JSON.parse(JSON.stringify(d.props || {}))
      };
      list.push(tpl);
      all[d.toolId] = list;
      saveTemplates(all);
      showMobileToast('Saved template "' + tpl.name + '"');
    }

    function applyDefaultTemplate(d) {
      if (!d) return;
      const tool = engine.tools.get(d.toolId);
      engine.pushUndo();
      d.style = Object.assign({}, tool?.defaultStyle || { color: '#12D6E8', lineWidth: 2, lineStyle: 'solid' });
      engine.saveDrawings();
      engine.render();
      showMobileToast('Applied default template');
    }

    flTemplateBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const d = getSelectedDrawing();
      if (!d) return;
      openPopover('template', flTemplateBtn, (pop) => {
        const list = document.createElement('div');
        list.className = 'mob-pop-list';

        const saveBtn = document.createElement('button');
        saveBtn.type = 'button';
        saveBtn.className = 'mob-pop-item';
        saveBtn.textContent = 'Save drawing template...';
        saveBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const name = window.prompt('Template name:', getDrawingDisplayName(d) + ' Preset');
          if (name && name.trim()) {
            saveTemplateForDrawing(d, name.trim());
          }
          closePopover();
        });
        list.appendChild(saveBtn);

        const defBtn = document.createElement('button');
        defBtn.type = 'button';
        defBtn.className = 'mob-pop-item';
        defBtn.textContent = 'Apply default';
        defBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          applyDefaultTemplate(d);
          closePopover();
        });
        list.appendChild(defBtn);

        const saved = (loadTemplates()[d.toolId] || []);
        saved.forEach((tpl, idx) => {
          const item = document.createElement('button');
          item.type = 'button';
          item.className = 'mob-pop-item';
          item.innerHTML = `<span>${escapeHtml(tpl.name)}</span><span style="display:inline-block;width:12px;height:12px;border-radius:3px;background:${escapeHtml(tpl.style?.color || '#2962ff')}"></span>`;
          item.addEventListener('click', (ev) => {
            ev.stopPropagation();
            applyStyleUpdate(drw => {
              drw.style = Object.assign({}, drw.style, JSON.parse(JSON.stringify(tpl.style || {})));
              if (tpl.props && typeof tpl.props === 'object') {
                const nextProps = JSON.parse(JSON.stringify(tpl.props));
                if (nextProps.text === undefined && drw.props?.text !== undefined) {
                  delete nextProps.text;
                }
                drw.props = Object.assign({}, drw.props, nextProps);
                if (typeof drw.props.text === 'string' && drw.props.text.trim() !== '') {
                  drw.style.showText = true;
                }
              }
            });
            closePopover();
          });
          item.dataset.tplIdx = String(idx);
          list.appendChild(item);
        });

        pop.appendChild(list);
      });
    });

    flDeleteBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const d = getSelectedDrawing();
      if (!d) return;
      if (d.locked || engine.lockAll) {
        showMobileToast('Drawing is locked — unlock to delete');
        return;
      }
      closePopover();
      engine.deleteSelected();
    });

    flMoreBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const d = getSelectedDrawing();
      if (!d) return;
      closePopover();
      openContextSheet(d.id);
    });

    /* ---------------- Three-Dots (•••) Drawing Context Bottom Sheet ---------------- */
    function showContextMain() {
      if (ctxSubhead) ctxSubhead.hidden = true;
      if (ctxMainList) ctxMainList.hidden = false;
      if (ctxSubList) {
        ctxSubList.hidden = true;
        ctxSubList.innerHTML = '';
      }
    }

    function openContextSub(title, items) {
      if (!ctxSubhead || !ctxMainList || !ctxSubList) return;
      ctxMainList.hidden = true;
      ctxSubhead.hidden = false;
      if (ctxSubheadTitle) ctxSubheadTitle.textContent = title;
      ctxSubList.innerHTML = '';
      items.forEach(item => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'mobile-ctx-item';
        btn.innerHTML = `<span class="mobile-ctx-label">${escapeHtml(item.label)}</span>` +
          (item.swatch ? `<span style="width:14px;height:14px;border-radius:4px;background:${escapeHtml(item.swatch)}"></span>` : '');
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          item.onClick();
        });
        ctxSubList.appendChild(btn);
      });
      ctxSubList.hidden = false;
    }

    function openContextSheet(drawingId) {
      const id = drawingId || engine.getSelectedDrawingId();
      const d = engine.drawings.find(x => x.id === id);
      if (!d || !ctxSheet || !ctxBackdrop) return;
      contextTargetId = d.id;
      engine.selectedIds.clear();
      engine.selectedIds.add(d.id);

      const name = getDrawingDisplayName(d);
      if (ctxAlertLabel) ctxAlertLabel.textContent = `Add alert on ${name.toLowerCase()}...`;
      if (ctxLockLabel) ctxLockLabel.textContent = d.locked ? 'Unlock' : 'Lock';
      if (ctxHideLabel) ctxHideLabel.textContent = d.visible === false ? 'Show' : 'Hide';

      showContextMain();
      ctxBackdrop.hidden = false;
      ctxSheet.hidden = false;
      requestAnimationFrame(() => {
        ctxBackdrop.classList.add('is-open');
        ctxSheet.classList.add('is-open');
      });
    }

    function closeContextSheet() {
      if (!ctxSheet || !ctxBackdrop) return;
      ctxBackdrop.classList.remove('is-open');
      ctxSheet.classList.remove('is-open');
      ctxBackdrop.hidden = true;
      ctxSheet.hidden = true;
      ctxSheet.style.transform = '';
      showContextMain();
    }

    ctxBackdrop?.addEventListener('click', closeContextSheet);
    ctxBackBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      showContextMain();
    });

    document.getElementById('mobileCtxAlertBtn')?.addEventListener('click', () => {
      const d = engine.drawings.find(x => x.id === contextTargetId);
      const name = getDrawingDisplayName(d);
      closeContextSheet();
      showMobileToast(`Alerts on ${name} — Coming soon`);
    });

    document.getElementById('mobileCtxTemplateBtn')?.addEventListener('click', () => {
      const d = engine.drawings.find(x => x.id === contextTargetId);
      if (!d) return;
      const saved = (loadTemplates()[d.toolId] || []);
      const items = [
        {
          label: 'Save drawing template...',
          onClick: () => {
            const name = window.prompt('Template name:', getDrawingDisplayName(d) + ' Preset');
            if (name && name.trim()) saveTemplateForDrawing(d, name.trim());
            closeContextSheet();
          }
        },
        {
          label: 'Apply default',
          onClick: () => {
            applyDefaultTemplate(d);
            closeContextSheet();
          }
        },
        ...saved.map(tpl => ({
          label: tpl.name,
          swatch: tpl.style?.color || '#2962ff',
          onClick: () => {
            engine.pushUndo();
            d.style = Object.assign({}, d.style, JSON.parse(JSON.stringify(tpl.style || {})));
            engine.saveDrawings();
            engine.render();
            closeContextSheet();
          }
        }))
      ];
      openContextSub('Template', items);
    });

    document.getElementById('mobileCtxOrderBtn')?.addEventListener('click', () => {
      const id = contextTargetId;
      openContextSub('Visual order', [
        { label: 'Bring to front', onClick: () => { engine.bringToFront(id); closeContextSheet(); } },
        { label: 'Send to back', onClick: () => { engine.sendToBack(id); closeContextSheet(); } },
        { label: 'Bring forward', onClick: () => { engine.bringForward(id); closeContextSheet(); } },
        { label: 'Send backward', onClick: () => { engine.sendBackward(id); closeContextSheet(); } }
      ]);
    });

    document.getElementById('mobileCtxVisibilityBtn')?.addEventListener('click', () => {
      const id = contextTargetId;
      closeContextSheet();
      if (id) openSettings(id, 'visibility');
    });

    document.getElementById('mobileCtxObjectTreeBtn')?.addEventListener('click', () => {
      closeContextSheet();
      openObjectTree();
    });

    document.getElementById('mobileCtxCloneBtn')?.addEventListener('click', () => {
      if (contextTargetId) {
        engine.selectedIds.clear();
        engine.selectedIds.add(contextTargetId);
        engine.cloneSelected();
      }
      closeContextSheet();
    });

    document.getElementById('mobileCtxLockBtn')?.addEventListener('click', () => {
      if (contextTargetId) {
        engine.selectedIds.clear();
        engine.selectedIds.add(contextTargetId);
        engine.lockSelected();
      }
      closeContextSheet();
    });

    document.getElementById('mobileCtxHideBtn')?.addEventListener('click', () => {
      if (contextTargetId) {
        engine.selectedIds.clear();
        engine.selectedIds.add(contextTargetId);
        engine.toggleVisibilitySelected();
      }
      closeContextSheet();
    });

    document.getElementById('mobileCtxRemoveBtn')?.addEventListener('click', () => {
      const d = engine.drawings.find(x => x.id === contextTargetId);
      closeContextSheet();
      if (!d) return;
      if (d.locked || engine.lockAll) {
        showMobileToast('Drawing is locked — unlock to remove');
        return;
      }
      engine.selectedIds.clear();
      engine.selectedIds.add(d.id);
      engine.deleteSelected();
    });

    document.getElementById('mobileCtxSettingsBtn')?.addEventListener('click', () => {
      const id = contextTargetId;
      closeContextSheet();
      if (id) openSettings(id, 'style');
    });

    // Swipe down handle on context sheet
    let ctxDragStartY = null;
    ctxHandle?.addEventListener('touchstart', e => {
      if (e.touches && e.touches.length) ctxDragStartY = e.touches[0].clientY;
    }, { passive: true });
    ctxHandle?.addEventListener('touchmove', e => {
      if (ctxDragStartY === null || !e.touches || !e.touches.length || !ctxSheet) return;
      const dy = Math.max(0, e.touches[0].clientY - ctxDragStartY);
      ctxSheet.style.transform = `translateY(${dy}px)`;
    }, { passive: true });
    ctxHandle?.addEventListener('touchend', e => {
      if (ctxDragStartY === null || !ctxSheet) return;
      const endY = e.changedTouches && e.changedTouches.length ? e.changedTouches[0].clientY : ctxDragStartY;
      const dy = endY - ctxDragStartY;
      ctxDragStartY = null;
      if (dy > 80) closeContextSheet();
      else ctxSheet.style.transform = '';
    });

    /* ---------------- Object Tree Sheet ---------------- */
    function renderObjectTree() {
      if (!treeList) return;
      const curSym = window.symbol || engine.symbol;
      const symDrawings = engine.drawings.filter(d => d.symbol === curSym);
      let html = '<div class="mobile-tree-section-label">Drawings</div>';

      if (!symDrawings.length) {
        html += '<div class="mobile-tree-empty">No drawings on this chart.</div>';
      } else {
        symDrawings.slice().reverse().forEach(d => {
          const tool = engine.tools.get(d.toolId);
          const name = getDrawingDisplayName(d);
          const isSel = engine.selectedIds.has(d.id);
          const isVis = d.visible !== false;
          const isLocked = !!d.locked;
          html += `
            <div class="mobile-tree-row${isSel ? ' is-selected' : ''}" data-tree-draw-id="${escapeHtml(d.id)}">
              <div class="mobile-tree-row-main" data-tree-select="${escapeHtml(d.id)}">
                <span class="mobile-tree-row-icon" style="color:${escapeHtml(d.style?.color || '#2962ff')}">${tool?.icon || ''}</span>
                <span class="mobile-tree-row-name">${escapeHtml(name)}</span>
              </div>
              <div class="mobile-tree-row-actions">
                <button type="button" class="mobile-tree-act-btn${!isVis ? ' is-active' : ''}" data-tree-vis="${escapeHtml(d.id)}" aria-label="${isVis ? 'Hide drawing' : 'Show drawing'}">${isVis ? EYE_OPEN_SVG : EYE_OFF_SVG}</button>
                <button type="button" class="mobile-tree-act-btn${isLocked ? ' is-active' : ''}" data-tree-lock="${escapeHtml(d.id)}" aria-label="${isLocked ? 'Unlock drawing' : 'Lock drawing'}">${isLocked ? LOCK_CLOSED_SVG : LOCK_OPEN_SVG}</button>
                <button type="button" class="mobile-tree-act-btn" data-tree-del="${escapeHtml(d.id)}" aria-label="Delete drawing">${TRASH_SVG}</button>
              </div>
            </div>`;
        });
      }

      // Indicators section
      html += '<div class="mobile-tree-section-label">Indicators</div>';
      const indItems = [];
      const biApi = window.ClassiQaBuiltinIndicators;
      if (window.builtinIndicatorManager && typeof window.builtinIndicatorManager.getActiveOnChart === 'function') {
        window.builtinIndicatorManager.getActiveOnChart().forEach(inst => {
          const lbl = (biApi && biApi.formatInstanceLabel) ? biApi.formatInstanceLabel(inst.type, inst.config) : inst.type.toUpperCase();
          indItems.push({
            kind: 'builtin',
            id: inst.id,
            canDelete: inst.id !== inst.type,
            label: lbl,
            enabled: !!(inst.config && inst.config.enabled)
          });
        });
      } else if (typeof window.indicatorConfig !== 'undefined') {
        const cfg = window.indicatorConfig;
        const catalog = (biApi && Array.isArray(biApi.CATALOG))
          ? biApi.CATALOG
          : [
              { id: 'wavyTunnel', short: 'Wavy Tunnel', isCore: true },
              { id: 'ewo', short: 'EWO', isCore: true },
              { id: 'rsi', short: 'RSI', isCore: true },
              { id: 'macd', short: 'MACD', isCore: true },
              { id: 'volume', short: 'Volume', isCore: true }
            ];
        catalog.forEach(m => {
          if (cfg[m.id] && cfg[m.id].enabled !== undefined && (m.isCore || cfg[m.id].enabled)) {
            indItems.push({ kind: 'builtin', id: m.id, canDelete: false, label: m.short || m.name, enabled: !!cfg[m.id].enabled });
          }
        });
      }
      if (window.classiqaScriptManager && typeof window.classiqaScriptManager.getAllActive === 'function') {
        window.classiqaScriptManager.getAllActive().forEach(inst => {
          indItems.push({ kind: 'pine', id: inst.id, canDelete: true, label: inst.title || 'Script Indicator', enabled: inst.enabled !== false });
        });
      }
      if (!indItems.length) {
        html += '<div class="mobile-tree-empty">No indicators loaded.</div>';
      } else {
        indItems.forEach(item => {
          html += `
            <div class="mobile-tree-row">
              <div class="mobile-tree-row-main">
                <span class="mobile-tree-row-name">${escapeHtml(item.label)}</span>
              </div>
              <div class="mobile-tree-row-actions">
                <button type="button" class="mobile-tree-act-btn${!item.enabled ? ' is-active' : ''}" data-tree-ind-kind="${item.kind}" data-tree-ind-id="${escapeHtml(item.id)}" aria-label="Toggle indicator visibility">${item.enabled ? EYE_OPEN_SVG : EYE_OFF_SVG}</button>
                ${item.canDelete ? `<button type="button" class="mobile-tree-act-btn" data-tree-ind-del-kind="${item.kind}" data-tree-ind-del-id="${escapeHtml(item.id)}" aria-label="Remove indicator">${TRASH_SVG}</button>` : ''}
              </div>
            </div>`;
        });
      }

      treeList.innerHTML = html;
    }

    treeList?.addEventListener('click', (e) => {
      const selEl = e.target.closest('[data-tree-select]');
      if (selEl) {
        const id = selEl.getAttribute('data-tree-select');
        const d = engine.drawings.find(x => x.id === id);
        if (d) {
          engine.setTool('crosshair');
          engine.selectedIds.clear();
          engine.selectedIds.add(id);
          engine.render();
        }
        closeObjectTree();
        return;
      }

      const visBtn = e.target.closest('[data-tree-vis]');
      if (visBtn) {
        const id = visBtn.getAttribute('data-tree-vis');
        const d = engine.drawings.find(x => x.id === id);
        if (d) {
          engine.pushUndo();
          d.visible = d.visible === false;
          engine.saveDrawings();
          engine.render();
          renderObjectTree();
        }
        return;
      }

      const lockBtn = e.target.closest('[data-tree-lock]');
      if (lockBtn) {
        const id = lockBtn.getAttribute('data-tree-lock');
        const d = engine.drawings.find(x => x.id === id);
        if (d) {
          engine.pushUndo();
          d.locked = !d.locked;
          engine.saveDrawings();
          engine.render();
          renderObjectTree();
        }
        return;
      }

      const delBtn = e.target.closest('[data-tree-del]');
      if (delBtn) {
        const id = delBtn.getAttribute('data-tree-del');
        const d = engine.drawings.find(x => x.id === id);
        if (!d) return;
        if (d.locked || engine.lockAll) {
          showMobileToast('Drawing is locked — unlock to delete');
          return;
        }
        engine.pushUndo();
        engine.drawings = engine.drawings.filter(x => x.id !== id);
        engine.selectedIds.delete(id);
        engine.saveDrawings();
        engine.render();
        renderObjectTree();
        return;
      }

      const indDelBtn = e.target.closest('[data-tree-ind-del-id]');
      if (indDelBtn) {
        const kind = indDelBtn.getAttribute('data-tree-ind-del-kind');
        const id = indDelBtn.getAttribute('data-tree-ind-del-id');
        if (kind === 'builtin' && window.builtinIndicatorManager) {
          window.builtinIndicatorManager.removeInstance(id);
        } else if (kind === 'pine' && window.classiqaScriptManager) {
          window.classiqaScriptManager.removeInstance(id);
        }
        window.cqMobile?.syncMobileLegend?.();
        renderObjectTree();
        return;
      }

      const indBtn = e.target.closest('[data-tree-ind-id]');
      if (indBtn) {
        const kind = indBtn.getAttribute('data-tree-ind-kind');
        const id = indBtn.getAttribute('data-tree-ind-id');
        if (kind === 'builtin') {
          if (window.builtinIndicatorManager) {
            window.builtinIndicatorManager.toggleInstance(id);
          } else if (window.indicatorConfig && window.indicatorConfig[id]) {
            window.indicatorConfig[id].enabled = !window.indicatorConfig[id].enabled;
            window.applySeriesStyles?.();
            window.recalc?.();
          }
        } else if (kind === 'pine' && window.classiqaScriptManager) {
          window.classiqaScriptManager.toggleInstance(id);
        }
        window.cqMobile?.syncMobileLegend?.();
        renderObjectTree();
      }
    });

    function openObjectTree() {
      if (!treeSheet || !treeBackdrop) return;
      renderObjectTree();
      treeBackdrop.hidden = false;
      treeSheet.hidden = false;
      requestAnimationFrame(() => {
        treeBackdrop.classList.add('is-open');
        treeSheet.classList.add('is-open');
      });
    }

    function closeObjectTree() {
      if (!treeSheet || !treeBackdrop) return;
      treeBackdrop.classList.remove('is-open');
      treeSheet.classList.remove('is-open');
      treeBackdrop.hidden = true;
      treeSheet.hidden = true;
      treeSheet.style.transform = '';
    }

    treeBackdrop?.addEventListener('click', closeObjectTree);
    treeCloseBtn?.addEventListener('click', closeObjectTree);

    let treeDragStartY = null;
    treeHandle?.addEventListener('touchstart', e => {
      if (e.touches && e.touches.length) treeDragStartY = e.touches[0].clientY;
    }, { passive: true });
    treeHandle?.addEventListener('touchmove', e => {
      if (treeDragStartY === null || !e.touches || !e.touches.length || !treeSheet) return;
      const dy = Math.max(0, e.touches[0].clientY - treeDragStartY);
      treeSheet.style.transform = `translateY(${dy}px)`;
    }, { passive: true });
    treeHandle?.addEventListener('touchend', e => {
      if (treeDragStartY === null || !treeSheet) return;
      const endY = e.changedTouches && e.changedTouches.length ? e.changedTouches[0].clientY : treeDragStartY;
      const dy = endY - treeDragStartY;
      treeDragStartY = null;
      if (dy > 80) closeObjectTree();
      else treeSheet.style.transform = '';
    });

    /* ---------------- 4-Tab Mobile Drawing Settings Modal ---------------- */
    const styleColorInput = document.getElementById('mobStyleColorInput');
    const styleColorSwatch = document.getElementById('mobStyleColorSwatch');
    const styleWidthSelect = document.getElementById('mobStyleWidthSelect');
    const styleLineStyleSelect = document.getElementById('mobStyleLineStyleSelect');
    const styleLeftEndBtn = document.getElementById('mobStyleLeftEndBtn');
    const styleRightEndBtn = document.getElementById('mobStyleRightEndBtn');
    const styleExtendSelect = document.getElementById('mobStyleExtendSelect');
    const styleMiddlePoint = document.getElementById('mobStyleMiddlePoint');
    const stylePriceLabels = document.getElementById('mobStylePriceLabels');
    const styleStatsSelect = document.getElementById('mobStyleStatsSelect');
    const styleStatsPosSelect = document.getElementById('mobStyleStatsPosSelect');
    const styleAlwaysStats = document.getElementById('mobStyleAlwaysStats');
    const styleExtraContainer = document.getElementById('mobStyleExtraContainer');

    const textColorInput = document.getElementById('mobTextColorInput');
    const textColorSwatch = document.getElementById('mobTextColorSwatch');
    const textFontSize = document.getElementById('mobTextFontSize');
    const textBoldBtn = document.getElementById('mobTextBoldBtn');
    const textItalicBtn = document.getElementById('mobTextItalicBtn');
    const textArea = document.getElementById('mobTextArea');
    const textVAlign = document.getElementById('mobTextVAlign');
    const textHAlign = document.getElementById('mobTextHAlign');

    const coordsList = document.getElementById('mobCoordsList');
    const coordsError = document.getElementById('mobCoordsError');
    const visError = document.getElementById('mobVisError');

    const VIS_GROUPS = [
      { key: 'ticks', chk: 'mobVisTicks', hasRange: false },
      { key: 'seconds', chk: 'mobVisSeconds', min: 'mobVisSecondsMin', max: 'mobVisSecondsMax', lo: 1, hi: 59, hasRange: true },
      { key: 'minutes', chk: 'mobVisMinutes', min: 'mobVisMinutesMin', max: 'mobVisMinutesMax', lo: 1, hi: 59, hasRange: true },
      { key: 'hours', chk: 'mobVisHours', min: 'mobVisHoursMin', max: 'mobVisHoursMax', lo: 1, hi: 24, hasRange: true },
      { key: 'days', chk: 'mobVisDays', min: 'mobVisDaysMin', max: 'mobVisDaysMax', lo: 1, hi: 366, hasRange: true },
      { key: 'weeks', chk: 'mobVisWeeks', min: 'mobVisWeeksMin', max: 'mobVisWeeksMax', lo: 1, hi: 52, hasRange: true },
      { key: 'months', chk: 'mobVisMonths', min: 'mobVisMonthsMin', max: 'mobVisMonthsMax', lo: 1, hi: 12, hasRange: true }
    ];

    function getSettingsTarget() {
      return settingsTargetId ? engine.drawings.find(x => x.id === settingsTargetId) || null : null;
    }

    function switchSettingsTab(tabName) {
      const tabs = ['style', 'text', 'coordinates', 'visibility'];
      tabs.forEach(t => {
        const cap = t.charAt(0).toUpperCase() + t.slice(1);
        const btn = document.getElementById('mobTabBtn' + cap);
        const pane = document.getElementById('mobTabPane' + cap);
        const active = t === tabName;
        if (btn) {
          btn.classList.toggle('active', active);
          btn.setAttribute('aria-selected', active ? 'true' : 'false');
        }
        if (pane) pane.hidden = !active;
      });
    }

    function syncEndpointBtns(d) {
      const leftArrow = d?.style?.leftEnd === 'arrow';
      const rightArrow = d?.style?.rightEnd === 'arrow';
      if (styleLeftEndBtn) {
        styleLeftEndBtn.classList.toggle('is-arrow', leftArrow);
        styleLeftEndBtn.innerHTML = leftArrow ? END_ARROW_LEFT_SVG : END_NORMAL_SVG;
        styleLeftEndBtn.setAttribute('aria-pressed', leftArrow ? 'true' : 'false');
      }
      if (styleRightEndBtn) {
        styleRightEndBtn.classList.toggle('is-arrow', rightArrow);
        styleRightEndBtn.innerHTML = rightArrow ? END_ARROW_RIGHT_SVG : END_NORMAL_SVG;
        styleRightEndBtn.setAttribute('aria-pressed', rightArrow ? 'true' : 'false');
      }
    }

    function renderCoordinatesPane(d) {
      if (!coordsList) return;
      coordsList.innerHTML = '';
      if (coordsError) coordsError.hidden = true;
      const singleBarLess = d.toolId === 'horizontal_line';

      d.anchors.forEach((a, idx) => {
        const bar = engine._timeToBar(a.time);
        const row = document.createElement('div');
        row.className = 'mob-coord-row';
        row.innerHTML = `
          <span class="mob-coord-label">#${idx + 1} (${singleBarLess ? 'price' : 'price, bar'})</span>
          <div class="mob-coord-inputs">
            <input type="number" step="any" class="mob-coord-input mob-coord-price" data-coord-idx="${idx}" value="${Number(a.price).toFixed(2)}" aria-label="Point ${idx + 1} price" />
            ${singleBarLess ? '' : `<input type="number" step="1" class="mob-coord-input mob-coord-bar" data-coord-idx="${idx}" value="${bar}" aria-label="Point ${idx + 1} bar" />`}
          </div>`;

        const pInp = row.querySelector('.mob-coord-price');
        const bInp = row.querySelector('.mob-coord-bar');

        pInp?.addEventListener('input', () => {
          const val = parseFloat(pInp.value);
          if (!isNaN(val) && isFinite(val) && val > 0) {
            pInp.classList.remove('invalid');
            d.anchors[idx].price = val;
            engine.render();
          } else {
            pInp.classList.add('invalid');
          }
        });

        bInp?.addEventListener('input', () => {
          const val = parseInt(bInp.value, 10);
          if (!isNaN(val) && isFinite(val)) {
            bInp.classList.remove('invalid');
            d.anchors[idx].time = engine._barToTime(val);
            engine.render();
          } else {
            bInp.classList.add('invalid');
          }
        });

        coordsList.appendChild(row);
      });
    }

    function renderExtraStyleFields(d) {
      if (!styleExtraContainer) return;
      styleExtraContainer.innerHTML = '';
      const tool = engine.tools.get(d.toolId);
      const handled = new Set(['color', 'lineWidth', 'lineStyle', 'extendLeft', 'extendRight', 'showPriceLabels', 'showMiddlePoint', 'statsMode', 'statsPosition', 'alwaysShowStats']);
      const extras = (tool?.settingsSchema || []).filter(f => !handled.has(f.key));
      extras.forEach(field => {
        const val = d.style?.[field.key] !== undefined ? d.style[field.key] : (tool.defaultStyle?.[field.key] ?? '');
        if (field.type === 'boolean') {
          const lbl = document.createElement('label');
          lbl.className = 'mob-set-check-row';
          lbl.innerHTML = `<input type="checkbox" ${val ? 'checked' : ''} /><span>${escapeHtml(field.label)}</span>`;
          lbl.querySelector('input').addEventListener('change', (e) => {
            d.style[field.key] = e.target.checked;
            engine.render();
          });
          styleExtraContainer.appendChild(lbl);
        } else if (field.type === 'select') {
          const row = document.createElement('div');
          row.className = 'mob-set-row';
          const opts = (field.options || []).map(o => `<option value="${escapeHtml(o)}"${o === val ? ' selected' : ''}>${escapeHtml(o)}</option>`).join('');
          row.innerHTML = `<span class="mob-set-label">${escapeHtml(field.label)}</span><select class="mob-set-select">${opts}</select>`;
          row.querySelector('select').addEventListener('change', (e) => {
            d.style[field.key] = e.target.value;
            engine.render();
          });
          styleExtraContainer.appendChild(row);
        }
      });
    }

    function openSettings(drawingId, initialTab = 'style') {
      const id = drawingId || engine.getSelectedDrawingId();
      const d = engine.drawings.find(x => x.id === id);
      if (!d || !setModal) return;

      settingsTargetId = d.id;
      settingsSnapshot = JSON.parse(JSON.stringify({
        anchors: d.anchors,
        style: d.style,
        props: d.props,
        visibility: d.visibility,
        locked: d.locked,
        visible: d.visible,
        zIndex: d.zIndex
      }));

      // Header & Rename
      if (setTitle) {
        setTitle.textContent = getDrawingDisplayName(d);
        setTitle.hidden = false;
      }
      if (setTitleInput) {
        setTitleInput.value = getDrawingDisplayName(d);
        setTitleInput.hidden = true;
      }

      // Tab 1: Style
      const col = d.style?.color || '#2962ff';
      if (styleColorInput) styleColorInput.value = col;
      if (styleColorSwatch) styleColorSwatch.style.background = col;
      if (styleWidthSelect) styleWidthSelect.value = String(d.style?.lineWidth || 2);
      if (styleLineStyleSelect) styleLineStyleSelect.value = d.style?.lineStyle || 'solid';
      syncEndpointBtns(d);
      if (styleExtendSelect) {
        const ext = d.style?.extendLeft && d.style?.extendRight ? 'both'
          : (d.style?.extendLeft ? 'left' : (d.style?.extendRight ? 'right' : 'none'));
        styleExtendSelect.value = ext;
      }
      if (styleMiddlePoint) styleMiddlePoint.checked = !!d.style?.showMiddlePoint;
      if (stylePriceLabels) stylePriceLabels.checked = !!d.style?.showPriceLabels;
      if (styleStatsSelect) styleStatsSelect.value = d.style?.statsMode || 'hidden';
      if (styleStatsPosSelect) styleStatsPosSelect.value = d.style?.statsPosition || 'right';
      if (styleAlwaysStats) styleAlwaysStats.checked = !!d.style?.alwaysShowStats;
      renderExtraStyleFields(d);

      // Tab 2: Text
      const tCol = d.style?.textColor || col || '#2962ff';
      if (textColorInput) textColorInput.value = tCol;
      if (textColorSwatch) textColorSwatch.style.background = tCol;
      if (textFontSize) textFontSize.value = String(d.style?.fontSize || 14);
      if (textBoldBtn) textBoldBtn.setAttribute('aria-pressed', d.style?.bold ? 'true' : 'false');
      if (textItalicBtn) textItalicBtn.setAttribute('aria-pressed', d.style?.italic ? 'true' : 'false');
      if (textArea) textArea.value = d.props?.text || '';
      if (textVAlign) textVAlign.value = d.style?.textVAlign || 'top';
      if (textHAlign) textHAlign.value = d.style?.textHAlign || 'center';

      // Tab 3: Coordinates
      renderCoordinatesPane(d);

      // Tab 4: Visibility
      const vis = d.visibility || engine.model.defaultVisibility();
      if (visError) visError.hidden = true;
      VIS_GROUPS.forEach(g => {
        const chk = document.getElementById(g.chk);
        const bucket = vis[g.key] || {};
        const enabled = bucket.enabled !== false;
        if (chk) chk.checked = enabled;
        if (g.hasRange) {
          const minEl = document.getElementById(g.min);
          const maxEl = document.getElementById(g.max);
          if (minEl) { minEl.value = bucket.min ?? g.lo; minEl.disabled = !enabled; }
          if (maxEl) { maxEl.value = bucket.max ?? g.hi; maxEl.disabled = !enabled; }
        }
      });

      switchSettingsTab(initialTab || 'style');
      if (setBackdrop) {
        setBackdrop.hidden = false;
        requestAnimationFrame(() => setBackdrop.classList.add('is-open'));
      }
      setModal.hidden = false;
    }

    function closeSettingsSheetDOM() {
      if (setBackdrop) {
        setBackdrop.classList.remove('is-open');
        setBackdrop.hidden = true;
      }
      if (setModal) setModal.hidden = true;
    }

    function cancelSettings() {
      const d = getSettingsTarget();
      if (d && settingsSnapshot) {
        d.anchors = JSON.parse(JSON.stringify(settingsSnapshot.anchors));
        d.style = JSON.parse(JSON.stringify(settingsSnapshot.style));
        d.props = JSON.parse(JSON.stringify(settingsSnapshot.props));
        d.visibility = JSON.parse(JSON.stringify(settingsSnapshot.visibility));
        d.locked = settingsSnapshot.locked;
        d.visible = settingsSnapshot.visible;
        d.zIndex = settingsSnapshot.zIndex;
        engine.render();
      }
      settingsTargetId = null;
      settingsSnapshot = null;
      closeSettingsSheetDOM();
    }

    function commitSettings() {
      const d = getSettingsTarget();
      if (!d) {
        closeSettingsSheetDOM();
        return;
      }

      // Validate coordinates
      const invalidCoords = coordsList?.querySelectorAll('.mob-coord-input.invalid');
      if (invalidCoords && invalidCoords.length > 0) {
        if (coordsError) {
          coordsError.textContent = 'Enter valid positive numeric prices and integer bar indices.';
          coordsError.hidden = false;
        }
        switchSettingsTab('coordinates');
        return;
      }

      // Validate visibility ranges
      for (const g of VIS_GROUPS) {
        if (!g.hasRange) continue;
        const chk = document.getElementById(g.chk);
        const minEl = document.getElementById(g.min);
        const maxEl = document.getElementById(g.max);
        if (chk?.checked) {
          const minV = parseInt(minEl?.value, 10);
          const maxV = parseInt(maxEl?.value, 10);
          if (isNaN(minV) || isNaN(maxV) || minV < g.lo || maxV > g.hi || minV > maxV) {
            if (visError) {
              visError.textContent = `${g.key.charAt(0).toUpperCase() + g.key.slice(1)} must be between ${g.lo} and ${g.hi}, with Min ≤ Max.`;
              visError.hidden = false;
            }
            switchSettingsTab('visibility');
            return;
          }
        }
      }

      // Commit rename if input was open
      if (setTitleInput && !setTitleInput.hidden) {
        const nextName = setTitleInput.value.trim();
        d.props.title = nextName || undefined;
        if (!nextName) delete d.props.title;
        if (setTitle) {
          setTitle.textContent = getDrawingDisplayName(d);
          setTitle.hidden = false;
        }
        setTitleInput.hidden = true;
      }

      // Push pre-edit snapshot to undoStack
      if (settingsSnapshot) {
        const beforeDrawings = engine.drawings.map(item =>
          item.id === d.id ? Object.assign({}, item, settingsSnapshot) : item
        );
        engine.undoStack.push(JSON.stringify(beforeDrawings));
        if (engine.undoStack.length > 50) engine.undoStack.shift();
        engine.redoStack = [];
      }

      engine.saveDrawings();
      engine.render();
      settingsTargetId = null;
      settingsSnapshot = null;
      closeSettingsSheetDOM();
    }

    setBackdrop?.addEventListener('click', cancelSettings);

    // Bind 4-tab Settings controls (all live-preview on canvas)
    document.querySelectorAll('.mobile-settings-tab[data-mob-tab]').forEach(tab => {
      tab.addEventListener('click', () => switchSettingsTab(tab.dataset.mobTab));
    });

    setRenameBtn?.addEventListener('click', () => {
      const d = getSettingsTarget();
      if (!d || !setTitle || !setTitleInput) return;
      if (setTitleInput.hidden) {
        setTitleInput.value = getDrawingDisplayName(d);
        setTitle.hidden = true;
        setTitleInput.hidden = false;
        setTitleInput.focus();
        setTitleInput.select();
      } else {
        const nextName = setTitleInput.value.trim();
        if (nextName) d.props.title = nextName;
        else delete d.props.title;
        setTitle.textContent = getDrawingDisplayName(d);
        setTitleInput.hidden = true;
        setTitle.hidden = false;
      }
    });

    setTitleInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        setRenameBtn?.click();
      }
    });

    styleColorInput?.addEventListener('input', (e) => {
      const d = getSettingsTarget();
      if (!d) return;
      d.style.color = e.target.value;
      if (styleColorSwatch) styleColorSwatch.style.background = e.target.value;
      engine.render();
    });

    styleWidthSelect?.addEventListener('change', (e) => {
      const d = getSettingsTarget();
      if (!d) return;
      d.style.lineWidth = parseInt(e.target.value, 10) || 2;
      engine.render();
    });

    styleLineStyleSelect?.addEventListener('change', (e) => {
      const d = getSettingsTarget();
      if (!d) return;
      d.style.lineStyle = e.target.value;
      engine.render();
    });

    styleLeftEndBtn?.addEventListener('click', () => {
      const d = getSettingsTarget();
      if (!d) return;
      d.style.leftEnd = d.style.leftEnd === 'arrow' ? 'normal' : 'arrow';
      syncEndpointBtns(d);
      engine.render();
    });

    styleRightEndBtn?.addEventListener('click', () => {
      const d = getSettingsTarget();
      if (!d) return;
      d.style.rightEnd = d.style.rightEnd === 'arrow' ? 'normal' : 'arrow';
      syncEndpointBtns(d);
      engine.render();
    });

    styleExtendSelect?.addEventListener('change', (e) => {
      const d = getSettingsTarget();
      if (!d) return;
      const v = e.target.value;
      d.style.extendLeft = v === 'left' || v === 'both';
      d.style.extendRight = v === 'right' || v === 'both';
      engine.render();
    });

    styleMiddlePoint?.addEventListener('change', (e) => {
      const d = getSettingsTarget();
      if (!d) return;
      d.style.showMiddlePoint = e.target.checked;
      engine.render();
    });

    stylePriceLabels?.addEventListener('change', (e) => {
      const d = getSettingsTarget();
      if (!d) return;
      d.style.showPriceLabels = e.target.checked;
      engine.render();
    });

    styleStatsSelect?.addEventListener('change', (e) => {
      const d = getSettingsTarget();
      if (!d) return;
      d.style.statsMode = e.target.value;
      engine.render();
    });

    styleStatsPosSelect?.addEventListener('change', (e) => {
      const d = getSettingsTarget();
      if (!d) return;
      d.style.statsPosition = e.target.value;
      engine.render();
    });

    styleAlwaysStats?.addEventListener('change', (e) => {
      const d = getSettingsTarget();
      if (!d) return;
      d.style.alwaysShowStats = e.target.checked;
      engine.render();
    });

    // Tab 2: Text live listeners
    textColorInput?.addEventListener('input', (e) => {
      const d = getSettingsTarget();
      if (!d) return;
      d.style.textColor = e.target.value;
      if (textColorSwatch) textColorSwatch.style.background = e.target.value;
      engine.render();
    });

    textFontSize?.addEventListener('change', (e) => {
      const d = getSettingsTarget();
      if (!d) return;
      d.style.fontSize = parseInt(e.target.value, 10) || 14;
      engine.render();
    });

    textBoldBtn?.addEventListener('click', () => {
      const d = getSettingsTarget();
      if (!d) return;
      d.style.bold = !d.style.bold;
      textBoldBtn.setAttribute('aria-pressed', d.style.bold ? 'true' : 'false');
      engine.render();
    });

    textItalicBtn?.addEventListener('click', () => {
      const d = getSettingsTarget();
      if (!d) return;
      d.style.italic = !d.style.italic;
      textItalicBtn.setAttribute('aria-pressed', d.style.italic ? 'true' : 'false');
      engine.render();
    });

    textArea?.addEventListener('input', (e) => {
      const d = getSettingsTarget();
      if (!d) return;
      d.props.text = e.target.value;
      engine.render();
    });

    textVAlign?.addEventListener('change', (e) => {
      const d = getSettingsTarget();
      if (!d) return;
      d.style.textVAlign = e.target.value;
      engine.render();
    });

    textHAlign?.addEventListener('change', (e) => {
      const d = getSettingsTarget();
      if (!d) return;
      d.style.textHAlign = e.target.value;
      engine.render();
    });

    // Tab 4: Visibility live listeners
    VIS_GROUPS.forEach(g => {
      const chk = document.getElementById(g.chk);
      const minEl = g.hasRange ? document.getElementById(g.min) : null;
      const maxEl = g.hasRange ? document.getElementById(g.max) : null;

      const updateVis = () => {
        const d = getSettingsTarget();
        if (!d) return;
        if (!d.visibility) d.visibility = engine.model.defaultVisibility();
        const enabled = chk ? chk.checked : true;
        if (g.hasRange) {
          if (minEl) minEl.disabled = !enabled;
          if (maxEl) maxEl.disabled = !enabled;
          const minV = parseInt(minEl?.value, 10);
          const maxV = parseInt(maxEl?.value, 10);
          d.visibility[g.key] = {
            enabled,
            min: isNaN(minV) ? g.lo : minV,
            max: isNaN(maxV) ? g.hi : maxV
          };
        } else {
          d.visibility[g.key] = { enabled };
        }
        if (visError) visError.hidden = true;
        engine.render();
      };

      chk?.addEventListener('change', updateVis);
      minEl?.addEventListener('input', updateVis);
      maxEl?.addEventListener('input', updateVis);
    });

    setCloseBtn?.addEventListener('click', cancelSettings);
    setCancelBtn?.addEventListener('click', cancelSettings);
    setOkBtn?.addEventListener('click', commitSettings);
    setMoreBtn?.addEventListener('click', () => {
      const id = settingsTargetId;
      if (id) openContextSheet(id);
    });

    // Global dismissal for floating popover & resize cleanup
    document.addEventListener('pointerdown', (e) => {
      if (!flPopover || flPopover.hidden) return;
      if (e.target.closest('#mobileDrawingPopover') || e.target.closest('#mobileDrawingToolbar')) return;
      closePopover();
    });

    window.addEventListener('resize', () => {
      if (!isMobile()) {
        closePopover();
        closeContextSheet();
        closeObjectTree();
        if (setModal && !setModal.hidden) cancelSettings();
      }
      syncUI();
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (setModal && !setModal.hidden) { cancelSettings(); return; }
        if (treeSheet && !treeSheet.hidden) { closeObjectTree(); return; }
        if (ctxSheet && !ctxSheet.hidden) { closeContextSheet(); return; }
        if (flPopover && !flPopover.hidden) { closePopover(); return; }
      }
    });

    window.cqMobileDrawing = {
      openSettings,
      closeSettings: cancelSettings,
      openContextSheet,
      closeContextSheet,
      openObjectTree,
      closeObjectTree,
      syncUI
    };

    syncUI();
  }

  function initMobileIndicatorPill() {
    const pillEl = document.getElementById('mobileIndicatorPill');
    const eyeBtn = document.getElementById('mobilePillEye');
    const settingsBtn = document.getElementById('mobilePillSettings');
    const removeBtn = document.getElementById('mobilePillRemove');
    const moreBtn = document.getElementById('mobilePillMore');
    if (!pillEl || !eyeBtn || !settingsBtn || !removeBtn || !moreBtn) return;

    const PILL_EYE_OPEN_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg>';
    const PILL_EYE_CLOSED_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-7 0-11-7-11-7a21.77 21.77 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 7 11 7a21.8 21.8 0 0 1-2.16 3.19"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/><path d="M1 1l22 22"/></svg>';
    const PILL_SETTINGS_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2l8.5 5v10L12 22l-8.5-5V7L12 2z"/><circle cx="12" cy="12" r="3"/></svg>';
    const PILL_TRASH_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M6 6l1 14h10l1-14"/><path d="M10 11v5"/><path d="M14 11v5"/></svg>';
    const PILL_MORE_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none"/></svg>';

    function syncEyeIconAttrs() {
      if (window.innerWidth >= 768) return;
      const existingSvg = eyeBtn.querySelector('svg');
      const isClosed = eyeBtn.classList.contains('is-active') || eyeBtn.innerHTML.includes('17.94');
      if (existingSvg && existingSvg.getAttribute('width') === '16' && existingSvg.getAttribute('height') === '16') {
        return;
      }
      eyeObs.disconnect();
      try {
        eyeBtn.innerHTML = isClosed ? PILL_EYE_CLOSED_SVG : PILL_EYE_OPEN_SVG;
      } finally {
        eyeObs.observe(eyeBtn, { childList: true });
      }
    }

    function syncAllIcons() {
      if (window.innerWidth >= 768) return;
      syncEyeIconAttrs();
      if (!settingsBtn.querySelector('svg[width="16"]')) settingsBtn.innerHTML = PILL_SETTINGS_SVG;
      if (!removeBtn.querySelector('svg[width="16"]')) removeBtn.innerHTML = PILL_TRASH_SVG;
      if (!moreBtn.querySelector('svg[width="16"]')) moreBtn.innerHTML = PILL_MORE_SVG;
    }

    function clampPillRightEdge() {
      if (window.innerWidth >= 768 || pillEl.hidden) return;
      const maxRight = window.innerWidth - 74 + 8; // keep at least 66px clear on right for price scale
      const pr = pillEl.getBoundingClientRect();
      if (pr.right > maxRight) {
        const clampedLeft = Math.max(8, maxRight - pr.width);
        pillEl.style.left = Math.round(clampedLeft) + 'px';
      }
    }

    const eyeObs = new MutationObserver(() => {
      syncEyeIconAttrs();
    });
    eyeObs.observe(eyeBtn, { childList: true });

    syncAllIcons();

    const pillObs = new MutationObserver(() => {
      if (!pillEl.hidden && window.innerWidth < 768) {
        syncAllIcons();
        requestAnimationFrame(clampPillRightEdge);
      }
    });
    pillObs.observe(pillEl, { attributes: true, attributeFilter: ['hidden'] });
  }

  /* =========================================================
     TRADINGVIEW-PARITY MOBILE SHEETS (< 768px ONLY)
     1. Indicators Search & Selection Bottom Sheet
     2. Indicator Settings Full Sheet (Inputs | Style | Visibility + ••• + Cancel / Ok)
     3. Timeframe & Date Range Bottom Sheet
     4. Analysis Hub / More Bottom Sheet & Chart Settings Full Sheet
     ========================================================= */
  function initMobileTradingViewParity() {
    const FAV_IND_KEY = 'classiqa_fav_indicators_v1';
    const CHART_PREFS_KEY = 'classiqa_chart_prefs_v1';
    const CLOSE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>';
    const SEARCH_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
    const GEAR_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l8.5 5v10L12 22l-8.5-5V7L12 2z"/><circle cx="12" cy="12" r="3"/></svg>';
    const BACK_CHEV_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>';

    const BUILTIN_INDICATORS = (window.ClassiQaBuiltinIndicators && Array.isArray(window.ClassiQaBuiltinIndicators.CATALOG))
      ? window.ClassiQaBuiltinIndicators.CATALOG
      : [
          { id: 'wavyTunnel', name: 'Wavy Tunnel', short: 'Wavy Tunnel', sub: 'EMA 34 · 144 · 169 · Overlay', category: 'classiqa', categories: ['classiqa'] },
          { id: 'wavyTunnelElite', name: 'Wavy Tunnel Elite', short: 'WT Elite', sub: 'EMA 12 · 34 Wave · 144/169 · MTF · Pivots · CAO · Bungee', category: 'classiqa', categories: ['classiqa'] },
          { id: 'smcEmaPivot', name: 'SMC + EMA + Pivot Points Ramy85', short: 'SMC+EMA+PP', sub: 'SMC · 5 EMAs · D/W/M Pivots · Overlay', category: 'classiqa', categories: ['classiqa'] },
          { id: 'emaStack', name: 'Ramy85 EMA 10 / 20 / 50 / 100 / 200', short: 'Ramy85 EMA', sub: 'EMA 10 · 20 · 50 · 100 · 200 · Overlay', category: 'classiqa', categories: ['classiqa'] },
          { id: 'ewo', name: 'Elliott Wave Oscillator (EWO)', short: 'EWO', sub: 'SMA(5) - SMA(34) · Sub-pane', category: 'momentum', categories: ['momentum'] },
          { id: 'rsi', name: 'Relative Strength Index (RSI)', short: 'RSI', sub: 'Wilder RSI 14 · Sub-pane', category: 'momentum', categories: ['momentum'] },
          { id: 'macd', name: 'MACD', short: 'MACD', sub: '12 26 close 9 · Sub-pane', category: 'momentum', categories: ['momentum'] },
          { id: 'volume', name: 'Volume', short: 'Vol', sub: 'Volume & MA · Overlay', category: 'volume', categories: ['volume'] }
        ];

    const VIS_GROUPS = [
      { key: 'ticks', label: 'Ticks', hasRange: false },
      { key: 'seconds', label: 'Seconds', lo: 1, hi: 59, hasRange: true },
      { key: 'minutes', label: 'Minutes', lo: 1, hi: 59, hasRange: true },
      { key: 'hours', label: 'Hours', lo: 1, hi: 24, hasRange: true },
      { key: 'days', label: 'Days', lo: 1, hi: 366, hasRange: true },
      { key: 'weeks', label: 'Weeks', lo: 1, hi: 52, hasRange: true },
      { key: 'months', label: 'Months', lo: 1, hi: 12, hasRange: true }
    ];

    function defaultVisibility() {
      return {
        ticks: { enabled: true },
        seconds: { enabled: true, min: 1, max: 59 },
        minutes: { enabled: true, min: 1, max: 59 },
        hours: { enabled: true, min: 1, max: 24 },
        days: { enabled: true, min: 1, max: 366 },
        weeks: { enabled: true, min: 1, max: 52 },
        months: { enabled: true, min: 1, max: 12 }
      };
    }

    function isIntervalVisibleForRules(vis, tfStr) {
      if (!vis) return true;
      const raw = String(tfStr || window.interval || '1h').trim();
      const m = raw.match(/^(\d+)([smhdwM])$/);
      if (!m) return true;
      const n = parseInt(m[1], 10);
      const u = m[2];
      const key = u === 's' ? 'seconds' : (u === 'm' ? 'minutes' : (u === 'h' ? 'hours' : (u === 'd' ? 'days' : (u === 'w' ? 'weeks' : 'months'))));
      const b = vis[key];
      if (!b) return true;
      if (b.enabled === false) return false;
      if (b.min !== undefined && n < b.min) return false;
      if (b.max !== undefined && n > b.max) return false;
      return true;
    }

    function isMobViewport() {
      return window.innerWidth < 768;
    }

    function loadFavInds() {
      try {
        const raw = localStorage.getItem(FAV_IND_KEY);
        if (raw === null) {
          const def = ['rsi', 'wavyTunnel'];
          localStorage.setItem(FAV_IND_KEY, JSON.stringify(def));
          return new Set(def);
        }
        const parsed = JSON.parse(raw);
        return new Set(Array.isArray(parsed) ? parsed : []);
      } catch (e) {
        return new Set(['rsi', 'wavyTunnel']);
      }
    }
    const favIndicators = loadFavInds();
    function saveFavInds() {
      try { localStorage.setItem(FAV_IND_KEY, JSON.stringify([...favIndicators])); } catch (e) {}
    }

    function createSheetController(backdrop, sheet, handle) {
      function open() {
        if (!backdrop || !sheet) return;
        backdrop.hidden = false;
        sheet.hidden = false;
        requestAnimationFrame(() => {
          backdrop.classList.add('is-open');
          sheet.classList.add('is-open');
        });
      }
      function close() {
        if (!backdrop || !sheet) return;
        backdrop.classList.remove('is-open');
        sheet.classList.remove('is-open');
        backdrop.hidden = true;
        sheet.hidden = true;
        sheet.style.transform = '';
      }
      backdrop?.addEventListener('click', close);
      let startY = null;
      handle?.addEventListener('touchstart', e => {
        if (e.touches && e.touches.length) startY = e.touches[0].clientY;
      }, { passive: true });
      handle?.addEventListener('touchmove', e => {
        if (startY === null || !e.touches || !e.touches.length || !sheet) return;
        const dy = Math.max(0, e.touches[0].clientY - startY);
        sheet.style.transform = `translateY(${dy}px)`;
      }, { passive: true });
      handle?.addEventListener('touchend', e => {
        if (startY === null || !sheet) return;
        const endY = e.changedTouches && e.changedTouches.length ? e.changedTouches[0].clientY : startY;
        const dy = endY - startY;
        startY = null;
        if (dy > 80) close();
        else sheet.style.transform = '';
      });
      return { open, close, isOpen: () => !!(sheet && !sheet.hidden) };
    }

    function appendSheetDom(html) {
      const wrap = document.createElement('div');
      wrap.innerHTML = html.trim();
      while (wrap.firstElementChild) {
        document.body.appendChild(wrap.firstElementChild);
      }
    }

    /* ---------------- Inject DOM for TradingView Mobile Sheets ---------------- */
    appendSheetDom(`
      <div class="tv-mob-sheet-backdrop" id="mobileIndicatorsBackdrop" hidden></div>
      <section class="tv-mob-sheet tv-mob-sheet-indicators" id="mobileIndicatorsSheet" role="dialog" aria-modal="true" aria-label="Indicators" hidden>
        <div class="tv-mob-handle-wrap" id="mobileIndicatorsHandle"><div class="tv-mob-handle" aria-hidden="true"></div></div>
        <div class="tv-mob-sheet-head">
          <h2 class="tv-mob-sheet-title">Indicators</h2>
          <button type="button" class="tv-mob-close-btn" id="mobileIndicatorsCloseBtn" aria-label="Close indicators">${CLOSE_SVG}</button>
        </div>
        <div class="tv-mob-search-wrap">
          ${SEARCH_SVG}
          <input type="search" id="mobileIndSearchInput" placeholder="Search" autocomplete="off" aria-label="Search indicators" />
          <button type="button" class="tv-mob-search-clear" id="mobileIndSearchClear" aria-label="Clear search" hidden>✕</button>
        </div>
        <div class="tv-mob-pill-tabs" role="tablist" aria-label="Indicator categories">
          <button type="button" class="tv-mob-pill-tab" data-ind-cat="favorites" role="tab" aria-selected="false">Favorites</button>
          <button type="button" class="tv-mob-pill-tab active" data-ind-cat="technicals" role="tab" aria-selected="true">Technicals</button>
          <button type="button" class="tv-mob-pill-tab" data-ind-cat="scripts" role="tab" aria-selected="false">My scripts</button>
        </div>
        <div class="tv-mob-subcat-tabs" id="mobileIndSubcatTabs" role="tablist" aria-label="Technical indicator groups">
          <button type="button" class="tv-mob-subcat-tab active" data-ind-subcat="all" role="tab" aria-selected="true">All</button>
          <button type="button" class="tv-mob-subcat-tab" data-ind-subcat="classiqa" role="tab" aria-selected="false" data-i18n="indicators.cat_classiqa">${escapeHtml(window.cqI18n && typeof window.cqI18n.t === 'function' ? window.cqI18n.t('indicators.cat_classiqa', 'ClassiQa Indicators') : 'ClassiQa Indicators')}</button>
          <button type="button" class="tv-mob-subcat-tab" data-ind-subcat="trend" role="tab" aria-selected="false">Trend / Overlays</button>
          <button type="button" class="tv-mob-subcat-tab" data-ind-subcat="momentum" role="tab" aria-selected="false">Momentum / Oscillators</button>
          <button type="button" class="tv-mob-subcat-tab" data-ind-subcat="volume" role="tab" aria-selected="false">Volume</button>
        </div>
        <div class="tv-mob-ind-studio-bar" id="mobileIndStudioBar" hidden>
          <button type="button" class="tv-mob-ind-studio-btn primary" id="mobileIndOpenStudioBtn">⚡ Open ClassiQa Script</button>
          <button type="button" class="tv-mob-ind-studio-btn" id="mobileIndNewScriptBtn">+ New Script</button>
        </div>
        <div class="tv-mob-ind-list" id="mobileIndList"></div>
      </section>

      <div class="tv-mob-sheet-backdrop" id="mobileIndSettingsBackdrop" hidden></div>
      <section class="tv-mob-sheet tv-mob-sheet-full" id="mobileIndSettingsModal" role="dialog" aria-modal="true" aria-labelledby="mobileIndSetTitle" hidden>
        <div class="tv-mob-sheet-head">
          <h2 class="tv-mob-sheet-title" id="mobileIndSetTitle">Indicator</h2>
          <button type="button" class="tv-mob-close-btn" id="mobileIndSetCloseBtn" aria-label="Close indicator settings">${CLOSE_SVG}</button>
        </div>
        <div class="tv-mob-set-tabs" role="tablist" aria-label="Indicator settings tabs">
          <button type="button" class="tv-mob-set-tab active" role="tab" id="mobIndTabBtnInputs" data-ind-tab="inputs" aria-selected="true">Inputs</button>
          <button type="button" class="tv-mob-set-tab" role="tab" id="mobIndTabBtnStyle" data-ind-tab="style" aria-selected="false">Style</button>
          <button type="button" class="tv-mob-set-tab" role="tab" id="mobIndTabBtnVisibility" data-ind-tab="visibility" aria-selected="false">Visibility</button>
        </div>
        <div class="tv-mob-set-body">
          <div class="mobile-settings-pane" id="mobIndPaneInputs" role="tabpanel" aria-labelledby="mobIndTabBtnInputs"></div>
          <div class="mobile-settings-pane" id="mobIndPaneStyle" role="tabpanel" aria-labelledby="mobIndTabBtnStyle" hidden></div>
          <div class="mobile-settings-pane" id="mobIndPaneVisibility" role="tabpanel" aria-labelledby="mobIndTabBtnVisibility" hidden></div>
        </div>
        <div class="mobile-settings-footer">
          <button type="button" class="mobile-settings-more-btn" id="mobileIndSetMoreBtn" aria-label="More options" title="More options">•••</button>
          <div class="mobile-settings-footer-actions">
            <button type="button" class="mobile-settings-cancel-btn" id="mobileIndSetCancelBtn">Cancel</button>
            <button type="button" class="mobile-settings-ok-btn" id="mobileIndSetOkBtn">Ok</button>
          </div>
        </div>
      </section>

      <div class="tv-mob-sheet-backdrop" id="mobileIndMoreBackdrop" hidden></div>
      <section class="tv-mob-sheet tv-mob-sheet-mini" id="mobileIndMoreSheet" role="dialog" aria-modal="true" aria-label="Settings actions" hidden>
        <div class="tv-mob-handle-wrap" id="mobileIndMoreHandle"><div class="tv-mob-handle" aria-hidden="true"></div></div>
        <div class="mobile-ctx-list">
          <button type="button" class="mobile-ctx-item" id="mobileIndCloneBtn"><span class="mobile-ctx-label">Clone</span></button>
          <button type="button" class="mobile-ctx-item" id="mobileIndResetBtn"><span class="mobile-ctx-label">Reset settings</span></button>
          <button type="button" class="mobile-ctx-item" id="mobileIndSaveDefBtn"><span class="mobile-ctx-label">Save as default</span></button>
        </div>
      </section>

      <div class="tv-mob-sheet-backdrop" id="mobileTfBackdrop" hidden></div>
      <section class="tv-mob-sheet tv-mob-sheet-tf" id="mobileTfSheet" role="dialog" aria-modal="true" aria-label="Timeframe and date range" hidden>
        <div class="tv-mob-handle-wrap" id="mobileTfHandle"><div class="tv-mob-handle" aria-hidden="true"></div></div>
        <div class="tv-mob-tf-body">
          <div>
            <h3 class="tv-mob-tf-h">Date range</h3>
            <div class="tv-mob-tf-row" id="mobileTfRangeRow">
              <button type="button" class="tv-mob-tf-tile tv-mob-tf-range-pill" data-mob-range="1d">1D</button>
              <button type="button" class="tv-mob-tf-tile tv-mob-tf-range-pill" data-mob-range="5d">5D</button>
              <button type="button" class="tv-mob-tf-tile tv-mob-tf-range-pill" data-mob-range="1m">1M</button>
              <button type="button" class="tv-mob-tf-tile tv-mob-tf-range-pill" data-mob-range="3m">3M</button>
              <button type="button" class="tv-mob-tf-tile tv-mob-tf-range-pill" data-mob-range="6m">6M</button>
              <button type="button" class="tv-mob-tf-tile tv-mob-tf-range-pill" data-mob-range="ytd">YTD</button>
              <button type="button" class="tv-mob-tf-tile tv-mob-tf-range-pill" data-mob-range="1y">1Y</button>
              <button type="button" class="tv-mob-tf-tile tv-mob-tf-range-pill" data-mob-range="5y">5Y</button>
              <button type="button" class="tv-mob-tf-tile tv-mob-tf-range-pill" data-mob-range="all">All</button>
            </div>
          </div>
          <div class="tv-mob-tf-divider"></div>
          <div class="tv-mob-tf-intervals-sec">
            <h3 class="tv-mob-tf-h">Interval</h3>
            <div class="tv-mob-tf-fav-wrap" id="mobileTfFavWrap" hidden>
              <div class="tv-mob-tf-subh">Favorites</div>
              <div class="tv-mob-tf-row" id="mobileTfFavRow"></div>
            </div>
            <div id="mobileTfGroups"></div>
          </div>
        </div>
        <div class="tv-mob-tf-footer">
          <button type="button" class="tv-mob-tf-add-btn" id="mobileAddCustomTfBtn">+ Add custom interval</button>
        </div>
      </section>

      <div class="tv-mob-sheet-backdrop tv-mob-custom-tf-backdrop" id="mobileCustomTfBackdrop" hidden></div>
      <section class="tv-mob-custom-tf-modal" id="mobileCustomTfModal" role="dialog" aria-modal="true" aria-labelledby="mobileCustomTfTitle" hidden>
        <h2 class="tv-mob-custom-tf-title" id="mobileCustomTfTitle">Add custom interval</h2>
        <div class="tv-mob-custom-tf-fields">
          <input type="number" id="mobileCustomTfVal" class="tv-mob-custom-tf-input" inputmode="numeric" min="1" max="999" value="10" aria-label="Interval value" />
          <select id="mobileCustomTfUnit" class="tv-mob-custom-tf-select" aria-label="Interval unit">
            <option value="m">Minutes</option>
            <option value="h">Hours</option>
            <option value="d">Days</option>
            <option value="w">Weeks</option>
            <option value="M">Months</option>
          </select>
        </div>
        <div class="tv-mob-custom-tf-err" id="mobileCustomTfErr" hidden>Enter an integer from 1 to 999.</div>
        <div class="tv-mob-custom-tf-actions">
          <button type="button" class="tv-mob-custom-tf-btn muted" id="mobileCustomTfResetBtn">Reset</button>
          <div class="tv-mob-custom-tf-right">
            <button type="button" class="tv-mob-custom-tf-btn" id="mobileCustomTfCancelBtn">Cancel</button>
            <button type="button" class="tv-mob-custom-tf-btn primary" id="mobileCustomTfAddBtn">Add</button>
          </div>
        </div>
      </section>

      <div class="tv-mob-sheet-backdrop" id="mobileMoreBackdrop" hidden></div>
      <section class="tv-mob-sheet tv-mob-sheet-more" id="mobileMoreSheet" role="dialog" aria-modal="true" aria-label="Analysis hub" hidden>
        <div class="tv-mob-handle-wrap" id="mobileMoreHandle"><div class="tv-mob-handle" aria-hidden="true"></div></div>
        <div class="tv-mob-sheet-head">
          <h2 class="tv-mob-sheet-title" data-i18n="hub.title">Analysis hub</h2>
          <button type="button" class="tv-mob-close-btn" id="mobileMoreCloseBtn" aria-label="Close analysis hub">${CLOSE_SVG}</button>
        </div>
        <div class="tv-mob-more-body">
          <div class="tv-mob-hub-grid">
            <button type="button" class="tv-mob-hub-card" id="hubChartSettingsBtn">
              ${GEAR_SVG}
              <span data-i18n="hub.chart_settings">Chart settings</span>
            </button>
            <button type="button" class="tv-mob-hub-card" id="hubResetViewBtn">
              <svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>
              <span data-i18n="hub.reset_view">Reset view</span>
            </button>
            <button type="button" class="tv-mob-hub-card" id="hubRefreshBtn">
              <svg viewBox="0 0 24 24"><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5"/></svg>
              <span data-i18n="hub.refresh">Refresh</span>
            </button>
          </div>
          <div class="tv-mob-tf-subh" style="margin:2px 0 0" data-i18n="hub.tools">Tools</div>
          <div class="tv-mob-hub-grid tv-mob-hub-grid-2">
            <button type="button" class="tv-mob-hub-card filled" id="hubIndicatorsBtn">
              <svg viewBox="0 0 24 24"><path d="M3 16l4.5-5 3.5 3.5L16.5 8 21 12"/><path d="M3 20l4.5-3.5 3.5 2.5L16.5 14 21 17" opacity="0.65"/></svg>
              <span data-i18n="hub.indicators">Indicators</span>
            </button>
            <button type="button" class="tv-mob-hub-card filled" id="hubPineStudioBtn">
              <svg viewBox="0 0 24 24"><path d="M8 9l-4 3 4 3M16 9l4 3-4 3M13 6l-2 12"/></svg>
              <span>ClassiQa Script</span>
            </button>
            <button type="button" class="tv-mob-hub-card filled" id="hubScannerBtn">
              <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/><path d="M8 11h6M11 8v6"/></svg>
              <span data-i18n="scanner.title">Scanner</span>
            </button>
            <button type="button" class="tv-mob-hub-card filled" id="hubThemeBtn">
              <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
              <span id="hubThemeLabel">Day / Night</span>
            </button>
            <button type="button" class="tv-mob-hub-card filled" id="hubLegendBtn">
              <svg viewBox="0 0 24 24"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg>
              <span id="hubLegendLabel">Hide legend</span>
            </button>
          </div>
        </div>
      </section>

      <div class="tv-mob-sheet-backdrop" id="mobileChartSettingsBackdrop" hidden></div>
      <section class="tv-mob-sheet tv-mob-sheet-full" id="mobileChartSettingsModal" role="dialog" aria-modal="true" aria-labelledby="mobileChartSetTitle" hidden>
        <div class="tv-mob-sheet-head">
          <div style="display:flex;align-items:center;gap:8px;min-width:0">
            <button type="button" class="tv-mob-back-title-btn" id="mobileChartSetBackBtn" aria-label="Back to settings" hidden>${BACK_CHEV_SVG}</button>
            <h2 class="tv-mob-sheet-title" id="mobileChartSetTitle">Settings</h2>
          </div>
          <button type="button" class="tv-mob-close-btn" id="mobileChartSetCloseBtn" aria-label="Close chart settings">${CLOSE_SVG}</button>
        </div>
        <div class="tv-mob-set-body" id="mobileChartSetBody"></div>
        <div class="mobile-settings-footer">
          <button type="button" class="mobile-settings-more-btn" id="mobileChartSetResetBtn" title="Reset chart settings">Reset</button>
          <div class="mobile-settings-footer-actions">
            <button type="button" class="mobile-settings-cancel-btn" id="mobileChartSetCancelBtn">Cancel</button>
            <button type="button" class="mobile-settings-ok-btn" id="mobileChartSetOkBtn">Ok</button>
          </div>
        </div>
      </section>
    `);

    /* ---------------- 1. Indicators Search & Selection Bottom Sheet ---------------- */
    const indBackdrop = document.getElementById('mobileIndicatorsBackdrop');
    const indSheet = document.getElementById('mobileIndicatorsSheet');
    const indHandle = document.getElementById('mobileIndicatorsHandle');
    const indSearch = document.getElementById('mobileIndSearchInput');
    const indSearchClear = document.getElementById('mobileIndSearchClear');
    const indListEl = document.getElementById('mobileIndList');
    const indStudioBar = document.getElementById('mobileIndStudioBar');
    const indSubcatTabs = document.getElementById('mobileIndSubcatTabs');
    const indCtrl = createSheetController(indBackdrop, indSheet, indHandle);

    let activeIndCat = 'technicals';
    let activeIndSubcat = 'all';
    let cachedPineScripts = [];

    async function loadPineScriptsCache() {
      const Storage = window.ClassiQaScript && window.ClassiQaScript.Storage;
      if (typeof Storage !== 'function') return [];
      try {
        const storage = new Storage();
        cachedPineScripts = storage.getAll();
      } catch (e) {
        cachedPineScripts = [];
      }
      return cachedPineScripts;
    }

    function countBuiltinInstances(id) {
      if (id === 'wavyTunnelElite') {
        const cfg = window.wavyTunnelEliteController?.getConfig?.() || window.wavyTunnelEliteConfig;
        return (cfg && cfg.enabled) ? 1 : 0;
      }
      if (window.builtinIndicatorManager && typeof window.builtinIndicatorManager.countByType === 'function') {
        return window.builtinIndicatorManager.countByType(id);
      }
      return (window.indicatorConfig && window.indicatorConfig[id] && window.indicatorConfig[id].enabled) ? 1 : 0;
    }

    function addBuiltinIndicatorFromSheet(id) {
      if (id === 'wavyTunnelElite' && window.wavyTunnelEliteController) {
        const cfg = window.wavyTunnelEliteController.getConfig?.() || {};
        if (cfg.enabled) {
          window.wavyTunnelEliteController.setConfig({ enabled: false });
          showMobileToast('Removed Wavy Tunnel Elite');
          return null;
        }
        const added = window.wavyTunnelEliteController.enable();
        showMobileToast('Added Wavy Tunnel Elite');
        return added;
      }
      if (window.builtinIndicatorManager && typeof window.builtinIndicatorManager.addInstance === 'function') {
        const added = window.builtinIndicatorManager.addInstance(id);
        if (added) {
          const lbl = window.ClassiQaBuiltinIndicators?.formatInstanceLabel?.(added.type, added.config) || added.type.toUpperCase();
          const cnt = window.builtinIndicatorManager.countByType(id);
          showMobileToast(`Added ${lbl}` + (cnt > 1 ? ` (${cnt})` : ''));
        }
        return added;
      }
      const cfg = window.indicatorConfig;
      if (!cfg || !cfg[id]) return null;
      cfg[id].enabled = true;
      if (typeof window.applySeriesStyles === 'function') window.applySeriesStyles();
      if (typeof window.recalc === 'function') window.recalc();
      window.cqMobile?.syncMobileLegend?.();
      return null;
    }

    async function addPineScriptFromSheet(script) {
      const mgr = window.classiqaScriptManager;
      if (!mgr || !script) return;
      indCtrl.close();
      const res = mgr.applyScript(script.code || script.content, {}, { scriptId: script.id, titleOverride: script.name });
      window.cqMobile?.syncMobileLegend?.();
      if (res && res.success) {
        showMobileToast(`Added "${res.title}"`);
      } else {
        showMobileToast('Failed to add script indicator');
      }
    }

    function renderIndicatorsSheetList() {
      if (!indListEl) return;
      const q = (indSearch?.value || '').trim().toLowerCase();
      if (indSearchClear) indSearchClear.hidden = !q;
      if (indStudioBar) indStudioBar.hidden = activeIndCat !== 'scripts';
      if (indSubcatTabs) indSubcatTabs.hidden = (activeIndCat !== 'technicals' || !!q);

      const builtins = BUILTIN_INDICATORS.map(b => {
        const count = countBuiltinInstances(b.id);
        return {
          kind: 'builtin',
          id: b.id,
          favKey: 'b:' + b.id,
          name: b.name,
          short: b.short || b.name,
          sub: b.sub,
          category: b.category || 'trend',
          categories: Array.isArray(b.categories) ? b.categories : [b.category || 'trend'],
          keywords: Array.isArray(b.keywords) ? b.keywords : [],
          count,
          active: count > 0
        };
      });

      const activePine = (window.classiqaScriptManager && typeof window.classiqaScriptManager.getAllActive === 'function')
        ? window.classiqaScriptManager.getAllActive()
        : [];

      const scripts = (cachedPineScripts || []).map(s => {
        const sName = String(s.name || '').toLowerCase();
        const count = activePine.filter(p => p.scriptId === s.id || String(p.title || '').toLowerCase() === sName).length;
        return {
          kind: 'script',
          id: s.id,
          favKey: 's:' + s.id,
          name: s.name || 'ClassiQa Script',
          sub: s.badge || 'ClassiQa Script',
          scriptObj: s,
          count,
          active: count > 0
        };
      });

      let items = [];
      if (q) {
        items = [...builtins, ...scripts].filter(x => {
          if (x.kind === 'builtin' && window.ClassiQaBuiltinIndicators?.matchesCatalogQuery) {
            return window.ClassiQaBuiltinIndicators.matchesCatalogQuery(x, q);
          }
          return x.name.toLowerCase().includes(q) || x.sub.toLowerCase().includes(q);
        });
      } else if (activeIndCat === 'favorites') {
        items = [...builtins, ...scripts].filter(x => favIndicators.has(x.favKey) || favIndicators.has(x.id));
      } else if (activeIndCat === 'scripts') {
        items = scripts;
      } else if (activeIndSubcat !== 'all') {
        items = builtins.filter(x => x.categories.includes(activeIndSubcat));
      } else {
        items = builtins;
      }

      if (!items.length) {
        indListEl.innerHTML = `<div class="mobile-drawings-empty">${q ? 'No matching indicators found.' : (activeIndCat === 'scripts' ? 'No saved Pine scripts yet. Tap + New Script above.' : 'No favorite indicators yet. Tap ☆ to save one.')}</div>`;
        return;
      }

      const renderRowHtml = item => {
        const isFav = favIndicators.has(item.favKey) || favIndicators.has(item.id);
        return `
          <div class="tv-mob-ind-row" data-ind-kind="${item.kind}" data-ind-id="${escapeHtml(item.id)}" data-fav-key="${escapeHtml(item.favKey)}" role="button" tabindex="0">
            <button type="button" class="tv-mob-ind-star${isFav ? ' is-fav' : ''}" data-ind-star="${escapeHtml(item.favKey)}" aria-label="${isFav ? 'Remove from favorites' : 'Add to favorites'}">${isFav ? '★' : '☆'}</button>
            <div class="tv-mob-ind-main">
              <div class="tv-mob-ind-title">${escapeHtml(item.name)}</div>
              <div class="tv-mob-ind-sub">${escapeHtml(item.sub)}</div>
            </div>
            ${item.count > 0 ? `<span class="tv-mob-ind-badge" data-count="${item.count}">✓ ${item.count}</span>` : ''}
            ${item.kind === 'builtin' ? `<button type="button" class="tv-mob-ind-gear" data-ind-gear="${escapeHtml(item.id)}" aria-label="Configure ${escapeHtml(item.name)}">${GEAR_SVG}</button>` : ''}
          </div>
        `;
      };

      if (!q && activeIndCat === 'technicals' && activeIndSubcat === 'all') {
        const catClassiqaLabel = (window.cqI18n && typeof window.cqI18n.t === 'function')
          ? window.cqI18n.t('indicators.cat_classiqa', 'ClassiQa Indicators')
          : 'ClassiQa Indicators';
        const groups = [
          { id: 'classiqa', label: catClassiqaLabel },
          { id: 'trend', label: 'Trend / Overlays' },
          { id: 'momentum', label: 'Momentum / Oscillators' },
          { id: 'volume', label: 'Volume' }
        ];
        indListEl.innerHTML = groups.map(g => {
          const groupItems = items.filter(it => it.category === g.id);
          if (!groupItems.length) return '';
          return `<div class="tv-mob-ind-sec-label">${escapeHtml(g.label)}</div>` + groupItems.map(renderRowHtml).join('');
        }).join('');
      } else {
        indListEl.innerHTML = items.map(renderRowHtml).join('');
      }
    }

    async function openIndicatorsSheet() {
      indCtrl.open();
      renderIndicatorsSheetList();
      await loadPineScriptsCache();
      if (indCtrl.isOpen()) renderIndicatorsSheetList();
    }

    document.getElementById('mobileIndicatorsCloseBtn')?.addEventListener('click', indCtrl.close);
    indSearch?.addEventListener('input', renderIndicatorsSheetList);
    indSearchClear?.addEventListener('click', () => {
      if (indSearch) indSearch.value = '';
      renderIndicatorsSheetList();
      indSearch?.focus();
    });
    document.querySelectorAll('.tv-mob-pill-tab[data-ind-cat]').forEach(tab => {
      tab.addEventListener('click', () => {
        activeIndCat = tab.dataset.indCat || 'technicals';
        document.querySelectorAll('.tv-mob-pill-tab[data-ind-cat]').forEach(t => {
          const on = t === tab;
          t.classList.toggle('active', on);
          t.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        renderIndicatorsSheetList();
      });
    });
    document.querySelectorAll('.tv-mob-subcat-tab[data-ind-subcat]').forEach(tab => {
      tab.addEventListener('click', () => {
        activeIndSubcat = tab.dataset.indSubcat || 'all';
        document.querySelectorAll('.tv-mob-subcat-tab[data-ind-subcat]').forEach(t => {
          const on = t === tab;
          t.classList.toggle('active', on);
          t.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        renderIndicatorsSheetList();
      });
    });
    indListEl?.addEventListener('click', e => {
      const star = e.target.closest('[data-ind-star]');
      if (star) {
        e.stopPropagation();
        const k = star.getAttribute('data-ind-star');
        const bare = k.replace(/^[bs]:/, '');
        if (favIndicators.has(k) || favIndicators.has(bare)) {
          favIndicators.delete(k);
          favIndicators.delete(bare);
        } else {
          favIndicators.add(k);
        }
        saveFavInds();
        renderIndicatorsSheetList();
        return;
      }
      const gear = e.target.closest('[data-ind-gear]');
      if (gear) {
        e.stopPropagation();
        const type = gear.getAttribute('data-ind-gear');
        if (type === 'wavyTunnelElite') {
          indCtrl.close();
          if (window.wavyTunnelEliteController && typeof window.wavyTunnelEliteController.openSettingsModal === 'function') {
            window.wavyTunnelEliteController.openSettingsModal();
          }
          return;
        }
        let targetId = type;
        if (window.builtinIndicatorManager) {
          const matches = window.builtinIndicatorManager.getByType(type);
          let inst = matches.length ? matches[matches.length - 1] : null;
          if (!inst || (inst.id === inst.type && !inst.config.enabled)) {
            inst = window.builtinIndicatorManager.addInstance(type);
          }
          if (inst) targetId = inst.id;
        }
        indCtrl.close();
        openIndicatorSettings({ kind: 'builtin', id: targetId });
        return;
      }
      const row = e.target.closest('.tv-mob-ind-row');
      if (!row) return;
      const kind = row.getAttribute('data-ind-kind');
      const id = row.getAttribute('data-ind-id');
      if (kind === 'builtin') {
        addBuiltinIndicatorFromSheet(id);
        renderIndicatorsSheetList();
      } else if (kind === 'script') {
        const s = cachedPineScripts.find(x => String(x.id) === String(id));
        if (s) addPineScriptFromSheet(s);
      }
    });
    document.getElementById('mobileIndOpenStudioBtn')?.addEventListener('click', () => {
      indCtrl.close();
      if (typeof window.openClassiqaScript === 'function') window.openClassiqaScript('code');
      else document.getElementById('btnToggleClassiqaScriptBottom')?.click();
    });
    document.getElementById('mobileIndNewScriptBtn')?.addEventListener('click', () => {
      indCtrl.close();
      if (typeof window.openClassiqaScript === 'function') window.openClassiqaScript('code');
      window.classiqaScriptPanel?.newScript?.();
    });

    /* ---------------- 2. Indicator Settings Full Sheet (Inputs | Style | Visibility) ---------------- */
    const indSetBackdrop = document.getElementById('mobileIndSettingsBackdrop');
    const indSetModal = document.getElementById('mobileIndSettingsModal');
    const indSetTitle = document.getElementById('mobileIndSetTitle');
    const indSetPaneInputs = document.getElementById('mobIndPaneInputs');
    const indSetPaneStyle = document.getElementById('mobIndPaneStyle');
    const indSetPaneVis = document.getElementById('mobIndPaneVisibility');
    const indMoreBackdrop = document.getElementById('mobileIndMoreBackdrop');
    const indMoreSheet = document.getElementById('mobileIndMoreSheet');
    const indMoreCtrl = createSheetController(indMoreBackdrop, indMoreSheet, document.getElementById('mobileIndMoreHandle'));

    let currentIndTarget = null; // { kind: 'builtin'|'pine', id: string }
    let currentIndSnapshot = null;

    function switchIndSetTab(tab) {
      window.ClassiQaIndicatorSettingsUI?.closePopovers?.();
      ['inputs', 'style', 'visibility'].forEach(t => {
        const cap = t.charAt(0).toUpperCase() + t.slice(1);
        const btn = document.getElementById('mobIndTabBtn' + cap);
        const pane = document.getElementById('mobIndPane' + cap);
        const on = t === tab;
        if (btn) {
          btn.classList.toggle('active', on);
          btn.setAttribute('aria-selected', on ? 'true' : 'false');
        }
        if (pane) pane.hidden = !on;
      });
    }

    document.querySelectorAll('.tv-mob-set-tab[data-ind-tab]').forEach(btn => {
      btn.addEventListener('click', () => switchIndSetTab(btn.dataset.indTab));
    });

    function createNumRow(label, val, min, max, step, onChange) {
      const row = document.createElement('div');
      row.className = 'mob-set-row';
      row.innerHTML = `<span class="mob-set-label">${escapeHtml(label)}</span><input type="number" class="tv-mob-set-input" value="${escapeHtml(val)}" ${min != null ? `min="${min}"` : ''} ${max != null ? `max="${max}"` : ''} step="${step || 1}" />`;
      const inp = row.querySelector('input');
      inp.addEventListener('input', () => {
        const v = step && step < 1 ? parseFloat(inp.value) : parseInt(inp.value, 10);
        if (!isNaN(v) && (min == null || v >= min) && (max == null || v <= max)) {
          inp.classList.remove('invalid');
          onChange(v);
        } else {
          inp.classList.add('invalid');
        }
      });
      return row;
    }

    function createSelectRow(label, options, val, onChange) {
      const row = document.createElement('div');
      row.className = 'mob-set-row';
      const opts = options.map(o => `<option value="${escapeHtml(o.value ?? o)}"${String(o.value ?? o) === String(val) ? ' selected' : ''}>${escapeHtml(o.label ?? o)}</option>`).join('');
      row.innerHTML = `<span class="mob-set-label">${escapeHtml(label)}</span><select class="mob-set-select">${opts}</select>`;
      row.querySelector('select').addEventListener('change', e => onChange(e.target.value));
      return row;
    }

    function createCheckRow(label, checked, onChange) {
      const lbl = document.createElement('label');
      lbl.className = 'mob-set-check-row';
      lbl.innerHTML = `<input type="checkbox" ${checked ? 'checked' : ''} /><span>${escapeHtml(label)}</span>`;
      lbl.querySelector('input').addEventListener('change', e => onChange(e.target.checked));
      return lbl;
    }

    function toHexColor(color, fallback = '#2962ff') {
      if (typeof color !== 'string') return fallback;
      const s = color.trim();
      if (/^#[0-9a-f]{6}$/i.test(s)) return s.toLowerCase();
      let m = /^#([0-9a-f]{3})$/i.exec(s);
      if (m) return ('#' + m[1][0] + m[1][0] + m[1][1] + m[1][1] + m[1][2] + m[1][2]).toLowerCase();
      m = /^#([0-9a-f]{6})[0-9a-f]{2}$/i.exec(s);
      if (m) return ('#' + m[1]).toLowerCase();
      m = /^rgba?\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)/i.exec(s);
      if (m) {
        const h = n => Math.max(0, Math.min(255, Math.round(Number(n)))).toString(16).padStart(2, '0');
        return `#${h(m[1])}${h(m[2])}${h(m[3])}`;
      }
      const resolved = window.ClassiQaScript?.TA?.resolveColor?.(s, null);
      if (resolved && resolved !== s) return toHexColor(resolved, fallback);
      return fallback;
    }

    function createColorWidthRow(label, color, width, onColor, onWidth) {
      const row = document.createElement('div');
      row.className = 'mob-set-row';
      const hex = toHexColor(color, '#2962ff');
      row.innerHTML = `
        <span class="mob-set-label">${escapeHtml(label)}</span>
        <div class="mob-set-line-pill">
          <label class="mob-swatch-box"><input type="color" value="${escapeHtml(hex)}" /><span class="mob-swatch-fill" style="background:${escapeHtml(hex)}"></span></label>
          ${onWidth ? `<select class="mob-inline-select">${[1, 2, 3, 4].map(w => `<option value="${w}"${Number(width) === w ? ' selected' : ''}>${w} px</option>`).join('')}</select>` : ''}
        </div>`;
      const cinp = row.querySelector('input[type="color"]');
      const fill = row.querySelector('.mob-swatch-fill');
      const handleColor = e => {
        const nextHex = toHexColor(e.target.value, hex);
        fill.style.background = nextHex;
        onColor(nextHex);
      };
      cinp.addEventListener('input', handleColor);
      cinp.addEventListener('change', handleColor);
      if (onWidth) {
        row.querySelector('select').addEventListener('change', e => onWidth(parseInt(e.target.value, 10) || 1));
      }
      return row;
    }

    function renderVisibilityTab(container, visObj, onUpdate) {
      container.innerHTML = '';
      VIS_GROUPS.forEach(g => {
        const b = visObj[g.key] || (g.hasRange ? { enabled: true, min: g.lo, max: g.hi } : { enabled: true });
        if (!g.hasRange) {
          const chkRow = createCheckRow(g.label, b.enabled !== false, checked => {
            visObj[g.key] = { enabled: checked };
            onUpdate();
          });
          container.appendChild(chkRow);
          return;
        }
        const row = document.createElement('div');
        row.className = 'mob-vis-row';
        const enabled = b.enabled !== false;
        row.innerHTML = `
          <label class="mob-set-check-row"><input type="checkbox" ${enabled ? 'checked' : ''} /><span>${g.label}</span></label>
          <div class="mob-vis-ranges">
            <input type="number" class="mob-vis-input" value="${b.min ?? g.lo}" min="${g.lo}" max="${g.hi}" ${enabled ? '' : 'disabled'} aria-label="${g.label} min" />
            <span class="mob-vis-dash">–</span>
            <input type="number" class="mob-vis-input" value="${b.max ?? g.hi}" min="${g.lo}" max="${g.hi}" ${enabled ? '' : 'disabled'} aria-label="${g.label} max" />
          </div>`;
        const chk = row.querySelector('input[type="checkbox"]');
        const [minEl, maxEl] = row.querySelectorAll('.mob-vis-input');
        const sync = () => {
          const on = chk.checked;
          minEl.disabled = !on;
          maxEl.disabled = !on;
          const lo = Math.max(g.lo, Math.min(g.hi, parseInt(minEl.value, 10) || g.lo));
          const hi = Math.max(lo, Math.min(g.hi, parseInt(maxEl.value, 10) || g.hi));
          visObj[g.key] = { enabled: on, min: lo, max: hi };
          onUpdate();
        };
        chk.addEventListener('change', sync);
        minEl.addEventListener('input', sync);
        maxEl.addEventListener('input', sync);
        container.appendChild(row);
      });
    }

    function applyBuiltinIntervalVisibility() {
      const list = window.builtinIndicatorManager && typeof window.builtinIndicatorManager.getAll === 'function'
        ? window.builtinIndicatorManager.getAll().map(inst => inst.config)
        : (window.indicatorConfig ? Object.values(window.indicatorConfig) : []);
      let changed = false;
      list.forEach(c => {
        if (c && c.visibility) {
          const allowed = isIntervalVisibleForRules(c.visibility, window.interval);
          if (!allowed && c.enabled) {
            c._hiddenByInterval = true;
            c.enabled = false;
            changed = true;
          } else if (allowed && c._hiddenByInterval) {
            c._hiddenByInterval = false;
            c.enabled = true;
            changed = true;
          }
        }
      });
      if (changed) {
        window.applySeriesStyles?.();
        window.recalc?.();
      }
    }

    function renderBuiltinIndicatorSettings(instId) {
      const mgr = window.builtinIndicatorManager;
      const inst = mgr ? mgr.resolve(instId) : null;
      const type = inst ? inst.type : instId;
      const c = inst ? inst.config : window.indicatorConfig?.[instId];
      if (!c) return;
      if (!c.visibility) c.visibility = defaultVisibility();
      const meta = BUILTIN_INDICATORS.find(x => x.id === type);
      const bi = window.ClassiQaBuiltinIndicators;
      const formatTitle = () => (inst && inst.id !== inst.type && bi?.formatInstanceLabel)
        ? bi.formatInstanceLabel(type, c)
        : (meta ? meta.short : type.toUpperCase());
      if (indSetTitle) indSetTitle.textContent = formatTitle();

      const applyLive = () => {
        if (indSetTitle) indSetTitle.textContent = formatTitle();
        window.applySeriesStyles?.();
        window.recalc?.();
      };

      indSetPaneInputs.innerHTML = '';
      indSetPaneStyle.innerHTML = '';

      const ui = window.ClassiQaIndicatorSettingsUI;
      const usesSharedTvUi = Boolean(
        ui && meta && (
          meta.hasOutputInputSections ||
          (Array.isArray(meta.styleSchema) && meta.styleSchema.some(st => st.type === 'tvPlot' || st.type === 'tvFill'))
        )
      );

      if (usesSharedTvUi) {
        const rerenderStyle = () => {
          ui.renderStyleTab(indSetPaneStyle, meta, c, { onChange: applyLive });
        };
        ui.renderInputsTab(indSetPaneInputs, meta, c, {
          onChange: applyLive,
          onRerenderStyle: rerenderStyle
        });
        rerenderStyle();
      } else {
        const secIn = document.createElement('div');
        secIn.className = 'mob-set-section-label';
        secIn.textContent = (meta ? meta.short : type) + ' SETTINGS';
        indSetPaneInputs.appendChild(secIn);

        if (type === 'wavyTunnel') {
          indSetPaneInputs.appendChild(createNumRow('Wave Period (H/C/L)', c.wavePeriod, 2, 200, 1, v => { c.wavePeriod = v; applyLive(); }));
          indSetPaneInputs.appendChild(createNumRow('Tunnel Fast EMA', c.tunnelFastPeriod, 5, 500, 1, v => { c.tunnelFastPeriod = v; applyLive(); }));
          indSetPaneInputs.appendChild(createNumRow('Tunnel Slow EMA', c.tunnelSlowPeriod, 5, 500, 1, v => { c.tunnelSlowPeriod = v; applyLive(); }));
          indSetPaneStyle.appendChild(createCheckRow('Show Wavy Tunnel', !!c.enabled, v => { c.enabled = v; applyLive(); }));
          indSetPaneStyle.appendChild(createColorWidthRow('Wave Close', c.waveCloseColor, c.waveCloseWidth, v => { c.waveCloseColor = v; applyLive(); }, w => { c.waveCloseWidth = w; applyLive(); }));
          indSetPaneStyle.appendChild(createColorWidthRow('Wave High/Low Band', c.waveBandColor, c.waveBandWidth, v => { c.waveBandColor = v; applyLive(); }, w => { c.waveBandWidth = w; applyLive(); }));
          indSetPaneStyle.appendChild(createColorWidthRow('Tunnel Fast EMA', c.tunnelFastColor, c.tunnelFastWidth, v => { c.tunnelFastColor = v; applyLive(); }, w => { c.tunnelFastWidth = w; applyLive(); }));
          indSetPaneStyle.appendChild(createColorWidthRow('Tunnel Slow EMA', c.tunnelSlowColor, c.tunnelSlowWidth, v => { c.tunnelSlowColor = v; applyLive(); }, w => { c.tunnelSlowWidth = w; applyLive(); }));
        } else if (type === 'ewo') {
          indSetPaneInputs.appendChild(createNumRow('Fast SMA Period', c.fastPeriod, 1, 100, 1, v => { c.fastPeriod = v; applyLive(); }));
          indSetPaneInputs.appendChild(createNumRow('Slow SMA Period', c.slowPeriod, 2, 300, 1, v => { c.slowPeriod = v; applyLive(); }));
          indSetPaneInputs.appendChild(createSelectRow('Source', ['hl2', 'close', 'hlc3', 'ohlc4'], c.source || 'hl2', v => { c.source = v; applyLive(); }));
          indSetPaneStyle.appendChild(createCheckRow('Show EWO', !!c.enabled, v => { c.enabled = v; applyLive(); }));
          indSetPaneStyle.appendChild(createColorWidthRow('Bullish Bar', c.upColor, null, v => { c.upColor = v; applyLive(); }));
          indSetPaneStyle.appendChild(createColorWidthRow('Bearish Bar', c.downColor, null, v => { c.downColor = v; applyLive(); }));
        } else if (type === 'rsi') {
          indSetPaneInputs.appendChild(createNumRow('RSI Length', c.period, 2, 100, 1, v => { c.period = v; applyLive(); }));
          indSetPaneInputs.appendChild(createSelectRow('Source', ['Close'], 'Close', () => {}));
          indSetPaneStyle.appendChild(createCheckRow('RSI', !!c.enabled, v => { c.enabled = v; applyLive(); }));
          indSetPaneStyle.appendChild(createColorWidthRow('RSI Line', c.lineColor, c.lineWidth, v => { c.lineColor = v; applyLive(); }, w => { c.lineWidth = w; applyLive(); }));
          indSetPaneStyle.appendChild(createNumRow('RSI Upper Band', c.upperBound, 50, 95, 1, v => { c.upperBound = v; applyLive(); }));
          indSetPaneStyle.appendChild(createNumRow('RSI Lower Band', c.lowerBound, 5, 50, 1, v => { c.lowerBound = v; applyLive(); }));
          indSetPaneStyle.appendChild(createColorWidthRow('Band Lines', c.boundColor, null, v => { c.boundColor = v; applyLive(); }));
        } else if (type === 'macd') {
          indSetPaneInputs.appendChild(createNumRow('Fast Length', c.fastPeriod, 1, 100, 1, v => { c.fastPeriod = v; applyLive(); }));
          indSetPaneInputs.appendChild(createNumRow('Slow Length', c.slowPeriod, 2, 200, 1, v => { c.slowPeriod = v; applyLive(); }));
          indSetPaneInputs.appendChild(createNumRow('Signal Smoothing', c.signalPeriod, 1, 100, 1, v => { c.signalPeriod = v; applyLive(); }));
          indSetPaneStyle.appendChild(createCheckRow('Show MACD', !!c.enabled, v => { c.enabled = v; applyLive(); }));
          indSetPaneStyle.appendChild(createColorWidthRow('MACD', c.macdColor, c.macdWidth, v => { c.macdColor = v; applyLive(); }, w => { c.macdWidth = w; applyLive(); }));
          indSetPaneStyle.appendChild(createColorWidthRow('Signal', c.signalColor, c.signalWidth, v => { c.signalColor = v; applyLive(); }, w => { c.signalWidth = w; applyLive(); }));
          indSetPaneStyle.appendChild(createColorWidthRow('Histogram Grow', c.histUpColor, null, v => { c.histUpColor = v; applyLive(); }));
          indSetPaneStyle.appendChild(createColorWidthRow('Histogram Fall', c.histDownColor, null, v => { c.histDownColor = v; applyLive(); }));
        } else if (type === 'volume') {
          indSetPaneInputs.appendChild(createNumRow('Volume MA Length', c.maPeriod, 2, 200, 1, v => { c.maPeriod = v; applyLive(); }));
          indSetPaneStyle.appendChild(createCheckRow('Show Volume', !!c.enabled, v => { c.enabled = v; applyLive(); }));
          indSetPaneStyle.appendChild(createColorWidthRow('Volume MA', c.maColor, null, v => { c.maColor = v; applyLive(); }));
        } else if (meta && (meta.inputsSchema || meta.styleSchema)) {
          const inputsSchema = Array.isArray(meta.inputsSchema) ? meta.inputsSchema : [];
          if (inputsSchema.length) {
            inputsSchema.forEach(inp => {
              if (inp.type === 'select') {
                indSetPaneInputs.appendChild(createSelectRow(inp.label, inp.options || [], c[inp.key], v => {
                  c[inp.key] = v;
                  applyLive();
                }));
              } else {
                indSetPaneInputs.appendChild(createNumRow(inp.label, c[inp.key], inp.min, inp.max, inp.step || (inp.type === 'float' ? 0.1 : 1), v => {
                  c[inp.key] = v;
                  applyLive();
                }));
              }
            });
          } else {
            const note = document.createElement('div');
            note.style.cssText = 'color:#787b86;font-size:14px;padding:6px 0';
            note.textContent = 'This indicator has no configurable inputs.';
            indSetPaneInputs.appendChild(note);
          }

          indSetPaneStyle.appendChild(createCheckRow('Show ' + (meta.short || type.toUpperCase()), !!c.enabled, v => {
            c.enabled = v;
            applyLive();
          }));
          (meta.styleSchema || []).forEach(st => {
            if (st.type === 'colorWidth') {
              indSetPaneStyle.appendChild(createColorWidthRow(
                st.label,
                c[st.key],
                c[st.widthKey],
                v => { c[st.key] = v; applyLive(); },
                w => { c[st.widthKey] = w; applyLive(); }
              ));
            } else if (st.type === 'color') {
              indSetPaneStyle.appendChild(createColorWidthRow(
                st.label,
                c[st.key],
                null,
                v => { c[st.key] = v; applyLive(); }
              ));
            } else if (st.type === 'checkbox') {
              indSetPaneStyle.appendChild(createCheckRow(
                st.label,
                c[st.key] !== false,
                v => { c[st.key] = v; applyLive(); }
              ));
            } else if (st.type === 'num') {
              indSetPaneStyle.appendChild(createNumRow(
                st.label,
                c[st.key],
                st.min,
                st.max,
                st.step || 1,
                v => { c[st.key] = v; applyLive(); }
              ));
            }
          });
        }
      }

      renderVisibilityTab(indSetPaneVis, c.visibility, applyBuiltinIntervalVisibility);
    }

    function renderPineIndicatorSettings(instance) {
      if (!instance) return;
      if (!instance.visibility) instance.visibility = defaultVisibility();
      if (indSetTitle) indSetTitle.textContent = instance.title || 'Indicator';
      indSetPaneInputs.innerHTML = '';
      indSetPaneStyle.innerHTML = '';

      if (instance.inputDefs && instance.inputDefs.length) {
        const groups = new Map();
        instance.inputDefs.forEach(inp => {
          const grp = inp.group || 'General Settings';
          if (!groups.has(grp)) groups.set(grp, []);
          groups.get(grp).push(inp);
        });
        groups.forEach((inps, grpName) => {
          const sec = document.createElement('div');
          sec.className = 'mob-set-section-label';
          sec.textContent = grpName;
          indSetPaneInputs.appendChild(sec);
          inps.forEach(inp => {
            const cur = (instance.inputs && instance.inputs[inp.varName] !== undefined) ? instance.inputs[inp.varName] : inp.defval;
            const label = inp.title || inp.varName;
            if (inp.options && Array.isArray(inp.options) && inp.options.length) {
              indSetPaneInputs.appendChild(createSelectRow(label, inp.options, cur, v => {
                instance.inputs[inp.varName] = v;
              }));
            } else if (inp.type === 'bool') {
              indSetPaneInputs.appendChild(createCheckRow(label, !!cur, v => {
                instance.inputs[inp.varName] = v;
              }));
            } else if (inp.type === 'color') {
              indSetPaneInputs.appendChild(createColorWidthRow(label, cur, null, v => {
                instance.inputs[inp.varName] = v;
              }));
            } else if (inp.type === 'int' || inp.type === 'float') {
              indSetPaneInputs.appendChild(createNumRow(label, cur, inp.minval, inp.maxval, inp.step || (inp.type === 'float' ? 0.1 : 1), v => {
                instance.inputs[inp.varName] = v;
              }));
            } else {
              const row = document.createElement('div');
              row.className = 'mob-set-row';
              row.innerHTML = `<span class="mob-set-label">${escapeHtml(label)}</span><input type="text" class="tv-mob-set-input" value="${escapeHtml(cur ?? '')}" />`;
              row.querySelector('input').addEventListener('input', e => { instance.inputs[inp.varName] = e.target.value; });
              indSetPaneInputs.appendChild(row);
            }
          });
        });
      } else {
        indSetPaneInputs.innerHTML = '<div style="color:#787b86;font-size:14px">This indicator has no configurable inputs.</div>';
      }

      indSetPaneStyle.appendChild(createCheckRow('Show Indicator', instance.enabled !== false, checked => {
        const mgr = window.classiqaScriptManager;
        if (mgr && Boolean(instance.enabled) !== checked) mgr.toggleInstance(instance.id);
      }));
      if (Array.isArray(instance.seriesList)) {
        instance.seriesList.forEach((sObj, idx) => {
          const plotId = sObj.id || ('plot_' + idx);
          const title = sObj.title || ('Plot ' + (idx + 1));
          const ov = (instance.plotStyles && instance.plotStyles[plotId]) || {};
          const col = ov.color || sObj.baseColor || '#12D6E8';
          const lw = ov.linewidth || (sObj.def && sObj.def.linewidth) || 2;
          const isHist = sObj.style === 'histogram';
          const row = createColorWidthRow(
            title,
            col,
            isHist ? null : lw,
            newCol => {
              const mgr = window.classiqaScriptManager;
              if (mgr && typeof mgr.setPlotStyle === 'function') {
                mgr.setPlotStyle(instance.id, plotId, { color: newCol });
              } else {
                sObj.baseColor = newCol;
                try { sObj.series?.applyOptions({ color: newCol }); } catch (e) {}
              }
            },
            isHist ? null : (newW => {
              const mgr = window.classiqaScriptManager;
              if (mgr && typeof mgr.setPlotStyle === 'function') {
                mgr.setPlotStyle(instance.id, plotId, { linewidth: newW });
              } else {
                if (sObj.def) sObj.def.linewidth = newW;
                try { sObj.series?.applyOptions({ lineWidth: newW }); } catch (e) {}
              }
            })
          );
          row.setAttribute('data-plot-id', plotId);
          indSetPaneStyle.appendChild(row);
        });
      }

      renderVisibilityTab(indSetPaneVis, instance.visibility, () => {
        const allowed = isIntervalVisibleForRules(instance.visibility, window.interval);
        const mgr = window.classiqaScriptManager;
        if (mgr) {
          if (!allowed && instance.enabled !== false) mgr.toggleInstance(instance.id);
          else if (allowed && instance.enabled === false) mgr.toggleInstance(instance.id);
        }
      });
    }

    function openIndicatorSettings(target) {
      if (!indSetModal || !target) return;
      if (target.kind === 'builtin') {
        if (target.id === 'wavyTunnelElite' && window.wavyTunnelEliteController && typeof window.wavyTunnelEliteController.openSettingsModal === 'function') {
          window.wavyTunnelEliteController.openSettingsModal();
          return;
        }
        const inst = window.builtinIndicatorManager ? window.builtinIndicatorManager.resolve(target.id) : null;
        const cfgObj = inst ? inst.config : window.indicatorConfig?.[target.id];
        if (!cfgObj) return;
        currentIndTarget = { kind: 'builtin', id: inst ? inst.id : target.id };
        currentIndSnapshot = JSON.parse(JSON.stringify(cfgObj));
        renderBuiltinIndicatorSettings(currentIndTarget.id);
      } else if (target.kind === 'pine') {
        currentIndTarget = target;
        const mgr = window.classiqaScriptManager;
        const inst = mgr?.instances?.get(target.id);
        if (!inst) return;
        currentIndSnapshot = JSON.parse(JSON.stringify({
          inputs: inst.inputs || {},
          enabled: inst.enabled !== false,
          visibility: inst.visibility || null,
          plotStyles: inst.plotStyles || {}
        }));
        renderPineIndicatorSettings(inst);
      } else {
        return;
      }
      switchIndSetTab('inputs');
      if (indSetBackdrop) {
        indSetBackdrop.hidden = false;
        requestAnimationFrame(() => indSetBackdrop.classList.add('is-open'));
      }
      indSetModal.hidden = false;
      requestAnimationFrame(() => indSetModal.classList.add('is-open'));
    }

    function closeIndicatorSettingsDom() {
      window.ClassiQaIndicatorSettingsUI?.closePopovers?.();
      indMoreCtrl.close();
      if (indSetBackdrop) {
        indSetBackdrop.classList.remove('is-open');
        indSetBackdrop.hidden = true;
      }
      if (indSetModal) {
        indSetModal.classList.remove('is-open');
        indSetModal.hidden = true;
      }
    }

    function cancelIndicatorSettings() {
      if (currentIndTarget && currentIndSnapshot) {
        if (currentIndTarget.kind === 'builtin') {
          const inst = window.builtinIndicatorManager?.resolve(currentIndTarget.id);
          const cfgObj = inst ? inst.config : window.indicatorConfig?.[currentIndTarget.id];
          if (cfgObj) {
            Object.keys(cfgObj).forEach(k => delete cfgObj[k]);
            Object.assign(cfgObj, JSON.parse(JSON.stringify(currentIndSnapshot)));
            window.applySeriesStyles?.();
            window.recalc?.();
          }
        } else if (currentIndTarget.kind === 'pine' && window.classiqaScriptManager) {
          const mgr = window.classiqaScriptManager;
          const inst = mgr.instances?.get(currentIndTarget.id);
          if (inst) {
            inst.inputs = JSON.parse(JSON.stringify(currentIndSnapshot.inputs || {}));
            inst.visibility = currentIndSnapshot.visibility;
            if (typeof mgr.setPlotStyles === 'function') {
              mgr.setPlotStyles(inst.id, currentIndSnapshot.plotStyles || {}, { save: false });
            }
            if (Boolean(inst.enabled) !== Boolean(currentIndSnapshot.enabled)) {
              mgr.toggleInstance(inst.id);
            }
          }
        }
      }
      currentIndTarget = null;
      currentIndSnapshot = null;
      closeIndicatorSettingsDom();
    }

    function commitIndicatorSettings() {
      if (currentIndTarget) {
        if (currentIndTarget.kind === 'builtin') {
          window.applySeriesStyles?.();
          window.recalc?.();
          window.saveStoredConfig?.(window.indicatorConfig);
        } else if (currentIndTarget.kind === 'pine' && window.classiqaScriptManager) {
          const mgr = window.classiqaScriptManager;
          const inst = mgr.instances?.get(currentIndTarget.id);
          if (inst) {
            const prevInputs = currentIndSnapshot?.inputs || {};
            const curInputs = inst.inputs || {};
            const inputsChanged = JSON.stringify(prevInputs) !== JSON.stringify(curInputs);
            if (inputsChanged) {
              mgr.updateInputs(inst.id, Object.assign({}, curInputs));
            } else if (typeof mgr.setPlotStyles === 'function') {
              mgr.setPlotStyles(inst.id, inst.plotStyles || {}, { save: true });
            } else {
              mgr.saveState?.();
            }
          }
        }
        window.cqMobile?.syncMobileLegend?.();
      }
      currentIndTarget = null;
      currentIndSnapshot = null;
      closeIndicatorSettingsDom();
    }

    indSetBackdrop?.addEventListener('click', cancelIndicatorSettings);
    document.getElementById('mobileIndSetCloseBtn')?.addEventListener('click', cancelIndicatorSettings);
    document.getElementById('mobileIndSetCancelBtn')?.addEventListener('click', cancelIndicatorSettings);
    document.getElementById('mobileIndSetOkBtn')?.addEventListener('click', commitIndicatorSettings);
    document.getElementById('mobileIndSetMoreBtn')?.addEventListener('click', () => {
      window.ClassiQaIndicatorSettingsUI?.closePopovers?.();
      indMoreCtrl.open();
    });

    document.getElementById('mobileIndCloneBtn')?.addEventListener('click', () => {
      indMoreCtrl.close();
      if (!currentIndTarget) return;
      if (currentIndTarget.kind === 'builtin') {
        window.applySeriesStyles?.();
        window.recalc?.();
        const cloned = window.builtinIndicatorManager?.cloneInstance(currentIndTarget.id);
        if (cloned) {
          const lbl = window.ClassiQaBuiltinIndicators?.formatInstanceLabel?.(cloned.type, cloned.config) || cloned.type.toUpperCase();
          showMobileToast(`Cloned ${lbl}`);
        }
      } else if (currentIndTarget.kind === 'pine') {
        const cloned = window.classiqaScriptManager?.cloneInstance?.(currentIndTarget.id);
        window.cqMobile?.syncMobileLegend?.();
        if (cloned) {
          showMobileToast(`Cloned ${cloned.title || 'Indicator'}`);
        }
      }
      currentIndTarget = null;
      currentIndSnapshot = null;
      closeIndicatorSettingsDom();
    });

    document.getElementById('mobileIndResetBtn')?.addEventListener('click', () => {
      window.ClassiQaIndicatorSettingsUI?.closePopovers?.();
      indMoreCtrl.close();
      if (!currentIndTarget) return;
      if (currentIndTarget.kind === 'builtin') {
        if (window.builtinIndicatorManager?.resetInstanceToDefault(currentIndTarget.id)) {
          renderBuiltinIndicatorSettings(currentIndTarget.id);
          showMobileToast('Indicator settings reset');
        } else if (window.DEFAULT_CONFIG?.[currentIndTarget.id] && window.indicatorConfig) {
          const wasEnabled = !!window.indicatorConfig[currentIndTarget.id]?.enabled;
          window.indicatorConfig[currentIndTarget.id] = JSON.parse(JSON.stringify(window.DEFAULT_CONFIG[currentIndTarget.id]));
          window.indicatorConfig[currentIndTarget.id].enabled = wasEnabled;
          renderBuiltinIndicatorSettings(currentIndTarget.id);
          window.applySeriesStyles?.();
          window.recalc?.();
          showMobileToast('Indicator settings reset');
        }
      } else if (currentIndTarget.kind === 'pine') {
        const mgr = window.classiqaScriptManager;
        const inst = mgr?.instances?.get(currentIndTarget.id);
        if (inst) {
          if (Array.isArray(inst.inputDefs)) {
            inst.inputDefs.forEach(inp => { inst.inputs[inp.varName] = inp.defval; });
          }
          inst.visibility = defaultVisibility();
          mgr?.resetPlotStyles?.(inst.id, { save: false });
          mgr?.clearIndicatorDefault?.(inst.scriptId, inst.title);
          renderPineIndicatorSettings(inst);
          showMobileToast('Indicator settings reset');
        }
      }
    });
    document.getElementById('mobileIndSaveDefBtn')?.addEventListener('click', () => {
      indMoreCtrl.close();
      if (currentIndTarget?.kind === 'builtin') {
        window.saveStoredConfig?.(window.indicatorConfig);
      } else if (currentIndTarget?.kind === 'pine') {
        window.classiqaScriptManager?.saveIndicatorDefault?.(currentIndTarget.id);
      }
      showMobileToast('Saved as default');
    });

    /* ---------------- 3. Timeframe Selector Bottom Sheet, Favorites & Custom Intervals ---------------- */
    const CUSTOM_TF_KEY = 'cq_custom_intervals';
    const FAV_TF_KEY = 'cq_favorite_intervals';
    const DEFAULT_FAV_TFS = ['15m', '1h', '4h', '1d'];
    const BUILTIN_TF_GROUPS = [
      { unit: 'm', title: 'MINUTES', items: ['1m', '2m', '3m', '5m', '10m', '15m', '30m', '45m'] },
      { unit: 'h', title: 'HOURS',   items: ['1h', '2h', '3h', '4h', '6h', '8h', '12h'] },
      { unit: 'd', title: 'DAYS',    items: ['1d', '2d', '3d'] },
      { unit: 'w', title: 'WEEKS',   items: ['1w'] },
      { unit: 'M', title: 'MONTHS',  items: ['1M'] }
    ];
    const BUILTIN_TF_SET = new Set(BUILTIN_TF_GROUPS.flatMap(g => g.items));

    function parseTfParts(id) {
      const m = String(id || '').trim().match(/^(\d+)([mhdwM])$/);
      if (!m) return null;
      const num = parseInt(m[1], 10);
      const unit = m[2];
      if (!Number.isFinite(num) || num < 1 || num > 999) return null;
      return { id: `${num}${unit}`, num, unit };
    }

    function formatTfTileLabel(id) {
      const p = parseTfParts(id);
      if (!p) return String(id || '');
      if (p.unit === 'd' || p.unit === 'w' || p.unit === 'M') return `${p.num}${p.unit.toUpperCase()}`;
      return p.id;
    }

    function loadCustomIntervals() {
      try {
        const raw = localStorage.getItem(CUSTOM_TF_KEY);
        const arr = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(arr)) return [];
        const out = [];
        arr.forEach(item => {
          const p = parseTfParts(item);
          if (p && !BUILTIN_TF_SET.has(p.id) && !out.includes(p.id)) out.push(p.id);
        });
        return out;
      } catch (e) {
        return [];
      }
    }

    function saveCustomIntervals(list) {
      try { localStorage.setItem(CUSTOM_TF_KEY, JSON.stringify(list)); } catch (e) {}
    }

    function loadFavoriteIntervals() {
      try {
        const raw = localStorage.getItem(FAV_TF_KEY);
        if (raw === null) {
          localStorage.setItem(FAV_TF_KEY, JSON.stringify(DEFAULT_FAV_TFS));
          return [...DEFAULT_FAV_TFS];
        }
        const arr = JSON.parse(raw);
        if (!Array.isArray(arr)) return [...DEFAULT_FAV_TFS];
        const out = [];
        arr.forEach(item => {
          const p = parseTfParts(item);
          if (p && !out.includes(p.id)) out.push(p.id);
        });
        return out;
      } catch (e) {
        return [...DEFAULT_FAV_TFS];
      }
    }

    function saveFavoriteIntervals(list) {
      try { localStorage.setItem(FAV_TF_KEY, JSON.stringify(list)); } catch (e) {}
    }

    let customIntervals = loadCustomIntervals();
    let favIntervals = loadFavoriteIntervals();

    const tfBackdrop = document.getElementById('mobileTfBackdrop');
    const tfSheet = document.getElementById('mobileTfSheet');
    const tfCtrl = createSheetController(tfBackdrop, tfSheet, document.getElementById('mobileTfHandle'));
    const tfGroupsEl = document.getElementById('mobileTfGroups');
    const tfFavWrap = document.getElementById('mobileTfFavWrap');
    const tfFavRow = document.getElementById('mobileTfFavRow');
    document.getElementById('mobileFavTfStrip')?.remove();

    const customTfBackdrop = document.getElementById('mobileCustomTfBackdrop');
    const customTfModal = document.getElementById('mobileCustomTfModal');
    const customTfVal = document.getElementById('mobileCustomTfVal');
    const customTfUnit = document.getElementById('mobileCustomTfUnit');
    const customTfErr = document.getElementById('mobileCustomTfErr');
    const customTfResetBtn = document.getElementById('mobileCustomTfResetBtn');

    function renderTfSheetContent() {
      const curTf = window.interval || '1h';
      const favSet = new Set(favIntervals);

      if (tfFavWrap && tfFavRow) {
        if (favIntervals.length) {
          tfFavWrap.hidden = false;
          tfFavRow.innerHTML = favIntervals.map(id => {
            const on = id === curTf;
            return `<button type="button" class="tv-mob-tf-tile tv-mob-tf-fav-chip${on ? ' active' : ''}" data-mob-tf="${escapeHtml(id)}"><span class="tv-mob-tf-star-dot" aria-hidden="true">★</span>${escapeHtml(formatTfTileLabel(id))}</button>`;
          }).join('');
        } else {
          tfFavWrap.hidden = true;
          tfFavRow.innerHTML = '';
        }
      }

      if (tfGroupsEl) {
        tfGroupsEl.innerHTML = BUILTIN_TF_GROUPS.map(g => {
          const customForUnit = customIntervals.filter(id => parseTfParts(id)?.unit === g.unit);
          const merged = [...g.items, ...customForUnit].sort((a, b) => (parseTfParts(a)?.num || 0) - (parseTfParts(b)?.num || 0));
          return `
            <div class="tv-mob-tf-group">
              <div class="tv-mob-tf-subh">${escapeHtml(g.title)}</div>
              <div class="tv-mob-tf-grid">
                ${merged.map(id => {
                  const isCustom = !BUILTIN_TF_SET.has(id);
                  const isFav = favSet.has(id);
                  const on = id === curTf;
                  const lbl = formatTfTileLabel(id);
                  return `<div class="tv-mob-tf-tile-wrap${isCustom ? ' is-custom' : ''}${on ? ' is-active' : ''}">
                    <button type="button" class="tv-mob-tf-tile${on ? ' active' : ''}" data-mob-tf="${escapeHtml(id)}">${escapeHtml(lbl)}</button>
                    <button type="button" class="tv-mob-tf-fav${isFav ? ' is-fav' : ''}" data-mob-tf-fav="${escapeHtml(id)}" aria-label="${isFav ? 'Unpin' : 'Pin'} ${escapeHtml(lbl)} favorite" aria-pressed="${isFav ? 'true' : 'false'}">${isFav ? '★' : '☆'}</button>
                    ${isCustom ? `<button type="button" class="tv-mob-tf-del" data-mob-tf-del="${escapeHtml(id)}" aria-label="Delete custom interval ${escapeHtml(lbl)}" title="Delete">✕</button>` : ''}
                  </div>`;
                }).join('')}
              </div>
            </div>
          `;
        }).join('');
      }
    }

    function syncTfSheetState() {
      renderTfSheetContent();
      const activeRange = document.querySelector('.range-btn.active')?.getAttribute('data-range') || 'all';
      tfSheet?.querySelectorAll('[data-mob-range]').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-mob-range') === activeRange);
      });
    }

    function openTfSheet() {
      syncTfSheetState();
      tfCtrl.open();
    }

    function switchToTimeframe(tf) {
      if (typeof window.cqSetTimeframe === 'function') {
        window.cqSetTimeframe(tf);
      } else {
        const target = document.querySelector(`#tfMenu [data-tf="${tf}"]`) || document.querySelector(`.tf-btn[data-tf="${tf}"]`);
        target?.click();
      }
      setTimeout(applyBuiltinIntervalVisibility, 80);
    }

    function openCustomTfModal() {
      if (!customTfBackdrop || !customTfModal) return;
      if (customTfVal) customTfVal.value = '10';
      if (customTfUnit) customTfUnit.value = 'm';
      if (customTfErr) customTfErr.hidden = true;
      customTfBackdrop.hidden = false;
      customTfModal.hidden = false;
      requestAnimationFrame(() => {
        customTfBackdrop.classList.add('is-open');
        customTfModal.classList.add('is-open');
        customTfVal?.focus();
        customTfVal?.select();
      });
    }

    function closeCustomTfModal() {
      if (!customTfBackdrop || !customTfModal) return;
      customTfBackdrop.classList.remove('is-open');
      customTfModal.classList.remove('is-open');
      customTfBackdrop.hidden = true;
      customTfModal.hidden = true;
    }

    customTfBackdrop?.addEventListener('click', closeCustomTfModal);
    document.getElementById('mobileAddCustomTfBtn')?.addEventListener('click', openCustomTfModal);
    document.getElementById('mobileCustomTfCancelBtn')?.addEventListener('click', closeCustomTfModal);
    customTfResetBtn?.addEventListener('click', () => {
      if (customTfVal) customTfVal.value = '1';
      if (customTfUnit) customTfUnit.value = 'm';
      if (customTfErr) customTfErr.hidden = true;
    });
    customTfVal?.addEventListener('input', () => {
      if (customTfErr) customTfErr.hidden = true;
    });

    function commitCustomInterval() {
      const rawNum = String(customTfVal?.value || '').trim();
      const n = Number(rawNum);
      if (!/^\d+$/.test(rawNum) || !Number.isInteger(n) || n < 1 || n > 999) {
        if (customTfErr) customTfErr.hidden = false;
        customTfVal?.focus();
        return;
      }
      const unit = customTfUnit?.value || 'm';
      const id = `${n}${unit}`;
      if (!BUILTIN_TF_SET.has(id) && !customIntervals.includes(id)) {
        customIntervals.push(id);
        saveCustomIntervals(customIntervals);
      }
      closeCustomTfModal();
      tfCtrl.close();
      switchToTimeframe(id);
      showMobileToast(`Interval ${formatTfTileLabel(id)} applied`);
    }

    document.getElementById('mobileCustomTfAddBtn')?.addEventListener('click', commitCustomInterval);
    customTfVal?.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        commitCustomInterval();
      }
    });

    window.addEventListener('classiqa:timeframe-changed', () => {
      if (tfSheet && !tfSheet.hidden) syncTfSheetState();
    });

    tfSheet?.addEventListener('click', e => {
      const favBtn = e.target.closest('[data-mob-tf-fav]');
      if (favBtn) {
        e.stopPropagation();
        const id = favBtn.getAttribute('data-mob-tf-fav');
        const idx = favIntervals.indexOf(id);
        if (idx >= 0) favIntervals.splice(idx, 1);
        else favIntervals.push(id);
        saveFavoriteIntervals(favIntervals);
        syncTfSheetState();
        return;
      }
      const delBtn = e.target.closest('[data-mob-tf-del]');
      if (delBtn) {
        e.stopPropagation();
        const id = delBtn.getAttribute('data-mob-tf-del');
        customIntervals = customIntervals.filter(x => x !== id);
        saveCustomIntervals(customIntervals);
        favIntervals = favIntervals.filter(x => x !== id);
        saveFavoriteIntervals(favIntervals);
        if (window.interval === id) {
          switchToTimeframe('1h');
        }
        syncTfSheetState();
        showMobileToast(`Removed ${formatTfTileLabel(id)}`);
        return;
      }
      const tfBtn = e.target.closest('[data-mob-tf]');
      if (tfBtn) {
        const tf = tfBtn.getAttribute('data-mob-tf');
        tfCtrl.close();
        switchToTimeframe(tf);
        return;
      }
      const rBtn = e.target.closest('[data-mob-range]');
      if (rBtn) {
        const rng = rBtn.getAttribute('data-mob-range');
        tfCtrl.close();
        if (typeof window.cqApplyDateRange === 'function') {
          window.cqApplyDateRange(rng);
        } else {
          document.querySelector(`.range-btn[data-range="${rng}"]`)?.click();
        }
      }
    });

    /* ---------------- 4. More / Analysis Hub Sheet & Chart Settings Full Sheet ---------------- */
    const moreBackdrop = document.getElementById('mobileMoreBackdrop');
    const moreSheet = document.getElementById('mobileMoreSheet');
    const moreCtrl = createSheetController(moreBackdrop, moreSheet, document.getElementById('mobileMoreHandle'));

    function syncMoreHubLabels() {
      const t = (k, fb) => (window.cqI18n && typeof window.cqI18n.t === 'function') ? window.cqI18n.t(k, fb) : fb;
      const isLight = document.documentElement.getAttribute('data-theme') === 'light' || document.body.classList.contains('theme-light');
      const lblTheme = document.getElementById('hubThemeLabel');
      if (lblTheme) lblTheme.textContent = isLight ? t('hub.night_mode', 'Night mode') : t('hub.day_mode', 'Day mode');
      const lblLeg = document.getElementById('hubLegendLabel');
      if (lblLeg && window.cqLayout) lblLeg.textContent = window.cqLayout.isLegendHidden() ? t('hub.show_legend', 'Show legend') : t('hub.hide_legend', 'Hide legend');
    }
    window.addEventListener('cq:lang-changed', syncMoreHubLabels);

    document.getElementById('mobileMoreCloseBtn')?.addEventListener('click', moreCtrl.close);
    document.getElementById('hubChartSettingsBtn')?.addEventListener('click', () => {
      moreCtrl.close();
      openChartSettingsModal();
    });
    document.getElementById('hubResetViewBtn')?.addEventListener('click', () => {
      moreCtrl.close();
      document.getElementById('btnMainChartAutoScale')?.click();
    });
    document.getElementById('hubRefreshBtn')?.addEventListener('click', () => {
      moreCtrl.close();
      document.getElementById('reloadBtn')?.click();
    });
    document.getElementById('hubIndicatorsBtn')?.addEventListener('click', () => {
      moreCtrl.close();
      openIndicatorsSheet();
    });
    document.getElementById('hubPineStudioBtn')?.addEventListener('click', () => {
      moreCtrl.close();
      if (typeof window.openClassiqaScript === 'function') window.openClassiqaScript('code');
      else document.getElementById('btnToggleClassiqaScriptBottom')?.click();
    });
    document.getElementById('hubScannerBtn')?.addEventListener('click', () => {
      moreCtrl.close();
      window.cqMobileScanner?.open?.();
    });
    document.getElementById('hubThemeBtn')?.addEventListener('click', () => {
      document.getElementById('themeToggleBtn')?.click();
      syncMoreHubLabels();
    });
    document.getElementById('hubLegendBtn')?.addEventListener('click', () => {
      if (window.cqLayout) window.cqLayout.setLegendHidden(!window.cqLayout.isLegendHidden());
      syncMoreHubLabels();
    });

    // Chart Settings Sheet
    const chartSetBackdrop = document.getElementById('mobileChartSettingsBackdrop');
    const chartSetModal = document.getElementById('mobileChartSettingsModal');
    const chartSetTitle = document.getElementById('mobileChartSetTitle');
    const chartSetBackBtn = document.getElementById('mobileChartSetBackBtn');
    const chartSetBody = document.getElementById('mobileChartSetBody');

    const DEFAULT_CHART_PREFS = {
      upColor: '#089981',
      downColor: '#f23645',
      showGrid: true
    };
    function loadChartPrefs() {
      try {
        const raw = localStorage.getItem(CHART_PREFS_KEY);
        if (!raw) return Object.assign({}, DEFAULT_CHART_PREFS);
        return Object.assign({}, DEFAULT_CHART_PREFS, JSON.parse(raw));
      } catch (e) {
        return Object.assign({}, DEFAULT_CHART_PREFS);
      }
    }
    let chartPrefs = loadChartPrefs();
    let chartPrefsSnapshot = null;
    let chartSetPage = 'root'; // 'root' | 'symbol' | 'scales' | 'canvas'

    function applyChartPrefs(prefs) {
      if (window.candleSeries && typeof window.candleSeries.applyOptions === 'function') {
        window.candleSeries.applyOptions({
          upColor: prefs.upColor,
          borderUpColor: prefs.upColor,
          wickUpColor: prefs.upColor,
          downColor: prefs.downColor,
          borderDownColor: prefs.downColor,
          wickDownColor: prefs.downColor
        });
      }
      if (window.priceChart && typeof window.priceChart.applyOptions === 'function') {
        const isLight = document.documentElement.getAttribute('data-theme') === 'light' || document.body.classList.contains('theme-light');
        const gridCol = prefs.showGrid ? (isLight ? '#F1F5F9' : '#0d2235') : 'transparent';
        window.priceChart.applyOptions({
          grid: { vertLines: { color: gridCol }, horzLines: { color: gridCol } }
        });
      }
    }
    if (localStorage.getItem(CHART_PREFS_KEY)) applyChartPrefs(chartPrefs);

    function renderChartSettingsPage() {
      if (!chartSetBody) return;
      chartSetBody.innerHTML = '';
      if (chartSetBackBtn) chartSetBackBtn.hidden = chartSetPage === 'root';
      const titles = { root: 'Settings', symbol: 'Symbol', scales: 'Scales and lines', canvas: 'Canvas' };
      if (chartSetTitle) chartSetTitle.textContent = titles[chartSetPage] || 'Settings';

      if (chartSetPage === 'root') {
        const cats = [
          { id: 'symbol', label: 'Symbol', icon: '<svg viewBox="0 0 24 24"><path d="M7 4v16M7 8h3v8H7zM17 4v16M17 6h3v10h-3z"/></svg>' },
          { id: 'scales', label: 'Scales and lines', icon: '<svg viewBox="0 0 24 24"><path d="M5 19V5M5 19h14M9 13h6M9 9h4"/></svg>' },
          { id: 'canvas', label: 'Canvas', icon: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 15l5-5 4 4 3-3 4 4"/></svg>' }
        ];
        cats.forEach(cat => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'tv-mob-cat-row';
          btn.innerHTML = `${cat.icon}<span>${cat.label}</span><span class="tv-mob-cat-chev">›</span>`;
          btn.addEventListener('click', () => { chartSetPage = cat.id; renderChartSettingsPage(); });
          chartSetBody.appendChild(btn);
        });
        return;
      }

      if (chartSetPage === 'symbol') {
        const sec = document.createElement('div');
        sec.className = 'mob-set-section-label';
        sec.textContent = 'CANDLES';
        chartSetBody.appendChild(sec);
        chartSetBody.appendChild(createColorWidthRow('Bullish Body & Wick', chartPrefs.upColor, null, v => {
          chartPrefs.upColor = v;
          applyChartPrefs(chartPrefs);
        }));
        chartSetBody.appendChild(createColorWidthRow('Bearish Body & Wick', chartPrefs.downColor, null, v => {
          chartPrefs.downColor = v;
          applyChartPrefs(chartPrefs);
        }));
      } else if (chartSetPage === 'scales') {
        const curScale = document.getElementById('scaleLog')?.getAttribute('aria-pressed') === 'true'
          ? 'log'
          : (document.getElementById('scalePct')?.getAttribute('aria-pressed') === 'true' ? 'pct' : 'auto');
        chartSetBody.appendChild(createSelectRow('Price Scale Mode', [
          { value: 'auto', label: 'Regular (Auto)' },
          { value: 'log', label: 'Logarithmic' },
          { value: 'pct', label: 'Percentage' }
        ], curScale, v => {
          const map = { auto: 'scaleAuto', log: 'scaleLog', pct: 'scalePct' };
          document.getElementById(map[v])?.click();
        }));
        chartSetBody.appendChild(createCheckRow('Hide Indicator Legend', !!window.cqLayout?.isLegendHidden?.(), v => {
          window.cqLayout?.setLegendHidden(v);
        }));
      } else if (chartSetPage === 'canvas') {
        const isLight = document.documentElement.getAttribute('data-theme') === 'light' || document.body.classList.contains('theme-light');
        chartSetBody.appendChild(createSelectRow('Color Theme', [
          { value: 'dark', label: 'Dark (Night)' },
          { value: 'light', label: 'Light (Day)' }
        ], isLight ? 'light' : 'dark', v => {
          window.setAppTheme?.(v);
          applyChartPrefs(chartPrefs);
        }));
        chartSetBody.appendChild(createCheckRow('Show Grid Lines', chartPrefs.showGrid !== false, v => {
          chartPrefs.showGrid = v;
          applyChartPrefs(chartPrefs);
        }));
      }
    }

    function openChartSettingsModal() {
      if (!chartSetModal) return;
      chartPrefsSnapshot = Object.assign({}, chartPrefs);
      chartSetPage = 'root';
      renderChartSettingsPage();
      if (chartSetBackdrop) {
        chartSetBackdrop.hidden = false;
        requestAnimationFrame(() => chartSetBackdrop.classList.add('is-open'));
      }
      chartSetModal.hidden = false;
      requestAnimationFrame(() => chartSetModal.classList.add('is-open'));
    }

    function closeChartSettingsDom() {
      if (chartSetBackdrop) {
        chartSetBackdrop.classList.remove('is-open');
        chartSetBackdrop.hidden = true;
      }
      if (chartSetModal) {
        chartSetModal.classList.remove('is-open');
        chartSetModal.hidden = true;
      }
    }

    function cancelChartSettings() {
      if (chartPrefsSnapshot) {
        chartPrefs = Object.assign({}, chartPrefsSnapshot);
        applyChartPrefs(chartPrefs);
      }
      chartPrefsSnapshot = null;
      closeChartSettingsDom();
    }

    function commitChartSettings() {
      try { localStorage.setItem(CHART_PREFS_KEY, JSON.stringify(chartPrefs)); } catch (e) {}
      chartPrefsSnapshot = null;
      closeChartSettingsDom();
    }

    chartSetBackBtn?.addEventListener('click', () => { chartSetPage = 'root'; renderChartSettingsPage(); });
    chartSetBackdrop?.addEventListener('click', cancelChartSettings);
    document.getElementById('mobileChartSetCloseBtn')?.addEventListener('click', cancelChartSettings);
    document.getElementById('mobileChartSetCancelBtn')?.addEventListener('click', cancelChartSettings);
    document.getElementById('mobileChartSetOkBtn')?.addEventListener('click', commitChartSettings);
    document.getElementById('mobileChartSetResetBtn')?.addEventListener('click', () => {
      chartPrefs = Object.assign({}, DEFAULT_CHART_PREFS);
      applyChartPrefs(chartPrefs);
      renderChartSettingsPage();
      showMobileToast('Chart settings reset');
    });

    /* ---------------- 5. Volume Legend Row & Capture-Phase Interceptors (< 768px ONLY) ---------------- */
    const wtRowEl = document.getElementById('mobileWtLegendRow');
    let volRow = document.getElementById('mobileVolLegendRow');
    if (wtRowEl && !volRow) {
      volRow = document.createElement('div');
      volRow.id = 'mobileVolLegendRow';
      volRow.className = 'mobile-pine-overlay-row';
      volRow.setAttribute('data-indicator-kind', 'builtin');
      volRow.setAttribute('data-indicator-id', 'volume');
      volRow.setAttribute('role', 'button');
      volRow.setAttribute('tabindex', '0');
      wtRowEl.insertAdjacentElement('afterend', volRow);
    }

    function syncVolumeLegendRow() {
      if (!volRow || !window.indicatorConfig?.volume) return;
      const vol = window.indicatorConfig.volume;
      volRow.classList.toggle('is-muted', !vol.enabled);
      volRow.innerHTML = `<span class="mobile-ind-name">Vol</span><span class="mobile-ind-params">MA ${vol.maPeriod}</span>`;
    }
    syncVolumeLegendRow();
    if (window.cqMobile && typeof window.cqMobile.syncMobileLegend === 'function') {
      const origSyncLeg = window.cqMobile.syncMobileLegend;
      window.cqMobile.syncMobileLegend = () => {
        origSyncLeg();
        syncVolumeLegendRow();
      };
    }

    // Track last legend/subpane clicked so #mobilePillSettings opens that exact indicator's full sheet
    let lastPillIndTarget = { kind: 'builtin', id: 'wavyTunnel' };
    document.addEventListener('click', e => {
      if (!isMobViewport()) return;
      if (e.target.closest('#mobileWtLegendRow') || e.target.closest('#legend')) {
        lastPillIndTarget = { kind: 'builtin', id: 'wavyTunnel' };
        return;
      }
      if (e.target.closest('#mobileVolLegendRow')) {
        lastPillIndTarget = { kind: 'builtin', id: 'volume' };
        return;
      }
      const builtinRow = e.target.closest('.mobile-pine-overlay-row[data-builtin-overlay-id]');
      if (builtinRow) {
        lastPillIndTarget = { kind: 'builtin', id: builtinRow.getAttribute('data-builtin-overlay-id') };
        return;
      }
      const pineRow = e.target.closest('.mobile-pine-overlay-row[data-instance-id]');
      if (pineRow) {
        lastPillIndTarget = { kind: 'pine', id: pineRow.getAttribute('data-instance-id') };
        return;
      }
      const hdr = e.target.closest('#nativePaneHeaders .native-pane-header');
      if (hdr) {
        const paneId = hdr.dataset ? hdr.dataset.paneId : null;
        if (hdr.id === 'ewoHead') lastPillIndTarget = { kind: 'builtin', id: 'ewo' };
        else if (hdr.id === 'rsiHead') lastPillIndTarget = { kind: 'builtin', id: 'rsi' };
        else if (hdr.id === 'macdHead') lastPillIndTarget = { kind: 'builtin', id: 'macd' };
        else if (paneId && (window.builtinIndicatorManager?.get(paneId) || window.indicatorConfig?.[paneId])) lastPillIndTarget = { kind: 'builtin', id: paneId };
        else if (window.classiqaScriptManager?.instances) {
          for (const inst of window.classiqaScriptManager.instances.values()) {
            if (inst.subpane && inst.subpane.header === hdr) {
              lastPillIndTarget = { kind: 'pine', id: inst.id };
              break;
            }
          }
        }
      }
    }, true);

    // Intercept bottom bar triggers & legacy settings modals ONLY on < 768px
    document.querySelectorAll('[data-tf]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (isMobViewport()) setTimeout(applyBuiltinIntervalVisibility, 60);
      });
    });

    document.getElementById('mobileIndicatorsBtn')?.addEventListener('click', e => {
      if (!isMobViewport()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (indCtrl.isOpen()) indCtrl.close();
      else openIndicatorsSheet();
    }, true);

    document.getElementById('mobileTfBtn')?.addEventListener('click', e => {
      if (!isMobViewport()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (tfCtrl.isOpen()) tfCtrl.close();
      else openTfSheet();
    }, true);

    document.getElementById('mobileMoreBtn')?.addEventListener('click', e => {
      if (!isMobViewport()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (moreCtrl.isOpen()) moreCtrl.close();
      else {
        syncMoreHubLabels();
        moreCtrl.open();
      }
    }, true);

    document.getElementById('mobilePillSettings')?.addEventListener('click', e => {
      if (!isMobViewport()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      window.cqMobile?.closeIndicatorPill?.();
      openIndicatorSettings(lastPillIndTarget || { kind: 'builtin', id: 'wavyTunnel' });
    }, true);

    if (typeof window.openSettingsModal === 'function') {
      const origOpenSettingsModal = window.openSettingsModal;
      window.openSettingsModal = function() {
        if (isMobViewport()) {
          openIndicatorSettings({ kind: 'builtin', id: 'wavyTunnel' });
          return;
        }
        return origOpenSettingsModal.apply(this, arguments);
      };
    }

    if (typeof window.openPineIndicatorConfigModal === 'function') {
      const origOpenPineCfg = window.openPineIndicatorConfigModal;
      window.openPineIndicatorConfigModal = function(instance) {
        if (isMobViewport() && instance) {
          openIndicatorSettings({ kind: 'pine', id: instance.id });
          return;
        }
        return origOpenPineCfg.apply(this, arguments);
      };
    }

    window.addEventListener('resize', () => {
      if (!isMobViewport()) {
        indCtrl.close();
        closeCustomTfModal();
        tfCtrl.close();
        moreCtrl.close();
        if (indSetModal && !indSetModal.hidden) cancelIndicatorSettings();
        if (chartSetModal && !chartSetModal.hidden) cancelChartSettings();
      }
    });

    window.addEventListener('keydown', e => {
      if (e.key === 'Escape' && isMobViewport()) {
        if (indMoreCtrl.isOpen()) { indMoreCtrl.close(); return; }
        if (customTfModal && !customTfModal.hidden) { closeCustomTfModal(); return; }
        if (chartSetModal && !chartSetModal.hidden) { cancelChartSettings(); return; }
        if (indSetModal && !indSetModal.hidden) { cancelIndicatorSettings(); return; }
        if (indCtrl.isOpen()) { indCtrl.close(); return; }
        if (tfCtrl.isOpen()) { tfCtrl.close(); return; }
        if (moreCtrl.isOpen()) { moreCtrl.close(); return; }
      }
    });

    window.cqMobileParity = {
      openIndicatorsSheet,
      closeIndicatorsSheet: indCtrl.close,
      openIndicatorSettings,
      closeIndicatorSettings: cancelIndicatorSettings,
      openTfSheet,
      closeTfSheet: tfCtrl.close,
      openCustomTfModal,
      closeCustomTfModal,
      openMoreSheet: () => { syncMoreHubLabels(); moreCtrl.open(); },
      closeMoreSheet: moreCtrl.close,
      openChartSettingsModal,
      closeChartSettings: cancelChartSettings,
      closeIndMoreSheet: indMoreCtrl.close
    };
  }

  /* =========================================================
     MULTI-ASSET MARKET DATA PROVIDER (EGX, FOREX, METALS) & MOBILE UI
     Free standalone Yahoo Finance + CapacitorHttp provider (< 768px mobile)
     ========================================================= */
  function initEgxProvider() {
    const YAHOO_HOSTS = [
      'https://query1.finance.yahoo.com',
      'https://query2.finance.yahoo.com'
    ];

    const FIAT_CURRENCIES = new Set([
      'USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD',
      'EGP', 'SAR', 'AED', 'KWD', 'TRY', 'CNY', 'SEK', 'NOK',
      'SGD', 'HKD', 'ZAR', 'MXN', 'INR'
    ]);

    const CURRENCY_NAMES = {
      USD: 'US Dollar', EUR: 'Euro', GBP: 'British Pound', JPY: 'Japanese Yen',
      CHF: 'Swiss Franc', CAD: 'Canadian Dollar', AUD: 'Australian Dollar', NZD: 'New Zealand Dollar',
      EGP: 'Egyptian Pound', SAR: 'Saudi Riyal', AED: 'UAE Dirham', KWD: 'Kuwaiti Dinar',
      TRY: 'Turkish Lira', CNY: 'Chinese Yuan', SEK: 'Swedish Krona', NOK: 'Norwegian Krone',
      SGD: 'Singapore Dollar', HKD: 'Hong Kong Dollar', ZAR: 'South African Rand', MXN: 'Mexican Peso',
      INR: 'Indian Rupee'
    };

    const makeEgxPreset = (ticker, desc, iconText) => ({
      symbol: 'EGX:' + ticker,
      yahooSymbol: ticker + '.CA',
      baseAsset: ticker,
      quoteAsset: 'EGP',
      category: 'egx',
      feedLabel: 'EGX',
      displayTitle: ticker + ' / EGP',
      iconText: iconText || ticker.slice(0, 2),
      desc
    });

    const EGX30_PRESETS = [
      { symbol: 'EGX:EGX30', yahooSymbol: '^CASE30', baseAsset: 'EGX30', quoteAsset: 'EGP', category: 'egx', feedLabel: 'EGX', displayTitle: 'EGX 30 Index', iconText: '30', desc: 'EGX 30 Benchmark Index · EGP' },
      makeEgxPreset('COMI', 'Commercial International Bank (CIB)', 'CO'),
      makeEgxPreset('TMGH', 'Talaat Moustafa Group', 'TM'),
      makeEgxPreset('HRHO', 'EFG Holding', 'HR'),
      makeEgxPreset('SWDY', 'Elsewedy Electric', 'SW'),
      makeEgxPreset('EAST', 'Eastern Company', 'EA'),
      makeEgxPreset('ETEL', 'Telecom Egypt', 'TE'),
      makeEgxPreset('ABUK', 'Abou Kir Fertilizers', 'AK'),
      makeEgxPreset('MFPC', 'Misr Fertilizers Production (MOPCO)', 'MF'),
      makeEgxPreset('SKPC', 'Sidi Kerir Petrochemicals', 'SK'),
      makeEgxPreset('AMOC', 'Alexandria Mineral Oils', 'AM'),
      makeEgxPreset('ESRS', 'Ezz Steel', 'EZ'),
      makeEgxPreset('FWRY', 'Fawry for Banking Technology', 'FW'),
      makeEgxPreset('EFIH', 'e-finance for Digital & Financial Investments', 'EF'),
      makeEgxPreset('ORAS', 'Orascom Construction', 'OC'),
      makeEgxPreset('ORHD', 'Orascom Development Egypt', 'OD'),
      makeEgxPreset('PHDC', 'Palm Hills Developments', 'PH'),
      makeEgxPreset('EMFD', 'Emaar Misr for Development', 'EM'),
      makeEgxPreset('HELI', 'Heliopolis Housing & Development', 'HE'),
      makeEgxPreset('MNHD', 'Madinet Masr', 'MM'),
      makeEgxPreset('ADIB', 'Abu Dhabi Islamic Bank Egypt', 'AD'),
      makeEgxPreset('CIEB', 'Credit Agricole Egypt', 'CA'),
      makeEgxPreset('FAITA', 'Faisal Islamic Bank of Egypt', 'FA'),
      makeEgxPreset('BTFH', 'Beltone Financial Holding', 'BT'),
      makeEgxPreset('CIRA', 'Cairo for Investment & Real Estate (CIRA)', 'CI'),
      makeEgxPreset('JUFO', 'Juhayna Food Industries', 'JU'),
      makeEgxPreset('EFID', 'Edita Food Industries', 'ED'),
      makeEgxPreset('EKHO', 'Egypt Kuwait Holding', 'EK'),
      makeEgxPreset('GBCO', 'GB Corp', 'GB'),
      makeEgxPreset('ALCN', 'Alexandria Container & Cargo Handling', 'AL'),
      makeEgxPreset('ORWE', 'Oriental Weavers Carpet', 'OW')
    ];

    const EGX70_PRESETS = [
      makeEgxPreset('OCDI', 'SODIC (Sixth of October Development)'),
      makeEgxPreset('CCAP', 'Qalaa Holdings'),
      makeEgxPreset('EGAL', 'Egypt Aluminum'),
      makeEgxPreset('ASCM', 'ASEC Company for Mining (ASCOM)'),
      makeEgxPreset('CSAG', 'Canal Shipping Agencies'),
      makeEgxPreset('CLHO', 'Cleopatra Hospital'),
      makeEgxPreset('ISPH', 'Ibnsina Pharma'),
      makeEgxPreset('RMDA', 'Tenth of Ramadan Pharmaceutical (Rameda)'),
      makeEgxPreset('PHAR', 'Egyptian International Pharmaceuticals (EIPICO)'),
      makeEgxPreset('MPCO', 'Mansoura Poultry'),
      makeEgxPreset('POUL', 'Cairo Poultry'),
      makeEgxPreset('ISMA', 'Ismailia Misr Poultry'),
      makeEgxPreset('OBRI', 'El Obour Real Estate Investment'),
      makeEgxPreset('ARCC', 'Arabian Cement'),
      makeEgxPreset('MCQE', 'Misr Cement (Qena)'),
      makeEgxPreset('SCEM', 'Sinai Cement'),
      makeEgxPreset('SVCE', 'South Valley Cement'),
      makeEgxPreset('EGCH', 'Egyptian Chemical Industries (KIMA)'),
      makeEgxPreset('PAIN', 'Pachin (Paints & Chemical Industries)'),
      makeEgxPreset('EFIC', 'Egyptian Financial & Industrial'),
      makeEgxPreset('KZPC', 'Kafr El Zayat Pesticides'),
      makeEgxPreset('ATLC', 'Al Tawfeek Leasing (AT Lease)'),
      makeEgxPreset('CNFN', 'Contact Financial Holding'),
      makeEgxPreset('CICH', 'CI Capital Holding'),
      makeEgxPreset('OFH', 'Orascom Financial Holding'),
      makeEgxPreset('OIH', 'Orascom Investment Holding'),
      makeEgxPreset('RAYA', 'Raya Holding for Financial Investments'),
      makeEgxPreset('RACC', 'Raya Contact Center'),
      makeEgxPreset('DSCW', 'Dice Sport & Casual Wear'),
      makeEgxPreset('KABO', 'El Nasr Clothing & Textiles (KABO)'),
      makeEgxPreset('ACGC', 'Arab Cotton Ginning'),
      makeEgxPreset('SPMD', 'Speed Medical'),
      makeEgxPreset('MTIE', 'MM Group for Industry & International Trade'),
      makeEgxPreset('MPRC', 'Egyptian Media Production City'),
      makeEgxPreset('NDRL', 'National Drilling'),
      makeEgxPreset('MOIL', 'Maridive & Oil Services'),
      makeEgxPreset('ZMID', 'Zahraa Maadi Investment & Development'),
      makeEgxPreset('ELSH', 'El Shams Housing & Urbanization'),
      makeEgxPreset('UNIT', 'United Housing & Development'),
      makeEgxPreset('ELKA', 'El Kahera Housing'),
      makeEgxPreset('UEGC', 'Elsaeed Contracting & Real Estate'),
      makeEgxPreset('NCCW', 'Nasr Company for Civil Works'),
      makeEgxPreset('GSSC', 'General Silos & Storage'),
      makeEgxPreset('CEFM', 'Middle Egypt Flour Mills'),
      makeEgxPreset('AFMC', 'Alexandria Flour Mills'),
      makeEgxPreset('WCDF', 'Middle & West Delta Flour Mills'),
      makeEgxPreset('SCFM', 'South Cairo & Giza Mills'),
      makeEgxPreset('UEFM', 'Upper Egypt Flour Mills'),
      makeEgxPreset('SDTI', 'Sharm Dreams Co. for Tourism Investment'),
      makeEgxPreset('EGTS', 'Egyptian for Tourism Resorts'),
      makeEgxPreset('MENA', 'Mena Touristic & Real Estate Investment'),
      makeEgxPreset('AMER', 'Amer Group Holding'),
      makeEgxPreset('PRCL', 'General Co. for Ceramic & Porcelain (Sheeni)'),
      makeEgxPreset('ECAP', 'Al Ezz Ceramics & Porcelain (GEMMA)'),
      makeEgxPreset('LCSW', 'Lecico Egypt'),
      makeEgxPreset('BIOC', 'Glaxo SmithKline Egypt'),
      makeEgxPreset('APSW', 'Alexandria Spinning & Weaving (SPINALEX)'),
      makeEgxPreset('ATQA', 'Misr National Steel (Ataqa)'),
      makeEgxPreset('RUBX', 'Rubex International for Plastic & Acrylic'),
      makeEgxPreset('ARAB', 'Arab Developers Holding'),
      makeEgxPreset('EHDR', 'Egyptians for Housing & Development'),
      makeEgxPreset('PRDC', 'Pioneers Properties for Urban Development'),
      makeEgxPreset('ASPI', 'Aspire Capital Holding'),
      makeEgxPreset('GGCC', 'Giza General Contracting'),
      makeEgxPreset('MEPA', 'Medical Packaging'),
      makeEgxPreset('TAQA', 'TAQA Arabia'),
      makeEgxPreset('ACTF', 'Act Financial')
    ];

    const EGX_PRESETS = [...EGX30_PRESETS, ...EGX70_PRESETS];

    const METALS_PRESETS = [
      { symbol: 'XAUUSD', yahooSymbol: 'GC=F', baseAsset: 'XAU', quoteAsset: 'USD', category: 'metals', feedLabel: 'METALS', displayTitle: 'Gold / US Dollar', iconText: 'AU', desc: 'Gold Spot / COMEX Futures · USD', aliases: ['GOLD', 'XAUUSD', 'XAU/USD', 'XAU-USD'] },
      { symbol: 'XAGUSD', yahooSymbol: 'SI=F', baseAsset: 'XAG', quoteAsset: 'USD', category: 'metals', feedLabel: 'METALS', displayTitle: 'Silver / US Dollar', iconText: 'AG', desc: 'Silver Spot / COMEX Futures · USD', aliases: ['SILVER', 'XAGUSD', 'XAG/USD', 'XAG-USD'] },
      { symbol: 'XPTUSD', yahooSymbol: 'PL=F', baseAsset: 'XPT', quoteAsset: 'USD', category: 'metals', feedLabel: 'METALS', displayTitle: 'Platinum / US Dollar', iconText: 'PT', desc: 'Platinum NYMEX Futures · USD', aliases: ['PLATINUM', 'XPTUSD', 'XPT/USD', 'XPT-USD'] },
      { symbol: 'XPDUSD', yahooSymbol: 'PA=F', baseAsset: 'XPD', quoteAsset: 'USD', category: 'metals', feedLabel: 'METALS', displayTitle: 'Palladium / US Dollar', iconText: 'PD', desc: 'Palladium NYMEX Futures · USD', aliases: ['PALLADIUM', 'XPDUSD', 'XPD/USD', 'XPD-USD'] },
      { symbol: 'COPPER', yahooSymbol: 'HG=F', baseAsset: 'XCU', quoteAsset: 'USD', category: 'metals', feedLabel: 'METALS', displayTitle: 'Copper / US Dollar', iconText: 'CU', desc: 'Copper COMEX Futures · USD', aliases: ['COPPER', 'XCUUSD', 'XCU/USD', 'XCU-USD'] }
    ];

    const FOREX_PRESETS = [
      { symbol: 'EURUSD', yahooSymbol: 'EURUSD=X', baseAsset: 'EUR', quoteAsset: 'USD', category: 'forex', feedLabel: 'FOREX', displayTitle: 'EUR / USD', iconText: 'EU', desc: 'Euro / US Dollar' },
      { symbol: 'GBPUSD', yahooSymbol: 'GBPUSD=X', baseAsset: 'GBP', quoteAsset: 'USD', category: 'forex', feedLabel: 'FOREX', displayTitle: 'GBP / USD', iconText: 'GB', desc: 'British Pound / US Dollar' },
      { symbol: 'USDJPY', yahooSymbol: 'USDJPY=X', baseAsset: 'USD', quoteAsset: 'JPY', category: 'forex', feedLabel: 'FOREX', displayTitle: 'USD / JPY', iconText: 'UJ', desc: 'US Dollar / Japanese Yen' },
      { symbol: 'GBPJPY', yahooSymbol: 'GBPJPY=X', baseAsset: 'GBP', quoteAsset: 'JPY', category: 'forex', feedLabel: 'FOREX', displayTitle: 'GBP / JPY', iconText: 'GJ', desc: 'British Pound / Japanese Yen' },
      { symbol: 'EURJPY', yahooSymbol: 'EURJPY=X', baseAsset: 'EUR', quoteAsset: 'JPY', category: 'forex', feedLabel: 'FOREX', displayTitle: 'EUR / JPY', iconText: 'EJ', desc: 'Euro / Japanese Yen' },
      { symbol: 'USDCHF', yahooSymbol: 'USDCHF=X', baseAsset: 'USD', quoteAsset: 'CHF', category: 'forex', feedLabel: 'FOREX', displayTitle: 'USD / CHF', iconText: 'UC', desc: 'US Dollar / Swiss Franc' },
      { symbol: 'AUDUSD', yahooSymbol: 'AUDUSD=X', baseAsset: 'AUD', quoteAsset: 'USD', category: 'forex', feedLabel: 'FOREX', displayTitle: 'AUD / USD', iconText: 'AU', desc: 'Australian Dollar / US Dollar' },
      { symbol: 'USDCAD', yahooSymbol: 'USDCAD=X', baseAsset: 'USD', quoteAsset: 'CAD', category: 'forex', feedLabel: 'FOREX', displayTitle: 'USD / CAD', iconText: 'CA', desc: 'US Dollar / Canadian Dollar' },
      { symbol: 'NZDUSD', yahooSymbol: 'NZDUSD=X', baseAsset: 'NZD', quoteAsset: 'USD', category: 'forex', feedLabel: 'FOREX', displayTitle: 'NZD / USD', iconText: 'NZ', desc: 'New Zealand Dollar / US Dollar' },
      { symbol: 'USDEGP', yahooSymbol: 'USDEGP=X', baseAsset: 'USD', quoteAsset: 'EGP', category: 'forex', feedLabel: 'FOREX', displayTitle: 'USD / EGP', iconText: 'EG', desc: 'US Dollar / Egyptian Pound' }
    ];

    const ALL_PRESETS = [...EGX_PRESETS, ...METALS_PRESETS, ...FOREX_PRESETS];
    const PRESET_BY_SYMBOL = new Map(ALL_PRESETS.map(p => [p.symbol, p]));
    const PRESET_BY_YAHOO = new Map(ALL_PRESETS.map(p => [p.yahooSymbol, p]));
    const METAL_BY_ALIAS = new Map();
    METALS_PRESETS.forEach(p => {
      (p.aliases || []).forEach(a => METAL_BY_ALIAS.set(a, p));
    });

    const TIMEFRAME_MAP = {
      '1m':  { yfInterval: '1m',  yfRange: '5d',  aggSec: 0,     aggCal: null },
      '3m':  { yfInterval: '1m',  yfRange: '5d',  aggSec: 180,   aggCal: null },
      '5m':  { yfInterval: '5m',  yfRange: '1mo', aggSec: 0,     aggCal: null },
      '15m': { yfInterval: '15m', yfRange: '60d', aggSec: 0,     aggCal: null },
      '30m': { yfInterval: '30m', yfRange: '60d', aggSec: 0,     aggCal: null },
      '1h':  { yfInterval: '1h',  yfRange: '1y',  aggSec: 0,     aggCal: null },
      '4h':  { yfInterval: '1h',  yfRange: '1y',  aggSec: 14400, aggCal: null },
      '1d':  { yfInterval: '1d',  yfRange: '2y',  aggSec: 0,     aggCal: '1d' },
      '1w':  { yfInterval: '1wk', yfRange: '5y',  aggSec: 0,     aggCal: '1w' }
    };

    const quoteCache = new Map();
    const inflightQuotes = new Map();
    const inflightChartRaw = new Map();
    const recentChartRaw = new Map();

    function normalizeRaw(sym) {
      return String(sym || '').trim().toUpperCase();
    }

    function parseFiatPair(raw) {
      let s = normalizeRaw(raw);
      if (!s) return null;
      if (s.startsWith('FX:')) s = s.slice(3).trim();
      if (s.endsWith('=X')) s = s.slice(0, -2).trim();
      s = s.replace(/[\/\-_]/g, '');
      if (!/^[A-Z]{6}$/.test(s)) return null;
      const base = s.slice(0, 3);
      const quote = s.slice(3, 6);
      if (base === quote) return null;
      if (FIAT_CURRENCIES.has(base) && FIAT_CURRENCIES.has(quote)) {
        return { base, quote, pair: base + quote };
      }
      return null;
    }

    function buildForexMeta(base, quote) {
      const pair = base + quote;
      const preset = PRESET_BY_SYMBOL.get(pair);
      if (preset) return Object.assign({}, preset);
      const baseName = CURRENCY_NAMES[base] || base;
      const quoteName = CURRENCY_NAMES[quote] || quote;
      return {
        symbol: pair,
        yahooSymbol: pair + '=X',
        baseAsset: base,
        quoteAsset: quote,
        category: 'forex',
        feedLabel: 'FOREX',
        displayTitle: base + ' / ' + quote,
        iconText: base.slice(0, 1) + quote.slice(0, 1),
        desc: baseName + ' / ' + quoteName
      };
    }

    function resolveSymbol(sym) {
      const s = normalizeRaw(sym);
      if (!s) return null;

      // 1. EGX symbols
      if (s === 'EGX30' || s === 'EGX:EGX30' || s === '^CASE30' || s === 'EGX:^CASE30') {
        return Object.assign({}, PRESET_BY_SYMBOL.get('EGX:EGX30'));
      }
      if (s.startsWith('EGX:')) {
        let ticker = s.slice(4).trim();
        if (ticker.endsWith('.CA')) ticker = ticker.slice(0, -3).trim();
        if (!ticker) return null;
        const canon = 'EGX:' + ticker;
        const preset = PRESET_BY_SYMBOL.get(canon);
        if (preset) return Object.assign({}, preset);
        return {
          symbol: canon,
          yahooSymbol: ticker + '.CA',
          baseAsset: ticker,
          quoteAsset: 'EGP',
          category: 'egx',
          feedLabel: 'EGX',
          displayTitle: ticker + ' / EGP',
          iconText: ticker.slice(0, 2),
          desc: ticker + '.CA · EGX · EGP'
        };
      }
      if (s.endsWith('.CA')) {
        const ticker = s.slice(0, -3).trim();
        if (!ticker) return null;
        const preset = PRESET_BY_YAHOO.get(s);
        return {
          symbol: s,
          yahooSymbol: s,
          baseAsset: ticker,
          quoteAsset: 'EGP',
          category: 'egx',
          feedLabel: 'EGX',
          displayTitle: ticker + ' / EGP',
          iconText: ticker.slice(0, 2),
          desc: preset ? preset.desc : (s + ' · EGX · EGP')
        };
      }

      // 2. Precious Metals & Commodities aliases & *=F futures
      const noPrefix = s.replace(/^(COMEX|NYMEX|OANDA|FX|TVC|FOREXCOM|CFD):/, '');
      const metalAlias = METAL_BY_ALIAS.get(noPrefix) || METAL_BY_ALIAS.get(s);
      if (metalAlias) {
        const cloned = Object.assign({}, metalAlias);
        if (noPrefix === 'XCUUSD' || noPrefix === 'XCU/USD' || noPrefix === 'XCU-USD') {
          cloned.symbol = 'XCUUSD';
        }
        return cloned;
      }
      if (/^[A-Z0-9._-]{1,12}=F$/.test(s)) {
        const preset = PRESET_BY_YAHOO.get(s);
        if (preset) return Object.assign({}, preset);
        const root = s.slice(0, -2);
        return {
          symbol: s,
          yahooSymbol: s,
          baseAsset: root,
          quoteAsset: 'USD',
          category: 'metals',
          feedLabel: 'METALS',
          displayTitle: root + ' / US Dollar',
          iconText: root.slice(0, 2),
          desc: s + ' · Futures · USD'
        };
      }

      // 3. Forex 6-letter fiat pairs (with/without FX: or =X) and direct *=X tickers
      const fx = parseFiatPair(s);
      if (fx) {
        return buildForexMeta(fx.base, fx.quote);
      }
      if (/^[A-Z0-9._-]{1,12}=X$/.test(s)) {
        const preset = PRESET_BY_YAHOO.get(s);
        if (preset) return Object.assign({}, preset);
        const core = s.slice(0, -2);
        const isShort = /^[A-Z]{3}$/.test(core);
        const base = isShort ? 'USD' : core;
        const quote = isShort ? core : 'USD';
        return {
          symbol: s,
          yahooSymbol: s,
          baseAsset: base,
          quoteAsset: quote,
          category: 'forex',
          feedLabel: 'FOREX',
          displayTitle: isShort ? ('USD / ' + core) : core,
          iconText: core.slice(0, 2),
          desc: s + ' · Forex · ' + quote
        };
      }

      return null;
    }

    function isEgxSymbol(sym) {
      return !!resolveSymbol(sym);
    }

    function getSymbolCategory(sym) {
      const r = resolveSymbol(sym);
      return r ? r.category : 'crypto';
    }

    function normalizeInputSymbol(rawSym) {
      const s = normalizeRaw(rawSym);
      if (!s) return s;
      const r = resolveSymbol(s);
      if (!r) return s;
      return r.symbol;
    }

    function getPrecision(sym, price) {
      const r = resolveSymbol(sym);
      if (!r) return 2;
      if (r.category === 'egx') {
        const num = Number(price);
        return (Number.isFinite(num) && Math.abs(num) < 2) ? 3 : 2;
      }
      if (r.category === 'metals') {
        if (r.yahooSymbol === 'HG=F') return 4;
        if (r.yahooSymbol === 'GC=F' || r.yahooSymbol === 'SI=F' || r.yahooSymbol === 'PL=F' || r.yahooSymbol === 'PA=F') {
          return 2;
        }
        const num = Number(price);
        return (Number.isFinite(num) && Math.abs(num) > 0 && Math.abs(num) < 10) ? 4 : 2;
      }
      // Forex pip precision
      if (r.quoteAsset === 'JPY' || r.baseAsset === 'JPY') return 3;
      if (r.quoteAsset === 'EGP' || r.baseAsset === 'EGP') return 2;
      return 5;
    }

    async function httpGetJson(url, timeoutMs = 12000) {
      const cap = window.Capacitor;
      const capHttp = cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform() && cap.Plugins && cap.Plugins.CapacitorHttp;
      if (capHttp && typeof capHttp.get === 'function') {
        const res = await capHttp.get({
          url,
          headers: {
            'User-Agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
            'Accept': 'application/json',
            'Connection': 'close'
          },
          connectTimeout: timeoutMs,
          readTimeout: timeoutMs
        });
        if (!res || res.status < 200 || res.status >= 300) {
          throw new Error('Yahoo Finance returned HTTP ' + (res ? res.status : 'error'));
        }
        return typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
      }

      const isGHPages = typeof window !== 'undefined' && window.location && window.location.hostname === 'elgharbawy85-design.github.io';
      const encodedUrl = encodeURIComponent(url);
      const candidates = isGHPages
        ? [
            `https://classiqa-proxy.elgharbawy85.workers.dev/?url=${encodedUrl}`,
            `https://corsproxy.io/?url=${encodedUrl}`,
            `https://api.allorigins.win/raw?url=${encodedUrl}`
          ]
        : [
            url,
            `https://classiqa-proxy.elgharbawy85.workers.dev/?url=${encodedUrl}`,
            `https://corsproxy.io/?url=${encodedUrl}`,
            `https://api.allorigins.win/raw?url=${encodedUrl}`
          ];

      let lastErr = null;
      for (const candidateUrl of candidates) {
        const ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), timeoutMs);
        try {
          const res = await fetch(candidateUrl, { signal: ctl.signal });
          if (!res.ok) {
            lastErr = new Error('Yahoo Finance returned HTTP ' + res.status);
            continue;
          }
          return await res.json();
        } catch (e) {
          lastErr = ctl.signal.aborted
            ? new Error('no answer within ' + Math.round(timeoutMs / 1000) + ' s')
            : e;
        } finally {
          clearTimeout(timer);
        }
      }
      throw lastErr || new Error('Failed to fetch');
    }

    async function fetchYahooChartRaw(yahooSymbol, yfInterval, yfRange, timeoutMs = 20000) {
      const cacheKey = `${yahooSymbol}|${yfInterval}|${yfRange}`;
      const recent = recentChartRaw.get(cacheKey);
      if (recent && (Date.now() - recent.ts) < 3000) {
        return recent.result;
      }
      if (inflightChartRaw.has(cacheKey)) {
        return inflightChartRaw.get(cacheKey);
      }
      const reqPromise = (async () => {
        const path = `/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?interval=${encodeURIComponent(yfInterval)}&range=${encodeURIComponent(yfRange)}`;
        const hosts = [YAHOO_HOSTS[0], YAHOO_HOSTS[1], YAHOO_HOSTS[0]];
        let lastErr = null;
        for (let i = 0; i < hosts.length; i++) {
          try {
            const data = await httpGetJson(hosts[i] + path, timeoutMs);
            if (data && data.chart && data.chart.error) {
              throw new Error(data.chart.error.description || data.chart.error.code || 'Yahoo chart error');
            }
            const result = data && data.chart && data.chart.result && data.chart.result[0];
            if (!result) throw new Error('Empty Yahoo Finance response for ' + yahooSymbol);
            recentChartRaw.set(cacheKey, { ts: Date.now(), result });
            return result;
          } catch (err) {
            lastErr = err;
            if (i < hosts.length - 1) {
              await new Promise(r => setTimeout(r, 300));
            }
          }
        }
        throw lastErr || new Error('Unable to reach Yahoo Finance');
      })();
      inflightChartRaw.set(cacheKey, reqPromise);
      try {
        return await reqPromise;
      } finally {
        inflightChartRaw.delete(cacheKey);
      }
    }

    function parseCleanBars(result) {
      const meta = (result && result.meta) || {};
      const timestamps = Array.isArray(result && result.timestamp) ? result.timestamp : [];
      const q = (result && result.indicators && result.indicators.quote && result.indicators.quote[0]) || {};
      const opens = q.open || [];
      const highs = q.high || [];
      const lows = q.low || [];
      const closes = q.close || [];
      const volumes = q.volume || [];

      const bars = [];
      let lastTime = -1;
      for (let i = 0; i < timestamps.length; i++) {
        const t = Number(timestamps[i]);
        const o = opens[i];
        const h = highs[i];
        const l = lows[i];
        const c = closes[i];
        if (!Number.isFinite(t) || o == null || h == null || l == null || c == null) continue;
        const roundYf = v => Math.round(Number(v) * 1000000) / 1000000;
        const open = roundYf(o), high = roundYf(h), low = roundYf(l), close = roundYf(c);
        if (!Number.isFinite(open) || !Number.isFinite(high) || !Number.isFinite(low) || !Number.isFinite(close)) continue;
        const rawVol = volumes[i];
        const volume = (rawVol != null && Number.isFinite(Number(rawVol))) ? Number(rawVol) : 0;
        const timeSec = Math.floor(t);
        if (timeSec < lastTime) continue;
        if (timeSec === lastTime && bars.length) {
          bars[bars.length - 1] = { time: timeSec, open, high, low, close, volume };
          continue;
        }
        lastTime = timeSec;
        bars.push({ time: timeSec, open, high, low, close, volume });
      }
      return { meta, bars };
    }

    function aggregateFixedBars(bars, bucketSec) {
      if (!bucketSec || !bars.length) return bars;
      const out = [];
      for (let i = 0; i < bars.length; i++) {
        const b = bars[i];
        const bucket = Math.floor(b.time / bucketSec) * bucketSec;
        const prev = out[out.length - 1];
        if (!prev || prev.time !== bucket) {
          out.push({ time: bucket, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume });
        } else {
          if (b.high > prev.high) prev.high = b.high;
          if (b.low < prev.low) prev.low = b.low;
          prev.close = b.close;
          prev.volume += b.volume;
        }
      }
      return out;
    }

    function getCairoDateParts(timeSec) {
      // Shift by +2h so Cairo trading days (10:00-14:30 EET) group cleanly without external TZ tables
      const d = new Date((timeSec + 7200) * 1000);
      return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), dow: d.getUTCDay() };
    }

    function aggregateCalendarBars(bars, mode) {
      if (!bars.length) return bars;
      const m = String(mode || '1d').match(/^(\d+)([dwM])$/);
      const num = m ? Math.max(1, parseInt(m[1], 10)) : 1;
      const unit = m ? m[2] : 'd';
      const out = [];
      let curKey = null;
      for (let i = 0; i < bars.length; i++) {
        const b = bars[i];
        const p = getCairoDateParts(b.time);
        let bucketSec;
        if (unit === 'M') {
          const mIdx = p.y * 12 + p.m;
          const bIdx = Math.floor(mIdx / num) * num;
          bucketSec = Date.UTC(Math.floor(bIdx / 12), bIdx % 12, 1) / 1000;
        } else if (unit === 'w') {
          const dayMidnight = Date.UTC(p.y, p.m, p.d) / 1000;
          // Anchor to Sunday (start of EGX trading week)
          const weekStart = dayMidnight - (p.dow * 86400);
          if (num === 1) {
            bucketSec = weekStart;
          } else {
            const wIdx = Math.floor((weekStart - 259200) / 604800);
            bucketSec = 259200 + Math.floor(wIdx / num) * num * 604800;
          }
        } else {
          const dayMidnight = Date.UTC(p.y, p.m, p.d) / 1000;
          if (num === 1) {
            bucketSec = dayMidnight;
          } else {
            const dayIdx = Math.floor(dayMidnight / 86400);
            bucketSec = Math.floor(dayIdx / num) * num * 86400;
          }
        }
        if (curKey !== bucketSec) {
          curKey = bucketSec;
          out.push({ time: bucketSec, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume });
        } else {
          const prev = out[out.length - 1];
          if (b.high > prev.high) prev.high = b.high;
          if (b.low < prev.low) prev.low = b.low;
          prev.close = b.close;
          prev.volume += b.volume;
        }
      }
      return out;
    }

    function computeQuoteSnapshot(resolved, meta, bars, yfRange, dailyFallbackBars) {
      const lastBar = bars.length ? bars[bars.length - 1] : null;
      const prevBar = bars.length >= 2 ? bars[bars.length - 2] : null;
      const metaPrice = Number(meta.regularMarketPrice);
      const metaTime = Number(meta.regularMarketTime);
      const metaFresh = !!(
        lastBar &&
        Number.isFinite(metaPrice) && metaPrice > 0 &&
        Number.isFinite(metaTime) && metaTime >= (lastBar.time - 172800)
      );

      let price = metaFresh ? metaPrice : (lastBar ? lastBar.close : (Number.isFinite(metaPrice) ? metaPrice : NaN));
      let prevClose = NaN;

      if (Number.isFinite(Number(meta.previousClose))) {
        prevClose = Number(meta.previousClose);
      } else if (Number.isFinite(Number(meta.regularMarketPreviousClose))) {
        prevClose = Number(meta.regularMarketPreviousClose);
      } else if (metaFresh && (yfRange === '1d' || yfRange === '5d') && Number.isFinite(Number(meta.chartPreviousClose)) && resolved.category === 'egx') {
        prevClose = Number(meta.chartPreviousClose);
      }

      if (!Number.isFinite(prevClose) && Array.isArray(dailyFallbackBars) && dailyFallbackBars.length >= 2) {
        prevClose = dailyFallbackBars[dailyFallbackBars.length - 2].close;
      }
      if (!Number.isFinite(prevClose)) {
        const cachedSnap = quoteCache.get(resolved.symbol);
        if (cachedSnap && Number.isFinite(cachedSnap.prevClose) && (Date.now() - cachedSnap.ts) < 300000) {
          prevClose = cachedSnap.prevClose;
        }
      }
      if (!Number.isFinite(prevClose) && prevBar) {
        prevClose = prevBar.close;
      }
      if (!Number.isFinite(prevClose) && lastBar) {
        prevClose = lastBar.open;
      }

      const change = (Number.isFinite(price) && Number.isFinite(prevClose)) ? (price - prevClose) : 0;
      const changePct = (Number.isFinite(change) && Number.isFinite(prevClose) && prevClose !== 0) ? (change / prevClose) * 100 : 0;

      const dayHigh = (metaFresh && Number.isFinite(Number(meta.regularMarketDayHigh))) ? Number(meta.regularMarketDayHigh) : (lastBar ? lastBar.high : NaN);
      const dayLow = (metaFresh && Number.isFinite(Number(meta.regularMarketDayLow))) ? Number(meta.regularMarketDayLow) : (lastBar ? lastBar.low : NaN);
      const dayVolume = (metaFresh && Number.isFinite(Number(meta.regularMarketVolume))) ? Number(meta.regularMarketVolume) : (lastBar ? lastBar.volume : 0);

      const snap = {
        symbol: resolved.symbol,
        yahooSymbol: resolved.yahooSymbol,
        category: resolved.category,
        currency: resolved.quoteAsset || meta.currency || 'USD',
        price,
        change,
        changePct,
        prevClose,
        dayHigh,
        dayLow,
        dayVolume,
        ts: Date.now()
      };
      quoteCache.set(resolved.symbol, snap);
      quoteCache.set(resolved.yahooSymbol, snap);
      return snap;
    }

    function getMapSpec(tf) {
      const raw = String(tf || '1d').trim();
      if (Object.prototype.hasOwnProperty.call(TIMEFRAME_MAP, raw)) return TIMEFRAME_MAP[raw];
      const lower = raw.toLowerCase();
      if (raw !== '1M' && !/^\d+M$/.test(raw) && Object.prototype.hasOwnProperty.call(TIMEFRAME_MAP, lower)) {
        return TIMEFRAME_MAP[lower];
      }
      const m = raw.match(/^(\d+)([mhdwM])$/);
      if (!m) return TIMEFRAME_MAP['1h'];
      const n = Math.max(1, parseInt(m[1], 10) || 1);
      const u = m[2];
      if (u === 'm') {
        if (n === 1) return TIMEFRAME_MAP['1m'];
        if (n === 2) return { yfInterval: '2m', yfRange: '1mo', aggSec: 0, aggCal: null };
        if (n === 5) return TIMEFRAME_MAP['5m'];
        if (n === 15) return TIMEFRAME_MAP['15m'];
        if (n === 30) return TIMEFRAME_MAP['30m'];
        if (n % 30 === 0) return { yfInterval: '30m', yfRange: '60d', aggSec: n * 60, aggCal: null };
        if (n % 15 === 0) return { yfInterval: '15m', yfRange: '60d', aggSec: n * 60, aggCal: null };
        if (n % 5 === 0) return { yfInterval: '5m', yfRange: '60d', aggSec: n * 60, aggCal: null };
        if (n % 2 === 0 && n <= 120) return { yfInterval: '2m', yfRange: '1mo', aggSec: n * 60, aggCal: null };
        return { yfInterval: '1m', yfRange: '7d', aggSec: n * 60, aggCal: null };
      }
      if (u === 'h') {
        if (n === 1) return TIMEFRAME_MAP['1h'];
        return { yfInterval: '1h', yfRange: n >= 8 ? '2y' : '1y', aggSec: n * 3600, aggCal: null };
      }
      if (u === 'd') {
        if (n === 1) return TIMEFRAME_MAP['1d'];
        return { yfInterval: '1d', yfRange: n >= 5 ? '10y' : '5y', aggSec: 0, aggCal: `${n}d` };
      }
      if (u === 'w') {
        if (n === 1) return TIMEFRAME_MAP['1w'];
        return { yfInterval: '1wk', yfRange: '10y', aggSec: 0, aggCal: `${n}w` };
      }
      if (u === 'M') {
        return { yfInterval: '1mo', yfRange: 'max', aggSec: 0, aggCal: `${n}M` };
      }
      return TIMEFRAME_MAP['1h'];
    }

    async function fetchCandles(sym, tf, timeoutMs = 20000) {
      const resolved = resolveSymbol(sym);
      if (!resolved) throw new Error('Unsupported market symbol: ' + sym);
      const spec = getMapSpec(tf);

      // ^CASE30 quirk: Yahoo returns only 1 bar for interval=1d / 1wk; fetch 1h 2y directly and aggregate cleanly
      if (resolved.yahooSymbol === '^CASE30' && spec.aggCal) {
        const isLongCal = /M$/.test(spec.aggCal) || (parseInt(spec.aggCal, 10) >= 3 && /w$/.test(spec.aggCal));
        const hourlyRaw = await fetchYahooChartRaw('^CASE30', isLongCal ? '1d' : '1h', isLongCal ? '10y' : '2y', timeoutMs);
        const parsedH = parseCleanBars(hourlyRaw);
        const bars = aggregateCalendarBars(parsedH.bars, spec.aggCal);
        if (!bars.length) throw new Error('No valid OHLCV candles returned for ^CASE30');
        const quote = computeQuoteSnapshot(resolved, parsedH.meta, bars, '2y', bars);
        return { resolved, meta: parsedH.meta, candles: bars, quote };
      }

      const raw = await fetchYahooChartRaw(resolved.yahooSymbol, spec.yfInterval, spec.yfRange, timeoutMs);
      let { meta, bars } = parseCleanBars(raw);
      let usedDailyFallback = null;

      if (resolved.yahooSymbol.endsWith('.CA') && bars.length < 25 && spec.yfInterval !== '1d' && spec.yfInterval !== '1wk' && spec.yfInterval !== '1mo') {
        // .CA equities on Yahoo only carry daily history; fall back to 1d 2y so indicators (EMA 169, MACD, RSI, SMC+) have full history
        try {
          const dailyRaw = await fetchYahooChartRaw(resolved.yahooSymbol, '1d', '2y', timeoutMs);
          const parsedD = parseCleanBars(dailyRaw);
          if (parsedD.bars.length > bars.length) {
            meta = parsedD.meta || meta;
            bars = parsedD.bars;
            usedDailyFallback = parsedD.bars;
          }
        } catch (_) {}
      }

      if (spec.aggSec && bars.length && !usedDailyFallback) {
        bars = aggregateFixedBars(bars, spec.aggSec);
      } else if (spec.aggCal && bars.length && !/^1[dw]$/.test(spec.aggCal)) {
        bars = aggregateCalendarBars(bars, spec.aggCal);
      }

      if (!bars.length) {
        throw new Error('No valid OHLCV candles returned for ' + resolved.yahooSymbol);
      }

      // Cap very dense intraday series (e.g. 5000+ 1m/5m/1h bars) to 1500 bars for snappy mobile Pine & chart rendering
      if (bars.length > 1500 && !spec.aggCal) {
        bars = bars.slice(-1500);
      }

      const quote = computeQuoteSnapshot(resolved, meta, bars, spec.yfRange, usedDailyFallback || (spec.yfInterval === '1d' ? bars : null));
      return { resolved, meta, candles: bars, quote };
    }

    async function pollLive(sym, tf, timeoutMs = 8000) {
      const resolved = resolveSymbol(sym);
      if (!resolved) return null;
      const spec = getMapSpec(tf);

      let pollIv = spec.yfInterval;
      let pollRng = spec.yfInterval === '1mo' ? '6mo' : (spec.yfInterval === '1wk' ? '1mo' : '5d');
      if (resolved.yahooSymbol === '^CASE30' && spec.aggCal) {
        pollIv = '1h';
        pollRng = /M$/.test(spec.aggCal) ? '6mo' : (/w$/.test(spec.aggCal) ? '1mo' : '5d');
      } else if (resolved.yahooSymbol.endsWith('.CA')) {
        pollIv = '1d';
        pollRng = /M$/.test(spec.aggCal || '') ? '6mo' : '1mo';
      }

      const raw = await fetchYahooChartRaw(resolved.yahooSymbol, pollIv, pollRng, timeoutMs);
      let { meta, bars } = parseCleanBars(raw);

      if (resolved.yahooSymbol === '^CASE30' && spec.aggCal) {
        bars = aggregateCalendarBars(bars, spec.aggCal);
      } else if (spec.aggSec && pollIv !== '1d') {
        bars = aggregateFixedBars(bars, spec.aggSec);
      } else if (spec.aggCal && !/^1[dw]$/.test(spec.aggCal)) {
        bars = aggregateCalendarBars(bars, spec.aggCal);
      }

      if (!bars.length) return null;
      const quote = computeQuoteSnapshot(resolved, meta, bars, pollRng, pollIv === '1d' ? bars : null);

      // Keep developing bar synced with fresh regularMarketPrice when available
      const last = bars[bars.length - 1];
      if (last && Number.isFinite(quote.price) && quote.price > 0) {
        const cloned = Object.assign({}, last, {
          close: quote.price,
          high: Math.max(last.high, quote.price),
          low: Math.min(last.low, quote.price)
        });
        bars[bars.length - 1] = cloned;
      }

      return { resolved, quote, tailCandles: bars.slice(-5) };
    }

    async function fetchQuote(sym, { force = false, timeoutMs = 8000 } = {}) {
      const resolved = resolveSymbol(sym);
      if (!resolved) return null;
      const cached = quoteCache.get(resolved.symbol);
      if (!force && cached && (Date.now() - cached.ts) < 4500) {
        return cached;
      }
      if (inflightQuotes.has(resolved.symbol)) {
        return inflightQuotes.get(resolved.symbol);
      }
      const p = (async () => {
        try {
          // 1h/5d gives reliable meta.previousClose for Forex, Metals, and ^CASE30; 1d/5d works for .CA stocks
          const iv = (resolved.yahooSymbol.endsWith('.CA')) ? '1d' : '1h';
          const raw = await fetchYahooChartRaw(resolved.yahooSymbol, iv, '5d', timeoutMs);
          const { meta, bars } = parseCleanBars(raw);
          return computeQuoteSnapshot(resolved, meta, bars, '5d', iv === '1d' ? bars : null);
        } finally {
          inflightQuotes.delete(resolved.symbol);
        }
      })();
      inflightQuotes.set(resolved.symbol, p);
      return p;
    }

    async function fetchPresetQuotes(symbols = ALL_PRESETS.map(p => p.symbol), opts = {}) {
      let targetList = symbols;
      if (typeof symbols === 'string') {
        const cat = symbols.toLowerCase();
        if (cat === 'egx') targetList = EGX_PRESETS.map(p => p.symbol);
        else if (cat === 'forex') targetList = FOREX_PRESETS.map(p => p.symbol);
        else if (cat === 'metals') targetList = METALS_PRESETS.map(p => p.symbol);
        else targetList = ALL_PRESETS.map(p => p.symbol);
      }
      const list = [...new Set(Array.isArray(targetList) ? targetList : [])];
      const results = new Map();
      let idx = 0;
      const concurrency = Math.min(5, Math.max(1, list.length));
      const workers = new Array(concurrency).fill(0).map(async () => {
        while (idx < list.length) {
          const s = list[idx++];
          try {
            const q = await fetchQuote(s, opts);
            if (q) {
              results.set(s, q);
              if (typeof opts.onQuote === 'function') {
                try { opts.onQuote(s, q); } catch (_) {}
              }
            }
          } catch (_) {}
        }
      });
      await Promise.all(workers);
      return results;
    }

    function getCachedQuote(sym) {
      const r = resolveSymbol(sym);
      if (!r) return null;
      return quoteCache.get(r.symbol) || quoteCache.get(r.yahooSymbol) || null;
    }

    return {
      PRESETS: EGX_PRESETS,
      EGX_PRESETS,
      EGX30_PRESETS,
      EGX70_PRESETS,
      FOREX_PRESETS,
      METALS_PRESETS,
      ALL_PRESETS,
      isEgxSymbol,
      getSymbolCategory,
      getPrecision,
      normalizeInputSymbol,
      resolveSymbol,
      fetchCandles,
      pollLive,
      fetchQuote,
      fetchPresetQuotes,
      getCachedQuote
    };
  }

  window.cqEgxProvider = initEgxProvider();

  /* =========================================================
     UNIFIED TRADINGVIEW-STYLE CIRCULAR SYMBOL AVATAR RESOLVER
     ========================================================= */
  const CRYPTO_ASSET_NAMES = {
    BTC: 'Bitcoin', ETH: 'Ethereum', SOL: 'Solana', BNB: 'BNB', XRP: 'XRP',
    ADA: 'Cardano', DOGE: 'Dogecoin', PEPE: 'Pepe', ENA: 'Ethena',
    THETA: 'Theta Network', AVAX: 'Avalanche', LINK: 'Chainlink', DOT: 'Polkadot',
    MATIC: 'Polygon', POL: 'Polygon', TRX: 'TRON', TON: 'Toncoin', SUI: 'Sui',
    SHIB: 'Shiba Inu', LTC: 'Litecoin', BCH: 'Bitcoin Cash', UNI: 'Uniswap',
    NEAR: 'NEAR Protocol', APT: 'Aptos', ARB: 'Arbitrum', OP: 'Optimism',
    ATOM: 'Cosmos', XLM: 'Stellar', FIL: 'Filecoin', AAVE: 'Aave',
    INJ: 'Injective', RENDER: 'Render', FET: 'Fetch.ai', WIF: 'dogwifhat',
    BONK: 'Bonk', FLOKI: 'Floki', SEI: 'Sei', TIA: 'Celestia', JUP: 'Jupiter',
    ICP: 'Internet Computer', ETC: 'Ethereum Classic', HBAR: 'Hedera',
    ALGO: 'Algorand', VET: 'VeChain', GRT: 'The Graph', RUNE: 'THORChain',
    MKR: 'Maker', LDO: 'Lido DAO', STX: 'Stacks', IMX: 'Immutable',
    GALA: 'Gala', SAND: 'The Sandbox', MANA: 'Decentraland', AXS: 'Axie Infinity',
    ORDI: 'ORDI', BOME: 'BOOK OF MEME', NOT: 'Notcoin', PAXG: 'PAX Gold'
  };

  const CRYPTO_BRAND_COLORS = {
    BTC: ['#F7931A', '#FFFFFF'], ETH: ['#627EEA', '#FFFFFF'], SOL: ['#0B0E14', '#14F195'],
    BNB: ['#F3BA2F', '#131722'], XRP: ['#181A20', '#FFFFFF'], ADA: ['#0099FF', '#FFFFFF'],
    DOGE: ['#C2A633', '#FFFFFF'], PEPE: ['#3D9947', '#FFFFFF'], ENA: ['#1F2937', '#FFFFFF'],
    THETA: ['#2AB8E6', '#FFFFFF'], AVAX: ['#E84142', '#FFFFFF'], LINK: ['#2A5ADA', '#FFFFFF'],
    DOT: ['#E6007A', '#FFFFFF'], MATIC: ['#8247E5', '#FFFFFF'], POL: ['#8247E5', '#FFFFFF'],
    TRX: ['#EB0029', '#FFFFFF'], TON: ['#0098EA', '#FFFFFF'], SUI: ['#4DA2FF', '#FFFFFF'],
    SHIB: ['#FFA409', '#131722'], LTC: ['#345D9D', '#FFFFFF'], UNI: ['#FF007A', '#FFFFFF'],
    NEAR: ['#111827', '#00EC97'], APT: ['#111827', '#FFFFFF'], ARB: ['#28A0F0', '#FFFFFF'],
    OP: ['#FF0420', '#FFFFFF'], ATOM: ['#2E3148', '#FFFFFF'], AAVE: ['#B6509E', '#FFFFFF']
  };

  const EGX_BRAND_MAP = {
    EGX30: { bg: '#0E7490', fg: '#FFFFFF', code: '30', name: 'EGX 30 Benchmark Index' },
    COMI:  { bg: '#004B87', fg: '#FFFFFF', code: 'CIB', name: 'Commercial International Bank (CIB)' },
    TMGH:  { bg: '#8B6F47', fg: '#FFFFFF', code: 'TMG', name: 'Talaat Moustafa Group' },
    HRHO:  { bg: '#C8102E', fg: '#FFFFFF', code: 'EFG', name: 'EFG Holding' },
    SWDY:  { bg: '#D92D20', fg: '#FFFFFF', code: 'SWD', name: 'Elsewedy Electric' },
    EAST:  { bg: '#B45309', fg: '#FFFFFF', code: 'EST', name: 'Eastern Company' },
    FWRY:  { bg: '#F59E0B', fg: '#0F172A', code: 'FWR', name: 'Fawry for Banking Technology' },
    EFIH:  { bg: '#1D4ED8', fg: '#FFFFFF', code: 'EFN', name: 'e-finance Investment Group' },
    ABUK:  { bg: '#059669', fg: '#FFFFFF', code: 'ABU', name: 'Abu Qir Fertilizers' },
    ETEL:  { bg: '#7C3AED', fg: '#FFFFFF', code: 'WE',  name: 'Telecom Egypt' },
    MTIE:  { bg: '#0284C7', fg: '#FFFFFF', code: 'MTI', name: 'MM Group for Industry' },
    SVCE:  { bg: '#64748B', fg: '#FFFFFF', code: 'SVC', name: 'South Valley Cement' },
    EGCH:  { bg: '#0D9488', fg: '#FFFFFF', code: 'KIM', name: 'Egyptian Chemical Industries (KIMA)' },
    CERA:  { bg: '#B91C1C', fg: '#FFFFFF', code: 'CER', name: 'Arabia Ceramic' }
  };

  const FALLBACK_CORP_PALETTE = [
    ['#1E40AF', '#FFFFFF'], ['#0F766E', '#FFFFFF'], ['#9333EA', '#FFFFFF'],
    ['#B45309', '#FFFFFF'], ['#BE123C', '#FFFFFF'], ['#0369A1', '#FFFFFF'],
    ['#4338CA', '#FFFFFF'], ['#15803D', '#FFFFFF']
  ];

  function hashBrandPair(str) {
    let h = 0;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
    return FALLBACK_CORP_PALETTE[Math.abs(h) % FALLBACK_CORP_PALETTE.length];
  }

  let cqSvgClipUid = 0;

  function renderCurrencyFlagSvg(code) {
    const c = String(code || 'USD').toUpperCase();
    const uid = 'cqf' + (++cqSvgClipUid);
    let inner = '';
    if (c === 'USD') {
      inner = `<rect width="24" height="24" fill="#B22234"/>` +
        `<rect y="3.5" width="24" height="2.4" fill="#FFF"/><rect y="8.3" width="24" height="2.4" fill="#FFF"/>` +
        `<rect y="13.1" width="24" height="2.4" fill="#FFF"/><rect y="17.9" width="24" height="2.4" fill="#FFF"/>` +
        `<rect width="11.5" height="12" fill="#3C3B6E"/>` +
        `<circle cx="3.5" cy="3.5" r="0.9" fill="#FFF"/><circle cx="7.5" cy="3.5" r="0.9" fill="#FFF"/>` +
        `<circle cx="5.5" cy="6" r="0.9" fill="#FFF"/><circle cx="3.5" cy="8.5" r="0.9" fill="#FFF"/><circle cx="7.5" cy="8.5" r="0.9" fill="#FFF"/>`;
    } else if (c === 'EUR') {
      inner = `<rect width="24" height="24" fill="#003399"/>` +
        `<circle cx="12" cy="5.5" r="1.1" fill="#FFCC00"/><circle cx="16.6" cy="7.4" r="1.1" fill="#FFCC00"/>` +
        `<circle cx="18.5" cy="12" r="1.1" fill="#FFCC00"/><circle cx="16.6" cy="16.6" r="1.1" fill="#FFCC00"/>` +
        `<circle cx="12" cy="18.5" r="1.1" fill="#FFCC00"/><circle cx="7.4" cy="16.6" r="1.1" fill="#FFCC00"/>` +
        `<circle cx="5.5" cy="12" r="1.1" fill="#FFCC00"/><circle cx="7.4" cy="7.4" r="1.1" fill="#FFCC00"/>`;
    } else if (c === 'GBP') {
      inner = `<rect width="24" height="24" fill="#012169"/>` +
        `<path d="M0 0L24 24M24 0L0 24" stroke="#FFF" stroke-width="4"/>` +
        `<path d="M0 0L24 24M24 0L0 24" stroke="#C8102E" stroke-width="2"/>` +
        `<path d="M12 0V24M0 12H24" stroke="#FFF" stroke-width="6"/>` +
        `<path d="M12 0V24M0 12H24" stroke="#C8102E" stroke-width="3.5"/>`;
    } else if (c === 'JPY') {
      inner = `<rect width="24" height="24" fill="#FFFFFF"/><circle cx="12" cy="12" r="5.6" fill="#BC002D"/>`;
    } else if (c === 'CHF') {
      inner = `<rect width="24" height="24" fill="#D52B1E"/>` +
        `<rect x="10" y="5.5" width="4" height="13" fill="#FFF"/><rect x="5.5" y="10" width="13" height="4" fill="#FFF"/>`;
    } else if (c === 'CAD') {
      inner = `<rect width="24" height="24" fill="#FFF"/>` +
        `<rect width="6" height="24" fill="#FF0000"/><rect x="18" width="6" height="24" fill="#FF0000"/>` +
        `<path d="M12 6.5L13.4 9.8L16.2 9L14.5 11.8L16.5 13L13.2 13.8L12.8 16.8L12 15.2L11.2 16.8L10.8 13.8L7.5 13L9.5 11.8L7.8 9L10.6 9.8Z" fill="#FF0000"/>`;
    } else if (c === 'AUD' || c === 'NZD') {
      const starCol = c === 'AUD' ? '#FFFFFF' : '#CC142B';
      inner = `<rect width="24" height="24" fill="#012169"/>` +
        `<rect width="12" height="12" fill="#012169"/>` +
        `<path d="M0 0L12 12M12 0L0 12" stroke="#FFF" stroke-width="2"/><path d="M6 0V12M0 6H12" stroke="#FFF" stroke-width="3"/>` +
        `<path d="M6 0V12M0 6H12" stroke="#C8102E" stroke-width="1.6"/>` +
        `<circle cx="18" cy="7" r="1.4" fill="${starCol}"/><circle cx="16.5" cy="13.5" r="1.4" fill="${starCol}"/><circle cx="19" cy="17.5" r="1.4" fill="${starCol}"/>`;
    } else if (c === 'EGP') {
      inner = `<rect width="24" height="8" fill="#CE1126"/><rect y="8" width="24" height="8" fill="#FFFFFF"/>` +
        `<rect y="16" width="24" height="8" fill="#111111"/><circle cx="12" cy="12" r="2.2" fill="#C09300"/>`;
    } else if (c === 'SAR') {
      inner = `<rect width="24" height="24" fill="#006C35"/>` +
        `<rect x="6" y="14.5" width="12" height="1.8" rx="0.9" fill="#FFF"/><path d="M7.5 9.5H16.5" stroke="#FFF" stroke-width="2" stroke-linecap="round"/>`;
    } else if (c === 'AED') {
      inner = `<rect x="6" width="18" height="8" fill="#00732F"/><rect x="6" y="8" width="18" height="8" fill="#FFFFFF"/>` +
        `<rect x="6" y="16" width="18" height="8" fill="#111111"/><rect width="7" height="24" fill="#FF0000"/>`;
    } else if (c === 'TRY') {
      inner = `<rect width="24" height="24" fill="#E30A17"/><circle cx="10.8" cy="12" r="4.8" fill="#FFF"/>` +
        `<circle cx="12.2" cy="12" r="3.8" fill="#E30A17"/><circle cx="15.8" cy="12" r="1.5" fill="#FFF"/>`;
    } else if (c === 'CNY') {
      inner = `<rect width="24" height="24" fill="#DE2910"/><circle cx="7.5" cy="7.5" r="2.6" fill="#FFDE00"/>` +
        `<circle cx="12.5" cy="5.5" r="0.9" fill="#FFDE00"/><circle cx="13.8" cy="8.5" r="0.9" fill="#FFDE00"/><circle cx="12" cy="11.2" r="0.9" fill="#FFDE00"/>`;
    } else {
      const [bg, fg] = hashBrandPair(c);
      inner = `<rect width="24" height="24" fill="${bg}"/>` +
        `<text x="12" y="15.2" text-anchor="middle" font-family="Inter,sans-serif" font-size="9" font-weight="800" fill="${fg}">${escapeHtml(c.slice(0, 2))}</text>`;
    }
    return `<svg viewBox="0 0 24 24" aria-hidden="true"><defs><clipPath id="${uid}"><circle cx="12" cy="12" r="12"/></clipPath></defs><g clip-path="url(#${uid})">${inner}</g></svg>`;
  }

  function renderMetalBullionSvg(kind) {
    if (kind === 'XAU' || kind === 'GOLD' || kind === 'GC=F') {
      return {
        bg: 'linear-gradient(145deg, #E8B931 0%, #D4A017 55%, #A6790A 100%)',
        fg: '#FFFFFF',
        code: 'AU',
        svg: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 17.5L7 12.5H17L19 17.5H5Z" fill="#FFF7D6" stroke="#8F6500" stroke-width="0.9" stroke-linejoin="round"/><path d="M7.5 11.5L9.3 6.8H14.7L16.5 11.5H7.5Z" fill="#FFFFFF" stroke="#8F6500" stroke-width="0.9" stroke-linejoin="round"/></svg>`
      };
    }
    if (kind === 'XAG' || kind === 'SILVER' || kind === 'SI=F') {
      return {
        bg: 'linear-gradient(145deg, #B4C0D0 0%, #8E9BAE 55%, #657285 100%)',
        fg: '#FFFFFF',
        code: 'AG',
        svg: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 17.5L7 12.5H17L19 17.5H5Z" fill="#E9EEF5" stroke="#4B5563" stroke-width="0.9" stroke-linejoin="round"/><path d="M7.5 11.5L9.3 6.8H14.7L16.5 11.5H7.5Z" fill="#FFFFFF" stroke="#4B5563" stroke-width="0.9" stroke-linejoin="round"/></svg>`
      };
    }
    if (kind === 'XPT' || kind === 'PLATINUM' || kind === 'PL=F') {
      return {
        bg: 'linear-gradient(145deg, #9BB0C4 0%, #6E7F91 55%, #4B5968 100%)',
        fg: '#FFFFFF',
        code: 'PT',
        svg: `<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="12,4.5 18.5,10 12,19.5 5.5,10" fill="none" stroke="#FFFFFF" stroke-width="1.7" stroke-linejoin="round"/><line x1="5.5" y1="10" x2="18.5" y2="10" stroke="#FFFFFF" stroke-width="1.4"/></svg>`
      };
    }
    if (kind === 'XPD' || kind === 'PALLADIUM' || kind === 'PA=F') {
      return {
        bg: 'linear-gradient(145deg, #8692B0 0%, #636E8A 55%, #465068 100%)',
        fg: '#FFFFFF',
        code: 'PD',
        svg: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16.5L8.2 11.5H15.8L18 16.5H6Z" fill="#E5E9F2" stroke="#374151" stroke-width="0.9" stroke-linejoin="round"/><text x="12" y="10" text-anchor="middle" font-family="Inter,sans-serif" font-size="6.5" font-weight="800" fill="#FFFFFF">Pd</text></svg>`
      };
    }
    return {
      bg: 'linear-gradient(145deg, #D9824C 0%, #B86B3B 55%, #844520 100%)',
      fg: '#FFFFFF',
      code: 'CU',
      svg: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 16.5L7.6 11.5H16.4L18.5 16.5H5.5Z" fill="#FFE4D1" stroke="#6B3414" stroke-width="0.9" stroke-linejoin="round"/><path d="M8.2 10.5L9.8 6.8H14.2L15.8 10.5H8.2Z" fill="#FFF3EB" stroke="#6B3414" stroke-width="0.9" stroke-linejoin="round"/></svg>`
    };
  }

  function extractCryptoBaseQuote(rawSym, meta) {
    const clean = String(rawSym || '').toUpperCase().trim();
    if (meta && meta.baseAsset && meta.quoteAsset) {
      return { base: String(meta.baseAsset).toUpperCase(), quote: String(meta.quoteAsset).toUpperCase() };
    }
    const m = clean.match(/^([A-Z0-9]{2,12}?)(USDT|USDC|FDUSD|BUSD|TUSD|BTC|ETH|BNB|USD)$/);
    if (m) return { base: m[1], quote: m[2] };
    return { base: clean, quote: 'USDT' };
  }

  function getSymbolDisplayInfo(sym, meta) {
    const clean = String(sym || '').toUpperCase().trim();
    const resolved = window.cqEgxProvider?.resolveSymbol?.(clean);
    if (resolved) {
      let desc = resolved.desc || resolved.displayTitle || resolved.symbol;
      if (resolved.category === 'egx') {
        const brand = EGX_BRAND_MAP[resolved.baseAsset];
        if (brand && brand.name) desc = brand.name;
      } else if (resolved.category === 'metals') {
        if (resolved.yahooSymbol === 'GC=F') desc = 'Gold Spot / U.S. Dollar';
        else if (resolved.yahooSymbol === 'SI=F') desc = 'Silver Spot / U.S. Dollar';
        else if (resolved.yahooSymbol === 'PL=F') desc = 'Platinum / U.S. Dollar';
        else if (resolved.yahooSymbol === 'PA=F') desc = 'Palladium / U.S. Dollar';
        else if (resolved.yahooSymbol === 'HG=F') desc = 'Copper / U.S. Dollar';
      }
      return {
        symbol: resolved.symbol,
        category: resolved.category,
        baseAsset: resolved.baseAsset,
        quoteAsset: resolved.quoteAsset,
        desc,
        badge: 'D'
      };
    }
    const { base, quote } = extractCryptoBaseQuote(clean, meta);
    const baseName = CRYPTO_ASSET_NAMES[base] || base;
    const quoteName = quote === 'USDT' ? 'TetherUS' : quote;
    return {
      symbol: clean,
      category: 'crypto',
      baseAsset: base,
      quoteAsset: quote,
      desc: `${baseName} / ${quoteName}`,
      badge: ''
    };
  }

  function getSymbolAvatarHtml(sym, meta) {
    const clean = String(sym || '').toUpperCase().trim();
    const resolved = window.cqEgxProvider?.resolveSymbol?.(clean);

    // 1. Precious Metals & Commodities
    if (resolved && resolved.category === 'metals') {
      if (['GC=F', 'SI=F', 'PL=F', 'PA=F', 'HG=F'].includes(resolved.yahooSymbol)) {
        const spec = renderMetalBullionSvg(resolved.baseAsset);
        return `<span class="cq-sym-avatar cq-sym-avatar--metal" style="--cq-av-bg:${spec.bg};--cq-av-fg:${spec.fg}"><span class="cq-av-sr">${escapeHtml(spec.code)}</span>${spec.svg}</span>`;
      }
      const [bg, fg] = hashBrandPair(resolved.baseAsset);
      const code = resolved.baseAsset.slice(0, 3);
      return `<span class="cq-sym-avatar cq-sym-avatar--stock" style="--cq-av-bg:${bg};--cq-av-fg:${fg}"><span class="cq-sym-avatar-fallback${code.length >= 3 ? ' is-sm' : ''}">${escapeHtml(code)}</span></span>`;
    }

    // 2. Forex Currency Pairs (Overlapping Dual-Currency Circular Flags)
    if (resolved && resolved.category === 'forex') {
      const base = resolved.baseAsset || 'USD';
      const quote = resolved.quoteAsset || 'USD';
      const srCode = (base.slice(0, 1) + quote.slice(0, 1)).toUpperCase();
      return `<span class="cq-sym-avatar cq-sym-avatar--forex"><span class="cq-av-sr">${escapeHtml(srCode)}</span><span class="cq-fx-dual"><span class="cq-fx-flag cq-fx-flag--base">${renderCurrencyFlagSvg(base)}</span><span class="cq-fx-flag cq-fx-flag--quote">${renderCurrencyFlagSvg(quote)}</span></span></span>`;
    }

    // 3. Egyptian Stocks (EGX:* / *.CA) & Equities
    if (resolved && resolved.category === 'egx') {
      const ticker = resolved.baseAsset || clean.replace(/^EGX:/, '').replace(/\.CA$/, '');
      const brand = EGX_BRAND_MAP[ticker];
      const [bg, fg] = brand ? [brand.bg, brand.fg] : hashBrandPair(ticker);
      const code = brand ? brand.code : ticker.slice(0, 4);
      if (ticker === 'EGX30') {
        const svg = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 17V13M9.5 17V10M14 17V7.5M18.5 17V5" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round"/></svg>`;
        return `<span class="cq-sym-avatar cq-sym-avatar--egx" style="--cq-av-bg:${bg};--cq-av-fg:${fg}"><span class="cq-av-sr">30</span>${svg}</span>`;
      }
      return `<span class="cq-sym-avatar cq-sym-avatar--egx" style="--cq-av-bg:${bg};--cq-av-fg:${fg}"><span class="cq-sym-avatar-fallback${code.length >= 3 ? ' is-sm' : ''}${code.length >= 4 ? ' is-xs' : ''}">${escapeHtml(code)}</span></span>`;
    }

    // 4. Crypto Assets (CoinCap @2x PNG -> spothq PNG -> styled brand monogram)
    const { base } = extractCryptoBaseQuote(clean, meta);
    const safeBase = base.replace(/[^A-Z0-9]/g, '');
    const baseLower = safeBase.toLowerCase();
    const [bg, fg] = CRYPTO_BRAND_COLORS[safeBase] || hashBrandPair(safeBase);
    const mono = safeBase.slice(0, safeBase.length <= 3 ? 3 : 2) || '?';
    const coinCapUrl = `https://assets.coincap.io/assets/icons/${baseLower}@2x.png`;
    const spothqUrl = `https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/128/color/${baseLower}.png`;
    const onErr = `if(!this.dataset.fb){this.dataset.fb='1';this.src='${spothqUrl}';}else{this.style.display='none';}`;
    return `<span class="cq-sym-avatar cq-sym-avatar--crypto" style="--cq-av-bg:${bg};--cq-av-fg:${fg}"><span class="cq-sym-avatar-fallback${mono.length >= 3 ? ' is-sm' : ''}">${escapeHtml(mono)}</span>${baseLower ? `<img class="cq-sym-avatar-img" src="${coinCapUrl}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="${onErr}" />` : ''}</span>`;
  }

  window.getSymbolAvatarHtml = getSymbolAvatarHtml;
  window.cqSymbolAvatar = {
    getSymbolAvatarHtml,
    getSymbolDisplayInfo
  };

  function initMobileEgxMarketUi() {
    const egx = window.cqEgxProvider;
    if (!egx) return;

    let wlFilterMode = 'all'; // 'all' | 'crypto' | 'egx' | 'forex' | 'metals'
    let searchFilterMode = 'all'; // 'all' | 'crypto' | 'egx' | 'forex' | 'metals'
    let exploreFilterMode = 'all'; // 'all' | 'metals' | 'forex' | 'egx'
    let customSearchTimer = null;
    let wlCustomSearchTimer = null;

    function fmtMarketPrice(sym, n) {
      const num = Number(n);
      if (!Number.isFinite(num)) return '—';
      const prec = egx.getPrecision(sym, num);
      return num.toLocaleString('en-US', { minimumFractionDigits: prec, maximumFractionDigits: prec });
    }

    function fmtMarketChg(sym, n, refPrice) {
      const num = Number(n);
      if (!Number.isFinite(num)) return '—';
      const prec = egx.getPrecision(sym, refPrice != null ? refPrice : num);
      return (num >= 0 ? '+' : '') + num.toLocaleString('en-US', { minimumFractionDigits: prec, maximumFractionDigits: prec });
    }

    function fmtPct(n) {
      if (!Number.isFinite(Number(n))) return '—';
      const v = Number(n);
      return (v >= 0 ? '+' : '') + v.toFixed(2) + '%';
    }

    function openSymbolFromMobile(sym) {
      if (typeof window.selectSymbol === 'function') {
        window.selectSymbol(sym);
      } else {
        const sel = document.getElementById('symbolSelect');
        if (sel) {
          if (![...sel.options].some(o => o.value === sym)) {
            const opt = document.createElement('option');
            opt.value = sym;
            opt.textContent = sym;
            sel.appendChild(opt);
          }
          sel.value = sym;
          sel.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }
      if (window.cqMobile) {
        window.cqMobile.closeSearch?.();
        window.cqMobile.setTab?.('chart');
      }
      if (window.cqLayout && window.innerWidth < 768) {
        window.cqLayout.closeDrawer?.();
      }
    }

    function matchesPresetFilter(p, q) {
      if (!q) return true;
      return (
        p.symbol.includes(q) ||
        p.yahooSymbol.includes(q) ||
        p.baseAsset.includes(q) ||
        p.quoteAsset.includes(q) ||
        p.displayTitle.toUpperCase().includes(q) ||
        p.desc.toUpperCase().includes(q) ||
        (Array.isArray(p.aliases) && p.aliases.some(a => a.includes(q)))
      );
    }

    /* ---------------- 1. Mobile Watchlist Filter & Multi-Asset Presets (< 768px) ---------------- */
    const wlSection = document.querySelector('#panelWatchlist .watchlist-section');
    const wlSearch = wlSection?.querySelector('.watchlist-search');
    const wlTable = wlSection?.querySelector('.watchlist-table');
    const wlBody = document.getElementById('watchlistBody');

    let wlFilterBar = document.getElementById('mobileWatchlistFilterBar');
    let egxWlSection = document.getElementById('mobileEgxWatchlistSection');

    if (wlSection && wlSearch && !wlFilterBar) {
      wlFilterBar = document.createElement('div');
      wlFilterBar.id = 'mobileWatchlistFilterBar';
      wlFilterBar.className = 'mobile-wl-filter-bar';
      wlFilterBar.setAttribute('role', 'tablist');
      wlFilterBar.setAttribute('aria-label', 'Watchlist market filter');
      wlFilterBar.innerHTML = `
        <button type="button" class="mobile-wl-filter-tab active" data-wl-market="all" role="tab" aria-selected="true" data-i18n="watchlist.filter_all">All</button>
        <button type="button" class="mobile-wl-filter-tab" data-wl-market="crypto" role="tab" aria-selected="false" data-i18n="watchlist.filter_crypto">Crypto</button>
        <button type="button" class="mobile-wl-filter-tab" data-wl-market="egx" role="tab" aria-selected="false" data-i18n="watchlist.filter_egx">EGX</button>
        <button type="button" class="mobile-wl-filter-tab" data-wl-market="forex" role="tab" aria-selected="false" data-i18n="watchlist.filter_forex">Forex</button>
        <button type="button" class="mobile-wl-filter-tab" data-wl-market="metals" role="tab" aria-selected="false" data-i18n="watchlist.filter_metals">Metals</button>
      `;
      wlSearch.insertAdjacentElement('afterend', wlFilterBar);
      if (window.cqI18n && typeof window.cqI18n.applyTranslations === 'function') {
        window.cqI18n.applyTranslations(wlFilterBar);
      }
    }

    if (wlSection && !egxWlSection) {
      egxWlSection = document.createElement('div');
      egxWlSection.id = 'mobileEgxWatchlistSection';
      egxWlSection.className = 'mobile-egx-wl-section';
      wlSection.appendChild(egxWlSection);
    }

    function applyWatchlistRowFilter() {
      if (!wlBody || window.innerWidth >= 768) {
        if (wlTable) wlTable.style.display = '';
        wlBody?.querySelectorAll('tr.wl-row').forEach(tr => { tr.style.display = ''; });
        return;
      }
      const rows = [...wlBody.querySelectorAll('tr.wl-row')];
      let visibleCount = 0;
      rows.forEach(tr => {
        const s = tr.dataset.symbol || '';
        const cat = egx.getSymbolCategory(s);
        const show = wlFilterMode === 'all' || cat === wlFilterMode;
        tr.style.display = show ? '' : 'none';
        if (show) visibleCount++;
      });
      if (wlTable) {
        wlTable.style.display = (wlFilterMode !== 'all' && wlFilterMode !== 'crypto' && visibleCount === 0) ? 'none' : '';
      }
      if (egxWlSection) {
        egxWlSection.hidden = wlFilterMode === 'crypto';
      }
    }

    function renderWatchlistPresetGroup(title, badge, presets, filterText, customMatch) {
      const items = presets.filter(p => matchesPresetFilter(p, filterText)).map(p => Object.assign({}, p));
      if (customMatch && !items.some(p => p.symbol === customMatch.symbol || p.yahooSymbol === customMatch.yahooSymbol)) {
        items.unshift(customMatch);
      }
      if (!items.length && !filterText) return '';
      const curSym = String(window.symbol || '').toUpperCase();
      return `
        <div class="mobile-wl-preset-group">
          <div class="mobile-egx-sec-head">
            <span class="mobile-egx-sec-title">${escapeHtml(title)}</span>
            <span class="mobile-egx-currency-badge">${escapeHtml(badge)}</span>
          </div>
          ${items.length ? `<table class="watchlist-table mobile-egx-table" aria-label="${escapeHtml(title)}">
            <tbody>
              ${items.map(p => {
                const q = egx.getCachedQuote(p.symbol);
                const hasQ = q && Number.isFinite(q.price);
                const cls = hasQ ? (q.change >= 0 ? 'positive' : 'negative') : '';
                const isFav = !!(window.cqFavorites && window.cqFavorites.has(p.symbol));
                const isActive = curSym === p.symbol || curSym === p.yahooSymbol;
                const info = getSymbolDisplayInfo(p.symbol, p);
                const avatar = getSymbolAvatarHtml(p.symbol, p);
                return `
                  <tr class="wl-row mobile-egx-wl-row${isActive ? ' active' : ''}" data-egx-sym="${escapeHtml(p.symbol)}">
                    <td class="wl-symbol">
                      <button type="button" class="wl-fav-btn${isFav ? ' active' : ''}" data-egx-fav="${escapeHtml(p.symbol)}" aria-label="${isFav ? 'Remove' : 'Save'} ${escapeHtml(p.symbol)}">${isFav ? '★' : '☆'}</button>
                      <i class="wl-symbol-dot"></i>
                      <span class="cq-wl-mob-avatar">${avatar}</span>
                      <div class="cq-wl-mob-title-wrap">
                        <div class="cq-wl-mob-title-row">
                          <span>${escapeHtml(p.symbol)}</span>
                          ${info.badge ? `<span class="cq-wl-badge-d">${escapeHtml(info.badge)}</span>` : ''}
                        </div>
                        <small class="cq-wl-mob-desc">${escapeHtml(info.desc)}</small>
                      </div>
                    </td>
                    <td>${hasQ ? fmtMarketPrice(p.symbol, q.price) : '—'}</td>
                    <td class="${cls}">${hasQ ? fmtMarketChg(p.symbol, q.change, q.price) : '—'}</td>
                    <td class="${cls}">${hasQ ? fmtPct(q.changePct) : '—'}</td>
                  </tr>`;
              }).join('')}
            </tbody>
          </table>` : `<div class="mobile-egx-empty">No matching ${escapeHtml(title.toLowerCase())}.</div>`}
        </div>
      `;
    }

    function renderMobileEgxWatchlist() {
      if (!egxWlSection) return;
      const filterText = (document.getElementById('wlFilter')?.value || '').trim().toUpperCase();
      if (wlFilterMode === 'crypto') {
        applyWatchlistRowFilter();
        return;
      }

      const customResolved = filterText ? egx.resolveSymbol(filterText) : null;
      const parts = [];
      if (wlFilterMode === 'all' || wlFilterMode === 'metals') {
        parts.push(renderWatchlistPresetGroup('Metals & Commodities', 'USD', egx.METALS_PRESETS, filterText, customResolved?.category === 'metals' ? customResolved : null));
      }
      if (wlFilterMode === 'all' || wlFilterMode === 'forex') {
        parts.push(renderWatchlistPresetGroup('Forex Pairs', 'FX', egx.FOREX_PRESETS, filterText, customResolved?.category === 'forex' ? customResolved : null));
      }
      if (wlFilterMode === 'all' || wlFilterMode === 'egx') {
        parts.push(renderWatchlistPresetGroup('EGX 30', 'EGP', egx.EGX30_PRESETS, filterText, customResolved?.category === 'egx' ? customResolved : null));
        parts.push(renderWatchlistPresetGroup('EGX 70', 'EGP', egx.EGX70_PRESETS, filterText, null));
      }

      egxWlSection.innerHTML = parts.join('') || '<div class="mobile-egx-empty">No matching presets.</div>';
      applyWatchlistRowFilter();

      if (customResolved && !egx.getCachedQuote(customResolved.symbol)) {
        clearTimeout(wlCustomSearchTimer);
        const targetSym = customResolved.symbol;
        wlCustomSearchTimer = setTimeout(async () => {
          try {
            await egx.fetchQuote(targetSym);
            const curVal = (document.getElementById('wlFilter')?.value || '').trim().toUpperCase();
            if (curVal && (curVal.includes(customResolved.baseAsset) || curVal === targetSym)) {
              renderMobileEgxWatchlist();
            }
          } catch (_) {}
        }, 250);
      }
    }

    function getActivePresetSymbols(mode) {
      if (mode === 'egx') return egx.EGX_PRESETS.map(p => p.symbol);
      if (mode === 'forex') return egx.FOREX_PRESETS.map(p => p.symbol);
      if (mode === 'metals') return egx.METALS_PRESETS.map(p => p.symbol);
      return egx.ALL_PRESETS.map(p => p.symbol);
    }

    wlFilterBar?.addEventListener('click', e => {
      const btn = e.target.closest('[data-wl-market]');
      if (!btn) return;
      wlFilterMode = btn.getAttribute('data-wl-market') || 'all';
      wlFilterBar.querySelectorAll('.mobile-wl-filter-tab').forEach(t => {
        const on = t === btn;
        t.classList.toggle('active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      renderMobileEgxWatchlist();
      if (wlFilterMode !== 'crypto') refreshEgxPresetQuotes(false, getActivePresetSymbols(wlFilterMode));
    });

    egxWlSection?.addEventListener('click', e => {
      const favBtn = e.target.closest('[data-egx-fav]');
      if (favBtn) {
        e.stopPropagation();
        const s = favBtn.getAttribute('data-egx-fav');
        window.cqFavorites?.toggle?.(s);
        renderMobileEgxWatchlist();
        renderMobileExploreEgx();
        return;
      }
      const row = e.target.closest('[data-egx-sym]');
      if (row) {
        openSymbolFromMobile(row.getAttribute('data-egx-sym'));
      }
    });

    document.getElementById('wlFilter')?.addEventListener('input', () => {
      if (window.innerWidth < 768) renderMobileEgxWatchlist();
    });

    if (wlBody) {
      const wlObs = new MutationObserver(() => {
        if (window.innerWidth < 768) applyWatchlistRowFilter();
      });
      wlObs.observe(wlBody, { childList: true });
    }

    /* ---------------- 2. Mobile Explore Presets (Metals, Forex, EGX) (< 768px) ---------------- */
    const explorePanel = document.querySelector('[data-mobile-panel="explore"]');
    let exploreEgxSection = document.getElementById('mobileExploreEgxSection');
    if (explorePanel && !exploreEgxSection) {
      exploreEgxSection = document.createElement('div');
      exploreEgxSection.id = 'mobileExploreEgxSection';
      exploreEgxSection.className = 'mobile-menu-group mobile-explore-egx';
      exploreEgxSection.style.marginTop = '12px';
      const placeholderCard = explorePanel.querySelector('.mobile-placeholder-card');
      if (placeholderCard) explorePanel.insertBefore(exploreEgxSection, placeholderCard);
      else explorePanel.appendChild(exploreEgxSection);
    }

    function renderExploreGroup(title, badge, presets) {
      return `
        <div class="mobile-explore-group">
          <div class="mobile-explore-egx-head">
            <span class="mobile-menu-group-label" style="padding:0">${escapeHtml(title)}</span>
            <span class="mobile-egx-currency-badge">${escapeHtml(badge)}</span>
          </div>
          ${presets.map(p => {
            const q = egx.getCachedQuote(p.symbol);
            const hasQ = q && Number.isFinite(q.price);
            const cls = hasQ ? (q.change >= 0 ? 'positive' : 'negative') : '';
            const isFav = !!(window.cqFavorites && window.cqFavorites.has(p.symbol));
            const info = getSymbolDisplayInfo(p.symbol, p);
            const avatar = getSymbolAvatarHtml(p.symbol, p);
            return `
              <div class="mobile-menu-item mobile-explore-egx-row cq-tv-row" data-egx-explore-sym="${escapeHtml(p.symbol)}" role="button" tabindex="0">
                <div class="cq-tv-row-left">
                  ${avatar}
                  <div class="cq-tv-row-meta">
                    <div class="cq-tv-row-title">
                      <strong>${escapeHtml(p.symbol)}</strong>
                      ${info.badge ? `<span class="cq-wl-badge-d">${escapeHtml(info.badge)}</span>` : ''}
                    </div>
                    <span class="cq-tv-row-desc">${escapeHtml(info.desc)}</span>
                  </div>
                </div>
                <div class="cq-tv-row-right">
                  <div class="cq-tv-row-price">
                    <strong>${hasQ ? fmtMarketPrice(p.symbol, q.price) : '—'}</strong>
                    <span class="${cls}">${hasQ ? fmtMarketChg(p.symbol, q.change, q.price) + ' ' + fmtPct(q.changePct) : escapeHtml(p.yahooSymbol)}</span>
                  </div>
                  <button type="button" class="search-fav-btn ${isFav ? 'active' : ''}" data-explore-fav="${escapeHtml(p.symbol)}" aria-pressed="${isFav ? 'true' : 'false'}" aria-label="${isFav ? 'Remove' : 'Save'} ${escapeHtml(p.symbol)}">${isFav ? '★' : '☆'}</button>
                </div>
              </div>`;
          }).join('')}
        </div>
      `;
    }

    function renderMobileExploreEgx() {
      if (!exploreEgxSection) return;
      const tabsHtml = `
        <div class="mobile-wl-filter-bar mobile-explore-filter-bar" role="tablist" aria-label="Explore market filter">
          <button type="button" class="mobile-wl-filter-tab${exploreFilterMode === 'all' ? ' active' : ''}" data-explore-market="all" role="tab" aria-selected="${exploreFilterMode === 'all'}">All</button>
          <button type="button" class="mobile-wl-filter-tab${exploreFilterMode === 'metals' ? ' active' : ''}" data-explore-market="metals" role="tab" aria-selected="${exploreFilterMode === 'metals'}">Metals</button>
          <button type="button" class="mobile-wl-filter-tab${exploreFilterMode === 'forex' ? ' active' : ''}" data-explore-market="forex" role="tab" aria-selected="${exploreFilterMode === 'forex'}">Forex</button>
          <button type="button" class="mobile-wl-filter-tab${exploreFilterMode === 'egx' ? ' active' : ''}" data-explore-market="egx" role="tab" aria-selected="${exploreFilterMode === 'egx'}">EGX</button>
        </div>
      `;
      const groups = [];
      if (exploreFilterMode === 'all' || exploreFilterMode === 'metals') {
        groups.push(renderExploreGroup('Precious Metals & Commodities', 'USD', egx.METALS_PRESETS));
      }
      if (exploreFilterMode === 'all' || exploreFilterMode === 'forex') {
        groups.push(renderExploreGroup('Forex Currency Pairs', 'FX', egx.FOREX_PRESETS));
      }
      if (exploreFilterMode === 'all' || exploreFilterMode === 'egx') {
        groups.push(renderExploreGroup('EGX 30 · Egyptian Stock Exchange', 'EGP', egx.EGX30_PRESETS));
        groups.push(renderExploreGroup('EGX 70 · Egyptian Stock Exchange', 'EGP', egx.EGX70_PRESETS));
      }
      exploreEgxSection.innerHTML = tabsHtml + groups.join('');
    }

    exploreEgxSection?.addEventListener('click', e => {
      const tab = e.target.closest('[data-explore-market]');
      if (tab) {
        exploreFilterMode = tab.getAttribute('data-explore-market') || 'all';
        renderMobileExploreEgx();
        refreshEgxPresetQuotes(false, getActivePresetSymbols(exploreFilterMode));
        return;
      }
      const favBtn = e.target.closest('[data-explore-fav]');
      if (favBtn) {
        e.stopPropagation();
        const s = favBtn.getAttribute('data-explore-fav');
        window.cqFavorites?.toggle?.(s);
        renderMobileExploreEgx();
        renderMobileEgxWatchlist();
        return;
      }
      const btn = e.target.closest('[data-egx-explore-sym]');
      if (!btn) return;
      openSymbolFromMobile(btn.getAttribute('data-egx-explore-sym'));
    });

    /* ---------------- 3. Mobile Symbol Search Multi-Market Filter & Live Lookup ---------------- */
    const searchSheet = document.getElementById('mobileSearchSheet');
    const searchInput = document.getElementById('mobileSearchInput');
    const searchResults = document.getElementById('mobileSearchResults');
    if (searchInput) {
      searchInput.placeholder = 'Search Crypto, Forex (EURUSD), Metals (XAUUSD) or EGX...';
    }
    const exploreSearchBtnLabel = document.querySelector('#mobileExploreSearchBtn span:first-child');
    if (exploreSearchBtnLabel) {
      exploreSearchBtnLabel.textContent = 'Search Crypto, Forex, Metals & EGX';
    }

    let searchTabsEl = document.getElementById('mobileSearchFilterTabs');
    if (searchSheet && searchResults && !searchTabsEl) {
      searchTabsEl = document.createElement('div');
      searchTabsEl.id = 'mobileSearchFilterTabs';
      searchTabsEl.className = 'mobile-wl-filter-bar mobile-search-filter-bar';
      searchTabsEl.setAttribute('role', 'tablist');
      searchTabsEl.innerHTML = `
        <button type="button" class="mobile-wl-filter-tab active" data-search-market="all" role="tab" aria-selected="true">All</button>
        <button type="button" class="mobile-wl-filter-tab" data-search-market="crypto" role="tab" aria-selected="false">Crypto</button>
        <button type="button" class="mobile-wl-filter-tab" data-search-market="egx" role="tab" aria-selected="false">EGX</button>
        <button type="button" class="mobile-wl-filter-tab" data-search-market="forex" role="tab" aria-selected="false">Forex</button>
        <button type="button" class="mobile-wl-filter-tab" data-search-market="metals" role="tab" aria-selected="false">Metals</button>
      `;
      searchResults.insertAdjacentElement('beforebegin', searchTabsEl);
    }

    function appendSearchMarketGroup(frag, title, badge, items) {
      if (!items.length) return;
      if (searchFilterMode === 'all') {
        const hdr = document.createElement('div');
        hdr.className = 'mobile-search-egx-header';
        hdr.innerHTML = `<span>${escapeHtml(title)}</span><span class="mobile-egx-currency-badge">${escapeHtml(badge)}</span>`;
        frag.appendChild(hdr);
      }
      items.forEach(item => {
        const cachedQ = egx.getCachedQuote(item.symbol);
        const hasQ = cachedQ && Number.isFinite(cachedQ.price);
        const cls = hasQ ? (cachedQ.change >= 0 ? 'positive' : 'negative') : '';
        const isFav = !!(window.cqFavorites && window.cqFavorites.has(item.symbol));
        const info = getSymbolDisplayInfo(item.symbol, item);
        const avatar = getSymbolAvatarHtml(item.symbol, item);

        const row = document.createElement('div');
        row.className = 'mobile-search-item mobile-search-egx-item cq-tv-row';
        row.setAttribute('data-mobile-egx-sym', item.symbol);
        row.innerHTML = `
          <div class="cq-tv-row-left">
            ${avatar}
            <div class="cq-tv-row-meta">
              <div class="cq-tv-row-title">
                <strong>${escapeHtml(item.symbol)}</strong>
                ${info.badge ? `<span class="cq-wl-badge-d">${escapeHtml(info.badge)}</span>` : ''}
                <span class="mobile-egx-currency-badge">${escapeHtml(item.quoteAsset)}</span>
              </div>
              <span class="cq-tv-row-desc">${escapeHtml(info.desc)}</span>
            </div>
          </div>
          <div class="cq-tv-row-right">
            <div class="mobile-search-egx-price cq-tv-row-price">
              <strong>${hasQ ? fmtMarketPrice(item.symbol, cachedQ.price) : '— ' + escapeHtml(item.quoteAsset)}</strong>
              <span class="${cls}">${hasQ ? fmtMarketChg(item.symbol, cachedQ.change, cachedQ.price) + ' ' + fmtPct(cachedQ.changePct) : 'Tap to load'}</span>
            </div>
            <button type="button" class="search-fav-btn ${isFav ? 'active' : ''}" data-fav-egx="${escapeHtml(item.symbol)}" aria-pressed="${isFav ? 'true' : 'false'}" aria-label="Toggle favorite ${escapeHtml(item.symbol)}">${isFav ? '★' : '☆'}</button>
          </div>
        `;
        frag.appendChild(row);
      });
    }

    function renderSearchEgxEntries(query) {
      if (!searchResults || window.innerWidth >= 768) return;
      const q = String(query || '').trim().toUpperCase();
      if (searchFilterMode === 'crypto') {
        searchResults.querySelectorAll('.mobile-search-egx-item, .mobile-search-egx-header').forEach(el => el.remove());
        return;
      }

      const customResolved = q ? egx.resolveSymbol(q) : null;
      const includeCat = cat => searchFilterMode === 'all' || searchFilterMode === cat;

      const metalsMatches = includeCat('metals')
        ? egx.METALS_PRESETS.filter(p => matchesPresetFilter(p, q) || q === 'METALS' || q === 'COMMODITIES').map(p => Object.assign({}, p))
        : [];
      const forexMatches = includeCat('forex')
        ? egx.FOREX_PRESETS.filter(p => matchesPresetFilter(p, q) || q === 'FOREX' || q === 'FX').map(p => Object.assign({}, p))
        : [];
      const egx30Matches = includeCat('egx')
        ? egx.EGX30_PRESETS.filter(p => matchesPresetFilter(p, q) || q === 'EGX' || q === 'EGX30' || q === 'EGX 30').map(p => Object.assign({}, p))
        : [];
      const egx70Matches = includeCat('egx')
        ? egx.EGX70_PRESETS.filter(p => matchesPresetFilter(p, q) || q === 'EGX' || q === 'EGX70' || q === 'EGX 70').map(p => Object.assign({}, p))
        : [];

      if (customResolved) {
        if (customResolved.category === 'metals' && includeCat('metals') && !metalsMatches.some(m => m.symbol === customResolved.symbol || m.yahooSymbol === customResolved.yahooSymbol)) {
          metalsMatches.unshift(customResolved);
        } else if (customResolved.category === 'forex' && includeCat('forex') && !forexMatches.some(m => m.symbol === customResolved.symbol || m.yahooSymbol === customResolved.yahooSymbol)) {
          forexMatches.unshift(customResolved);
        } else if (customResolved.category === 'egx' && includeCat('egx')
          && !egx30Matches.some(m => m.symbol === customResolved.symbol || m.yahooSymbol === customResolved.yahooSymbol)
          && !egx70Matches.some(m => m.symbol === customResolved.symbol || m.yahooSymbol === customResolved.yahooSymbol)) {
          egx30Matches.unshift(customResolved);
        }
      }

      const totalCount = metalsMatches.length + forexMatches.length + egx30Matches.length + egx70Matches.length;

      if (searchFilterMode !== 'all') {
        searchResults.innerHTML = '';
      } else {
        searchResults.querySelectorAll('.mobile-search-egx-item, .mobile-search-egx-header').forEach(el => el.remove());
      }

      if (!totalCount) {
        if (searchFilterMode === 'egx') {
          searchResults.innerHTML = '<div class="mobile-placeholder-card"><p>Type any EGX ticker like EGX:COMI or FWRY.CA.</p></div>';
        } else if (searchFilterMode === 'forex') {
          searchResults.innerHTML = '<div class="mobile-placeholder-card"><p>Type any 6-letter Forex pair like EURUSD, AUDJPY, EURCHF, or FX:GBPAUD.</p></div>';
        } else if (searchFilterMode === 'metals') {
          searchResults.innerHTML = '<div class="mobile-placeholder-card"><p>Type XAUUSD, GOLD, SILVER, PLATINUM, COPPER, or any *=F futures ticker.</p></div>';
        }
        return;
      }

      if (q && customResolved) {
        const emptyCard = searchResults.querySelector('.mobile-placeholder-card');
        if (emptyCard) emptyCard.remove();
      }

      const frag = document.createDocumentFragment();
      appendSearchMarketGroup(frag, 'Precious Metals & Commodities', 'USD', metalsMatches);
      appendSearchMarketGroup(frag, 'Forex Currency Pairs', 'FX', forexMatches);
      appendSearchMarketGroup(frag, 'EGX 30 · Egyptian Stock Exchange', 'EGP', egx30Matches);
      appendSearchMarketGroup(frag, 'EGX 70 · Egyptian Stock Exchange', 'EGP', egx70Matches);

      if (searchFilterMode === 'all' && q && customResolved) {
        searchResults.prepend(frag);
      } else {
        searchResults.appendChild(frag);
      }

      // Fetch live price for custom typed Forex / Metals / EGX ticker (debounced)
      if (customResolved && !egx.getCachedQuote(customResolved.symbol)) {
        clearTimeout(customSearchTimer);
        const targetSym = customResolved.symbol;
        customSearchTimer = setTimeout(async () => {
          try {
            await egx.fetchQuote(targetSym);
            const curQ = String(searchInput?.value || '').trim().toUpperCase();
            if (searchSheet && !searchSheet.hidden && curQ) {
              renderSearchEgxEntries(searchInput?.value || '');
            }
          } catch (_) {}
        }, 250);
      }
    }

    searchResults?.addEventListener('click', e => {
      const favBtn = e.target.closest('[data-fav-egx]');
      if (favBtn) {
        e.stopPropagation();
        const s = favBtn.getAttribute('data-fav-egx');
        const on = window.cqFavorites?.toggle?.(s);
        favBtn.classList.toggle('active', !!on);
        favBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
        favBtn.textContent = on ? '★' : '☆';
        renderMobileEgxWatchlist();
        renderMobileExploreEgx();
        return;
      }
      const row = e.target.closest('[data-mobile-egx-sym]');
      if (row) {
        openSymbolFromMobile(row.getAttribute('data-mobile-egx-sym'));
      }
    });

    searchTabsEl?.addEventListener('click', e => {
      const btn = e.target.closest('[data-search-market]');
      if (!btn) return;
      searchFilterMode = btn.getAttribute('data-search-market') || 'all';
      searchTabsEl.querySelectorAll('.mobile-wl-filter-tab').forEach(t => {
        const on = t === btn;
        t.classList.toggle('active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      if (window.cqMobile?.refreshSearch) window.cqMobile.refreshSearch();
      renderSearchEgxEntries(searchInput?.value || '');
      if (searchFilterMode !== 'crypto') refreshEgxPresetQuotes(false, getActivePresetSymbols(searchFilterMode));
    });

    searchInput?.addEventListener('keydown', e => {
      if (e.key === 'Enter' && window.innerWidth < 768) {
        const val = String(searchInput.value || '').trim().toUpperCase();
        if (egx.isEgxSymbol(val)) {
          e.preventDefault();
          openSymbolFromMobile(val);
        }
      }
    });

    // Hook cqMobile.openSearch & refreshSearch without breaking desktop
    if (window.cqMobile && typeof window.cqMobile.refreshSearch === 'function') {
      const origRefreshSearch = window.cqMobile.refreshSearch;
      window.cqMobile.refreshSearch = () => {
        origRefreshSearch();
        renderSearchEgxEntries(searchInput ? searchInput.value : '');
      };
    }
    searchInput?.addEventListener('input', e => {
      if (window.innerWidth < 768) renderSearchEgxEntries(e.target.value);
    });
    if (searchSheet) {
      const searchObs = new MutationObserver(() => {
        if (!searchSheet.hidden && window.innerWidth < 768) {
          renderSearchEgxEntries(searchInput ? searchInput.value : '');
          refreshEgxPresetQuotes(false, getActivePresetSymbols(searchFilterMode));
        }
      });
      searchObs.observe(searchSheet, { attributes: true, attributeFilter: ['hidden'] });
    }

    async function refreshEgxPresetQuotes(force = false, targetSymbols = null) {
      try {
        const list = Array.isArray(targetSymbols) && targetSymbols.length
          ? targetSymbols
          : egx.ALL_PRESETS.map(p => p.symbol);
        await egx.fetchPresetQuotes(list, { force });
        renderMobileEgxWatchlist();
        renderMobileExploreEgx();
        if (searchSheet && !searchSheet.hidden) {
          renderSearchEgxEntries(searchInput ? searchInput.value : '');
        }
      } catch (_) {}
    }

    // Trigger preset quote fetch only when user opens Watchlist or Explore on mobile
    const rightDrawerEl = document.getElementById('rightDrawer');
    if (rightDrawerEl) {
      const drawerObs = new MutationObserver(() => {
        if (!rightDrawerEl.hidden && window.innerWidth < 768) {
          renderMobileEgxWatchlist();
          if (wlFilterMode !== 'crypto') refreshEgxPresetQuotes(false, getActivePresetSymbols(wlFilterMode));
        }
      });
      drawerObs.observe(rightDrawerEl, { attributes: true, attributeFilter: ['hidden'] });
    }

    const tabSheetEl = document.getElementById('mobileTabSheet');
    if (tabSheetEl) {
      const tabObs = new MutationObserver(() => {
        if (!tabSheetEl.hidden && explorePanel && !explorePanel.hidden && window.innerWidth < 768) {
          renderMobileExploreEgx();
          refreshEgxPresetQuotes(false, getActivePresetSymbols(exploreFilterMode));
        }
      });
      tabObs.observe(tabSheetEl, { attributes: true, attributeFilter: ['hidden'] });
      if (explorePanel) {
        const expObs = new MutationObserver(() => {
          if (!explorePanel.hidden && window.innerWidth < 768) {
            renderMobileExploreEgx();
            refreshEgxPresetQuotes(false, getActivePresetSymbols(exploreFilterMode));
          }
        });
        expObs.observe(explorePanel, { attributes: true, attributeFilter: ['hidden'] });
      }
    }

    renderMobileEgxWatchlist();
    renderMobileExploreEgx();
    if (typeof window.syncMobileHeaderMeta === 'function') window.syncMobileHeaderMeta();
    if (typeof window.renderWatchlist === 'function') window.renderWatchlist();

    window.cqMobileEgx = {
      refreshPresetQuotes: refreshEgxPresetQuotes,
      renderWatchlist: renderMobileEgxWatchlist,
      renderExplore: renderMobileExploreEgx,
      getSymbolAvatarHtml,
      getSymbolDisplayInfo
    };
  }

  function initMobileDashboardController() {
    const rightDrawer = document.getElementById('rightDrawer');
    const panelWatchlist = document.getElementById('panelWatchlist');
    const brandBtn = document.getElementById('mobileDashboardBrandBtn');
    const biasBtn = document.getElementById('mobileDashboardBiasBtn');
    const biasValEl = document.getElementById('mobileDashboardBiasVal');
    const fngBtn = document.getElementById('mobileDashboardFngBtn');
    const fngScoreEl = document.getElementById('mobileDashboardFngScore');
    const fngLabelEl = document.getElementById('mobileDashboardFngLabel');
    const fngDotEl = document.getElementById('mobileDashboardFngDot');

    function syncDrawerModeAttr() {
      if (!rightDrawer) return;
      const isWl = panelWatchlist && !panelWatchlist.hidden;
      rightDrawer.setAttribute('data-mobile-drawer', isWl ? 'watchlist' : 'mti');
      if (isWl && window.innerWidth < 768) {
        if (window.MTIEngine && window.symbol && window.MTIEngine.htf?.loadedFor !== String(window.symbol).toUpperCase() && window.MTIEngine.htf?.loadingFor !== String(window.symbol).toUpperCase()) {
          window.MTIEngine.loadAll(window.symbol);
        }
        syncDashboardBias();
        syncDashboardFng();
      }
    }

    function computeLiveMarketBias() {
      const mti = window.MTIEngine;
      if (mti && mti.htf && mti.htf.rows) {
        const states = ['1w', '1d', '4h']
          .map(tf => mti.htf.rows[tf]?.result?.state)
          .filter(s => s === 'up' || s === 'down' || s === 'range');
        if (states.length > 0) {
          const up = states.filter(s => s === 'up').length;
          const down = states.filter(s => s === 'down').length;
          if (up > down && (up >= 2 || down === 0)) return { text: 'Bullish', cls: 'is-bullish' };
          if (down > up && (down >= 2 || up === 0)) return { text: 'Bearish', cls: 'is-bearish' };
          return { text: 'Neutral', cls: 'is-neutral' };
        }
      }

      // Live fallback from active chart candles (EMA 21/55 trend) while HTF candles load
      const c = Array.isArray(window.candles) ? window.candles : [];
      if (c.length >= 166 && window.HtfBias && typeof window.HtfBias.biasTrend === 'function') {
        const tr = window.HtfBias.biasTrend(c.slice(0, -1));
        if (tr && tr.state === 'up') return { text: 'Bullish', cls: 'is-bullish' };
        if (tr && tr.state === 'down') return { text: 'Bearish', cls: 'is-bearish' };
        if (tr && tr.state === 'range') return { text: 'Neutral', cls: 'is-neutral' };
      } else if (c.length >= 56 && window.HtfBias && typeof window.HtfBias.ema === 'function') {
        const closes = c.slice(0, -1).map(b => b.close);
        const f = window.HtfBias.ema(closes, 21);
        const s = window.HtfBias.ema(closes, 55);
        const last = closes.length - 1;
        if (Number.isFinite(f[last]) && Number.isFinite(s[last])) {
          if (closes[last] > f[last] && f[last] > s[last]) return { text: 'Bullish', cls: 'is-bullish' };
          if (closes[last] < f[last] && f[last] < s[last]) return { text: 'Bearish', cls: 'is-bearish' };
          return { text: 'Neutral', cls: 'is-neutral' };
        }
      }

      return { text: 'Loading…', cls: 'is-loading' };
    }

    function tr(key, fallback) {
      return (window.cqI18n && typeof window.cqI18n.t === 'function') ? window.cqI18n.t(key, fallback) : fallback;
    }

    function translateZoneLabel(label) {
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

    function syncDashboardBias() {
      if (!biasValEl) return;
      const b = computeLiveMarketBias();
      const biasKeyMap = {
        'Bullish': 'bias.bullish',
        'Bearish': 'bias.bearish',
        'Neutral': 'bias.neutral'
      };
      const localizedText = biasKeyMap[b.text] ? tr(biasKeyMap[b.text], b.text) : b.text;
      biasValEl.textContent = localizedText;
      biasValEl.className = 'mob-dash-bias-val ' + b.cls;
      if (biasBtn) {
        biasBtn.setAttribute('aria-label', `${tr('header.market_bias', 'Market Bias')}: ${localizedText}.`);
      }
    }

    function fngSentimentColor(score, key) {
      if (key === 'extreme-greed' || key === 'greed' || (Number.isFinite(score) && score >= 51)) return '#00c853';
      if (key === 'neutral' || score === 50) return '#f59e0b';
      if (key === 'fear' || key === 'extreme-fear' || (Number.isFinite(score) && score < 50)) return '#f23645';
      return '#8aa5ba';
    }

    function syncDashboardFng(detail) {
      if (!fngScoreEl || !fngLabelEl) return;
      let data = detail;
      if (!data && window.FearAndGreedAPI && typeof window.FearAndGreedAPI.getCache === 'function') {
        data = window.FearAndGreedAPI.getCache();
      }
      if (!data) {
        const domNum = document.getElementById('fngScoreNum')?.textContent?.trim();
        const domLbl = document.getElementById('fngScoreLabel')?.textContent?.trim();
        if (domNum && domNum !== '--' && domNum !== '…') {
          if (domNum === 'N/A') {
            data = { value: null, error: 'Unavailable' };
          } else {
            const parsed = parseInt(domNum, 10);
            if (Number.isFinite(parsed)) {
              data = { value: parsed, valueClassification: domLbl || '' };
            }
          }
        }
      }

      if (!data) {
        fngScoreEl.textContent = '--';
        fngLabelEl.textContent = 'Loading…';
        fngLabelEl.style.color = '#8aa5ba';
        if (fngDotEl) { fngDotEl.setAttribute('cx', '40'); fngDotEl.setAttribute('cy', '10'); }
        return;
      }

      if (data.error || data.value === null || !Number.isFinite(Number(data.value))) {
        fngScoreEl.textContent = 'N/A';
        fngLabelEl.textContent = 'Unavailable';
        fngLabelEl.style.color = '#8aa5ba';
        if (fngDotEl) { fngDotEl.setAttribute('cx', '40'); fngDotEl.setAttribute('cy', '10'); }
        return;
      }

      const score = Math.max(0, Math.min(100, Number(data.value)));
      const rawLabel = data.valueClassification || (window.FearAndGreedAPI?.classify?.(score)?.label) || '';
      const label = translateZoneLabel(rawLabel);
      const color = fngSentimentColor(score, data.key);

      fngScoreEl.textContent = String(score);
      fngLabelEl.textContent = label;
      fngLabelEl.style.color = color;

      if (fngDotEl) {
        const theta = Math.PI * (1 - score / 100);
        const cx = 40 + 30 * Math.cos(theta);
        const cy = 40 - 30 * Math.sin(theta);
        fngDotEl.setAttribute('cx', cx.toFixed(1));
        fngDotEl.setAttribute('cy', cy.toFixed(1));
      }
      if (fngBtn) {
        fngBtn.setAttribute('aria-label', `Fear and Greed Index: ${score} ${label}`);
      }
    }

    window.addEventListener('cq:lang-changed', () => {
      syncDashboardBias();
      syncDashboardFng();
    });

    brandBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (window.FearGreedWidget?.closeCard) window.FearGreedWidget.closeCard(false);
      if (window.cqMobile?.setTab) window.cqMobile.setTab('chart');
      else window.cqLayout?.closeDrawer?.();
    });

    biasBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (window.FearGreedWidget?.closeCard) window.FearGreedWidget.closeCard(false);
      if (window.cqLayout?.openDrawer) window.cqLayout.openDrawer('mti');
      if (window.MTIEngine && window.symbol) window.MTIEngine.loadAll(window.symbol);
    });

    fngBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (window.FearGreedWidget && typeof window.FearGreedWidget.toggleCard === 'function') {
        window.FearGreedWidget.toggleCard(fngBtn);
        if (fngScoreEl?.textContent === 'N/A' && typeof window.FearGreedWidget.refresh === 'function') {
          window.FearGreedWidget.refresh(true);
        }
      }
    });

    if (rightDrawer && panelWatchlist) {
      const obs = new MutationObserver(syncDrawerModeAttr);
      obs.observe(rightDrawer, { attributes: true, attributeFilter: ['hidden'] });
      obs.observe(panelWatchlist, { attributes: true, attributeFilter: ['hidden'] });
    }

    window.addEventListener('classiqa:bias-updated', syncDashboardBias);
    window.addEventListener('classiqa:symbol-changed', () => {
      syncDashboardBias();
      if (window.cqMobileEgx?.renderWatchlist && window.innerWidth < 768) {
        window.cqMobileEgx.renderWatchlist();
      }
    });
    window.addEventListener('classiqa:fng-updated', (e) => syncDashboardFng(e?.detail));

    syncDrawerModeAttr();
    syncDashboardBias();
    syncDashboardFng();

    window.cqMobileDashboard = {
      syncBias: syncDashboardBias,
      syncFng: syncDashboardFng,
      syncDrawerMode: syncDrawerModeAttr
    };
  }

  function initMobileAboutPage() {
    if (document.getElementById('mobileAboutPage')) return;

    const verInfo = (window.CQ_APP_VERSION && typeof window.CQ_APP_VERSION === 'object')
      ? window.CQ_APP_VERSION
      : {};
    const currentYear = new Date().getFullYear();
    const versionStr = verInfo.version ? `Version v${verInfo.version}` : 'Version';
    const dateStr = verInfo.date || String(currentYear);
    const commitStr = verInfo.commit || '';
    const displayLabel = verInfo.displayLabel || (verInfo.version ? `${versionStr} \u2022 ${dateStr}` : dateStr);
    const buildTooltip = commitStr ? `${displayLabel} (${commitStr})` : displayLabel;

    const aboutEl = document.createElement('section');
    aboutEl.id = 'mobileAboutPage';
    aboutEl.className = 'mobile-about-page';
    aboutEl.setAttribute('role', 'dialog');
    aboutEl.setAttribute('aria-modal', 'true');
    aboutEl.setAttribute('aria-labelledby', 'mobileAboutHeaderTitle');
    aboutEl.hidden = true;

    aboutEl.innerHTML = `
      <header class="mob-about-header">
        <button type="button" class="mob-about-back-btn" id="mobileAboutBackBtn" aria-label="Back to Menu">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
        <h1 class="mob-about-title" id="mobileAboutHeaderTitle">About</h1>
        <button type="button" class="mob-about-info-btn" id="mobileAboutInfoBtn" aria-label="Attribution and Open-Source Notices" title="${escapeHtml('Attribution & Open-Source Notices — ' + buildTooltip)}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="1.9"/><line x1="12" y1="10.8" x2="12" y2="16.2" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/><circle cx="12" cy="7.6" r="1.25" fill="currentColor"/></svg>
        </button>
      </header>

      <div class="mob-about-scroll" id="mobileAboutScroll">
        <div class="mob-about-bg-candles" aria-hidden="true">
          <svg viewBox="0 0 360 220" preserveAspectRatio="none">
            <g class="mob-about-bg-c-left" fill="currentColor" stroke="currentColor" stroke-width="1.5">
              <line x1="14" y1="78" x2="14" y2="152"/><rect x="10" y="96" width="8" height="36" rx="1"/>
              <line x1="28" y1="62" x2="28" y2="142"/><rect x="24" y="84" width="8" height="38" rx="1"/>
              <line x1="42" y1="90" x2="42" y2="164"/><rect x="38" y="108" width="8" height="34" rx="1"/>
              <line x1="56" y1="70" x2="56" y2="148"/><rect x="52" y="92" width="8" height="32" rx="1"/>
              <line x1="70" y1="98" x2="70" y2="176"/><rect x="66" y="114" width="8" height="40" rx="1"/>
            </g>
            <g class="mob-about-bg-c-right" fill="currentColor" stroke="currentColor" stroke-width="1.5">
              <line x1="292" y1="104" x2="292" y2="178"/><rect x="288" y="122" width="8" height="34" rx="1"/>
              <line x1="306" y1="84" x2="306" y2="162"/><rect x="302" y="100" width="8" height="40" rx="1"/>
              <line x1="320" y1="70" x2="320" y2="152"/><rect x="316" y="88" width="8" height="42" rx="1"/>
              <line x1="334" y1="92" x2="334" y2="168"/><rect x="330" y="106" width="8" height="38" rx="1"/>
              <line x1="348" y1="60" x2="348" y2="144"/><rect x="344" y="78" width="8" height="44" rx="1"/>
            </g>
          </svg>
        </div>

        <div class="mob-about-hero">
          <div class="mob-about-brand-row">
            <div class="mob-about-logo-frame">
              <img src="mobile/classiqa_logo.png" alt="ClassiQa Chart logo" class="mob-about-logo-img" />
            </div>
            <div class="mob-about-brand-divider" aria-hidden="true"></div>
            <div class="mob-about-brand-text">
              <div class="mob-about-brand-name" dir="ltr">ClassiQa <span class="mob-about-brand-accent">Chart</span></div>
              <div class="mob-about-brand-sub" data-i18n="about.subtitle">Professional Multi-Asset Charting Platform</div>
            </div>
          </div>

          <div class="mob-about-version-pill" id="mobileAboutVersionPill" title="${escapeHtml(buildTooltip)}" data-commit="${escapeHtml(commitStr)}">
            ${verInfo.version && verInfo.date
              ? `<span data-i18n="about.version_prefix">Version</span> <span dir="ltr">${escapeHtml(verInfo.version)}</span> <span class="mob-about-version-dot" aria-hidden="true">\u2022</span> <span>${escapeHtml(dateStr)}</span>`
              : `<span>${escapeHtml(displayLabel)}</span>`}
          </div>

          <p class="mob-about-intro" data-i18n="about.intro">
            ClassiQa Chart is a powerful and easy-to-use multi-market charting platform covering financial markets, forex, metals, and crypto — designed for traders who want more insights, better tools.
          </p>
        </div>

        <section class="mob-about-card mob-about-features-card" aria-label="Key Features">
          <div class="mob-about-card-head mob-about-card-head-gold">
            <svg class="mob-about-head-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 2.4l2.85 5.78 6.38.93-4.62 4.5 1.09 6.36L12 16.96l-5.7 3.01 1.09-6.36-4.62-4.5 6.38-.93L12 2.4z" fill="currentColor"/>
            </svg>
            <h2 data-i18n="about.key_features">Key Features</h2>
          </div>

          <div class="mob-about-features-grid">
            <div class="mob-about-feat-col">
              <div class="mob-about-feat-item">
                <span class="mob-about-feat-icon is-cyan" aria-hidden="true">
                  <svg viewBox="0 0 24 24"><line x1="6" y1="4" x2="6" y2="20" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><rect x="4" y="8" width="4" height="8" rx="0.8" fill="currentColor"/><line x1="12" y1="3" x2="12" y2="19" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><rect x="10" y="6" width="4" height="9" rx="0.8" fill="currentColor"/><line x1="18" y1="6" x2="18" y2="21" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><rect x="16" y="10" width="4" height="7" rx="0.8" fill="currentColor"/></svg>
                </span>
                <span class="mob-about-feat-label" data-i18n="about.feat_charting">Advanced Charting Tools</span>
              </div>
              <div class="mob-about-feat-item">
                <span class="mob-about-feat-icon is-cyan" aria-hidden="true">
                  <svg viewBox="0 0 24 24"><path d="M18 5H7l6.5 7L7 19h11" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>
                </span>
                <span class="mob-about-feat-label" data-i18n="about.feat_indicators">Powerful Indicators</span>
              </div>
              <div class="mob-about-feat-item">
                <span class="mob-about-feat-icon is-cyan" aria-hidden="true">
                  <svg viewBox="0 0 24 24"><path d="M8.5 7.5L3.5 12l5 4.5M15.5 7.5l5 4.5-5 4.5M13.5 5.5l-3 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
                </span>
                <span class="mob-about-feat-label" data-i18n="about.feat_pine">Pine Script v5/v6 Support</span>
              </div>
              <div class="mob-about-feat-item">
                <span class="mob-about-feat-icon is-cyan" aria-hidden="true">
                  <svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="7.5" height="7.5" rx="1.6" fill="currentColor"/><rect x="13" y="3.5" width="7.5" height="7.5" rx="1.6" fill="currentColor" opacity="0.82"/><rect x="3.5" y="13" width="7.5" height="7.5" rx="1.6" fill="currentColor" opacity="0.82"/><rect x="13" y="13" width="7.5" height="7.5" rx="1.6" fill="currentColor"/></svg>
                </span>
                <span class="mob-about-feat-label" data-i18n="about.feat_mtf">Multi-Timeframe Analysis</span>
              </div>
            </div>

            <div class="mob-about-feat-divider" aria-hidden="true"></div>

            <div class="mob-about-feat-col">
              <div class="mob-about-feat-item">
                <span class="mob-about-feat-icon is-magenta" aria-hidden="true">
                  <svg viewBox="0 0 24 24"><path d="M9.5 4.5a3 3 0 0 0-3 2.8A3 3 0 0 0 4 10.2a3.1 3.1 0 0 0 1.4 2.6A3 3 0 0 0 7 18.2a2.8 2.8 0 0 0 4.5 1.3V4.5h-2zm5 0a3 3 0 0 1 3 2.8 3 3 0 0 1 2.5 2.9 3.1 3.1 0 0 1-1.4 2.6 3 3 0 0 1-1.6 5.4 2.8 2.8 0 0 1-4.5 1.3V4.5h2z" fill="currentColor"/><path d="M9 9.5c-.9.3-1.4 1-1.4 1.9M15 9.5c.9.3 1.4 1 1.4 1.9M9.2 14.5c-.7.3-1.1.9-1.1 1.6M14.8 14.5c.7.3 1.1.9 1.1 1.6" fill="none" stroke="#180828" stroke-width="1.3" stroke-linecap="round"/></svg>
                </span>
                <span class="mob-about-feat-label" data-i18n="about.feat_bias">Market Bias Intelligence</span>
              </div>
              <div class="mob-about-feat-item">
                <span class="mob-about-feat-icon is-violet" aria-hidden="true">
                  <svg viewBox="0 0 24 24">
                    <defs>
                      <linearGradient id="mobAboutGaugeGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                        <stop offset="0%" stop-color="#38bdf8"/>
                        <stop offset="55%" stop-color="#818cf8"/>
                        <stop offset="100%" stop-color="#c084fc"/>
                      </linearGradient>
                    </defs>
                    <path d="M4.2 17.5a8.5 8.5 0 1 1 15.6 0" fill="none" stroke="url(#mobAboutGaugeGrad)" stroke-width="2.4" stroke-linecap="round"/>
                    <path d="M12 15.5l4.2-4.8" stroke="#c084fc" stroke-width="2.2" stroke-linecap="round"/>
                    <circle cx="12" cy="15.5" r="2.1" fill="#38bdf8"/>
                  </svg>
                </span>
                <span class="mob-about-feat-label" data-i18n="about.feat_fng">Fear &amp; Greed Index</span>
              </div>
              <div class="mob-about-feat-item">
                <span class="mob-about-feat-icon is-cyan" aria-hidden="true">
                  <svg viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 0 0 18h1.2a2.3 2.3 0 0 0 1.6-3.9 1.8 1.8 0 0 1 1.3-3.1H18a3 3 0 0 0 3-3A8 8 0 0 0 12 3z" fill="currentColor"/><circle cx="7.8" cy="10.2" r="1.3" fill="#061529"/><circle cx="11.2" cy="7.5" r="1.3" fill="#061529"/><circle cx="15.4" cy="8.5" r="1.3" fill="#061529"/><circle cx="8.2" cy="14.5" r="1.3" fill="#061529"/></svg>
                </span>
                <span class="mob-about-feat-label" data-i18n="about.feat_themes">Light &amp; Dark Themes</span>
              </div>
              <div class="mob-about-feat-item">
                <span class="mob-about-feat-icon is-gold" aria-hidden="true">
                  <svg viewBox="0 0 24 24"><path d="M13.5 2.5L5.5 13h5.8l-1.1 8.5L18.5 11h-5.8l.8-8.5z" fill="currentColor"/></svg>
                </span>
                <span class="mob-about-feat-label" data-i18n="about.feat_perf">High Performance</span>
              </div>
            </div>
          </div>
        </section>

        <section class="mob-about-card mob-about-dev-card" aria-label="About the Developer">
          <div class="mob-about-card-head mob-about-card-head-cyan">
            <svg class="mob-about-head-icon" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="10" fill="currentColor"/>
              <line x1="12" y1="10.6" x2="12" y2="16.4" stroke="#041020" stroke-width="2.2" stroke-linecap="round"/>
              <circle cx="12" cy="7.4" r="1.3" fill="#041020"/>
            </svg>
            <h2 data-i18n="about.dev_title">About the Developer</h2>
          </div>
          <p class="mob-about-dev-body" data-i18n="about.dev_body">
            Developed with passion for the trading community and the love of technology.
          </p>
          <div class="mob-about-signature-wrap">
            <span class="mob-about-signature" dir="ltr">ClassiQa Team</span>
          </div>
        </section>

        <nav class="mob-about-links" aria-label="Links and Community">
          <button type="button" class="mob-about-link-row" id="mobileAboutWebsiteBtn">
            <span class="mob-about-link-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><ellipse cx="12" cy="12" rx="4.2" ry="9" fill="none" stroke="currentColor" stroke-width="1.6"/><line x1="3.3" y1="9" x2="20.7" y2="9" stroke="currentColor" stroke-width="1.5"/><line x1="3.3" y1="15" x2="20.7" y2="15" stroke="currentColor" stroke-width="1.5"/></svg>
            </span>
            <span class="mob-about-link-text">
              <span class="mob-about-link-title" data-i18n="about.website">Website</span>
              <span class="mob-about-link-sub is-accent" dir="ltr">www.ClassiQaChart.com</span>
            </span>
            <span class="mob-about-link-chev" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </span>
          </button>

          <a class="mob-about-link-row" id="mobileAboutSupportBtn" href="mailto:support@ClassiQaChart.com">
            <span class="mob-about-link-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24"><rect x="3" y="5.5" width="18" height="13" rx="2" fill="currentColor"/><path d="M4 7l8 5.8L20 7" fill="none" stroke="#061529" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </span>
            <span class="mob-about-link-text">
              <span class="mob-about-link-title" data-i18n="about.support">Support</span>
              <span class="mob-about-link-sub is-accent" dir="ltr">support@ClassiQaChart.com</span>
            </span>
            <span class="mob-about-link-chev" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </span>
          </a>

          <button type="button" class="mob-about-link-row" id="mobileAboutCommunityBtn">
            <span class="mob-about-link-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24"><circle cx="12" cy="8.2" r="3" fill="currentColor"/><path d="M6.8 18.2c0-2.7 2.3-4.7 5.2-4.7s5.2 2 5.2 4.7" fill="currentColor"/><circle cx="6.2" cy="10" r="2.2" fill="currentColor" opacity="0.82"/><path d="M2.5 18.2c0-2 1.5-3.5 3.6-3.7" fill="currentColor" opacity="0.82"/><circle cx="17.8" cy="10" r="2.2" fill="currentColor" opacity="0.82"/><path d="M21.5 18.2c0-2-1.5-3.5-3.6-3.7" fill="currentColor" opacity="0.82"/></svg>
            </span>
            <span class="mob-about-link-text">
              <span class="mob-about-link-title" data-i18n="about.community_title">Join Our Community</span>
              <span class="mob-about-link-sub" data-i18n="about.community_sub">Be part of our growing community</span>
            </span>
            <span class="mob-about-link-chev" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </span>
          </button>
        </nav>

        <footer class="mob-about-footer" style="padding-bottom: calc(28px + env(safe-area-inset-bottom, 0px));">
          <div class="mob-about-footer-ornament" aria-hidden="true">
            <span class="mob-about-gold-line is-left"></span>
            <svg class="mob-about-gold-candles" viewBox="0 0 36 24">
              <line x1="7" y1="6" x2="7" y2="20" stroke="#f5c842" stroke-width="1.6" stroke-linecap="round"/>
              <rect x="4.5" y="9" width="5" height="8" rx="0.8" fill="#f5c842"/>
              <line x1="18" y1="2" x2="18" y2="21" stroke="#f5c842" stroke-width="1.6" stroke-linecap="round"/>
              <rect x="15.5" y="5" width="5" height="12" rx="0.8" fill="#f5c842"/>
              <line x1="29" y1="5" x2="29" y2="19" stroke="#f5c842" stroke-width="1.6" stroke-linecap="round"/>
              <rect x="26.5" y="8" width="5" height="8" rx="0.8" fill="#f5c842"/>
            </svg>
            <span class="mob-about-gold-line is-right"></span>
          </div>
          <div class="mob-about-tagline" data-i18n="about.footer_tagline">Trade Smarter... with ClassiQa</div>
          <div class="mob-about-copyright">© <span dir="ltr">${escapeHtml(String(currentYear))} ClassiQa Chart.</span> <span data-i18n="about.copyright">All rights reserved.</span></div>
        </footer>
      </div>
    `;

    document.body.appendChild(aboutEl);

    function openAboutPage() {
      if (window.innerWidth >= 768) return;
      aboutEl.hidden = false;
      const scroller = document.getElementById('mobileAboutScroll');
      if (scroller) scroller.scrollTop = 0;
      requestAnimationFrame(() => {
        aboutEl.classList.add('is-open');
        document.getElementById('mobileAboutBackBtn')?.focus?.();
      });
    }

    function closeAboutPage(returnToMenu = true) {
      aboutEl.classList.remove('is-open');
      aboutEl.hidden = true;
      if (returnToMenu && window.cqMobile && typeof window.cqMobile.setTab === 'function') {
        if (typeof window.cqMobile.activeTab !== 'function' || window.cqMobile.activeTab() !== 'menu') {
          window.cqMobile.setTab('menu');
        }
      }
    }

    function isAboutOpen() {
      return !aboutEl.hidden;
    }

    document.getElementById('mobileMenuAboutBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      openAboutPage();
    });

    document.getElementById('mobileAboutBackBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      closeAboutPage(true);
    });

    document.getElementById('mobileAboutInfoBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const legalBtn = document.getElementById('legalNoticeBtn');
      if (legalBtn) {
        legalBtn.click();
      } else {
        showMobileToast(`ClassiQa Chart — ${buildTooltip}`);
      }
    });

    document.getElementById('mobileAboutWebsiteBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const url = 'https://www.ClassiQaChart.com';
      const capBrowser = window.Capacitor?.Plugins?.Browser;
      if (capBrowser && typeof capBrowser.open === 'function') {
        capBrowser.open({ url }).catch(() => {
          window.open(url, '_blank', 'noopener,noreferrer');
        });
      } else {
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    });

    document.getElementById('mobileAboutCommunityBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      closeAboutPage(false);
      if (window.cqMobile && typeof window.cqMobile.setTab === 'function') {
        window.cqMobile.setTab('community');
        return;
      }
      const commTab = document.querySelector('[data-mobile-tab="community"]');
      if (commTab) {
        commTab.click();
      } else {
        showMobileToast('Community hub coming soon');
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isAboutOpen()) {
        const legalModal = document.getElementById('legalModal');
        if (legalModal && legalModal.style.display && legalModal.style.display !== 'none') return;
        e.preventDefault();
        closeAboutPage(true);
      }
    });

    window.cqMobileAbout = {
      open: openAboutPage,
      close: closeAboutPage,
      isOpen: isAboutOpen
    };
  }

  /* =========================================================
     MOBILE OPPORTUNITY SCANNER (ماسح الفرص)
     ========================================================= */
  function initMobileOpportunityScanner() {
    if (document.getElementById('mobileScannerSheet')) return;

    const t = (key, fallback, params) => {
      let str = (window.cqI18n && typeof window.cqI18n.t === 'function')
        ? window.cqI18n.t(key, fallback)
        : (fallback || key);
      if (params && typeof str === 'string') {
        Object.keys(params).forEach(k => {
          str = str.replace(new RegExp('\\{' + k + '\\}', 'g'), String(params[k]));
        });
      }
      return str;
    };

    const SCANNER_MARKET_KEY = 'classiqa_scanner_market_v1';
    const VALID_MARKETS = new Set(['egx', 'crypto', 'forex', 'metals']);
    let savedMarket = 'egx';
    try {
      const m = localStorage.getItem(SCANNER_MARKET_KEY);
      if (m && VALID_MARKETS.has(m)) savedMarket = m;
    } catch (_) {}

    const SCANNER_TF_KEY = 'classiqa_scanner_tf_v1';
    const VALID_TFS = new Set(['15m', '1h', '4h', '1d']);
    let savedTf = '1d';
    try {
      const tfVal = localStorage.getItem(SCANNER_TF_KEY);
      if (tfVal && VALID_TFS.has(tfVal)) savedTf = tfVal;
    } catch (_) {}

    const state = {
      selectedMarket: savedMarket,
      selectedTf: savedTf,
      enabledStrategies: new Set(['wavy_tunnel', 'wavy_tunnel_elite', 'smc_ema_pp', 'ema_stack']),
      wteFilter: 'all', // 'all' | 'BO' | 'PW' | 'FG'
      useMarketBias: false,
      matchMode: 'OR', // 'OR' | 'AND'
      directionFilter: 'all', // 'all' | 'bullish' | 'bearish'
      scanning: false,
      scanRunId: 0,
      hasScanned: false,
      totalScanned: 0,
      marketBiasData: null,
      rawMatches: [], // unfiltered by direction/bias so filter toggles re-render instantly
      savedScrollTop: 0,
      openedFromScanner: false
    };

    // 1. Add entry card at top of Explore panel (alongside Analysis Hub entry)
    const explorePanel = document.querySelector('[data-mobile-panel="explore"]');
    if (explorePanel && !document.getElementById('mobileExploreScannerCard')) {
      const card = document.createElement('div');
      card.id = 'mobileExploreScannerCard';
      card.className = 'mob-scanner-explore-card';
      card.innerHTML = `
        <div class="mob-scanner-explore-info">
          <div class="mob-scanner-explore-title" data-i18n="scanner.full_title">${escapeHtml(t('scanner.full_title', 'Opportunity Scanner'))}</div>
          <div class="mob-scanner-explore-sub" data-i18n="scanner.subtitle">${escapeHtml(t('scanner.subtitle', 'Scan EGX & Watchlist setups locally'))}</div>
        </div>
        <button type="button" class="mob-scanner-open-btn" id="mobileExploreOpenScannerBtn" data-i18n="scanner.open_btn">${escapeHtml(t('scanner.open_btn', 'Open Scanner'))}</button>
      `;
      explorePanel.insertBefore(card, explorePanel.firstChild);
      card.querySelector('#mobileExploreOpenScannerBtn')?.addEventListener('click', () => openScannerSheet());
    }

    // 2. Build full-screen Scanner Sheet
    const backdrop = document.createElement('div');
    backdrop.className = 'tv-mob-sheet-backdrop';
    backdrop.id = 'mobileScannerBackdrop';
    backdrop.hidden = true;

    const sheet = document.createElement('section');
    sheet.className = 'tv-mob-sheet tv-mob-sheet-full mob-scanner-sheet';
    sheet.id = 'mobileScannerSheet';
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.setAttribute('aria-labelledby', 'mobileScannerTitle');
    sheet.hidden = true;

    sheet.innerHTML = `
      <div class="tv-mob-sheet-head mob-scanner-head">
        <div class="mob-scanner-head-left">
          <h2 class="tv-mob-sheet-title" id="mobileScannerTitle" data-i18n="scanner.full_title">${escapeHtml(t('scanner.full_title', 'Opportunity Scanner'))}</h2>
          <span class="mob-scanner-bias-pill" id="mobileScannerBiasPill" hidden></span>
        </div>
        <button type="button" class="tv-mob-close-btn" id="mobileScannerCloseBtn" aria-label="Close scanner">✕</button>
      </div>

      <div class="mob-scanner-controls">
        <div class="mob-scanner-market-row" id="mobileScannerMarketRow" role="tablist" aria-label="Market">
          <button type="button" class="mob-scanner-market-pill${state.selectedMarket === 'egx' ? ' is-active' : ''}" data-scanner-market="egx" role="tab" aria-selected="${state.selectedMarket === 'egx' ? 'true' : 'false'}" data-i18n="scanner.market_egx">${escapeHtml(t('scanner.market_egx', 'EGX'))}</button>
          <button type="button" class="mob-scanner-market-pill${state.selectedMarket === 'crypto' ? ' is-active' : ''}" data-scanner-market="crypto" role="tab" aria-selected="${state.selectedMarket === 'crypto' ? 'true' : 'false'}" data-i18n="scanner.market_crypto">${escapeHtml(t('scanner.market_crypto', 'Crypto'))}</button>
          <button type="button" class="mob-scanner-market-pill${state.selectedMarket === 'forex' ? ' is-active' : ''}" data-scanner-market="forex" role="tab" aria-selected="${state.selectedMarket === 'forex' ? 'true' : 'false'}" data-i18n="scanner.market_forex">${escapeHtml(t('scanner.market_forex', 'Forex'))}</button>
          <button type="button" class="mob-scanner-market-pill${state.selectedMarket === 'metals' ? ' is-active' : ''}" data-scanner-market="metals" role="tab" aria-selected="${state.selectedMarket === 'metals' ? 'true' : 'false'}" data-i18n="scanner.market_metals">${escapeHtml(t('scanner.market_metals', 'Metals'))}</button>
        </div>

        <div class="mob-scanner-tf-row" id="mobileScannerTfRow" role="tablist" aria-label="Timeframe">
          <button type="button" class="mob-scanner-tf-pill${state.selectedTf === '15m' ? ' is-active' : ''}" data-scanner-tf="15m" role="tab" aria-selected="${state.selectedTf === '15m' ? 'true' : 'false'}" data-i18n="scanner.tf_15m">${escapeHtml(t('scanner.tf_15m', '15m'))}</button>
          <button type="button" class="mob-scanner-tf-pill${state.selectedTf === '1h' ? ' is-active' : ''}" data-scanner-tf="1h" role="tab" aria-selected="${state.selectedTf === '1h' ? 'true' : 'false'}" data-i18n="scanner.tf_1h">${escapeHtml(t('scanner.tf_1h', '1h'))}</button>
          <button type="button" class="mob-scanner-tf-pill${state.selectedTf === '4h' ? ' is-active' : ''}" data-scanner-tf="4h" role="tab" aria-selected="${state.selectedTf === '4h' ? 'true' : 'false'}" data-i18n="scanner.tf_4h">${escapeHtml(t('scanner.tf_4h', '4h'))}</button>
          <button type="button" class="mob-scanner-tf-pill${state.selectedTf === '1d' ? ' is-active' : ''}" data-scanner-tf="1d" role="tab" aria-selected="${state.selectedTf === '1d' ? 'true' : 'false'}" data-i18n="scanner.tf_1d">${escapeHtml(t('scanner.tf_1d', '1D'))}</button>
        </div>

        <div class="mob-scanner-chip-row" id="mobileScannerStrategyChips" role="group" aria-label="Strategies">
          <button type="button" class="mob-scanner-chip is-active" data-scanner-strat="wavy_tunnel" aria-pressed="true" data-i18n="indicators.wavy_tunnel">${escapeHtml(t('indicators.wavy_tunnel', 'Wavy Tunnel'))}</button>
          <button type="button" class="mob-scanner-chip is-active" data-scanner-strat="wavy_tunnel_elite" aria-pressed="true" data-i18n="indicators.wavy_tunnel_elite">${escapeHtml(t('indicators.wavy_tunnel_elite', 'Wavy Tunnel Elite'))}</button>
          <button type="button" class="mob-scanner-chip is-active" data-scanner-strat="smc_ema_pp" aria-pressed="true" data-i18n="indicators.smc_ema_pp">${escapeHtml(t('indicators.smc_ema_pp', 'SMC+EMA+PP'))}</button>
          <button type="button" class="mob-scanner-chip is-active" data-scanner-strat="ema_stack" aria-pressed="true" data-i18n="indicators.ema_stack">${escapeHtml(t('indicators.ema_stack', 'Ramy85 EMA 10 / 20 / 50 / 100 / 200'))}</button>
          <button type="button" class="mob-scanner-chip" id="mobileScannerBiasChip" aria-pressed="false" data-i18n="scanner.market_bias">${escapeHtml(t('scanner.market_bias', 'Market Bias'))}</button>
        </div>

        <div class="mob-scanner-chip-row mob-scanner-wte-filter-row" id="mobileScannerWteFilterRow" role="group" aria-label="Wavy Tunnel Elite setup filter"${state.enabledStrategies.has('wavy_tunnel_elite') ? '' : ' hidden'}>
          <button type="button" class="mob-scanner-chip mob-scanner-wte-chip is-active" data-scanner-wte-filter="all" aria-pressed="true" data-i18n="scanner.wte_filter_all">${escapeHtml(t('scanner.wte_filter_all', 'All'))}</button>
          <button type="button" class="mob-scanner-chip mob-scanner-wte-chip" data-scanner-wte-filter="BO" aria-pressed="false" data-i18n="scanner.wte_filter_bo">${escapeHtml(t('scanner.wte_filter_bo', 'BO'))}</button>
          <button type="button" class="mob-scanner-chip mob-scanner-wte-chip" data-scanner-wte-filter="PW" aria-pressed="false" data-i18n="scanner.wte_filter_pw">${escapeHtml(t('scanner.wte_filter_pw', 'PW'))}</button>
          <button type="button" class="mob-scanner-chip mob-scanner-wte-chip" data-scanner-wte-filter="FG" aria-pressed="false" data-i18n="scanner.wte_filter_fg">${escapeHtml(t('scanner.wte_filter_fg', 'FG'))}</button>
        </div>

        <div class="mob-scanner-toolbar-row">
          <div class="mob-scanner-seg" role="group" aria-label="Match mode">
            <button type="button" class="mob-scanner-seg-btn is-active" data-scanner-mode="OR" data-i18n="scanner.match_or">${escapeHtml(t('scanner.match_or', 'Any (OR)'))}</button>
            <button type="button" class="mob-scanner-seg-btn" data-scanner-mode="AND" data-i18n="scanner.match_and">${escapeHtml(t('scanner.match_and', 'All (AND)'))}</button>
          </div>
          <div class="mob-scanner-seg" role="group" aria-label="Direction filter">
            <button type="button" class="mob-scanner-seg-btn is-active" data-scanner-dir="all" data-i18n="scanner.dir_all">${escapeHtml(t('scanner.dir_all', 'All'))}</button>
            <button type="button" class="mob-scanner-seg-btn" data-scanner-dir="bullish" data-i18n="scanner.dir_bullish">${escapeHtml(t('scanner.dir_bullish', 'Bullish'))}</button>
            <button type="button" class="mob-scanner-seg-btn" data-scanner-dir="bearish" data-i18n="scanner.dir_bearish">${escapeHtml(t('scanner.dir_bearish', 'Bearish'))}</button>
          </div>
        </div>

        <div class="mob-scanner-action-row">
          <button type="button" class="mob-scanner-run-btn" id="mobileScannerRunBtn" data-i18n="scanner.scan_now">${escapeHtml(t('scanner.scan_now', 'Scan Now'))}</button>
          <span class="mob-scanner-status" id="mobileScannerStatus"></span>
        </div>
        <div class="mob-scanner-progress" id="mobileScannerProgress" hidden>
          <div class="mob-scanner-progress-bar" id="mobileScannerProgressBar"></div>
        </div>
      </div>

      <div class="mob-scanner-results" id="mobileScannerResults"></div>
    `;

    document.body.appendChild(backdrop);
    document.body.appendChild(sheet);

    const backPill = document.createElement('button');
    backPill.type = 'button';
    backPill.id = 'mobileScannerBackPill';
    backPill.className = 'mob-scanner-back-pill';
    backPill.hidden = true;
    backPill.innerHTML = `<span aria-hidden="true">←</span> <span data-i18n="scanner.back_to_opportunities">${escapeHtml(t('scanner.back_to_opportunities', 'Opportunities'))}</span>`;
    document.body.appendChild(backPill);

    const closeBtn = sheet.querySelector('#mobileScannerCloseBtn');
    const biasPill = sheet.querySelector('#mobileScannerBiasPill');
    const biasChip = sheet.querySelector('#mobileScannerBiasChip');
    const runBtn = sheet.querySelector('#mobileScannerRunBtn');
    const statusEl = sheet.querySelector('#mobileScannerStatus');
    const progressWrap = sheet.querySelector('#mobileScannerProgress');
    const progressBar = sheet.querySelector('#mobileScannerProgressBar');
    const resultsEl = sheet.querySelector('#mobileScannerResults');

    function updateBiasPill() {
      if (!biasPill) return;
      const bd = state.marketBiasData;
      if (!bd || !bd.available) {
        biasPill.textContent = t('scanner.bias_unavailable', 'Bias: N/A');
        biasPill.className = 'mob-scanner-bias-pill is-neutral';
        biasPill.hidden = !state.useMarketBias;
        return;
      }
      const dir = window.OpportunityScanner?.resolveMarketBiasDirection(bd) || 'neutral';
      const dirLabel = dir === 'bullish'
        ? t('bias.bullish', 'Bullish')
        : (dir === 'bearish' ? t('bias.bearish', 'Bearish') : t('bias.neutral', 'Neutral'));
      biasPill.textContent = `${t('scanner.market_bias', 'Market Bias')}: ${dirLabel} (${bd.value})`;
      biasPill.className = `mob-scanner-bias-pill is-${dir}`;
      biasPill.hidden = false;
    }

    async function loadMarketBiasIfNeeded(force = false) {
      if (!window.FearAndGreedAPI || typeof window.FearAndGreedAPI.getEGXBreadthData !== 'function') {
        updateBiasPill();
        return null;
      }
      if (state.marketBiasData && !force) {
        updateBiasPill();
        return state.marketBiasData;
      }
      try {
        const res = await window.FearAndGreedAPI.getEGXBreadthData({ egxProvider: window.cqEgxProvider });
        state.marketBiasData = res || null;
      } catch (_) {
        state.marketBiasData = null;
      }
      updateBiasPill();
      return state.marketBiasData;
    }

    function getScanTargets(market = state.selectedMarket) {
      const egx = window.cqEgxProvider;
      const bySymbol = new Map();

      if (market === 'crypto') {
        const defaultCrypto = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'ADAUSDT', 'DOGEUSDT', 'AVAXUSDT', 'LINKUSDT', 'DOTUSDT'];
        const addCrypto = (sym) => {
          if (typeof sym !== 'string') return;
          const clean = sym.trim().toUpperCase();
          if (!clean) return;
          if (egx && typeof egx.resolveSymbol === 'function' && egx.resolveSymbol(clean)) return;
          if (!bySymbol.has(clean)) {
            const { base } = extractCryptoBaseQuote(clean);
            const name = CRYPTO_ASSET_NAMES[base] || clean;
            bySymbol.set(clean, { symbol: clean, name, market: 'crypto' });
          }
        };
        try {
          const wlRaw = localStorage.getItem('classiqa_watchlist_v1');
          if (wlRaw) {
            const parsed = JSON.parse(wlRaw);
            if (Array.isArray(parsed)) parsed.forEach(addCrypto);
          }
        } catch (_) {}
        defaultCrypto.forEach(addCrypto);
        return Array.from(bySymbol.values());
      }

      if (market === 'forex' || market === 'metals') {
        const presets = market === 'forex' ? egx?.FOREX_PRESETS : egx?.METALS_PRESETS;
        if (Array.isArray(presets)) {
          presets.forEach(p => {
            if (p && p.symbol) {
              bySymbol.set(p.symbol, {
                symbol: p.symbol,
                name: p.displayTitle || p.baseAsset || p.symbol,
                yahooSymbol: p.yahooSymbol,
                market
              });
            }
          });
        }
        try {
          const wlRaw = localStorage.getItem('classiqa_watchlist_v1');
          if (wlRaw) {
            const parsed = JSON.parse(wlRaw);
            if (Array.isArray(parsed)) {
              parsed.forEach(sym => {
                if (typeof sym !== 'string') return;
                const r = egx && typeof egx.resolveSymbol === 'function' ? egx.resolveSymbol(sym) : null;
                if (r && r.category === market && !bySymbol.has(r.symbol)) {
                  bySymbol.set(r.symbol, {
                    symbol: r.symbol,
                    name: r.displayTitle || r.baseAsset || r.symbol,
                    yahooSymbol: r.yahooSymbol,
                    market
                  });
                }
              });
            }
          }
        } catch (_) {}
        return Array.from(bySymbol.values());
      }

      // Default: 'egx'
      if (egx && Array.isArray(egx.EGX_PRESETS)) {
        egx.EGX_PRESETS.forEach(p => {
          if (p && p.symbol && p.yahooSymbol && p.yahooSymbol.endsWith('.CA')) {
            bySymbol.set(p.symbol, {
              symbol: p.symbol,
              name: p.displayTitle || p.baseAsset || p.symbol,
              yahooSymbol: p.yahooSymbol,
              market: 'egx'
            });
          }
        });
      }

      // Include any user watchlist EGX/.CA symbols
      try {
        const wlRaw = localStorage.getItem('classiqa_watchlist_v1');
        if (wlRaw) {
          const parsed = JSON.parse(wlRaw);
          if (Array.isArray(parsed)) {
            parsed.forEach(sym => {
              if (typeof sym !== 'string') return;
              const r = egx && typeof egx.resolveSymbol === 'function' ? egx.resolveSymbol(sym) : null;
              if (r && r.yahooSymbol && r.yahooSymbol.endsWith('.CA') && !bySymbol.has(r.symbol)) {
                bySymbol.set(r.symbol, {
                  symbol: r.symbol,
                  name: r.displayTitle || r.baseAsset || r.symbol,
                  yahooSymbol: r.yahooSymbol,
                  market: 'egx'
                });
              }
            });
          }
        }
      } catch (_) {}

      return Array.from(bySymbol.values());
    }

    async function fetchCryptoCandles(sym, interval = '1d', limit = 250) {
      const bases = ['https://api.binance.com', 'https://data-api.binance.vision'];
      const query = `/api/v3/klines?symbol=${encodeURIComponent(sym)}&interval=${encodeURIComponent(interval)}&limit=${encodeURIComponent(limit)}`;
      for (let i = 0; i < bases.length; i++) {
        try {
          const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
          const timer = ctrl ? setTimeout(() => ctrl.abort(), 12000) : null;
          const res = await fetch(bases[i] + query, ctrl ? { signal: ctrl.signal } : undefined);
          if (timer) clearTimeout(timer);
          if (!res.ok) continue;
          const rows = await res.json();
          if (!Array.isArray(rows) || !rows.length) continue;
          return rows.map(r => ({
            time: Math.floor(Number(r[0]) / 1000),
            open: Number(r[1]),
            high: Number(r[2]),
            low: Number(r[3]),
            close: Number(r[4]),
            volume: Number(r[5])
          })).filter(c => Number.isFinite(c.time) && Number.isFinite(c.close));
        } catch (_) {}
      }
      return [];
    }

    function activateMatchedIndicators(strategies) {
      if (!Array.isArray(strategies) || !strategies.length) return;
      const mgr = window.builtinIndicatorManager;
      if (!mgr || typeof mgr.addInstance !== 'function') return;

      const STRATEGY_TO_IND = {
        smc_ema_pp: 'smcEmaPivot',
        ema_stack: 'emaStack',
        wavy_tunnel: 'wavyTunnel',
        wavy_tunnel_elite: 'wavyTunnelElite'
      };

      const existing = typeof mgr.getState === 'function'
        ? (mgr.getState()?.instances || [])
        : (typeof mgr.getInstances === 'function'
          ? mgr.getInstances()
          : (typeof mgr.listInstances === 'function' ? mgr.listInstances() : []));
      let changed = false;

      strategies.forEach(stratId => {
        const indType = STRATEGY_TO_IND[stratId];
        if (!indType) return;
        if (indType === 'smcEmaPivot') {
          const cfg = window.smcEmaPivotController?.getConfig?.();
          if (!cfg || !cfg.enabled) {
            mgr.addInstance('smcEmaPivot', undefined, { dedupe: true });
            changed = true;
          } else {
            window.smcEmaPivotController?.recompute?.();
          }
          return;
        }
        if (indType === 'wavyTunnelElite') {
          const cfg = window.wavyTunnelEliteController?.getConfig?.();
          if (!cfg || !cfg.enabled) {
            if (window.wavyTunnelEliteController && typeof window.wavyTunnelEliteController.enable === 'function') {
              window.wavyTunnelEliteController.enable();
            } else {
              mgr.addInstance('wavyTunnelElite', undefined, { dedupe: true });
            }
            changed = true;
          } else {
            window.wavyTunnelEliteController?.recompute?.();
          }
          return;
        }
        const matches = existing.filter(inst => inst && inst.type === indType);
        if (matches.length > 0) {
          const primary = matches[0];
          if (primary.config && !primary.config.enabled && typeof mgr.setEnabled === 'function') {
            mgr.setEnabled(primary.id, true);
            changed = true;
          }
          // Remove any stray duplicate instances of the same type
          for (let i = 1; i < matches.length; i++) {
            if (typeof mgr.removeInstance === 'function') {
              mgr.removeInstance(matches[i].id);
              changed = true;
            }
          }
        } else {
          mgr.addInstance(indType, undefined, { dedupe: true });
          changed = true;
        }
      });

      if (changed) {
        try {
          window.dispatchEvent(new CustomEvent('cq-indicators-changed'));
        } catch (_) {}
      }
    }

    let isOpeningFromScanner = false;

    function hideBackPill() {
      state.openedFromScanner = false;
      backPill.hidden = true;
    }

    function returnToScannerFromChart() {
      hideBackPill();
      openScannerSheet();
    }

    backPill.addEventListener('click', returnToScannerFromChart);

    window.addEventListener('popstate', () => {
      if (state.openedFromScanner && sheet.hidden) {
        returnToScannerFromChart();
      }
    });

    window.addEventListener('cq-scanner-manual-symbol', () => {
      if (!isOpeningFromScanner) hideBackPill();
    });

    function openChartForSymbol(sym, levels, strategies, tf) {
      closeScannerSheet();
      state.openedFromScanner = true;
      backPill.hidden = false;
      try { window.history.pushState({ cqScannerChart: true }, ''); } catch (_) {}

      isOpeningFromScanner = true;
      try {
        if (tf && typeof window.cqSetTimeframe === 'function') {
          window.cqSetTimeframe(tf);
        }
        if (typeof window.selectSymbol === 'function') {
          window.selectSymbol(sym);
        } else {
          const sel = document.getElementById('symbolSelect');
          if (sel) {
            if (![...sel.options].some(o => o.value === sym)) {
              const opt = document.createElement('option');
              opt.value = sym;
              opt.textContent = sym;
              sel.appendChild(opt);
            }
            sel.value = sym;
            sel.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }
      } finally {
        isOpeningFromScanner = false;
      }
      if (window.cqMobile && typeof window.cqMobile.setTab === 'function') {
        window.cqMobile.setTab('chart');
      }
      if (window.cqLayout && window.innerWidth < 768 && typeof window.cqLayout.closeDrawer === 'function') {
        window.cqLayout.closeDrawer();
      }
      const applyAfterLoad = () => {
        if (Array.isArray(strategies) && strategies.length) {
          activateMatchedIndicators(strategies);
        }
        if (levels && typeof window.cqSetScannerTradeLines === 'function') {
          window.cqSetScannerTradeLines(Object.assign({}, levels, {
            symbol: sym,
            entry: levels.entry,
            target: levels.target,
            stopLoss: levels.stopLoss
          }));
        }
      };

      let applied = false;
      const onLoaded = (ev) => {
        if (applied) return;
        const loadedSym = ev && ev.detail && ev.detail.symbol;
        if (loadedSym && loadedSym !== sym) return;
        applied = true;
        window.removeEventListener('cq-candles-loaded', onLoaded);
        requestAnimationFrame(applyAfterLoad);
      };
      window.addEventListener('cq-candles-loaded', onLoaded);
      setTimeout(() => {
        if (!applied) {
          applied = true;
          window.removeEventListener('cq-candles-loaded', onLoaded);
          applyAfterLoad();
        }
      }, 4000);
    }

    function renderResults() {
      if (!resultsEl) return;
      if (!state.enabledStrategies.size) {
        resultsEl.innerHTML = `<div class="mob-scanner-empty">${escapeHtml(t('scanner.no_strategy', 'Enable at least one strategy to scan.'))}</div>`;
        return;
      }
      if (!state.hasScanned && !state.scanning) {
        resultsEl.innerHTML = `<div class="mob-scanner-empty">${escapeHtml(t('scanner.empty_idle', 'Tap Scan Now to scan EGX & Watchlist symbols for active setups.'))}</div>`;
        return;
      }

      const scanner = window.OpportunityScanner;
      const biasDir = scanner ? scanner.resolveMarketBiasDirection(state.marketBiasData) : 'neutral';

      const visible = state.rawMatches
        .filter(item => {
          if (state.directionFilter !== 'all' && item.direction !== state.directionFilter) return false;
          if (state.useMarketBias && biasDir !== 'neutral' && item.direction !== biasDir) return false;
          if (state.enabledStrategies.has('wavy_tunnel_elite') && state.wteFilter && state.wteFilter !== 'all') {
            const wteMatch = (item.matchedStrategies || []).find(s => s.id === 'wavy_tunnel_elite');
            if (wteMatch && wteMatch.setupType) {
              const st = String(wteMatch.setupType).toUpperCase();
              if (state.wteFilter === 'BO' && !st.startsWith('BO')) return false;
              if (state.wteFilter === 'PW' && st !== 'PW') return false;
              if (state.wteFilter === 'FG' && st !== 'FG') return false;
            }
          }
          return true;
        })
        .sort((a, b) => (b.confluenceCount - a.confluenceCount) || (b.score - a.score));

      if (!state.scanning && state.hasScanned && statusEl) {
        statusEl.textContent = t('scanner.scan_done', 'Scanned {total} symbols · {found} opportunities', {
          total: state.totalScanned,
          found: visible.length
        });
      }

      if (!visible.length) {
        if (!state.scanning) {
          resultsEl.innerHTML = `<div class="mob-scanner-empty">${escapeHtml(t('scanner.empty_none', 'No matching opportunities found with the current filters.'))}</div>`;
        }
        return;
      }

      const formatLevel = (val, sym) => {
        if (!Number.isFinite(val)) return '';
        const s = String(sym || '').toUpperCase();
        if (s.includes('JPY')) return val.toFixed(3);
        if (Math.abs(val) >= 1) return val.toFixed(2);
        if (Math.abs(val) >= 0.01) return val.toFixed(4);
        return val.toFixed(6);
      };

      const isAr = () => {
        try {
          if (window.cqI18n && typeof window.cqI18n.getLang === 'function') return window.cqI18n.getLang() === 'ar';
        } catch (_) {}
        return document.documentElement.lang === 'ar' || document.documentElement.dir === 'rtl';
      };

      const WTE_BADGE_MAP = {
        'BO-1': { key: 'scanner.wte_badge_bo1', fb: 'BO-1 • Tunnel Breakout', cls: 'is-wte-bo' },
        'BO-2': { key: 'scanner.wte_badge_bo2', fb: 'BO-2 • Tunnel Bounce', cls: 'is-wte-bo' },
        'BO-3': { key: 'scanner.wte_badge_bo3', fb: 'BO-3 • Wave Pullback', cls: 'is-wte-bo' },
        'BO-4': { key: 'scanner.wte_badge_bo4', fb: 'BO-4 • Wave 4 Bounce', cls: 'is-wte-bo' },
        'PW': { key: 'scanner.wte_badge_pw', fb: 'PW • Price to Wave', cls: 'is-wte-pw' },
        'FG': { key: 'scanner.wte_badge_fg', fb: 'FG • Fill the Gap', cls: 'is-wte-fg' }
      };

      const buildSparklineSvg = (closes, isBull) => {
        if (!Array.isArray(closes) || closes.length < 2) return '';
        const w = 96;
        const h = 36;
        const pad = 3;
        const min = Math.min(...closes);
        const max = Math.max(...closes);
        const span = max - min || 1;
        const pts = closes.map((v, idx) => {
          const x = pad + (idx / (closes.length - 1)) * (w - pad * 2);
          const y = h - pad - ((v - min) / span) * (h - pad * 2);
          return `${x.toFixed(1)},${y.toFixed(1)}`;
        }).join(' ');
        const cls = isBull ? 'is-bullish' : 'is-bearish';
        return `<svg class="mob-scanner-sparkline ${cls}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polyline fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${pts}"/></svg>`;
      };

      const wtePayloadByIdx = [];
      resultsEl.innerHTML = visible.map((item, idx) => {
        const isBull = item.direction === 'bullish';
        const ticker = String(item.symbol || '').replace(/^EGX:/, '');
        const stockName = item.name && item.name !== ticker ? item.name : ticker;
        const actionText = isBull
          ? t('scanner.buy_label', 'Buy')
          : t('scanner.sell_label', 'Sell');
        const dirText = isBull
          ? t('scanner.dir_bullish', 'Bullish')
          : t('scanner.dir_bearish', 'Bearish');
        const dirCls = isBull ? 'is-bullish' : 'is-bearish';
        const wteMatch = (item.matchedStrategies || []).find(s => s.id === 'wavy_tunnel_elite');
        const scoreVal = (wteMatch && Number.isFinite(wteMatch.confidence)) ? wteMatch.confidence : (Number.isFinite(item.score) ? item.score : item.confluencePct);
        const stratTags = (item.matchedStrategies || []).map(s => {
          if (s.id === 'ema_stack' && s.signalType) {
            return t(`scanner.ema_signal.${s.signalType}`, s.signalType);
          }
          return t(s.nameKey, s.id);
        }).join(' + ');
        const wteRationale = wteMatch ? (isAr() ? (wteMatch.rationaleAr || wteMatch.rationaleEn) : (wteMatch.rationaleEn || wteMatch.rationaleAr)) : '';
        const reasonText = wteRationale || t(item.reasonKey, '', item.reasonParams);
        const priceTxt = formatLevel(item.lastPrice, item.symbol);
        const sparkSvg = buildSparklineSvg(item.sparkline, isBull);
        const lv = (wteMatch && wteMatch.levels) || item.levels;
        let wteBadgeHtml = '';
        let wteCatHtml = '';
        let wteMetaHtml = '';
        if (wteMatch && wteMatch.setupType) {
          const stKey = String(wteMatch.setupType).toUpperCase();
          const bInfo = WTE_BADGE_MAP[stKey] || { key: '', fb: stKey, cls: 'is-wte-bo' };
          const bTxt = bInfo.key ? t(bInfo.key, bInfo.fb) : bInfo.fb;
          wteBadgeHtml = `<span class="mob-scanner-wte-badge ${bInfo.cls}">${escapeHtml(bTxt)}</span>`;
          const isEot = stKey === 'PW' || stKey === 'FG' || /end/i.test(String(wteMatch.setupCategory || ''));
          const catTxt = isEot ? t('scanner.wte_cat_eot', 'End of Trend') : t('scanner.wte_cat_trend', 'Trend Following');
          wteCatHtml = `<span class="mob-scanner-wte-cat ${isEot ? 'is-eot' : 'is-trend'}">${escapeHtml(catTxt)}</span>`;
          const rrVal = Number.isFinite(wteMatch.rr) ? wteMatch.rr.toFixed(2) : (lv && Number.isFinite(lv.rr) ? lv.rr.toFixed(2) : '');
          if (rrVal) {
            wteMetaHtml = `<span class="mob-scanner-wte-meta">${escapeHtml(t('scanner.wte_rr', 'R:R'))}: <strong dir="ltr">1:${escapeHtml(rrVal)}</strong></span>`;
          }
        }
        const isWteLevels = Boolean(wteMatch && lv && (Number.isFinite(Number(lv.tp1)) || Number.isFinite(Number(lv.tp2)) || Number.isFinite(Number(lv.tp3))));
        const levelsHtml = isWteLevels ? `
          <div class="mob-scanner-levels mob-scanner-levels-wte">
            <div class="mob-scanner-level-item">
              <span class="mob-scanner-level-lbl">${escapeHtml(t('scanner.entry', 'Entry'))}</span>
              <span class="mob-scanner-level-val" dir="ltr">${escapeHtml(formatLevel(Number(lv.entry), item.symbol))}</span>
            </div>
            <div class="mob-scanner-level-item">
              <span class="mob-scanner-level-lbl">${escapeHtml(t('scanner.wte_sl', 'SL'))}</span>
              <span class="mob-scanner-level-val is-stop" dir="ltr">${escapeHtml(formatLevel(Number(lv.sl !== undefined ? lv.sl : lv.stopLoss), item.symbol))}</span>
            </div>
            <div class="mob-scanner-level-item">
              <span class="mob-scanner-level-lbl">${escapeHtml(t('scanner.wte_tp1', 'TP1 (BE)'))}</span>
              <span class="mob-scanner-level-val is-target" dir="ltr">${escapeHtml(formatLevel(Number(lv.tp1), item.symbol))}</span>
            </div>
            <div class="mob-scanner-level-item">
              <span class="mob-scanner-level-lbl">${escapeHtml(t('scanner.wte_tp2', 'TP2'))}</span>
              <span class="mob-scanner-level-val is-target" dir="ltr">${escapeHtml(formatLevel(Number(lv.tp2), item.symbol))}</span>
            </div>
            <div class="mob-scanner-level-item">
              <span class="mob-scanner-level-lbl">${escapeHtml(t('scanner.wte_tp3', 'TP3 (PPA)'))}</span>
              <span class="mob-scanner-level-val is-target" dir="ltr">${escapeHtml(formatLevel(Number(lv.tp3 !== undefined ? lv.tp3 : lv.ppa), item.symbol))}</span>
            </div>
          </div>
        ` : (lv ? `
          <div class="mob-scanner-levels">
            <div class="mob-scanner-level-item">
              <span class="mob-scanner-level-lbl">${escapeHtml(t('scanner.entry', 'Entry'))}</span>
              <span class="mob-scanner-level-val" dir="ltr">${escapeHtml(formatLevel(lv.entry, item.symbol))}</span>
            </div>
            <div class="mob-scanner-level-item">
              <span class="mob-scanner-level-lbl">${escapeHtml(t('scanner.target', 'Target'))}</span>
              <span class="mob-scanner-level-val is-target" dir="ltr">${escapeHtml(formatLevel(lv.target, item.symbol))}</span>
            </div>
            <div class="mob-scanner-level-item">
              <span class="mob-scanner-level-lbl">${escapeHtml(t('scanner.stop_loss', 'Stop Loss'))}</span>
              <span class="mob-scanner-level-val is-stop" dir="ltr">${escapeHtml(formatLevel(lv.stopLoss, item.symbol))}</span>
            </div>
          </div>
        ` : '');
        const biasNoteHtml = item.marketBiasAligned
          ? `<span class="mob-scanner-bias-note ${dirCls}">✓ ${escapeHtml(t('scanner.bias_aligned', 'Aligned with Market Bias'))}</span>`
          : '<span></span>';

        wtePayloadByIdx[idx] = isWteLevels ? {
          strategy: 'wavy_tunnel_elite',
          setupType: wteMatch.setupType,
          entry: Number(lv.entry),
          sl: Number(lv.sl !== undefined ? lv.sl : lv.stopLoss),
          stopLoss: Number(lv.sl !== undefined ? lv.sl : lv.stopLoss),
          tp1: Number(lv.tp1),
          tp2: Number(lv.tp2),
          tp3: Number(lv.tp3 !== undefined ? lv.tp3 : lv.ppa),
          target: Number(lv.tp3 !== undefined ? lv.tp3 : lv.ppa)
        } : (lv ? {
          entry: Number(lv.entry),
          target: Number(lv.target),
          stopLoss: Number(lv.stopLoss)
        } : null);

        return `
          <article class="mob-scanner-card${wteMatch ? ' is-wte-card' : ''}" data-scanner-card-idx="${idx}">
            <div class="mob-scanner-card-head">
              <div class="mob-scanner-card-title-row">
                <div class="mob-scanner-card-title-wrap">
                  <span class="mob-scanner-name">${escapeHtml(stockName)}</span>
                  <span class="mob-scanner-dot" aria-hidden="true">•</span>
                  <span class="mob-scanner-ticker" dir="ltr">${escapeHtml(ticker)}</span>
                  <span class="mob-scanner-dot" aria-hidden="true">·</span>
                  <span class="mob-scanner-tf-badge" dir="ltr">${escapeHtml((item.tf || state.selectedTf) === '1d' ? '1D' : (item.tf || state.selectedTf))}</span>
                </div>
                ${priceTxt ? `<span class="mob-scanner-price" dir="ltr">${escapeHtml(priceTxt)}</span>` : ''}
              </div>
              <div class="mob-scanner-card-sub-row">
                <span class="mob-scanner-dir-badge ${dirCls}">${escapeHtml(actionText)} • ${escapeHtml(dirText)} (${scoreVal}%)</span>
                ${wteBadgeHtml}
                ${wteCatHtml}
                ${wteMetaHtml}
              </div>
            </div>
            <div class="mob-scanner-card-body">
              <div class="mob-scanner-body-main">
                <p class="mob-scanner-reason">${escapeHtml(reasonText)}</p>
                ${levelsHtml}
              </div>
              <div class="mob-scanner-body-visual">
                ${sparkSvg}
                ${stratTags ? `<span class="mob-scanner-strat-badge">${escapeHtml(stratTags)}</span>` : ''}
              </div>
            </div>
            <div class="mob-scanner-card-foot">
              ${biasNoteHtml}
              <button type="button" class="mob-scanner-view-btn" data-scanner-open-sym="${escapeHtml(item.symbol)}" data-scanner-card-idx="${idx}" data-scanner-tf="${escapeHtml(item.tf || state.selectedTf)}" data-scanner-strats="${escapeHtml((item.matchedStrategies || []).map(s => s.id).join(','))}"${lv ? ` data-scanner-entry="${escapeHtml(String(lv.entry))}" data-scanner-target="${escapeHtml(String(lv.target !== undefined ? lv.target : lv.tp3))}" data-scanner-sl="${escapeHtml(String(lv.stopLoss !== undefined ? lv.stopLoss : lv.sl))}"` : ''}>${escapeHtml(t('scanner.view_chart', 'View Chart'))}</button>
            </div>
          </article>
        `;
      }).join('');

      resultsEl.querySelectorAll('[data-scanner-open-sym]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const sym = btn.getAttribute('data-scanner-open-sym');
          if (!sym) return;
          const idx = Number(btn.getAttribute('data-scanner-card-idx'));
          const payload = Number.isInteger(idx) && wtePayloadByIdx[idx] ? wtePayloadByIdx[idx] : null;
          const stratsRaw = btn.getAttribute('data-scanner-strats') || '';
          const strategies = stratsRaw ? stratsRaw.split(',').filter(Boolean) : [];
          const tf = btn.getAttribute('data-scanner-tf') || state.selectedTf;
          openChartForSymbol(sym, payload, strategies, tf);
        });
      });

      resultsEl.querySelectorAll('.mob-scanner-card.is-wte-card').forEach(card => {
        card.style.cursor = 'pointer';
        card.addEventListener('click', () => {
          const btn = card.querySelector('[data-scanner-open-sym]');
          if (btn) btn.click();
        });
      });
    }

    async function runScan() {
      const scanner = window.OpportunityScanner;
      const egx = window.cqEgxProvider;
      const market = state.selectedMarket;
      if (!scanner) return;
      if (market !== 'crypto' && (!egx || typeof egx.fetchCandles !== 'function')) return;
      if (!state.enabledStrategies.size) {
        renderResults();
        return;
      }

      const runId = ++state.scanRunId;
      state.scanning = true;
      state.hasScanned = true;
      state.rawMatches = [];
      const targets = getScanTargets();
      state.totalScanned = targets.length;

      if (runBtn) runBtn.disabled = true;
      if (progressWrap) progressWrap.hidden = false;
      if (progressBar) progressBar.style.width = '0%';
      if (statusEl) {
        statusEl.textContent = t('scanner.scanning', 'Scanning {done}/{total}...', { done: 0, total: targets.length });
      }
      resultsEl.innerHTML = '';

      if (state.useMarketBias) {
        await loadMarketBiasIfNeeded(false);
      }

      let done = 0;
      let cursor = 0;
      const CONCURRENCY = 3;
      const PACING_MS = 120;

      const worker = async () => {
        while (cursor < targets.length && state.scanRunId === runId && !sheet.hidden) {
          const target = targets[cursor++];
          try {
            let candles = [];
            if (market === 'crypto') {
              candles = await fetchCryptoCandles(target.symbol, state.selectedTf, 250);
            } else {
              const fetched = await egx.fetchCandles(target.symbol, state.selectedTf, 12000);
              candles = fetched && Array.isArray(fetched.candles) ? fetched.candles : [];
            }
            if (state.scanRunId !== runId || sheet.hidden) return;
            if (candles.length > 0) {
              const evalRes = scanner.evaluateSymbol({
                symbol: target.symbol,
                name: target.name,
                yahooSymbol: target.yahooSymbol,
                candles,
                enabledStrategyIds: Array.from(state.enabledStrategies),
                matchMode: state.matchMode,
                directionFilter: 'all',
                useMarketBias: false
              });
              if (evalRes && evalRes.matched) {
                evalRes.tf = state.selectedTf;
                state.rawMatches.push(evalRes);
              }
            }
          } catch (_) {
            // Skip individual symbol network failures gracefully
          } finally {
            done++;
            if (state.scanRunId === runId && !sheet.hidden) {
              const pct = targets.length ? Math.round((done / targets.length) * 100) : 100;
              if (progressBar) progressBar.style.width = pct + '%';
              if (statusEl) {
                statusEl.textContent = t('scanner.scanning', 'Scanning {done}/{total}...', { done, total: targets.length });
              }
              if (done % 3 === 0 || done === targets.length) {
                renderResults();
              }
            }
          }
          if (cursor < targets.length && state.scanRunId === runId) {
            await new Promise(r => setTimeout(r, PACING_MS));
          }
        }
      };

      await Promise.all(new Array(Math.min(CONCURRENCY, targets.length)).fill(0).map(worker));

      if (state.scanRunId === runId) {
        state.scanning = false;
        if (runBtn) runBtn.disabled = false;
        if (progressWrap) progressWrap.hidden = true;
        renderResults();
      }
    }

    function openScannerSheet() {
      hideBackPill();
      backdrop.hidden = false;
      sheet.hidden = false;
      backdrop.classList.add('is-open');
      sheet.classList.add('is-open');
      loadMarketBiasIfNeeded(false);
      renderResults();
      if (resultsEl && state.savedScrollTop > 0) {
        resultsEl.scrollTop = state.savedScrollTop;
      }
    }

    function closeScannerSheet() {
      if (resultsEl) state.savedScrollTop = resultsEl.scrollTop;
      state.scanRunId++;
      state.scanning = false;
      if (runBtn) runBtn.disabled = false;
      if (progressWrap) progressWrap.hidden = true;
      backdrop.classList.remove('is-open');
      sheet.classList.remove('is-open');
      backdrop.hidden = true;
      sheet.hidden = true;
    }

    closeBtn?.addEventListener('click', closeScannerSheet);
    backdrop.addEventListener('click', closeScannerSheet);
    runBtn?.addEventListener('click', runScan);

    // Market selector pills
    sheet.querySelectorAll('[data-scanner-market]').forEach(btn => {
      btn.addEventListener('click', () => {
        const m = btn.getAttribute('data-scanner-market');
        if (!m || !VALID_MARKETS.has(m) || m === state.selectedMarket) return;
        state.selectedMarket = m;
        try { localStorage.setItem(SCANNER_MARKET_KEY, m); } catch (_) {}
        sheet.querySelectorAll('[data-scanner-market]').forEach(b => {
          const on = b.getAttribute('data-scanner-market') === m;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        state.scanRunId++;
        state.scanning = false;
        state.hasScanned = false;
        state.rawMatches = [];
        state.totalScanned = 0;
        if (runBtn) runBtn.disabled = false;
        if (progressWrap) progressWrap.hidden = true;
        if (statusEl) statusEl.textContent = '';
        renderResults();
      });
    });

    // Timeframe selector pills
    sheet.querySelectorAll('[data-scanner-tf]').forEach(btn => {
      btn.addEventListener('click', () => {
        const tfVal = btn.getAttribute('data-scanner-tf');
        if (!tfVal || !VALID_TFS.has(tfVal) || tfVal === state.selectedTf) return;
        state.selectedTf = tfVal;
        try { localStorage.setItem(SCANNER_TF_KEY, tfVal); } catch (_) {}
        sheet.querySelectorAll('[data-scanner-tf]').forEach(b => {
          const on = b.getAttribute('data-scanner-tf') === tfVal;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        state.scanRunId++;
        state.scanning = false;
        state.hasScanned = false;
        state.rawMatches = [];
        state.totalScanned = 0;
        if (runBtn) runBtn.disabled = false;
        if (progressWrap) progressWrap.hidden = true;
        if (statusEl) statusEl.textContent = '';
        renderResults();
      });
    });

    // Strategy chips
    const wteFilterRow = sheet.querySelector('#mobileScannerWteFilterRow');
    sheet.querySelectorAll('[data-scanner-strat]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-scanner-strat');
        if (!id) return;
        if (state.enabledStrategies.has(id)) {
          state.enabledStrategies.delete(id);
          btn.classList.remove('is-active');
          btn.setAttribute('aria-pressed', 'false');
        } else {
          state.enabledStrategies.add(id);
          btn.classList.add('is-active');
          btn.setAttribute('aria-pressed', 'true');
        }
        if (wteFilterRow) {
          wteFilterRow.hidden = !state.enabledStrategies.has('wavy_tunnel_elite');
        }
        if (state.hasScanned && !state.scanning) {
          runScan();
        } else {
          renderResults();
        }
      });
    });

    // Wavy Tunnel Elite setup filter chips (All | BO | PW | FG)
    sheet.querySelectorAll('[data-scanner-wte-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        const f = btn.getAttribute('data-scanner-wte-filter') || 'all';
        state.wteFilter = f;
        sheet.querySelectorAll('[data-scanner-wte-filter]').forEach(b => {
          const on = b.getAttribute('data-scanner-wte-filter') === f;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        renderResults();
      });
    });

    biasChip?.addEventListener('click', async () => {
      state.useMarketBias = !state.useMarketBias;
      biasChip.classList.toggle('is-active', state.useMarketBias);
      biasChip.setAttribute('aria-pressed', state.useMarketBias ? 'true' : 'false');
      if (state.useMarketBias) await loadMarketBiasIfNeeded(false);
      else updateBiasPill();
      renderResults();
    });

    // Match mode (OR / AND)
    sheet.querySelectorAll('[data-scanner-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-scanner-mode') === 'AND' ? 'AND' : 'OR';
        state.matchMode = mode;
        sheet.querySelectorAll('[data-scanner-mode]').forEach(b => {
          b.classList.toggle('is-active', b.getAttribute('data-scanner-mode') === mode);
        });
        if (state.hasScanned && !state.scanning) {
          runScan();
        }
      });
    });

    // Direction filter (all / bullish / bearish)
    sheet.querySelectorAll('[data-scanner-dir]').forEach(btn => {
      btn.addEventListener('click', () => {
        const dir = btn.getAttribute('data-scanner-dir') || 'all';
        state.directionFilter = dir;
        sheet.querySelectorAll('[data-scanner-dir]').forEach(b => {
          b.classList.toggle('is-active', b.getAttribute('data-scanner-dir') === dir);
        });
        renderResults();
      });
    });

    window.addEventListener('cq:lang-changed', () => {
      updateBiasPill();
      renderResults();
    });

    window.cqMobileScanner = {
      open: openScannerSheet,
      close: closeScannerSheet,
      runScan
    };
  }

  function initDesktopPanelDocking() {
    const panelScanner = document.getElementById('panelScanner');
    const scannerSheet = document.getElementById('mobileScannerSheet');
    if (panelScanner && scannerSheet) {
      const syncScannerDock = () => {
        const isDesktop = window.innerWidth >= 1024;
        if (isDesktop && !panelScanner.hidden) {
          if (scannerSheet.parentElement !== panelScanner) {
            panelScanner.appendChild(scannerSheet);
          }
          scannerSheet.hidden = false;
          scannerSheet.classList.add('cq-docked-scanner');
        } else if (scannerSheet.parentElement === panelScanner) {
          scannerSheet.classList.remove('cq-docked-scanner');
          scannerSheet.hidden = true;
          document.body.appendChild(scannerSheet);
        }
      };
      new MutationObserver(syncScannerDock).observe(panelScanner, { attributes: true, attributeFilter: ['hidden'] });
      window.addEventListener('resize', syncScannerDock);
      syncScannerDock();
    }

    const panelSentiment = document.getElementById('panelSentiment');
    if (panelSentiment) {
      const renderSentiment = () => {
        if (panelSentiment.hidden) return;
        const t = (k, fb) => (window.cqI18n && typeof window.cqI18n.t === 'function') ? window.cqI18n.t(k, fb) : fb;
        const data = window.FearAndGreedAPI?.getCache?.() || null;
        const score = data && Number.isFinite(Number(data.value)) ? Number(data.value) : null;
        const cls = data?.value_classification || (score !== null ? '' : 'Loading…');
        const color = score === null ? '#8aa5ba' : score < 45 ? '#f23645' : score > 55 ? '#089981' : '#f59e0b';
        panelSentiment.innerHTML = `
          <div class="cq-desk-sentiment-card">
            <div class="cq-desk-sentiment-title">${escapeHtml(t('sentiment.title', 'Crypto Fear & Greed Index'))}</div>
            <div class="cq-desk-sentiment-score" style="color:${color}">${score !== null ? score : '--'}</div>
            <div class="cq-desk-sentiment-label" style="color:${color}">${escapeHtml(cls || 'N/A')}</div>
            <div class="cq-desk-sentiment-note">${escapeHtml(t('sentiment.note', 'Market-wide crypto sentiment, informational only. Not trading advice.'))}</div>
            <div class="cq-desk-sentiment-src">Source: Alternative.me</div>
          </div>
        `;
      };
      new MutationObserver(renderSentiment).observe(panelSentiment, { attributes: true, attributeFilter: ['hidden'] });
      window.addEventListener('cq:fng-updated', renderSentiment);
      window.addEventListener('cq:lang-changed', renderSentiment);
    }
  }

  function initMobileEnhancements() {
    // Only enable cq-touch automatically when primary pointer is coarse, Capacitor is active, or viewport < 768px
    const isMobileEnv =
      window.matchMedia('(pointer: coarse)').matches ||
      !!window.Capacitor ||
      window.innerWidth < 768;

    if (isMobileEnv && !document.body.classList.contains('cq-touch')) {
      document.body.classList.add('cq-touch');
    }

    initMobileIndicatorPill();
    initMobileDrawingController();
    initMobileTradingViewParity();
    initMobileEgxMarketUi();
    initMobileDashboardController();
    initMobileAboutPage();
    initMobileOpportunityScanner();
    initDesktopPanelDocking();

    // Android hardware Back button handling via Capacitor App plugin (if present)
    const capApp = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
    if (capApp && typeof capApp.addListener === 'function') {
      capApp.addListener('backButton', ({ canGoBack }) => {
        const scannerEl = document.getElementById('mobileScannerSheet');
        if (scannerEl && !scannerEl.hidden && window.cqMobileScanner) {
          window.cqMobileScanner.close();
          return;
        }
        if (window.cqMobilePineEditor && window.cqMobilePineEditor.isOpen()) {
          if (typeof window.cqMobilePineEditor.hasOpenSheet === 'function' && window.cqMobilePineEditor.hasOpenSheet()) {
            window.cqMobilePineEditor.closeSheet();
            return;
          }
          window.cqMobilePineEditor.close();
          return;
        }
        if (window.cqMobileParity) {
          const indMore = document.getElementById('mobileIndMoreSheet');
          if (indMore && !indMore.hidden) { window.cqMobileParity.closeIndMoreSheet(); return; }
          const custTf = document.getElementById('mobileCustomTfModal');
          if (custTf && !custTf.hidden) { window.cqMobileParity.closeCustomTfModal(); return; }
          const chSet = document.getElementById('mobileChartSettingsModal');
          if (chSet && !chSet.hidden) { window.cqMobileParity.closeChartSettings(); return; }
          const indSet = document.getElementById('mobileIndSettingsModal');
          if (indSet && !indSet.hidden) { window.cqMobileParity.closeIndicatorSettings(); return; }
          const indSh = document.getElementById('mobileIndicatorsSheet');
          if (indSh && !indSh.hidden) { window.cqMobileParity.closeIndicatorsSheet(); return; }
          const tfSh = document.getElementById('mobileTfSheet');
          if (tfSh && !tfSh.hidden) { window.cqMobileParity.closeTfSheet(); return; }
          const moreSh = document.getElementById('mobileMoreSheet');
          if (moreSh && !moreSh.hidden) { window.cqMobileParity.closeMoreSheet(); return; }
        }
        // 1. Close mobile 4-tab drawing settings modal (reverting draft)
        const mobSet = document.getElementById('mobileDrawingSettingsModal');
        if (mobSet && !mobSet.hidden && window.cqMobileDrawing) {
          window.cqMobileDrawing.closeSettings();
          return;
        }
        // 2. Close drawing context / object tree sheets
        const treeEl = document.getElementById('mobileObjectTreeSheet');
        if (treeEl && !treeEl.hidden && window.cqMobileDrawing) {
          window.cqMobileDrawing.closeObjectTree();
          return;
        }
        const ctxEl = document.getElementById('mobileDrawingContextSheet');
        if (ctxEl && !ctxEl.hidden && window.cqMobileDrawing) {
          window.cqMobileDrawing.closeContextSheet();
          return;
        }
        // 3. Close open desktop modals
        const modalIds = ['indicatorModal', 'legalModal', 'drawingPropertiesModal'];
        for (const id of modalIds) {
          const m = document.getElementById(id);
          if (m && m.style.display && m.style.display !== 'none') {
            m.style.display = 'none';
            return;
          }
        }
        // 3b. Close full-screen Mobile About page (returns to Menu)
        if (window.cqMobileAbout && typeof window.cqMobileAbout.isOpen === 'function' && window.cqMobileAbout.isOpen()) {
          window.cqMobileAbout.close(true);
          return;
        }
        // 4. Close popup menus
        if (window.cqLayout && typeof window.cqLayout.menuOpen === 'function' && window.cqLayout.menuOpen()) {
          window.cqLayout.closeMenu(false);
          return;
        }
        // 5. Close mobile symbol search or drawings bottom sheet
        if (window.cqMobile) {
          const drawSheetEl = document.getElementById('mobileDrawingsSheet');
          if (drawSheetEl && !drawSheetEl.hidden && typeof window.cqMobile.closeDrawingsSheet === 'function') {
            window.cqMobile.closeDrawingsSheet();
            return;
          }
          const searchEl = document.getElementById('mobileSearchSheet');
          if (searchEl && !searchEl.hidden) {
            window.cqMobile.closeSearch();
            return;
          }
        }
        // 6. Exit drawing/selection mode
        if (window.drawingEngine && (window.drawingEngine.activeToolId !== 'crosshair' || window.drawingEngine.selectedIds.size > 0)) {
          window.drawingEngine.cancel();
          return;
        }
        // 7. Close right drawer (Watchlist / MTI)
        if (window.cqLayout && typeof window.cqLayout.drawer === 'function' && window.cqLayout.drawer()) {
          window.cqLayout.closeDrawer();
          return;
        }
        // 8. Return to Chart tab if Explore / Community / Menu sheet is open
        if (window.cqMobile && typeof window.cqMobile.activeTab === 'function' && window.cqMobile.activeTab() !== 'chart') {
          window.cqMobile.setTab('chart');
          return;
        }
        // 9. Exit focus mode
        if (window.cqLayout && typeof window.cqLayout.isFocus === 'function' && window.cqLayout.isFocus()) {
          window.cqLayout.setFocus(false);
          return;
        }
        // 10. Otherwise exit/minimize app
        if (!canGoBack && typeof capApp.exitApp === 'function') {
          capApp.exitApp();
        }
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMobileEnhancements);
  } else {
    initMobileEnhancements();
  }
})();
