/* ClassiQa Chart — Mobile Pine Script Editor (< 768px)
   Integrates with window.ClassiQaScript (Parser, Runtime, Templates, ChartAdapter)
   and reuses existing ClassiQa Chart header, theme, and bottom navigation. */
(() => {
  'use strict';

  if (window.__cqMobilePineEditorInit) return;
  window.__cqMobilePineEditorInit = true;

  const DEFAULT_TEMPLATE_ID = 'classica-strategy';
  const QUICK_CHIPS = [
    { label: '//@', token: '//@version=5', kind: 'token' },
    { label: 'ta.', token: 'ta.', kind: 'ns' },
    { label: 'strategy.', token: 'strategy.', kind: 'ns' },
    { label: 'if', token: 'if ', kind: 'token' },
    { label: 'plot', token: 'plot(', kind: 'token' },
    { label: '(', token: '(', kind: 'token' },
    { label: ')', token: ')', kind: 'token' },
    { label: '[', token: '[', kind: 'token' },
    { label: ']', token: ']', kind: 'token' },
    { label: '{', token: '{', kind: 'token' },
    { label: '}', token: '}', kind: 'token' },
    { label: '=', token: ' = ', kind: 'token' },
    { label: '>', token: ' > ', kind: 'token' },
    { label: '//', token: '// ', kind: 'token' },
    { label: 'TAB', token: '    ', kind: 'tab' },
    { label: 'UNDO', token: '', kind: 'undo' }
  ];

  const AUTOCOMPLETE_CATALOG = [
    // ta.*
    { match: 'ta.crossover', insert: 'ta.crossover(source1, source2)', sig: 'ta.crossover(source1, source2)', kind: 'TA', selectRange: [13, 29] },
    { match: 'ta.crossunder', insert: 'ta.crossunder(source1, source2)', sig: 'ta.crossunder(source1, source2)', kind: 'TA', selectRange: [14, 30] },
    { match: 'ta.ema', insert: 'ta.ema(close, 9)', sig: 'ta.ema(source, length)', kind: 'TA', selectRange: [14, 15] },
    { match: 'ta.sma', insert: 'ta.sma(close, 20)', sig: 'ta.sma(source, length)', kind: 'TA', selectRange: [14, 16] },
    { match: 'ta.rma', insert: 'ta.rma(close, 14)', sig: 'ta.rma(source, length)', kind: 'TA', selectRange: [14, 16] },
    { match: 'ta.rsi', insert: 'ta.rsi(close, 14)', sig: 'ta.rsi(source, length)', kind: 'TA', selectRange: [14, 16] },
    { match: 'ta.macd', insert: 'ta.macd(close, 12, 26, 9)', sig: 'ta.macd(source, fast, slow, sig)', kind: 'TA' },
    { match: 'ta.bb', insert: 'ta.bb(close, 20, 2.0)', sig: 'ta.bb(source, length, mult)', kind: 'TA' },
    { match: 'ta.atr', insert: 'ta.atr(14)', sig: 'ta.atr(length)', kind: 'TA', selectRange: [7, 9] },
    { match: 'ta.stoch', insert: 'ta.stoch(close, high, low, 14)', sig: 'ta.stoch(src, high, low, len)', kind: 'TA' },
    { match: 'ta.supertrend', insert: 'ta.supertrend(3.0, 10)', sig: 'ta.supertrend(factor, atrPeriod)', kind: 'TA' },
    { match: 'ta.highest', insert: 'ta.highest(high, 20)', sig: 'ta.highest(source, length)', kind: 'TA' },
    { match: 'ta.lowest', insert: 'ta.lowest(low, 20)', sig: 'ta.lowest(source, length)', kind: 'TA' },
    { match: 'ta.vwap', insert: 'ta.vwap(hlc3)', sig: 'ta.vwap(source)', kind: 'TA' },
    // strategy.*
    { match: 'strategy.entry', insert: 'strategy.entry("Buy Long", strategy.long)', sig: 'strategy.entry(id, direction)', kind: 'Strategy' },
    { match: 'strategy.close', insert: 'strategy.close("Buy Long")', sig: 'strategy.close(id)', kind: 'Strategy' },
    { match: 'strategy.close_all', insert: 'strategy.close_all()', sig: 'strategy.close_all()', kind: 'Strategy' },
    { match: 'strategy.exit', insert: 'strategy.exit("Exit", "Buy Long", stop=na, limit=na)', sig: 'strategy.exit(id, from_entry, stop, limit)', kind: 'Strategy' },
    { match: 'strategy.long', insert: 'strategy.long', sig: 'strategy.long', kind: 'Const' },
    { match: 'strategy.short', insert: 'strategy.short', sig: 'strategy.short', kind: 'Const' },
    { match: 'strategy.position_size', insert: 'strategy.position_size', sig: 'strategy.position_size', kind: 'Series' },
    { match: 'strategy.equity', insert: 'strategy.equity', sig: 'strategy.equity', kind: 'Series' },
    // color.*
    { match: 'color.cyan', insert: 'color.cyan', sig: 'color.cyan', kind: 'Color' },
    { match: 'color.teal', insert: 'color.teal', sig: 'color.teal', kind: 'Color' },
    { match: 'color.red', insert: 'color.red', sig: 'color.red', kind: 'Color' },
    { match: 'color.green', insert: 'color.green', sig: 'color.green', kind: 'Color' },
    { match: 'color.yellow', insert: 'color.yellow', sig: 'color.yellow', kind: 'Color' },
    { match: 'color.orange', insert: 'color.orange', sig: 'color.orange', kind: 'Color' },
    { match: 'color.new', insert: 'color.new(color.cyan, 50)', sig: 'color.new(color, transp)', kind: 'Color' },
    // input.*
    { match: 'input.int', insert: 'input.int(14, "Length", minval=1)', sig: 'input.int(defval, title, minval)', kind: 'Input' },
    { match: 'input.float', insert: 'input.float(2.0, "Multiplier", step=0.1)', sig: 'input.float(defval, title, step)', kind: 'Input' },
    { match: 'input.bool', insert: 'input.bool(true, "Enable")', sig: 'input.bool(defval, title)', kind: 'Input' },
    // math.*
    { match: 'math.abs', insert: 'math.abs(x)', sig: 'math.abs(number)', kind: 'Math' },
    { match: 'math.max', insert: 'math.max(a, b)', sig: 'math.max(a, b)', kind: 'Math' },
    { match: 'math.min', insert: 'math.min(a, b)', sig: 'math.min(a, b)', kind: 'Math' },
    // top-level Pine functions
    { match: 'plot', insert: 'plot(series, color=#00E5FF, linewidth=2, title="Plot")', sig: 'plot(series, color, linewidth, title)', kind: 'Plot' },
    { match: 'plotshape', insert: 'plotshape(cond, style=shape.triangleup, location=location.belowbar, color=color.teal)', sig: 'plotshape(series, style, location, color)', kind: 'Plot' },
    { match: 'hline', insert: 'hline(50, title="Level", color=color.gray)', sig: 'hline(price, title, color)', kind: 'Plot' },
    { match: 'strategy', insert: 'strategy("My Strategy", overlay=true, initial_capital=10000)', sig: 'strategy(title, overlay, initial_capital)', kind: 'Header' },
    { match: 'indicator', insert: 'indicator("My Indicator", overlay=true)', sig: 'indicator(title, overlay)', kind: 'Header' }
  ];

  const KW_SET = new Set([
    'var', 'varip', 'if', 'else', 'switch', 'for', 'to', 'by', 'while',
    'and', 'or', 'not', 'true', 'false', 'na', 'return', 'name', 'pane',
    'indicator', 'study', 'strategy', 'int', 'float', 'bool', 'string'
  ]);
  const NS_SET = new Set([
    'ta', 'strategy', 'color', 'math', 'input', 'label', 'shape',
    'location', 'yloc', 'xloc', 'syminfo', 'timeframe', 'plot'
  ]);
  const FN_SET = new Set([
    'ema', 'sma', 'rma', 'wma', 'rsi', 'macd', 'bb', 'atr', 'stoch', 'supertrend',
    'vwap', 'stdev', 'highest', 'lowest', 'highestbars', 'lowestbars',
    'pivothigh', 'pivotlow', 'crossover', 'crossunder', 'change', 'roc',
    'mom', 'rising', 'falling', 'obv', 'cci', 'mfi', 'cum', 'barssince', 'valuewhen',
    'draw', 'plot', 'level', 'hline', 'band', 'fill', 'bg', 'bgcolor',
    'signal', 'plotshape', 'plotchar', 'param', 'alertcondition', 'nz', 'iff',
    'entry', 'close', 'close_all', 'exit', 'long', 'short',
    'open', 'high', 'low', 'close', 'volume', 'hl2', 'hlc3', 'ohlc4', 'time', 'bar_index'
  ]);

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function highlightPineCode(src) {
    const text = String(src || '');
    const lines = text.split('\n');
    const out = lines.map(line => {
      let html = '';
      let i = 0;
      const len = line.length;
      while (i < len) {
        const ch = line[i];
        // Comment or //@version directive
        if (ch === '/' && line[i + 1] === '/') {
          const rest = line.slice(i);
          const cls = /^\/\/\s*@version\b/.test(rest) ? 'mpe-tok-dir' : 'mpe-tok-cmt';
          html += `<span class="${cls}">${escHtml(rest)}</span>`;
          break;
        }
        // String literal
        if (ch === '"' || ch === "'") {
          const q = ch;
          let j = i + 1;
          while (j < len) {
            if (line[j] === '\\') { j += 2; continue; }
            if (line[j] === q) { j++; break; }
            j++;
          }
          html += `<span class="mpe-tok-str">${escHtml(line.slice(i, j))}</span>`;
          i = j;
          continue;
        }
        // Hex color
        if (ch === '#') {
          const m = line.slice(i).match(/^#[0-9a-fA-F]{3,8}/);
          if (m) {
            html += `<span class="mpe-tok-hex">${escHtml(m[0])}</span>`;
            i += m[0].length;
            continue;
          }
        }
        // Number
        if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(line[i + 1] || ''))) {
          const m = line.slice(i).match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/);
          if (m) {
            html += `<span class="mpe-tok-num">${escHtml(m[0])}</span>`;
            i += m[0].length;
            continue;
          }
        }
        // Identifier / keyword / namespace / builtin
        if (/[a-zA-Z_]/.test(ch)) {
          const m = line.slice(i).match(/^[a-zA-Z_][a-zA-Z0-9_]*/);
          const w = m[0];
          const nextCh = line[i + w.length];
          let cls = '';
          if (KW_SET.has(w)) cls = 'mpe-tok-kw';
          else if (nextCh === '.' && NS_SET.has(w)) cls = 'mpe-tok-ns';
          else if (FN_SET.has(w)) cls = 'mpe-tok-fn';
          html += cls ? `<span class="${cls}">${escHtml(w)}</span>` : escHtml(w);
          i += w.length;
          continue;
        }
        // Operators & brackets
        if ('=<>!+-*/%?:()[]{}'.includes(ch)) {
          html += `<span class="mpe-tok-op">${escHtml(ch)}</span>`;
          i++;
          continue;
        }
        html += escHtml(ch);
        i++;
      }
      return html || '&#8203;';
    });
    return out.join('\n') + '\n';
  }

  function formatTimeframeLabel(tf) {
    const raw = String(tf || '1h').trim();
    if (/^\d+[mh]$/.test(raw)) return raw.toUpperCase();
    if (/^\d+[dw]$/i.test(raw)) return raw.toUpperCase();
    return raw.toUpperCase();
  }

  function formatSymbolDisplay(sym) {
    const s = String(sym || 'SOLUSDT').trim().toUpperCase();
    return s;
  }

  function initMobilePineEditor() {
    const appContainer = document.querySelector('.app-container');
    if (!appContainer || document.getElementById('mobilePineEditorScreen')) return;

    const screen = document.createElement('section');
    screen.id = 'mobilePineEditorScreen';
    screen.setAttribute('aria-label', 'Pine Script Editor');
    screen.hidden = true;

    screen.innerHTML = `
      <!-- Reused ClassiQa Chart Dashboard Header -->
      <div class="mob-dash-topbar" id="mpeTopHeader" aria-label="ClassiQa Chart Header">
        <button type="button" class="mob-dash-brand-btn" id="mpeBrandBtn" title="Back to Chart" aria-label="ClassiQa Chart — Back to Chart">
          <svg class="mob-dash-brand-svg" viewBox="0 0 64 64" aria-hidden="true">
            <defs>
              <linearGradient id="cqMobPineBarGradDark" x1="10" y1="54" x2="53" y2="14" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stop-color="#00D2FF"/>
                <stop offset="100%" stop-color="#0077FF"/>
              </linearGradient>
              <linearGradient id="cqMobPineBarGradLight" x1="10" y1="54" x2="53" y2="14" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stop-color="#00A8FF"/>
                <stop offset="100%" stop-color="#0B2545"/>
              </linearGradient>
              <mask id="cqMobPineArrowCut">
                <rect x="0" y="0" width="64" height="64" fill="#ffffff"/>
                <path d="M 5 48 C 21 44, 37 29.5, 51.5 11.5" fill="none" stroke="#000000" stroke-width="6.8" stroke-linecap="round"/>
                <path d="M 42.5 10 L 55.5 7 L 53 19.5 Z" fill="#000000" stroke="#000000" stroke-width="2.6" stroke-linejoin="round"/>
              </mask>
            </defs>
            <g class="cq-mob-bars" mask="url(#cqMobPineArrowCut)">
              <rect x="10" y="39" width="8.5" height="15" rx="2.4"/>
              <rect x="21.5" y="31" width="8.5" height="23" rx="2.4"/>
              <rect x="33" y="23" width="8.5" height="31" rx="2.4"/>
              <rect x="44.5" y="16" width="8.5" height="38" rx="2.4"/>
            </g>
            <path class="cq-mob-arrow-stem" d="M 5.5 47.5 C 21 43.5, 37 29, 51 11.5" fill="none" stroke-width="3.8" stroke-linecap="round"/>
            <path class="cq-mob-arrow-head" d="M 43.5 10.5 L 55 7.5 L 52.5 19 Z"/>
          </svg>
          <span class="mob-dash-wordmark">
            <span class="mob-dash-wordmark-top">ClassiQa</span>
            <span class="mob-dash-wordmark-sub">Chart</span>
          </span>
        </button>

        <span class="mob-dash-sep" aria-hidden="true"></span>

        <button type="button" class="mob-dash-bias-pill" id="mpeBiasBtn" title="Open Multi-timeframe Market Bias" aria-label="Market Bias">
          <svg class="mob-dash-bias-icon" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="3" y="12" width="4.5" height="9" rx="1.4"/>
            <rect x="9.75" y="7" width="4.5" height="14" rx="1.4"/>
            <rect x="16.5" y="3" width="4.5" height="18" rx="1.4"/>
          </svg>
          <span class="mob-dash-bias-meta">
            <span class="mob-dash-bias-label" data-i18n="header.market_bias">Market Bias</span>
            <span class="mob-dash-bias-val" id="mpeBiasVal">Neutral</span>
          </span>
          <svg class="mob-dash-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>

        <span class="mob-dash-sep" aria-hidden="true"></span>

        <button type="button" class="mob-dash-fng-btn" id="mpeFngBtn" title="Crypto Fear & Greed Index (Alternative.me)" aria-label="Fear and Greed Index" aria-haspopup="dialog" aria-controls="fngCard">
          <span class="mob-dash-fng-gauge-wrap">
            <svg class="mob-dash-fng-svg" viewBox="0 0 80 46" aria-hidden="true">
              <defs>
                <linearGradient id="cqMobPineFngGrad" x1="8" y1="40" x2="72" y2="40" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stop-color="#f23645"/>
                  <stop offset="30%" stop-color="#ff9800"/>
                  <stop offset="55%" stop-color="#facc15"/>
                  <stop offset="100%" stop-color="#00c853"/>
                </linearGradient>
              </defs>
              <path d="M 10 40 A 30 30 0 0 1 70 40" fill="none" stroke="rgba(148,163,184,0.22)" stroke-width="6.5" stroke-linecap="round"/>
              <path d="M 10 40 A 30 30 0 0 1 70 40" fill="none" stroke="url(#cqMobPineFngGrad)" stroke-width="6.5" stroke-linecap="round"/>
              <circle class="mob-dash-fng-dot" id="mpeFngDot" cx="40" cy="10" r="4.2" fill="#ffffff"/>
            </svg>
            <span class="mob-dash-fng-center">
              <span class="mob-dash-fng-score" id="mpeFngScore">--</span>
            </span>
            <span class="mob-dash-fng-label" id="mpeFngLabel">Loading…</span>
          </span>
          <svg class="mob-dash-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
      </div>

      <!-- Title Row -->
      <div class="mpe-title-row">
        <div class="mpe-title-left">
          <span class="mpe-engine-badge" id="mpeEngineBadge">
            <span class="mpe-engine-badge-dot" aria-hidden="true"></span>
            <span id="mpeEngineBadgeText">PINE v5</span>
          </span>
          <h1 class="mpe-screen-title">Pine Script Editor</h1>
        </div>
        <div class="mpe-title-actions">
          <button type="button" class="mpe-top-icon-btn" id="mpeExpandBtn" title="Split with live chart" aria-label="Toggle split chart view" aria-pressed="false">⤡</button>
          <button type="button" class="mpe-top-icon-btn" id="mpeCloseBtn" title="Close Pine Script Editor" aria-label="Close Pine Script Editor">✕</button>
        </div>
      </div>

      <!-- Active Script Bar -->
      <div class="mpe-script-bar">
        <button type="button" class="mpe-script-info-btn" id="mpeScriptSwitchBtn" aria-label="Switch or manage script">
          <span class="mpe-file-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
              <polyline points="14 2 14 8 20 8"/>
              <line x1="8" y1="13" x2="16" y2="13"/>
              <line x1="8" y1="17" x2="13" y2="17"/>
            </svg>
          </span>
          <span class="mpe-script-meta">
            <span class="mpe-script-name-row">
              <span class="mpe-script-name" id="mpeScriptName">classica_strategy.pine</span>
              <svg class="mpe-script-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </span>
            <span class="mpe-script-status is-draft" id="mpeScriptStatus">
              <span class="mpe-status-dot" aria-hidden="true"></span>
              <span id="mpeScriptStatusText">Ready to Apply</span>
            </span>
          </span>
        </button>

        <div class="mpe-script-actions">
          <button type="button" class="mpe-gear-btn" id="mpeSettingsBtn" title="Script Inputs & Settings" aria-label="Script Inputs and Settings">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="3"/>
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
            </svg>
          </button>
          <button type="button" class="mpe-apply-cta" id="mpeTopApplyBtn">▶ Apply &amp; Activate</button>
        </div>
      </div>

      <!-- Sub-Tabs Navigation -->
      <div class="mpe-subtabs" role="tablist" aria-label="Pine Script Editor sections">
        <button type="button" class="mpe-subtab active" data-mpe-tab="editor" role="tab" aria-selected="true">Editor</button>
        <button type="button" class="mpe-subtab" data-mpe-tab="preview" role="tab" aria-selected="false">Chart Preview</button>
        <button type="button" class="mpe-subtab" data-mpe-tab="tester" role="tab" aria-selected="false">Strategy Tester</button>
        <button type="button" class="mpe-subtab" data-mpe-tab="console" role="tab" aria-selected="false">Console<span class="mpe-subtab-badge" id="mpeConsoleBadge" hidden></span></button>
      </div>

      <!-- Main Stage -->
      <div class="mpe-stage">
        <!-- Tab 1: Code Editor -->
        <div class="mpe-tab-pane" id="mpePaneEditor" role="tabpanel">
          <div class="mpe-editor-card" id="mpeEditorCard">
            <div class="mpe-code-wrap">
              <div class="mpe-gutter" id="mpeGutter" aria-hidden="true"></div>
              <div class="mpe-code-scroll">
                <div class="mpe-active-line-bar" id="mpeActiveLineBar" aria-hidden="true"></div>
                <pre class="mpe-highlight-layer" id="mpeHighlightLayer" aria-hidden="true"></pre>
                <textarea
                  id="mpeCodeTextarea"
                  class="mpe-textarea"
                  aria-label="Pine Script Code Editor"
                  spellcheck="false"
                  autocapitalize="off"
                  autocomplete="off"
                  autocorrect="off"
                  wrap="off"
                ></textarea>
              </div>
            </div>

            <!-- Floating Inline Autocomplete Tooltip -->
            <div class="mpe-autocomplete" id="mpeAutocomplete" role="listbox" aria-label="Code suggestions" hidden>
              <div class="mpe-ac-list" id="mpeAutocompleteList"></div>
            </div>

            <!-- Quick-Insert Keyboard Accessory Bar -->
            <div class="mpe-quickbar" id="mpeQuickBar" role="toolbar" aria-label="Quick insert tokens"></div>
          </div>
        </div>

        <!-- Tab 2: Chart Preview -->
        <div class="mpe-tab-pane" id="mpePanePreview" role="tabpanel" hidden>
          <div class="mpe-subpanel-card">
            <div class="mpe-subpanel-head">
              <span class="mpe-subpanel-title" id="mpePreviewTitle">Chart Preview</span>
              <button type="button" class="mpe-mini-btn" id="mpeOpenFullChartBtn">Open Full Chart</button>
            </div>
            <div class="mpe-preview-chart-host" id="mpePreviewChartHost"></div>
            <div class="mpe-preview-footer" id="mpePreviewFooter">
              <span>Waiting for script evaluation…</span>
            </div>
          </div>
        </div>

        <!-- Tab 3: Strategy Tester -->
        <div class="mpe-tab-pane" id="mpePaneTester" role="tabpanel" hidden>
          <div class="mpe-subpanel-card">
            <div class="mpe-subpanel-head">
              <span class="mpe-subpanel-title">Strategy Tester</span>
              <span class="mpe-subpanel-meta" id="mpeTesterMeta">—</span>
            </div>
            <div class="mpe-subpanel-scroll" id="mpeTesterBody"></div>
          </div>
        </div>

        <!-- Tab 4: Console -->
        <div class="mpe-tab-pane" id="mpePaneConsole" role="tabpanel" hidden>
          <div class="mpe-subpanel-card">
            <div class="mpe-subpanel-head">
              <span class="mpe-subpanel-title">Diagnostics &amp; Console</span>
              <button type="button" class="mpe-mini-btn" id="mpeConsoleClearBtn">Clear</button>
            </div>
            <div class="mpe-subpanel-scroll" id="mpeConsoleBody"></div>
          </div>
        </div>

        <!-- Bottom Strategy Status & Action Card -->
        <div class="mpe-status-card" id="mpeStatusCard">
          <h2 class="mpe-status-title" id="mpeStatusTitle">Strategy Status: Live on SOLUSDT (1H)</h2>
          <div class="mpe-metrics-line" id="mpeMetricsLine">
            <span>Net Profit: <span class="mpe-metric-val is-muted">—</span></span>
            <span class="mpe-metric-sep">|</span>
            <span>Win Rate: <span class="mpe-metric-val is-muted">—</span></span>
            <span class="mpe-metric-sep">|</span>
            <span>Drawdown: <span class="mpe-metric-val is-muted">—</span></span>
          </div>
          <div class="mpe-cta-row">
            <button type="button" class="mpe-btn-secondary" id="mpeAddToChartBtn">Add to Chart</button>
            <button type="button" class="mpe-btn-primary-gold" id="mpeDeployBtn">Deploy &amp; Activate Strategy</button>
          </div>
          <div class="mpe-compile-banner is-ok" id="mpeCompileBanner" aria-live="polite">
            <span class="mpe-compile-icon" aria-hidden="true">✓</span>
            <span id="mpeCompileBannerText">Script compiled successfully. Ready to run on ClassiQa Chart.</span>
          </div>
        </div>
      </div>
    `;

    const bottomNav = document.getElementById('mobileBottomNav');
    if (bottomNav && bottomNav.parentNode === appContainer) {
      appContainer.insertBefore(screen, bottomNav);
    } else {
      appContainer.appendChild(screen);
    }

    // Bottom sheets appended to body so they cover nav cleanly
    const sheetBackdrop = document.createElement('div');
    sheetBackdrop.id = 'mpeSheetBackdrop';
    sheetBackdrop.className = 'mpe-sheet-backdrop';
    sheetBackdrop.hidden = true;

    const sheetEl = document.createElement('section');
    sheetEl.id = 'mpeBottomSheet';
    sheetEl.className = 'mpe-sheet';
    sheetEl.setAttribute('role', 'dialog');
    sheetEl.setAttribute('aria-modal', 'true');
    sheetEl.hidden = true;
    sheetEl.innerHTML = `
      <div class="mpe-sheet-head">
        <h2 class="mpe-sheet-title" id="mpeSheetTitle">Scripts</h2>
        <button type="button" class="mpe-sheet-close" id="mpeSheetCloseBtn" aria-label="Close">✕</button>
      </div>
      <div class="mpe-sheet-body" id="mpeSheetBody"></div>
    `;
    document.body.appendChild(sheetBackdrop);
    document.body.appendChild(sheetEl);

    // Elements
    const textarea = document.getElementById('mpeCodeTextarea');
    const highlightLayer = document.getElementById('mpeHighlightLayer');
    const gutterEl = document.getElementById('mpeGutter');
    const activeLineBar = document.getElementById('mpeActiveLineBar');
    const editorCard = document.getElementById('mpeEditorCard');
    const acBox = document.getElementById('mpeAutocomplete');
    const acList = document.getElementById('mpeAutocompleteList');
    const quickBar = document.getElementById('mpeQuickBar');

    const scriptNameEl = document.getElementById('mpeScriptName');
    const scriptStatusEl = document.getElementById('mpeScriptStatus');
    const scriptStatusTextEl = document.getElementById('mpeScriptStatusText');
    const engineBadgeTextEl = document.getElementById('mpeEngineBadgeText');
    const consoleBadgeEl = document.getElementById('mpeConsoleBadge');
    const expandBtn = document.getElementById('mpeExpandBtn');
    const closeBtn = document.getElementById('mpeCloseBtn');

    const statusTitleEl = document.getElementById('mpeStatusTitle');
    const metricsLineEl = document.getElementById('mpeMetricsLine');
    const compileBannerEl = document.getElementById('mpeCompileBanner');
    const compileBannerTextEl = document.getElementById('mpeCompileBannerText');

    const previewTitleEl = document.getElementById('mpePreviewTitle');
    const previewChartHost = document.getElementById('mpePreviewChartHost');
    const previewFooterEl = document.getElementById('mpePreviewFooter');
    const testerMetaEl = document.getElementById('mpeTesterMeta');
    const testerBodyEl = document.getElementById('mpeTesterBody');
    const consoleBodyEl = document.getElementById('mpeConsoleBody');

    // State
    let currentScriptId = null;
    let currentScriptName = 'classica_strategy.pine';
    let currentInstanceId = null;
    let liveInputs = {};
    let activeSubTab = 'editor';
    let lastRunResult = null;
    let lintTimer = null;
    let previewChart = null;
    let acMatches = [];
    let acRange = null; // { start, end }
    let acIndex = 0;
    const undoStack = [];
    let lastSnapshot = '';
    const consoleLogs = [];
    let activeSheetKind = null; // 'library' | 'settings' | null
    let isSplitMode = false;

    function getStorage() {
      const Storage = window.ClassiQaScript && window.ClassiQaScript.Storage;
      return typeof Storage === 'function' ? new Storage() : null;
    }

    function getAllScripts() {
      const st = getStorage();
      if (st) return st.getAll();
      return (window.ClassiQaScript && window.ClassiQaScript.TEMPLATES) || [];
    }

    function pushLog(level, msg) {
      const ts = new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
      consoleLogs.unshift({ level, msg, ts });
      if (consoleLogs.length > 40) consoleLogs.length = 40;
    }

    function pushUndoSnapshot(val) {
      if (undoStack.length && undoStack[undoStack.length - 1] === val) return;
      undoStack.push(val);
      if (undoStack.length > 80) undoStack.shift();
    }

    function recordUndo(val) {
      if (val === lastSnapshot) return;
      pushUndoSnapshot(lastSnapshot);
      lastSnapshot = val;
    }

    function renderQuickBar() {
      if (!quickBar) return;
      quickBar.innerHTML = '';
      QUICK_CHIPS.forEach(chip => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'mpe-qchip' + (chip.kind === 'tab' || chip.kind === 'undo' ? ' is-util' : '');
        btn.textContent = chip.label;
        btn.setAttribute('aria-label', chip.kind === 'tab' ? 'Insert Tab' : (chip.kind === 'undo' ? 'Undo edit' : `Insert ${chip.label}`));
        btn.addEventListener('pointerdown', e => e.preventDefault());
        btn.addEventListener('mousedown', e => e.preventDefault());
        btn.addEventListener('click', () => {
          if (chip.kind === 'undo') {
            undo();
          } else {
            insertToken(chip.token, chip.kind === 'ns');
          }
        });
        quickBar.appendChild(btn);
      });
    }

    function syncTopHeader() {
      const biasVal = document.getElementById('mpeBiasVal');
      const srcBias = document.getElementById('mobileDashboardBiasVal');
      if (biasVal && srcBias) {
        biasVal.textContent = srcBias.textContent;
        biasVal.className = srcBias.className;
      } else if (biasVal && window.HtfBias && Array.isArray(window.candles) && window.candles.length >= 60) {
        biasVal.textContent = 'Neutral';
        biasVal.className = 'mob-dash-bias-val is-neutral';
      }

      const fngScore = document.getElementById('mpeFngScore');
      const fngLabel = document.getElementById('mpeFngLabel');
      const fngDot = document.getElementById('mpeFngDot');
      const srcScore = document.getElementById('mobileDashboardFngScore');
      const srcLabel = document.getElementById('mobileDashboardFngLabel');
      const srcDot = document.getElementById('mobileDashboardFngDot');
      if (fngScore && srcScore) fngScore.textContent = srcScore.textContent;
      if (fngLabel && srcLabel) {
        fngLabel.textContent = srcLabel.textContent;
        fngLabel.style.color = srcLabel.style.color;
      }
      if (fngDot && srcDot) {
        fngDot.setAttribute('cx', srcDot.getAttribute('cx') || '40');
        fngDot.setAttribute('cy', srcDot.getAttribute('cy') || '10');
      }
    }

    function updateGutterAndHighlight() {
      if (!textarea || !highlightLayer || !gutterEl) return;
      const val = textarea.value;
      highlightLayer.innerHTML = highlightPineCode(val);

      const lineCount = val.split('\n').length;
      const caretPos = textarea.selectionStart || 0;
      const activeLine = val.slice(0, caretPos).split('\n').length;
      const errorLines = new Set(
        ((lastRunResult && lastRunResult.diagnostics) || [])
          .filter(d => d.severity === 'error')
          .map(d => d.line)
      );

      let gHtml = '';
      for (let ln = 1; ln <= lineCount; ln++) {
        const cls = errorLines.has(ln) ? ' is-error' : (ln === activeLine ? ' is-active' : '');
        gHtml += `<div class="mpe-gutter-line${cls}">${ln}</div>`;
      }
      gutterEl.innerHTML = gHtml;
      syncScroll();
    }

    function syncScroll() {
      if (!textarea || !highlightLayer || !gutterEl) return;
      highlightLayer.scrollTop = textarea.scrollTop;
      highlightLayer.scrollLeft = textarea.scrollLeft;
      gutterEl.scrollTop = textarea.scrollTop;

      if (activeLineBar) {
        const caretPos = textarea.selectionStart || 0;
        const activeLine = textarea.value.slice(0, caretPos).split('\n').length;
        const topPx = 10 + (activeLine - 1) * 20 - textarea.scrollTop;
        activeLineBar.style.top = topPx + 'px';
        activeLineBar.style.display = (topPx < -20 || topPx > textarea.clientHeight) ? 'none' : 'block';
      }
    }

    function closeAutocomplete() {
      acMatches = [];
      acRange = null;
      if (acBox) acBox.hidden = true;
    }

    function applyAutocompleteItem(item) {
      if (!textarea || !item || !acRange) return;
      const val = textarea.value;
      pushUndoSnapshot(val);
      const before = val.slice(0, acRange.start);
      const after = val.slice(acRange.end);
      const next = before + item.insert + after;
      textarea.value = next;
      lastSnapshot = next;
      let selStart = acRange.start + item.insert.length;
      let selEnd = selStart;
      if (Array.isArray(item.selectRange)) {
        selStart = acRange.start + item.selectRange[0];
        selEnd = acRange.start + item.selectRange[1];
      }
      textarea.focus();
      textarea.setSelectionRange(selStart, selEnd);
      closeAutocomplete();
      updateGutterAndHighlight();
      scheduleAnalyze();
    }

    function updateAutocomplete(forceOpen) {
      if (!textarea || !acBox || !acList || !editorCard) return;
      const pos = textarea.selectionStart || 0;
      const before = textarea.value.slice(0, pos);
      const lineBefore = before.split('\n').pop() || '';

      // Match dotted prefix (ta.cr...) or identifier (>= 3 chars, or >= 2 when forced)
      const dottedM = lineBefore.match(/([a-zA-Z_][a-zA-Z0-9_]*\.[a-zA-Z0-9_]*)$/);
      const bareM = lineBefore.match(/([a-zA-Z_][a-zA-Z0-9_]{2,})$/);
      let token = '';
      if (dottedM) token = dottedM[1];
      else if (bareM) token = bareM[1];
      else {
        closeAutocomplete();
        return;
      }

      const low = token.toLowerCase();
      const matches = AUTOCOMPLETE_CATALOG.filter(it => {
        const mLow = it.match.toLowerCase();
        if (token.endsWith('.')) return mLow.startsWith(low);
        return mLow.startsWith(low) && mLow !== low;
      }).slice(0, 5);

      if (!matches.length) {
        closeAutocomplete();
        return;
      }
      if (!forceOpen && !token.includes('.') && token.length < 3) {
        closeAutocomplete();
        return;
      }

      acMatches = matches;
      acRange = { start: pos - token.length, end: pos };
      acIndex = 0;

      acList.innerHTML = matches.map((it, idx) => `
        <button type="button" class="mpe-ac-item${idx === 0 ? ' is-active' : ''}" data-ac-idx="${idx}" role="option">
          <span class="mpe-ac-sig">${escHtml(it.sig)}</span>
          <span class="mpe-ac-kind">${escHtml(it.kind)}</span>
        </button>
      `).join('');

      acList.querySelectorAll('.mpe-ac-item').forEach(btn => {
        btn.addEventListener('pointerdown', e => e.preventDefault());
        btn.addEventListener('mousedown', e => e.preventDefault());
        btn.addEventListener('click', () => {
          const i = Number(btn.dataset.acIdx);
          if (acMatches[i]) applyAutocompleteItem(acMatches[i]);
        });
      });

      const activeLine = before.split('\n').length;
      const lineTop = 10 + (activeLine - 1) * 20 - textarea.scrollTop;
      const colChars = lineBefore.length;
      const cardH = editorCard.clientHeight || 260;
      const qbH = quickBar ? quickBar.offsetHeight : 40;
      const acH = Math.min(124, matches.length * 31);
      const spaceBelow = (cardH - qbH) - (lineTop + 22);
      const top = (spaceBelow >= acH || lineTop < acH + 8)
        ? Math.max(12, Math.min(cardH - qbH - acH - 6, lineTop + 22))
        : Math.max(12, lineTop - acH - 4);
      const left = Math.max(38, Math.min((editorCard.clientWidth || 340) - 250, 38 + Math.max(0, colChars - token.length) * 6.8 - textarea.scrollLeft));

      acBox.style.top = Math.round(top) + 'px';
      acBox.style.left = Math.round(left) + 'px';
      acBox.hidden = false;
    }

    function insertToken(token, triggerAc) {
      if (!textarea) return;
      const val = textarea.value;
      pushUndoSnapshot(val);
      const s = textarea.selectionStart ?? val.length;
      const e = textarea.selectionEnd ?? s;
      const next = val.slice(0, s) + token + val.slice(e);
      textarea.value = next;
      lastSnapshot = next;
      const caret = s + token.length;
      textarea.focus();
      textarea.setSelectionRange(caret, caret);
      updateGutterAndHighlight();
      if (triggerAc) updateAutocomplete(true);
      else closeAutocomplete();
      scheduleAnalyze();
    }

    function undo() {
      if (!textarea) return;
      if (!undoStack.length) return;
      const prev = undoStack.pop();
      textarea.value = prev;
      lastSnapshot = prev;
      textarea.focus();
      closeAutocomplete();
      updateGutterAndHighlight();
      scheduleAnalyze();
    }

    function getActiveSymbolAndTf() {
      const sym = formatSymbolDisplay(typeof window.symbol === 'string' && window.symbol ? window.symbol : 'SOLUSDT');
      const tf = formatTimeframeLabel(typeof window.interval === 'string' && window.interval ? window.interval : '1h');
      return { sym, tf };
    }

    function runEvaluation() {
      const Engine = window.ClassiQaScript && window.ClassiQaScript.Engine;
      if (!Engine || !textarea) return null;
      const candles = Array.isArray(window.candles) ? window.candles : [];
      const ctx = typeof window.getPineChartContext === 'function' ? window.getPineChartContext() : {};
      const res = Engine.run(textarea.value, candles, liveInputs, ctx);
      lastRunResult = res;
      syncStatusUI(res);
      if (activeSubTab === 'tester') renderStrategyTester();
      if (activeSubTab === 'console') renderConsole();
      if (activeSubTab === 'preview') renderChartPreview();
      return res;
    }

    function scheduleAnalyze() {
      clearTimeout(lintTimer);
      lintTimer = setTimeout(() => {
        runEvaluation();
        updateGutterAndHighlight();
      }, 160);
    }

    function syncStatusUI(res) {
      const { sym, tf } = getActiveSymbolAndTf();
      const mgr = window.classiqaScriptManager;
      const activeInst = currentInstanceId && mgr ? mgr.getInstance(currentInstanceId) : null;
      const isRunning = !!(activeInst && activeInst.enabled);
      const diags = (res && res.diagnostics) || [];
      const errors = diags.filter(d => d.severity === 'error');
      const warnings = diags.filter(d => d.severity === 'warning');

      if (scriptNameEl) scriptNameEl.textContent = currentScriptName || 'custom_script.pine';

      if (engineBadgeTextEl && res) {
        engineBadgeTextEl.textContent = res.dialect === 'pine'
          ? `PINE v${res.version}`
          : 'ClassiQa';
      }

      if (consoleBadgeEl) {
        const diagCount = errors.length + warnings.length;
        if (diagCount > 0) {
          consoleBadgeEl.hidden = false;
          consoleBadgeEl.textContent = String(diagCount);
          consoleBadgeEl.className = 'mpe-subtab-badge ' + (errors.length ? 'is-err' : 'is-warn');
        } else {
          consoleBadgeEl.hidden = true;
          consoleBadgeEl.textContent = '';
          consoleBadgeEl.className = 'mpe-subtab-badge';
        }
      }

      if (scriptStatusEl && scriptStatusTextEl) {
        if (errors.length) {
          scriptStatusEl.className = 'mpe-script-status is-error';
          scriptStatusTextEl.textContent = 'Compile Error';
        } else if (isRunning) {
          scriptStatusEl.className = 'mpe-script-status';
          scriptStatusTextEl.textContent = 'Active & Running';
        } else {
          scriptStatusEl.className = 'mpe-script-status is-draft';
          scriptStatusTextEl.textContent = activeInst ? 'Hidden on Chart' : 'Ready to Apply';
        }
      }

      if (statusTitleEl) {
        statusTitleEl.textContent = errors.length
          ? `Strategy Status: Error on ${sym} (${tf})`
          : `Strategy Status: Live on ${sym} (${tf})`;
      }

      if (metricsLineEl) {
        const strat = res && res.success ? res.strategy : null;
        if (strat && (strat.totalTrades > 0 || strat.openPosition)) {
          const np = strat.netProfitPct;
          const npCls = np >= 0 ? 'is-pos' : 'is-neg';
          const npSign = np >= 0 ? '+' : '';
          const dd = strat.maxDrawdownPct;
          metricsLineEl.innerHTML = `
            <span>Net Profit: <span class="mpe-metric-val ${npCls}">${npSign}${np.toFixed(1)}%</span></span>
            <span class="mpe-metric-sep">|</span>
            <span>Win Rate: <span class="mpe-metric-val">${strat.winRatePct.toFixed(1)}%</span></span>
            <span class="mpe-metric-sep">|</span>
            <span>Drawdown: <span class="mpe-metric-val is-neg">-${dd.toFixed(1)}%</span></span>
          `;
        } else if (strat) {
          metricsLineEl.innerHTML = `
            <span>Net Profit: <span class="mpe-metric-val is-muted">0.0%</span></span>
            <span class="mpe-metric-sep">|</span>
            <span>Win Rate: <span class="mpe-metric-val is-muted">—</span></span>
            <span class="mpe-metric-sep">|</span>
            <span>Drawdown: <span class="mpe-metric-val is-muted">0.0%</span></span>
          `;
        } else {
          metricsLineEl.innerHTML = `
            <span>Net Profit: <span class="mpe-metric-val is-muted">—</span></span>
            <span class="mpe-metric-sep">|</span>
            <span>Win Rate: <span class="mpe-metric-val is-muted">—</span></span>
            <span class="mpe-metric-sep">|</span>
            <span>Drawdown: <span class="mpe-metric-val is-muted">—</span></span>
          `;
        }
      }

      if (compileBannerEl && compileBannerTextEl) {
        const iconEl = compileBannerEl.querySelector('.mpe-compile-icon');
        if (errors.length) {
          const e0 = errors[0];
          compileBannerEl.className = 'mpe-compile-banner is-err';
          if (iconEl) iconEl.textContent = '✕';
          compileBannerTextEl.textContent = `Line ${e0.line}: ${e0.message}`;
        } else if (warnings.length) {
          const w0 = warnings[0];
          compileBannerEl.className = 'mpe-compile-banner is-warn';
          if (iconEl) iconEl.textContent = '!';
          compileBannerTextEl.textContent = `Line ${w0.line}: ${w0.message}`;
        } else if (res && res.success) {
          compileBannerEl.className = 'mpe-compile-banner is-ok';
          if (iconEl) iconEl.textContent = '✓';
          compileBannerTextEl.textContent = isRunning
            ? 'Script compiled successfully. Running on ClassiQa Chart.'
            : `Script compiled successfully (${res.stats.execMs} ms). Ready to deploy.`;
        }
      }
    }

    function applyToChartCore(opts = {}) {
      const mgr = window.classiqaScriptManager;
      if (!mgr || !textarea) return { success: false, errors: ['Chart adapter not ready.'] };
      const code = textarea.value;
      const Engine = window.ClassiQaScript && window.ClassiQaScript.Engine;
      const analysis = Engine ? Engine.analyze(code) : null;
      const titleOverride = (analysis && analysis.meta && analysis.meta.title && analysis.meta.title !== 'Custom Indicator')
        ? analysis.meta.title
        : (currentScriptName || 'Custom Strategy');

      const res = mgr.applyScript(code, liveInputs, {
        instanceId: opts.forceNew ? undefined : (currentInstanceId || undefined),
        scriptId: currentScriptId || undefined,
        titleOverride
      });

      if (res && res.success) {
        currentInstanceId = res.instanceId;
        liveInputs = Object.assign({}, res.inputs);
        if (window.cqMobile && typeof window.cqMobile.syncMobileLegend === 'function') {
          window.cqMobile.syncMobileLegend();
        }
        pushLog('ok', `Applied "${res.title}" (${res.plotsCount} plot(s), ${res.signalsCount} signal(s), ${res.stats.execMs} ms)`);
      } else {
        const msg = (res && res.errors && res.errors[0]) || 'Compilation failed';
        pushLog('err', msg);
      }

      runEvaluation();
      updateGutterAndHighlight();
      return res;
    }

    function showToast(msg) {
      let toast = document.getElementById('mpeMobileToast');
      if (!toast) {
        toast = document.createElement('div');
        toast.id = 'mpeMobileToast';
        toast.style.cssText = 'position:fixed;left:50%;top:66px;transform:translateX(-50%);z-index:95;padding:7px 14px;border-radius:8px;background:rgba(14,31,45,0.96);border:1px solid rgba(0,216,255,0.35);color:#eaf6ff;font-size:12px;font-weight:600;box-shadow:0 4px 16px rgba(0,0,0,0.42);pointer-events:none;max-width:calc(100vw - 32px);text-align:center;transition:opacity 0.2s ease';
        document.body.appendChild(toast);
      }
      toast.textContent = msg;
      toast.style.opacity = '1';
      clearTimeout(toast._timer);
      toast._timer = setTimeout(() => { toast.style.opacity = '0'; }, 1800);
    }

    function applyAndActivate() {
      const res = applyToChartCore({ forceNew: false });
      return res;
    }

    function addToChart() {
      const res = applyToChartCore({ forceNew: false });
      return res;
    }

    function disposePreviewChart() {
      if (previewChart) {
        try { previewChart.remove(); } catch (_) {}
        previewChart = null;
      }
    }

    function renderChartPreview() {
      if (!previewChartHost) return;
      disposePreviewChart();
      previewChartHost.innerHTML = '';

      const LWC = window.LightweightCharts;
      const candles = Array.isArray(window.candles) ? window.candles : [];
      if (!LWC || !candles.length) {
        previewChartHost.innerHTML = '<div class="mpe-empty-note">Waiting for market candle data to render preview.</div>';
        return;
      }

      const { sym, tf } = getActiveSymbolAndTf();
      if (previewTitleEl) previewTitleEl.textContent = `Preview · ${sym} (${tf})`;

      const isLight = document.documentElement.getAttribute('data-theme') === 'light' ||
        document.body.classList.contains('theme-light');
      const w = previewChartHost.clientWidth || 360;
      const h = Math.max(190, previewChartHost.clientHeight || 220);

      previewChart = LWC.createChart(previewChartHost, {
        width: w,
        height: h,
        layout: {
          background: { color: isLight ? '#ffffff' : '#040D18' },
          textColor: isLight ? '#334155' : '#8AA5BA'
        },
        grid: {
          vertLines: { color: isLight ? 'rgba(15,23,42,0.06)' : 'rgba(21,51,74,0.45)' },
          horzLines: { color: isLight ? 'rgba(15,23,42,0.06)' : 'rgba(21,51,74,0.45)' }
        },
        timeScale: { timeVisible: true, borderColor: '#15334A' },
        rightPriceScale: { borderColor: '#15334A' }
      });

      const res = lastRunResult;
      const isOverlay = !res || !res.placement || res.placement.overlay !== false;
      let markerAnchor = null;

      if (isOverlay) {
        const cSeries = previewChart.addSeries(LWC.CandlestickSeries, {
          upColor: '#08D7B0',
          downColor: '#FF5268',
          borderVisible: false,
          wickUpColor: '#08D7B0',
          wickDownColor: '#FF5268'
        });
        cSeries.setData(candles.map(c => ({
          time: c.time,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close
        })));
        markerAnchor = cSeries;
      }

      if (res && res.success) {
        for (const p of (res.plots || [])) {
          if (p.display === 'none') continue;
          const isHist = p.style === 'histogram';
          const s = previewChart.addSeries(isHist ? LWC.HistogramSeries : LWC.LineSeries, {
            color: p.color || '#12D6E8',
            lineWidth: Math.max(1, Math.min(4, p.linewidth || 2)),
            priceLineVisible: false,
            lastValueVisible: true,
            title: p.title || ''
          });
          s.setData((p.data || []).map(pt => (
            Number.isFinite(pt.value)
              ? (pt.color ? { time: pt.time, value: pt.value, color: pt.color } : { time: pt.time, value: pt.value })
              : { time: pt.time }
          )));
          if (!markerAnchor) markerAnchor = s;
        }
        if (markerAnchor && Array.isArray(res.signals) && res.signals.length && typeof LWC.createSeriesMarkers === 'function') {
          LWC.createSeriesMarkers(markerAnchor, res.signals.map(sig => ({
            time: sig.time,
            position: sig.position,
            shape: sig.shape,
            color: sig.color,
            text: sig.text || ''
          })));
        }
      }

      previewChart.timeScale().fitContent();
      if (previewFooterEl) {
        if (res && res.success) {
          const pl = res.placement;
          previewFooterEl.innerHTML = `<span>${pl.overlay ? 'Overlay' : 'Sub-Pane'} · ${(res.plots || []).length} plot(s), ${(res.signals || []).length} signal(s)</span><span>${candles.length} bars</span>`;
        } else {
          previewFooterEl.innerHTML = `<span>Fix script errors in Editor to preview plots.</span><span>${candles.length} bars</span>`;
        }
      }
    }

    function renderStrategyTester() {
      if (!testerBodyEl) return;
      const res = lastRunResult;
      const strat = res && res.success ? res.strategy : null;
      const { sym, tf } = getActiveSymbolAndTf();
      if (testerMetaEl) testerMetaEl.textContent = `${sym} (${tf})`;

      if (!res || !res.success) {
        testerBodyEl.innerHTML = `<div class="mpe-empty-note">Compile error in script. Fix syntax errors in the Editor tab to run Strategy Tester.</div>`;
        return;
      }

      if (!strat) {
        testerBodyEl.innerHTML = `
          <div class="mpe-empty-note">
            This script is an indicator (no <code>strategy()</code> or <code>strategy.entry()</code> calls detected).<br/>
            Switch to <strong>classica_strategy.pine</strong> or add <code>strategy(...)</code> to inspect backtest performance.
          </div>`;
        return;
      }

      const npCls = strat.netProfitPct >= 0 ? 'is-pos' : 'is-neg';
      const npSign = strat.netProfitPct >= 0 ? '+' : '';
      const pfText = Number.isFinite(strat.profitFactor) ? strat.profitFactor.toFixed(2) : '—';

      let eqSvg = '';
      if (strat.equityCurve && strat.equityCurve.length > 2) {
        const pts = strat.equityCurve;
        let minEq = Infinity, maxEq = -Infinity;
        for (const p of pts) {
          if (p.equity < minEq) minEq = p.equity;
          if (p.equity > maxEq) maxEq = p.equity;
        }
        const span = Math.max(1, maxEq - minEq);
        const w = 320, h = 72;
        const poly = pts.map((p, idx) => {
          const x = (idx / (pts.length - 1)) * w;
          const y = h - 6 - ((p.equity - minEq) / span) * (h - 12);
          return `${x.toFixed(1)},${y.toFixed(1)}`;
        }).join(' ');
        const strokeCol = strat.netProfit >= 0 ? '#08D7B0' : '#FF5268';
        eqSvg = `
          <div class="mpe-equity-card">
            <div class="mpe-equity-title">Simulated Equity Curve (Initial: $${strat.initialCapital.toLocaleString()} → $${Math.round(strat.finalEquity).toLocaleString()})</div>
            <svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" preserveAspectRatio="none" aria-hidden="true">
              <polyline fill="none" stroke="${strokeCol}" stroke-width="2" points="${poly}"/>
            </svg>
          </div>
        `;
      }

      const recentTrades = strat.trades.slice(-12).reverse();
      const tradesHtml = recentTrades.length
        ? recentTrades.map((t, idx) => {
            const num = strat.trades.length - idx;
            const pnlSign = t.pnlPct >= 0 ? '+' : '';
            const cls = t.pnlPct >= 0 ? 'is-pos' : 'is-neg';
            return `
              <div class="mpe-trade-row">
                <span class="mpe-trade-side ${t.direction === 'short' ? 'is-short' : ''}">#${num} ${t.direction.toUpperCase()}</span>
                <span>${t.entryPrice.toFixed(2)} → ${t.exitPrice.toFixed(2)}</span>
                <span class="mpe-metric-val ${cls}">${pnlSign}${t.pnlPct.toFixed(2)}%</span>
              </div>
            `;
          }).join('')
        : `<div class="mpe-empty-note">No closed trades triggered across the loaded ${res.stats.totalBars} bars.</div>`;

      testerBodyEl.innerHTML = `
        <div class="mpe-kpi-grid">
          <div class="mpe-kpi-box">
            <span class="mpe-kpi-label">Net Profit</span>
            <span class="mpe-kpi-value ${npCls}">${npSign}${strat.netProfitPct.toFixed(1)}%</span>
          </div>
          <div class="mpe-kpi-box">
            <span class="mpe-kpi-label">Win Rate</span>
            <span class="mpe-kpi-value">${strat.winRatePct.toFixed(1)}%</span>
          </div>
          <div class="mpe-kpi-box">
            <span class="mpe-kpi-label">Max Drawdown</span>
            <span class="mpe-kpi-value is-neg">-${strat.maxDrawdownPct.toFixed(1)}%</span>
          </div>
          <div class="mpe-kpi-box">
            <span class="mpe-kpi-label">Total Trades</span>
            <span class="mpe-kpi-value">${strat.totalTrades}</span>
          </div>
          <div class="mpe-kpi-box">
            <span class="mpe-kpi-label">Profit Factor</span>
            <span class="mpe-kpi-value">${pfText}</span>
          </div>
          <div class="mpe-kpi-box">
            <span class="mpe-kpi-label">Final Equity</span>
            <span class="mpe-kpi-value">$${Math.round(strat.finalEquity).toLocaleString()}</span>
          </div>
        </div>
        ${eqSvg}
        ${tradesHtml}
        <div style="font-size:10.5px;color:#64748b;line-height:1.35">Historical simulation on loaded ${res.stats.totalBars} chart bars (close fills, no slippage). Past backtest results do not guarantee future performance.</div>
      `;
    }

    function renderConsole() {
      if (!consoleBodyEl) return;
      const res = lastRunResult;
      const diags = (res && res.diagnostics) || [];
      const items = [];

      for (const d of diags) {
        const cls = d.severity === 'error' ? 'is-err' : (d.severity === 'warning' ? 'is-warn' : '');
        const icon = d.severity === 'error' ? '✕' : (d.severity === 'warning' ? '⚠' : 'ℹ');
        items.push(`
          <button type="button" class="mpe-console-row ${cls}" data-jump-line="${d.line || 1}">
            <span>${icon}</span>
            <span><strong>Line ${d.line || 1}:</strong> ${escHtml(d.message)}${d.hint ? ` — <em>${escHtml(d.hint)}</em>` : ''}</span>
          </button>
        `);
      }

      if (res && res.success && !diags.some(d => d.severity === 'error')) {
        items.push(`
          <div class="mpe-console-row is-ok" style="cursor:default">
            <span>✓</span>
            <span>Compiled cleanly (${res.dialect === 'pine' ? 'Pine v' + res.version : 'ClassiQa Script'}) in ${res.stats.execMs} ms across ${res.stats.totalBars} bars · ${res.plots.length} plot(s), ${res.signals.length} signal(s).</span>
          </div>
        `);
      }

      for (const lg of consoleLogs) {
        const cls = lg.level === 'err' ? 'is-err' : (lg.level === 'ok' ? 'is-ok' : '');
        items.push(`
          <div class="mpe-console-row ${cls}" style="cursor:default">
            <span style="color:#64748b;font-size:10.5px">${escHtml(lg.ts)}</span>
            <span>${escHtml(lg.msg)}</span>
          </div>
        `);
      }

      consoleBodyEl.innerHTML = items.length ? items.join('') : '<div class="mpe-empty-note">Console is clear.</div>';
      consoleBodyEl.querySelectorAll('[data-jump-line]').forEach(btn => {
        btn.addEventListener('click', () => {
          const lineNum = Math.max(1, Number(btn.dataset.jumpLine) || 1);
          switchSubTab('editor');
          jumpToLine(lineNum);
        });
      });
    }

    function jumpToLine(lineNum) {
      if (!textarea) return;
      const lines = textarea.value.split('\n');
      let pos = 0;
      for (let i = 0; i < Math.min(lineNum - 1, lines.length); i++) {
        pos += lines[i].length + 1;
      }
      textarea.focus();
      textarea.setSelectionRange(pos, pos);
      updateGutterAndHighlight();
    }

    function switchSubTab(tab) {
      activeSubTab = tab;
      closeAutocomplete();
      screen.querySelectorAll('.mpe-subtab').forEach(btn => {
        const on = btn.dataset.mpeTab === tab;
        btn.classList.toggle('active', on);
        btn.setAttribute('aria-selected', on ? 'true' : 'false');
      });

      const panes = {
        editor: document.getElementById('mpePaneEditor'),
        preview: document.getElementById('mpePanePreview'),
        tester: document.getElementById('mpePaneTester'),
        console: document.getElementById('mpePaneConsole')
      };
      Object.entries(panes).forEach(([k, el]) => {
        if (el) el.hidden = k !== tab;
      });

      if (tab === 'preview') {
        requestAnimationFrame(renderChartPreview);
      } else {
        disposePreviewChart();
      }
      if (tab === 'tester') renderStrategyTester();
      if (tab === 'console') renderConsole();
      if (tab === 'editor') {
        updateGutterAndHighlight();
      }
    }

    function openSheet(kind) {
      activeSheetKind = kind;
      const titleEl = document.getElementById('mpeSheetTitle');
      const bodyEl = document.getElementById('mpeSheetBody');
      if (!bodyEl || !titleEl) return;

      if (kind === 'library') {
        titleEl.textContent = 'Scripts & Templates';
        const scripts = getAllScripts();
        bodyEl.innerHTML = `
          <div style="display:flex;gap:8px;margin-bottom:4px">
            <button type="button" class="mpe-btn-secondary" id="mpeLibNewBtn" style="flex:1">+ New Script</button>
            <button type="button" class="mpe-btn-primary-gold" id="mpeLibSaveBtn" style="flex:1">Save Current</button>
          </div>
          ${scripts.map(s => `
            <button type="button" class="mpe-lib-item${s.id === currentScriptId ? ' is-selected' : ''}" data-lib-id="${escHtml(s.id)}">
              <div style="min-width:0">
                <div style="font-size:13.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escHtml(s.name)}</div>
                <div style="font-size:11px;color:#8aa5ba;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escHtml(s.description || '')}</div>
              </div>
              <span class="mpe-lib-badge">${escHtml(s.badge || 'Script')}</span>
            </button>
          `).join('')}
        `;
        bodyEl.querySelector('#mpeLibNewBtn')?.addEventListener('click', () => {
          closeSheet();
          newScript();
        });
        bodyEl.querySelector('#mpeLibSaveBtn')?.addEventListener('click', () => {
          saveCurrentScript();
          closeSheet();
        });
        bodyEl.querySelectorAll('[data-lib-id]').forEach(btn => {
          btn.addEventListener('click', () => {
            const found = scripts.find(x => String(x.id) === String(btn.dataset.libId));
            if (found) loadScript(found, { focusEditor: false });
            closeSheet();
          });
        });
      } else if (kind === 'settings') {
        titleEl.textContent = 'Inputs & Script Settings';
        const Engine = window.ClassiQaScript && window.ClassiQaScript.Engine;
        const analysis = Engine && textarea ? Engine.analyze(textarea.value) : null;
        const defs = (analysis && analysis.inputDefs) || [];
        const rows = defs.length
          ? defs.map(d => {
              const val = liveInputs[d.varName] !== undefined ? liveInputs[d.varName] : d.defval;
              let ctrlHtml = '';
              if (d.type === 'bool') {
                ctrlHtml = `<input type="checkbox" id="mpe_inp_${escHtml(d.varName)}" data-var="${escHtml(d.varName)}" ${val ? 'checked' : ''} />`;
              } else if (d.type === 'int' || d.type === 'float') {
                ctrlHtml = `<input type="number" class="mpe-input-ctrl" id="mpe_inp_${escHtml(d.varName)}" data-var="${escHtml(d.varName)}" data-type="${d.type}" value="${escHtml(val)}" ${d.minval !== undefined ? `min="${d.minval}"` : ''} ${d.maxval !== undefined ? `max="${d.maxval}"` : ''} step="${d.step !== undefined ? d.step : (d.type === 'float' ? '0.1' : '1')}" />`;
              } else if (d.type === 'color') {
                ctrlHtml = `<input type="color" id="mpe_inp_${escHtml(d.varName)}" data-var="${escHtml(d.varName)}" data-type="color" value="${/^#[0-9a-f]{6}$/i.test(String(val)) ? escHtml(val) : '#12D6E8'}" />`;
              } else {
                ctrlHtml = `<input type="text" class="mpe-input-ctrl" id="mpe_inp_${escHtml(d.varName)}" data-var="${escHtml(d.varName)}" value="${escHtml(val)}" />`;
              }
              return `<div class="mpe-input-row"><label for="mpe_inp_${escHtml(d.varName)}">${escHtml(d.title || d.varName)}</label>${ctrlHtml}</div>`;
            }).join('')
          : '<div class="mpe-empty-note">No configurable <code>input.*</code> or <code>param()</code> inputs in this script.</div>';

        bodyEl.innerHTML = `
          <div class="mpe-input-row">
            <label for="mpeSheetRenameInput">Script Name</label>
            <input type="text" class="mpe-input-ctrl" id="mpeSheetRenameInput" value="${escHtml(currentScriptName)}" />
          </div>
          ${rows}
          <div style="display:flex;gap:8px;margin-top:6px">
            <button type="button" class="mpe-btn-secondary" id="mpeSetResetBtn" style="flex:1">Reset Inputs</button>
            <button type="button" class="mpe-btn-primary-gold" id="mpeSetApplyBtn" style="flex:1">Save &amp; Apply</button>
          </div>
        `;
        bodyEl.querySelector('#mpeSheetRenameInput')?.addEventListener('input', e => {
          currentScriptName = e.target.value.trim() || 'custom_script.pine';
          if (scriptNameEl) scriptNameEl.textContent = currentScriptName;
        });
        bodyEl.querySelectorAll('[data-var]').forEach(ctrl => {
          const evName = (ctrl.type === 'checkbox' || ctrl.type === 'color') ? 'change' : 'input';
          ctrl.addEventListener(evName, () => {
            const vn = ctrl.dataset.var;
            const tp = ctrl.dataset.type;
            let v = ctrl.type === 'checkbox' ? ctrl.checked : ctrl.value;
            if (tp === 'int') v = parseInt(v, 10);
            else if (tp === 'float') v = parseFloat(v);
            if ((tp === 'int' || tp === 'float') && !Number.isFinite(v)) return;
            liveInputs[vn] = v;
            scheduleAnalyze();
          });
        });
        bodyEl.querySelector('#mpeSetResetBtn')?.addEventListener('click', () => {
          liveInputs = {};
          openSheet('settings');
          scheduleAnalyze();
        });
        bodyEl.querySelector('#mpeSetApplyBtn')?.addEventListener('click', () => {
          saveCurrentScript();
          applyAndActivate();
          closeSheet();
        });
      }

      sheetBackdrop.hidden = false;
      sheetEl.hidden = false;
    }

    function closeSheet() {
      activeSheetKind = null;
      sheetBackdrop.hidden = true;
      sheetEl.hidden = true;
    }

    function saveCurrentScript() {
      const st = getStorage();
      if (!st || !textarea) return null;
      const saved = st.save({
        id: currentScriptId || undefined,
        name: currentScriptName || 'custom_script.pine',
        code: textarea.value
      });
      currentScriptId = saved.id;
      currentScriptName = saved.name;
      if (scriptNameEl) scriptNameEl.textContent = saved.name;
      pushLog('ok', `Saved "${saved.name}"`);
      return saved;
    }

    function loadScript(script, opts = {}) {
      if (!script || !textarea) return;
      currentScriptId = script.id || null;
      currentScriptName = script.name || 'custom_script.pine';
      currentInstanceId = opts.instanceId || null;
      liveInputs = Object.assign({}, opts.inputs || {});
      undoStack.length = 0;
      textarea.value = script.code || '';
      lastSnapshot = textarea.value;
      closeAutocomplete();
      runEvaluation();
      updateGutterAndHighlight();
      if (opts.focusEditor) textarea.focus();
    }

    function newScript() {
      if (!textarea) return;
      currentScriptId = null;
      currentScriptName = 'my_strategy.pine';
      currentInstanceId = null;
      liveInputs = {};
      undoStack.length = 0;
      textarea.value = `//@version=5\nstrategy("My ClassiQa Strategy", overlay=true, initial_capital=10000)\n\nfast = ta.ema(close, 9)\nslow = ta.ema(close, 21)\n\nplot(fast, color=#FFD33D, linewidth=2, title="Fast EMA")\nplot(slow, color=#00E5FF, linewidth=2, title="Slow EMA")\n\nif (ta.crossover(fast, slow))\n    strategy.entry("Buy Long", strategy.long)\nif (ta.crossunder(fast, slow))\n    strategy.close("Buy Long")\n`;
      lastSnapshot = textarea.value;
      switchSubTab('editor');
      runEvaluation();
      updateGutterAndHighlight();
      textarea.focus();
    }

    function open(tab) {
      if (!currentScriptId && (!textarea || !textarea.value.trim())) {
        const list = getAllScripts();
        const def = list.find(s => s.id === DEFAULT_TEMPLATE_ID) || list[0];
        if (def) loadScript(def, { focusEditor: false });
      }
      // Close overlapping mobile tab sheet / drawer cleanly
      const tabSheet = document.getElementById('mobileTabSheet');
      if (tabSheet) tabSheet.hidden = true;
      if (window.cqLayout && typeof window.cqLayout.drawer === 'function' && window.cqLayout.drawer()) {
        window.cqLayout.closeDrawer();
      }
      screen.hidden = false;
      syncTopHeader();
      runEvaluation();
      updateGutterAndHighlight();

      if (tab === 'settings') {
        switchSubTab('editor');
        openSheet('settings');
      } else if (tab === 'preview' || tab === 'tester' || tab === 'console' || tab === 'editor') {
        switchSubTab(tab);
      } else {
        switchSubTab('editor');
      }
      return true;
    }

    function setSplitMode(on) {
      isSplitMode = !!on;
      screen.classList.toggle('is-split-mode', isSplitMode);
      if (expandBtn) {
        expandBtn.setAttribute('aria-pressed', isSplitMode ? 'true' : 'false');
        expandBtn.textContent = isSplitMode ? '⤢' : '⤡';
        expandBtn.title = isSplitMode ? 'Expand to full screen' : 'Split with live chart';
      }
      window.dispatchEvent(new Event('resize'));
      syncScroll();
      return isSplitMode;
    }

    function close() {
      closeSheet();
      closeAutocomplete();
      disposePreviewChart();
      setSplitMode(false);
      screen.classList.remove('is-keyboard-open');
      screen.hidden = true;
      return false;
    }

    function isOpen() {
      return !screen.hidden;
    }

    function editInstance(instanceId) {
      const mgr = window.classiqaScriptManager;
      const inst = mgr && mgr.getInstance(instanceId);
      if (inst) {
        loadScript({ id: inst.scriptId, name: inst.title, code: inst.source }, {
          instanceId: inst.id,
          inputs: inst.inputs
        });
      }
      open('editor');
    }

    function openInputsForInstance(instanceId) {
      const mgr = window.classiqaScriptManager;
      const inst = mgr && mgr.getInstance(instanceId);
      if (inst) {
        loadScript({ id: inst.scriptId, name: inst.title, code: inst.source }, {
          instanceId: inst.id,
          inputs: inst.inputs
        });
      }
      open('settings');
    }

    // Bind Editor Events
    renderQuickBar();

    textarea?.addEventListener('input', () => {
      recordUndo(textarea.value);
      updateGutterAndHighlight();
      updateAutocomplete(false);
      scheduleAnalyze();
    });

    textarea?.addEventListener('scroll', syncScroll);
    textarea?.addEventListener('click', () => {
      syncScroll();
      updateGutterAndHighlight();
      updateAutocomplete(false);
    });
    textarea?.addEventListener('keyup', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
        updateGutterAndHighlight();
        if (e.key === 'Escape') closeAutocomplete();
      }
    });
    textarea?.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        insertToken('    ', false);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        undo();
      }
    });

    // Soft-keyboard visualViewport adaptation for Galaxy A51 Android WebView
    let baselineHeight = window.innerHeight;
    function syncKeyboardViewport() {
      if (screen.hidden) return;
      const vv = window.visualViewport;
      const vh = vv ? vv.height : window.innerHeight;
      if (!vv && window.innerHeight > baselineHeight) baselineHeight = window.innerHeight;
      const focusedInEditor = document.activeElement === textarea;
      const kbOpen = focusedInEditor && (baselineHeight - vh > 120);
      screen.style.setProperty('--mpe-vv-height', Math.round(vh) + 'px');
      screen.classList.toggle('is-keyboard-open', kbOpen);
      if (!kbOpen && !vv) baselineHeight = Math.max(baselineHeight, window.innerHeight);
    }

    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', syncKeyboardViewport);
      window.visualViewport.addEventListener('scroll', syncKeyboardViewport);
    }
    textarea?.addEventListener('focus', () => setTimeout(syncKeyboardViewport, 120));
    textarea?.addEventListener('blur', () => {
      setTimeout(() => {
        screen.classList.remove('is-keyboard-open');
        closeAutocomplete();
      }, 150);
    });

    // Sub-tab clicks
    screen.querySelectorAll('.mpe-subtab').forEach(btn => {
      btn.addEventListener('click', () => switchSubTab(btn.dataset.mpeTab));
    });

    // Buttons & Sheets
    expandBtn?.addEventListener('click', () => setSplitMode(!isSplitMode));
    closeBtn?.addEventListener('click', () => close());
    document.getElementById('mpeScriptSwitchBtn')?.addEventListener('click', () => openSheet('library'));
    document.getElementById('mpeSettingsBtn')?.addEventListener('click', () => openSheet('settings'));
    document.getElementById('mpeTopApplyBtn')?.addEventListener('click', applyAndActivate);
    document.getElementById('mpeAddToChartBtn')?.addEventListener('click', addToChart);
    document.getElementById('mpeDeployBtn')?.addEventListener('click', applyAndActivate);
    document.getElementById('mpeOpenFullChartBtn')?.addEventListener('click', () => {
      applyAndActivate();
      close();
      if (window.cqMobile && typeof window.cqMobile.setTab === 'function') window.cqMobile.setTab('chart');
    });
    document.getElementById('mpeConsoleClearBtn')?.addEventListener('click', () => {
      consoleLogs.length = 0;
      renderConsole();
    });

    sheetBackdrop.addEventListener('click', closeSheet);
    document.getElementById('mpeSheetCloseBtn')?.addEventListener('click', closeSheet);

    // Header actions inside Pine Editor screen
    document.getElementById('mpeBrandBtn')?.addEventListener('click', () => {
      close();
      if (window.cqMobile && typeof window.cqMobile.setTab === 'function') window.cqMobile.setTab('chart');
    });
    document.getElementById('mpeBiasBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (window.cqLayout && typeof window.cqLayout.openDrawer === 'function') {
        window.cqLayout.openDrawer('mti');
      }
      if (window.MTIEngine && window.symbol) window.MTIEngine.loadAll(window.symbol);
    });
    document.getElementById('mpeFngBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (window.FearGreedWidget && typeof window.FearGreedWidget.toggleCard === 'function') {
        window.FearGreedWidget.toggleCard(document.getElementById('mpeFngBtn'));
      }
    });

    // Close Pine Editor cleanly when user switches bottom navigation tab
    document.querySelectorAll('#mobileBottomNav .mobile-nav-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!screen.hidden) close();
      });
    });

    // Live sync on symbol / timeframe / market bias / Fear & Greed updates
    window.addEventListener('classiqa:bias-updated', syncTopHeader);
    window.addEventListener('classiqa:fng-updated', syncTopHeader);
    window.addEventListener('classiqa:symbol-changed', () => {
      syncTopHeader();
      if (!screen.hidden) runEvaluation();
    });
    window.addEventListener('resize', () => {
      if (window.innerWidth >= 768 && !screen.hidden) close();
      else syncKeyboardViewport();
    });

    // Preload default strategy template
    const initialList = getAllScripts();
    const initialTpl = initialList.find(s => s.id === DEFAULT_TEMPLATE_ID) || initialList[0];
    if (initialTpl) loadScript(initialTpl, { focusEditor: false });

    window.cqMobilePineEditor = {
      open,
      close,
      isOpen,
      loadScript,
      newScript,
      editInstance,
      openInputsForInstance,
      applyAndActivate,
      addToChart,
      switchSubTab,
      insertToken,
      undo,
      setSplitMode,
      isSplitMode: () => isSplitMode,
      hasOpenSheet: () => activeSheetKind !== null,
      closeSheet
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMobilePineEditor);
  } else {
    initMobilePineEditor();
  }
})();
