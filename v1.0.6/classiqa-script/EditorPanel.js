/**
 * ClassiQa Script — Workspace Editor Panel
 * Sleek bottom drawer with dual-syntax CodeMirror mode, live diagnostics/hints,
 * grouped starter templates, auto-generated Inputs/Settings tab, and active scripts list.
 */
(function (root) {
  'use strict';

  class ClassiQaEditorPanel {
    constructor(options = {}) {
      this.drawerEl = options.drawerEl || null;
      this.adapter = options.adapter || null;
      this.onDrawerToggle = typeof options.onDrawerToggle === 'function' ? options.onDrawerToggle : null;
      this.Storage = (root.ClassiQaScript && root.ClassiQaScript.Storage) || null;
      this.storage = this.Storage ? new this.Storage() : null;

      this.cm = null;
      this.textareaEl = null;
      this.currentScriptId = 'cq-ema-signals';
      this.currentInstanceId = null;
      this.activeTab = 'code'; // 'code' | 'inputs' | 'active'
      this.liveInputs = {};
      this.lastAnalysis = null;
      this._lintTimer = null;
      this._rendered = false;
    }

    init() {
      if (!this.drawerEl || this._rendered) return;
      this._registerCodeMirrorMode();
      this._renderDOM();
      this._initCodeMirror();
      this._bindEvents();
      this._populateTemplates();

      const list = this.storage ? this.storage.getAll() : (root.ClassiQaScript.TEMPLATES || []);
      const initial = list.find(s => s.id === this.currentScriptId) || list[0];
      if (initial) {
        this.loadScript(initial, { focusEditor: false });
      }
      this._rendered = true;
    }

    _registerCodeMirrorMode() {
      if (typeof CodeMirror === 'undefined') return;
      CodeMirror.defineMode('classiqascript', () => {
        const KW = new Set([
          'var', 'varip', 'if', 'else', 'switch', 'for', 'to', 'by', 'while',
          'and', 'or', 'not', 'true', 'false', 'na', 'return', 'name', 'pane'
        ]);
        const BUILTINS = new Set([
          'open', 'high', 'low', 'close', 'volume', 'hl2', 'hlc3', 'ohlc4', 'time', 'bar_index',
          'draw', 'plot', 'level', 'hline', 'band', 'fill', 'bg', 'bgcolor',
          'signal', 'plotshape', 'plotchar', 'param', 'input', 'indicator', 'study', 'strategy',
          'alertcondition', 'nz', 'iff', 'float', 'int', 'bool', 'string', 'color'
        ]);
        const TA = new Set([
          'ema', 'sma', 'rma', 'wma', 'rsi', 'macd', 'bb', 'atr', 'stoch', 'supertrend',
          'vwap', 'stdev', 'highest', 'lowest', 'highestbars', 'lowestbars',
          'pivothigh', 'pivotlow', 'crossover', 'crossunder', 'change', 'roc',
          'mom', 'rising', 'falling', 'obv', 'cci', 'mfi', 'cum', 'barssince', 'valuewhen'
        ]);
        return {
          token(stream) {
            if (stream.eatSpace()) return null;
            if (stream.match('//')) {
              if (stream.match(/\s*@version\s*=\s*\d+/)) { stream.skipToEnd(); return 'meta'; }
              stream.skipToEnd();
              return 'comment';
            }
            const ch = stream.peek();
            if (ch === '"' || ch === "'") {
              const q = stream.next();
              while (!stream.eol()) {
                const c = stream.next();
                if (c === '\\') stream.next();
                else if (c === q) break;
              }
              return 'string';
            }
            if (stream.match(/^#[0-9a-fA-F]{3,8}/)) return 'atom';
            if (stream.match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/)) return 'number';
            if (stream.match(/^(:=|=>|==|!=|<=|>=|\+=|-=|\*=|\/=|&&|\|\||[+\-*/%<>=?:!])/)) return 'operator';
            if (stream.match(/^[()[\].,]/)) return 'bracket';
            if (stream.match(/^[a-zA-Z_][a-zA-Z0-9_]*/)) {
              const w = stream.current();
              if (KW.has(w)) return 'keyword';
              if (TA.has(w)) return 'builtin';
              if (BUILTINS.has(w)) return 'def';
              if (w === 'ta' || w === 'math' || w === 'color' || w === 'input' || w === 'label' || w === 'strategy') return 'variable-2';
              return 'variable';
            }
            stream.next();
            return null;
          }
        };
      });
    }

    _renderDOM() {
      this.drawerEl.innerHTML = `
        <div class="cqs-header">
          <div class="cqs-brand-group">
            <span class="cqs-brand-badge">⚡ ClassiQa Script</span>
            <input type="text" id="cqsScriptNameInput" class="cqs-name-input" aria-label="Script name" value="EMA Ribbon & Signals" />
            <span id="cqsDialectBadge" class="cqs-dialect-pill" title="Detected syntax dialect & chart placement">ClassiQa Script · Auto</span>
          </div>
          <div class="cqs-controls">
            <select id="cqsTemplateSelect" class="cqs-template-select" aria-label="Starter templates"></select>
            <button type="button" class="cqs-btn" id="cqsBtnNew" title="Start a blank ClassiQa Script">+ New</button>
            <button type="button" class="cqs-btn" id="cqsBtnSave" title="Save script to library (Ctrl+S)">Save</button>
            <button type="button" class="cqs-btn cqs-btn-primary" id="cqsBtnApply" title="Run & Apply to Chart (Ctrl+Enter)">▶ Apply to Chart</button>
            <button type="button" class="cqs-btn cqs-btn-icon" id="cqsBtnExpand" title="Expand / Restore height" aria-label="Expand editor">⤢</button>
            <button type="button" class="cqs-btn cqs-btn-icon" id="cqsBtnClose" title="Close editor (Esc)" aria-label="Close editor">✕</button>
          </div>
        </div>

        <div class="cqs-tabs-bar" role="tablist">
          <button type="button" class="cqs-tab active" data-cqs-tab="code" role="tab" aria-selected="true">Code</button>
          <button type="button" class="cqs-tab" data-cqs-tab="inputs" role="tab" aria-selected="false">
            Inputs &amp; Settings <span class="cqs-tab-badge" id="cqsInputsCountBadge">0</span>
          </button>
          <button type="button" class="cqs-tab" data-cqs-tab="active" role="tab" aria-selected="false">
            Active on Chart <span class="cqs-tab-badge" id="cqsActiveCountBadge">0</span>
          </button>
          <span class="cqs-shortcut-hint">Ctrl+Enter: Apply · Ctrl+S: Save · Paste raw Pine v4/v5 or write ClassiQa Script</span>
        </div>

        <div class="cqs-body">
          <div class="cqs-pane active" id="cqsPaneCode">
            <div class="cqs-editor-host" id="cqsEditorHost"></div>
            <div class="cqs-diag-bar" id="cqsDiagBar" aria-live="polite">
              <span class="cqs-diag-ok">✓ Ready — zero errors</span>
            </div>
          </div>

          <div class="cqs-pane" id="cqsPaneInputs" style="display:none">
            <div class="cqs-inputs-scroll" id="cqsInputsContainer"></div>
          </div>

          <div class="cqs-pane" id="cqsPaneActive" style="display:none">
            <div class="cqs-active-scroll" id="cqsActiveContainer"></div>
          </div>
        </div>
      `;
    }

    _initCodeMirror() {
      const host = this.drawerEl.querySelector('#cqsEditorHost');
      if (!host) return;
      const isLight = document.body.classList.contains('theme-light') ||
        document.documentElement.getAttribute('data-theme') === 'light';

      if (typeof CodeMirror !== 'undefined') {
        this.cm = CodeMirror(host, {
          value: '',
          mode: 'classiqascript',
          theme: isLight ? 'default' : 'material-ocean',
          lineNumbers: true,
          indentUnit: 4,
          tabSize: 4,
          indentWithTabs: false,
          lineWrapping: false,
          matchBrackets: true,
          extraKeys: {
            'Ctrl-Enter': () => this.applyToChart(),
            'Cmd-Enter': () => this.applyToChart(),
            'Ctrl-S': () => this.saveCurrentScript(),
            'Cmd-S': () => this.saveCurrentScript()
          }
        });
        this.cm.on('change', () => this._scheduleLiveAnalyze());
      } else {
        const ta = document.createElement('textarea');
        ta.className = 'cqs-fallback-textarea';
        ta.spellcheck = false;
        ta.addEventListener('input', () => this._scheduleLiveAnalyze());
        ta.addEventListener('keydown', (e) => {
          if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            this.applyToChart();
          }
        });
        host.appendChild(ta);
        this.textareaEl = ta;
      }
    }

    _bindEvents() {
      this.drawerEl.querySelectorAll('.cqs-tab').forEach(btn => {
        btn.addEventListener('click', () => this.switchTab(btn.dataset.cqsTab));
      });

      this.drawerEl.querySelector('#cqsTemplateSelect')?.addEventListener('change', (e) => {
        const id = e.target.value;
        if (!id || !this.storage) return;
        const found = this.storage.get(id);
        if (found) this.loadScript(found, { focusEditor: true });
      });

      this.drawerEl.querySelector('#cqsBtnNew')?.addEventListener('click', () => {
        this.newScript();
      });

      this.drawerEl.querySelector('#cqsBtnSave')?.addEventListener('click', () => {
        this.saveCurrentScript();
      });

      this.drawerEl.querySelector('#cqsBtnApply')?.addEventListener('click', () => {
        this.applyToChart();
      });

      this.drawerEl.querySelector('#cqsBtnExpand')?.addEventListener('click', () => {
        this.drawerEl.classList.toggle('expanded');
        this.refreshEditor();
        window.dispatchEvent(new Event('resize'));
      });

      this.drawerEl.querySelector('#cqsBtnClose')?.addEventListener('click', () => {
        this.close();
      });
    }

    _populateTemplates() {
      const sel = this.drawerEl.querySelector('#cqsTemplateSelect');
      if (!sel || !this.storage) return;
      const all = this.storage.getAll();
      const migrated = all.filter(s => s.category === 'migrated');
      const native = all.filter(s => s.category === 'native');
      const custom = all.filter(s => s.category !== 'migrated' && s.category !== 'native');

      let html = '';
      if (native.length) {
        html += `<optgroup label="ClassiQa Script Starters">` +
          native.map(s => `<option value="${this._esc(s.id)}">${this._esc(s.name)}</option>`).join('') +
          `</optgroup>`;
      }
      if (migrated.length) {
        html += `<optgroup label="Migrated Indicators (Pine v5)">` +
          migrated.map(s => `<option value="${this._esc(s.id)}">${this._esc(s.name)}</option>`).join('') +
          `</optgroup>`;
      }
      if (custom.length) {
        html += `<optgroup label="My Saved Scripts">` +
          custom.map(s => `<option value="${this._esc(s.id)}">${this._esc(s.name)}</option>`).join('') +
          `</optgroup>`;
      }
      sel.innerHTML = html;
      if (this.currentScriptId) sel.value = this.currentScriptId;
    }

    _esc(s) {
      return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    getCode() {
      if (this.cm) return this.cm.getValue();
      if (this.textareaEl) return this.textareaEl.value;
      return '';
    }

    setCode(val) {
      if (this.cm) {
        this.cm.setValue(val || '');
        this.cm.clearHistory();
      } else if (this.textareaEl) {
        this.textareaEl.value = val || '';
      }
      this._runLiveAnalyze();
    }

    refreshEditor() {
      if (this.cm) {
        this.cm.refresh();
        requestAnimationFrame(() => this.cm && this.cm.refresh());
      }
    }

    onThemeChanged() {
      if (!this.cm) return;
      const isLight = document.body.classList.contains('theme-light') ||
        document.documentElement.getAttribute('data-theme') === 'light';
      this.cm.setOption('theme', isLight ? 'default' : 'material-ocean');
      this.refreshEditor();
    }

    _useMobileEditor() {
      return typeof window !== 'undefined' && window.innerWidth < 768 && Boolean(window.cqMobilePineEditor);
    }

    isOpen() {
      if (this._useMobileEditor()) return window.cqMobilePineEditor.isOpen();
      return Boolean(this.drawerEl && this.drawerEl.style.display !== 'none' && getComputedStyle(this.drawerEl).display !== 'none');
    }

    open(tab) {
      if (this._useMobileEditor()) {
        const mobTab = tab === 'inputs' ? 'settings' : (tab === 'active' ? 'tester' : 'editor');
        return window.cqMobilePineEditor.open(mobTab);
      }
      this.init();
      if (!this.drawerEl) return false;
      if (window.cqLayout && typeof window.cqLayout.isFocus === 'function' && window.cqLayout.isFocus()) {
        window.cqLayout.setFocus(false);
      }
      this.drawerEl.style.display = 'flex';
      document.body.classList.add('classiqa-script-open');
      if (tab) this.switchTab(tab);
      this.refreshEditor();
      this.refreshActiveTab();
      if (this.onDrawerToggle) this.onDrawerToggle(true);
      window.dispatchEvent(new Event('resize'));
      return true;
    }

    close() {
      if (this._useMobileEditor() && window.cqMobilePineEditor.isOpen()) {
        return window.cqMobilePineEditor.close();
      }
      if (!this.drawerEl) return false;
      this.drawerEl.style.display = 'none';
      document.body.classList.remove('classiqa-script-open');
      if (this.onDrawerToggle) this.onDrawerToggle(false);
      window.dispatchEvent(new Event('resize'));
      return false;
    }

    toggle() {
      return this.isOpen() ? this.close() : this.open();
    }

    switchTab(tab) {
      this.activeTab = tab;
      this.drawerEl.querySelectorAll('.cqs-tab').forEach(b => {
        const on = b.dataset.cqsTab === tab;
        b.classList.toggle('active', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      const panes = {
        code: this.drawerEl.querySelector('#cqsPaneCode'),
        inputs: this.drawerEl.querySelector('#cqsPaneInputs'),
        active: this.drawerEl.querySelector('#cqsPaneActive')
      };
      Object.entries(panes).forEach(([k, el]) => {
        if (el) el.style.display = k === tab ? 'flex' : 'none';
      });
      if (tab === 'code') this.refreshEditor();
      else if (tab === 'inputs') this._renderInputsTab();
      else if (tab === 'active') this.refreshActiveTab();
    }

    loadScript(script, opts = {}) {
      if (this._useMobileEditor()) {
        window.cqMobilePineEditor.loadScript(script, opts);
        return;
      }
      this.currentScriptId = script.id || null;
      this.currentInstanceId = opts.instanceId || null;
      this.liveInputs = Object.assign({}, opts.inputs || {});
      const nameInput = this.drawerEl.querySelector('#cqsScriptNameInput');
      if (nameInput) nameInput.value = script.name || 'Custom Indicator';
      const sel = this.drawerEl.querySelector('#cqsTemplateSelect');
      if (sel && script.id && Array.from(sel.options).some(o => o.value === script.id)) {
        sel.value = script.id;
      }
      this.setCode(script.code || '');
      if (opts.focusEditor && this.cm) this.cm.focus();
    }

    newScript() {
      if (this._useMobileEditor()) {
        window.cqMobilePineEditor.newScript();
        return;
      }
      this.currentScriptId = null;
      this.currentInstanceId = null;
      this.liveInputs = {};
      const nameInput = this.drawerEl.querySelector('#cqsScriptNameInput');
      if (nameInput) nameInput.value = 'My Custom Indicator';
      this.setCode(`// ClassiQa Script — write clean, zero-boilerplate indicators\nname "My Custom Indicator"\n\nlen = param("Length", 20, min: 2, max: 200)\ndraw(ema(len), label: "EMA", color: "cyan", width: 2)\n`);
      this.switchTab('code');
      if (this.cm) this.cm.focus();
    }

    saveCurrentScript() {
      if (!this.storage) return null;
      const nameEl = this.drawerEl.querySelector('#cqsScriptNameInput');
      const name = (nameEl && nameEl.value.trim()) || (this.lastAnalysis && this.lastAnalysis.meta.title) || 'Custom Script';
      const code = this.getCode();
      const saved = this.storage.save({
        id: this.currentScriptId || undefined,
        name,
        code
      });
      this.currentScriptId = saved.id;
      this._populateTemplates();
      const diagBar = this.drawerEl.querySelector('#cqsDiagBar');
      if (diagBar) {
        diagBar.innerHTML = `<span class="cqs-diag-ok">✓ Saved "${this._esc(saved.name)}" to library</span>`;
      }
      return saved;
    }

    _scheduleLiveAnalyze() {
      if (this._lintTimer) clearTimeout(this._lintTimer);
      this._lintTimer = setTimeout(() => this._runLiveAnalyze(), 160);
    }

    _runLiveAnalyze(appliedRes) {
      const Engine = root.ClassiQaScript && root.ClassiQaScript.Engine;
      if (!Engine) return;
      const code = this.getCode();
      const analysis = Engine.analyze(code);
      this.lastAnalysis = analysis;

      // Update Inputs count badge
      const inpBadge = this.drawerEl.querySelector('#cqsInputsCountBadge');
      if (inpBadge) inpBadge.textContent = String(analysis.inputDefs.length);

      // Update dialect & placement pill
      const pill = this.drawerEl.querySelector('#cqsDialectBadge');
      if (pill) {
        const dLabel = analysis.dialect === 'pine' ? `Pine v${analysis.version}` : 'ClassiQa Script';
        let pLabel = 'Auto';
        if (appliedRes && appliedRes.placement) {
          const p = appliedRes.placement;
          pLabel = `${p.mode === 'explicit' ? 'Explicit' : 'Auto'} → ${p.overlay ? 'Overlay' : 'Sub-Pane'}`;
        } else if (analysis.meta.explicitOverlay === true) {
          pLabel = 'Explicit → Overlay';
        } else if (analysis.meta.explicitOverlay === false) {
          pLabel = 'Explicit → Sub-Pane';
        }
        pill.textContent = `${dLabel} · ${pLabel}`;
      }

      // Render diagnostics bar
      const diagBar = this.drawerEl.querySelector('#cqsDiagBar');
      if (diagBar) {
        const diags = (appliedRes && appliedRes.diagnostics) ? appliedRes.diagnostics : analysis.diagnostics;
        const errors = diags.filter(d => d.severity === 'error');
        const warnings = diags.filter(d => d.severity === 'warning');
        if (errors.length) {
          const e = errors[0];
          diagBar.innerHTML = `<button type="button" class="cqs-diag-item cqs-diag-err" data-line="${e.line}">` +
            `✕ Line ${e.line}: ${this._esc(e.message)}${e.hint ? ` — <em>${this._esc(e.hint)}</em>` : ''}</button>`;
          diagBar.querySelector('[data-line]')?.addEventListener('click', () => this._jumpToLine(e.line, e.column));
        } else if (warnings.length) {
          const w = warnings[0];
          diagBar.innerHTML = `<button type="button" class="cqs-diag-item cqs-diag-warn" data-line="${w.line}">` +
            `⚠ Line ${w.line}: ${this._esc(w.message)}${w.hint ? ` — <em>${this._esc(w.hint)}</em>` : ''}</button>`;
          diagBar.querySelector('[data-line]')?.addEventListener('click', () => this._jumpToLine(w.line, w.column));
        } else if (appliedRes && appliedRes.success) {
          const pl = appliedRes.placement;
          diagBar.innerHTML = `<span class="cqs-diag-ok">✓ Applied "${this._esc(appliedRes.title)}" → ${pl.overlay ? 'Overlay' : 'Sub-Pane'} (${pl.reason}) · ${appliedRes.plotsCount} plot(s), ${appliedRes.signalsCount} signal(s) in ${appliedRes.stats.execMs} ms</span>`;
        } else {
          const nInp = analysis.inputDefs.length;
          diagBar.innerHTML = `<span class="cqs-diag-ok">✓ Syntax valid (${analysis.dialect === 'pine' ? 'Pine v' + analysis.version : 'ClassiQa Script'}${nInp ? `, ${nInp} input(s)` : ''}) — press Ctrl+Enter to apply</span>`;
        }
      }

      if (this.activeTab === 'inputs') {
        this._renderInputsTab();
      }
    }

    _jumpToLine(line, col) {
      if (!this.cm) return;
      this.cm.focus();
      this.cm.setCursor({ line: Math.max(0, (line || 1) - 1), ch: Math.max(0, (col || 1) - 1) });
    }

    applyToChart() {
      if (!this.adapter) return { success: false, errors: ['Chart adapter not ready.'] };
      const code = this.getCode();
      const nameEl = this.drawerEl.querySelector('#cqsScriptNameInput');
      const typedName = nameEl && nameEl.value.trim();

      const analysis = root.ClassiQaScript.Engine.analyze(code);
      // Prefer title defined inside the script if it's explicit; else typedName
      const titleOverride = (analysis.meta && analysis.meta.title && analysis.meta.title !== 'Custom Indicator')
        ? analysis.meta.title
        : (typedName || 'Custom Indicator');

      const res = this.adapter.applyScript(code, this.liveInputs, {
        instanceId: this.currentInstanceId || undefined,
        scriptId: this.currentScriptId || undefined,
        titleOverride
      });

      if (res.success) {
        this.currentInstanceId = res.instanceId;
        this.liveInputs = Object.assign({}, res.inputs);
        if (nameEl) nameEl.value = res.title;
      }
      this._runLiveAnalyze(res);
      this.refreshActiveTab();
      return res;
    }

    openInputsForInstance(instanceId) {
      if (this._useMobileEditor()) {
        window.cqMobilePineEditor.openInputsForInstance(instanceId);
        return;
      }
      const inst = this.adapter && this.adapter.getInstance(instanceId);
      if (inst) {
        this.loadScript({ id: inst.scriptId, name: inst.title, code: inst.source }, {
          instanceId: inst.id,
          inputs: inst.inputs
        });
      }
      this.open('inputs');
    }

    editInstance(instanceId) {
      if (this._useMobileEditor()) {
        window.cqMobilePineEditor.editInstance(instanceId);
        return;
      }
      const inst = this.adapter && this.adapter.getInstance(instanceId);
      if (inst) {
        this.loadScript({ id: inst.scriptId, name: inst.title, code: inst.source }, {
          instanceId: inst.id,
          inputs: inst.inputs,
          focusEditor: true
        });
      }
      this.open('code');
    }

    _renderInputsTab() {
      const container = this.drawerEl.querySelector('#cqsInputsContainer');
      if (!container) return;

      const activeInst = this.currentInstanceId && this.adapter ? this.adapter.getInstance(this.currentInstanceId) : null;
      const inputDefs = activeInst ? activeInst.inputDefs : (this.lastAnalysis ? this.lastAnalysis.inputDefs : []);
      const curInputs = activeInst ? activeInst.inputs : this.liveInputs;

      if (!inputDefs || inputDefs.length === 0) {
        container.innerHTML = `<div class="cqs-empty-note">This script has no configurable inputs. Use <code>param("Length", 14)</code> or <code>input.int(14, "Length")</code> to expose settings here.</div>`;
        return;
      }

      // Group by group name
      const groups = new Map();
      for (const inp of inputDefs) {
        const g = inp.group || 'Parameters';
        if (!groups.has(g)) groups.set(g, []);
        groups.get(g).push(inp);
      }

      container.innerHTML = '';
      const toolbar = document.createElement('div');
      toolbar.className = 'cqs-inputs-toolbar';
      toolbar.innerHTML = `
        <span class="cqs-inputs-summary">${activeInst ? `Live editing: <strong>${this._esc(activeInst.title)}</strong>` : 'Preview inputs (apply script to link chart)'}</span>
        <button type="button" class="cqs-btn" id="cqsResetInputsBtn">Reset Defaults</button>
      `;
      container.appendChild(toolbar);

      toolbar.querySelector('#cqsResetInputsBtn').addEventListener('click', () => {
        const defaults = {};
        for (const d of inputDefs) defaults[d.varName] = d.defval;
        this.liveInputs = defaults;
        if (activeInst && this.adapter) {
          this.adapter.updateInputs(activeInst.id, defaults);
        }
        this._renderInputsTab();
      });

      const grid = document.createElement('div');
      grid.className = 'cqs-inputs-grid';

      groups.forEach((items, groupName) => {
        const sec = document.createElement('div');
        sec.className = 'cqs-input-group';
        sec.innerHTML = `<div class="cqs-input-group-title">${this._esc(groupName)}</div>`;

        for (const inp of items) {
          const val = curInputs && curInputs[inp.varName] !== undefined ? curInputs[inp.varName] : inp.defval;
          const row = document.createElement('div');
          row.className = 'cqs-input-row';

          const lbl = document.createElement('label');
          lbl.className = 'cqs-input-label';
          lbl.textContent = inp.title || inp.varName;
          lbl.setAttribute('for', 'cqs_inp_' + inp.varName);

          let ctrl;
          if (inp.options && inp.options.length) {
            ctrl = document.createElement('select');
            ctrl.className = 'cqs-input-control';
            for (const opt of inp.options) {
              const o = document.createElement('option');
              o.value = String(opt);
              o.textContent = String(opt);
              if (String(opt) === String(val)) o.selected = true;
              ctrl.appendChild(o);
            }
          } else if (inp.type === 'bool') {
            ctrl = document.createElement('input');
            ctrl.type = 'checkbox';
            ctrl.className = 'cqs-input-checkbox';
            ctrl.checked = Boolean(val);
          } else if (inp.type === 'color') {
            ctrl = document.createElement('input');
            ctrl.type = 'color';
            ctrl.className = 'cqs-input-color';
            ctrl.value = (typeof val === 'string' && /^#[0-9a-f]{6}$/i.test(val)) ? val : '#12D6E8';
          } else if (inp.type === 'int' || inp.type === 'float') {
            ctrl = document.createElement('input');
            ctrl.type = 'number';
            ctrl.className = 'cqs-input-control';
            ctrl.value = String(val);
            if (inp.minval !== undefined) ctrl.min = String(inp.minval);
            if (inp.maxval !== undefined) ctrl.max = String(inp.maxval);
            ctrl.step = inp.step !== undefined ? String(inp.step) : (inp.type === 'float' ? '0.1' : '1');
          } else {
            ctrl = document.createElement('input');
            ctrl.type = 'text';
            ctrl.className = 'cqs-input-control';
            ctrl.value = val !== undefined && val !== null ? String(val) : '';
          }
          ctrl.id = 'cqs_inp_' + inp.varName;
          ctrl.dataset.varName = inp.varName;

          const onUpdate = () => {
            let nextVal;
            if (inp.type === 'bool') nextVal = ctrl.checked;
            else if (inp.type === 'int') nextVal = parseInt(ctrl.value, 10);
            else if (inp.type === 'float') nextVal = parseFloat(ctrl.value);
            else nextVal = ctrl.value;

            if ((inp.type === 'int' || inp.type === 'float') && !Number.isFinite(nextVal)) return;
            this.liveInputs[inp.varName] = nextVal;
            if (activeInst && this.adapter) {
              this.adapter.updateInputs(activeInst.id, { [inp.varName]: nextVal });
              this.refreshActiveTab();
            }
          };

          ctrl.addEventListener(inp.type === 'bool' || inp.type === 'color' || ctrl.tagName === 'SELECT' ? 'change' : 'input', onUpdate);
          if (ctrl.tagName === 'INPUT' && ctrl.type === 'number') {
            ctrl.addEventListener('change', onUpdate);
          }

          row.appendChild(lbl);
          row.appendChild(ctrl);
          sec.appendChild(row);
        }
        grid.appendChild(sec);
      });

      container.appendChild(grid);
    }

    refreshActiveTab() {
      const list = this.adapter ? this.adapter.getAllActive() : [];
      const badge = this.drawerEl.querySelector('#cqsActiveCountBadge');
      if (badge) badge.textContent = String(list.length);

      const container = this.drawerEl.querySelector('#cqsActiveContainer');
      if (!container) return;
      if (!list.length) {
        container.innerHTML = `<div class="cqs-empty-note">No ClassiQa Scripts active on chart yet. Pick a template above and click <strong>▶ Apply to Chart</strong>.</div>`;
        return;
      }

      container.innerHTML = '';
      for (const inst of list) {
        const row = document.createElement('div');
        row.className = 'cqs-active-row';
        const dLabel = inst.dialect === 'pine' ? `Pine v${inst.version}` : 'ClassiQa';
        const pLabel = inst.overlay ? 'Overlay' : 'Sub-Pane';
        row.innerHTML = `
          <div class="cqs-active-info">
            <div class="cqs-active-title">
              <span>${this._esc(inst.title)}</span>
              <span class="cqs-dialect-pill">${dLabel} · ${pLabel}</span>
            </div>
            <div class="cqs-active-meta">${inst.stats.totalBars} bars · ${inst.stats.execMs} ms · ${inst.enabled ? '<span class="cqs-status-on">Active</span>' : '<span class="cqs-status-off">Hidden</span>'}</div>
          </div>
          <div class="cqs-active-actions">
            <button type="button" class="cqs-btn" data-act="toggle">${inst.enabled ? 'Hide' : 'Show'}</button>
            <button type="button" class="cqs-btn" data-act="inputs">Inputs</button>
            <button type="button" class="cqs-btn" data-act="edit">Edit</button>
            <button type="button" class="cqs-btn cqs-btn-danger" data-act="remove">✕</button>
          </div>
        `;
        row.querySelector('[data-act="toggle"]').onclick = () => {
          this.adapter.toggleInstance(inst.id);
          this.refreshActiveTab();
        };
        row.querySelector('[data-act="inputs"]').onclick = () => this.openInputsForInstance(inst.id);
        row.querySelector('[data-act="edit"]').onclick = () => this.editInstance(inst.id);
        row.querySelector('[data-act="remove"]').onclick = () => {
          this.adapter.removeInstance(inst.id);
          this.refreshActiveTab();
        };
        container.appendChild(row);
      }
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = ClassiQaEditorPanel;
  }
  root.ClassiQaScript = root.ClassiQaScript || {};
  root.ClassiQaScript.EditorPanel = ClassiQaEditorPanel;
})(typeof window !== 'undefined' ? window : globalThis);
