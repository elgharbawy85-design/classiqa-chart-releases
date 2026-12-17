/**
 * ClassiQa Script — Vectorized & Stateful Series Runtime
 * Evaluates both ClassiQa Script and Pine Script v4/v5 ASTs against OHLCV candles.
 * Produces plots, horizontal levels, zone bands/fills, background shading,
 * buy/sell/label markers, auto-extracted inputs, placement metadata, and diagnostics.
 */
(function (root) {
  'use strict';

  const isNode = typeof module !== 'undefined' && module.exports;
  const TA = isNode ? require('./TA') : root.ClassiQaScript.TA;
  const Parser = isNode ? require('./Parser') : root.ClassiQaScript.Parser;
  const AutoPlacement = isNode ? require('./AutoPlacement') : root.ClassiQaScript.AutoPlacement;

  const PINE_CONSTANTS = {
    'plot.style_line': 'line',
    'plot.style_stepline': 'stepline',
    'plot.style_histogram': 'histogram',
    'plot.style_columns': 'histogram',
    'plot.style_area': 'area',
    'plot.style_areabr': 'area',
    'plot.style_circles': 'line',
    'plot.style_cross': 'line',
    'hline.style_solid': 'solid',
    'hline.style_dashed': 'dashed',
    'hline.style_dotted': 'dotted',
    'shape.triangleup': 'arrowUp',
    'shape.triangledown': 'arrowDown',
    'shape.arrowup': 'arrowUp',
    'shape.arrowdown': 'arrowDown',
    'shape.circle': 'circle',
    'shape.square': 'square',
    'shape.diamond': 'circle',
    'shape.cross': 'circle',
    'shape.xcross': 'circle',
    'shape.labelup': 'arrowUp',
    'shape.labeldown': 'arrowDown',
    'shape.flag': 'square',
    'location.belowbar': 'belowBar',
    'location.abovebar': 'aboveBar',
    'location.top': 'aboveBar',
    'location.bottom': 'belowBar',
    'yloc.belowbar': 'belowBar',
    'yloc.abovebar': 'aboveBar',
    'yloc.price': 'price',
    'xloc.bar_index': 'bar_index',
    'xloc.bar_time': 'bar_time',
    'size.tiny': 'tiny',
    'size.small': 'small',
    'size.normal': 'normal',
    'size.large': 'large',
    'size.huge': 'huge',
    'size.auto': 'small',
    'label.style_label_up': 'arrowUp',
    'label.style_label_down': 'arrowDown',
    'label.style_triangleup': 'arrowUp',
    'label.style_triangledown': 'arrowDown',
    'label.style_circle': 'circle',
    'label.style_square': 'square',
    'label.style_none': 'circle',
    'display.none': 'none',
    'display.all': 'all',
    'barmerge.lookahead_on': 'lookahead_on',
    'barmerge.lookahead_off': 'lookahead_off',
    'barstate.islast': false,
    'barstate.isconfirmed': true,
    'barstate.isrealtime': false,
    'barstate.ishistory': true,
    'strategy.long': 'long',
    'strategy.short': 'short'
  };

  function memberPath(node) {
    if (!node) return null;
    if (node.type === 'Ident') return node.name;
    if (node.type === 'Member') {
      const p = memberPath(node.object);
      return p ? `${p}.${node.property}` : null;
    }
    return null;
  }

  function isTruthy(v) {
    if (v === null || v === undefined || v === false || v === 0) return false;
    if (typeof v === 'number' && Number.isNaN(v)) return false;
    return true;
  }

  function toNum(v) {
    if (v === null || v === undefined || v === false) return NaN;
    if (v === true) return 1;
    const n = Number(v);
    return Number.isNaN(n) ? NaN : n;
  }

  /** Walk AST to infer provenance tags ('rsi', 'macd', etc.) for Smart Auto-Placement. */
  function inferProvenanceTag(node, varProv) {
    if (!node) return null;
    if (node.type === 'Ident' && varProv && varProv.has(node.name)) {
      return varProv.get(node.name);
    }
    if (node.type === 'Call') {
      const fn = memberPath(node.callee);
      if (fn) {
        const bare = fn.startsWith('ta.') ? fn.slice(3) : fn;
        if (AutoPlacement.OSCILLATOR_TAGS.has(bare)) return bare;
        if (['ema', 'sma', 'rma', 'wma', 'vwap', 'bb', 'supertrend', 'highest', 'lowest'].includes(bare)) {
          // If smoothing an oscillator (e.g. sma(rsiVal, 9)), inherit the inner oscillator tag
          const firstArg = (node.args && node.args[0]) ? inferProvenanceTag(node.args[0], varProv) : null;
          if (firstArg && AutoPlacement.OSCILLATOR_TAGS.has(firstArg)) return firstArg;
          return 'price-overlay';
        }
      }
    }
    if (node.type === 'Member' && node.object) {
      return inferProvenanceTag(node.object, varProv);
    }
    if (node.type === 'Ternary') {
      return inferProvenanceTag(node.consequent, varProv) || inferProvenanceTag(node.alternate, varProv);
    }
    if (node.type === 'Binary') {
      return inferProvenanceTag(node.left, varProv) || inferProvenanceTag(node.right, varProv);
    }
    return null;
  }

  /** Collect static metadata (title, inputs, diagnostics) without requiring candles. */
  function analyze(source) {
    const parsed = Parser.parse(source);
    const meta = {
      title: 'Custom Indicator',
      shorttitle: null,
      explicitOverlay: null,
      isStrategy: false,
      initialCapital: 10000,
      commissionValue: 0
    };
    const inputDefs = [];
    const diagnostics = parsed.diagnostics.slice();

    function scanStmt(stmt) {
      if (!stmt) return;
      if (stmt.type === 'Directive') {
        if (stmt.kind === 'name') meta.title = stmt.value;
        else if (stmt.kind === 'pane') {
          const p = String(stmt.value).toLowerCase();
          if (p === 'overlay') meta.explicitOverlay = true;
          else if (p === 'sub' || p === 'subpane' || p === 'pane') meta.explicitOverlay = false;
          else if (p === 'auto') meta.explicitOverlay = null;
        }
        return;
      }
      if (stmt.type === 'ExprStmt' && stmt.expr && stmt.expr.type === 'Call') {
        const fn = memberPath(stmt.expr.callee);
        if (fn === 'indicator' || fn === 'study' || fn === 'strategy') {
          if (fn === 'strategy') meta.isStrategy = true;
          const args = stmt.expr.args || [];
          const named = stmt.expr.named || {};
          const tNode = named.title || args[0];
          if (tNode && tNode.type === 'Literal') meta.title = String(tNode.value);
          const sNode = named.shorttitle || args[1];
          if (sNode && sNode.type === 'Literal') meta.shorttitle = String(sNode.value);
          if (named.overlay && named.overlay.type === 'Literal') {
            meta.explicitOverlay = Boolean(named.overlay.value);
          }
          if (named.initial_capital) {
            const cap = evalLiteralStatic(named.initial_capital);
            if (typeof cap === 'number' && Number.isFinite(cap) && cap > 0) meta.initialCapital = cap;
          }
          if (named.commission_value) {
            const comm = evalLiteralStatic(named.commission_value);
            if (typeof comm === 'number' && Number.isFinite(comm) && comm >= 0) meta.commissionValue = comm;
          }
        }
      }
      if (stmt.type === 'Assign' && stmt.init && stmt.init.type === 'Call') {
        const fn = memberPath(stmt.init.callee);
        if (fn && (fn === 'param' || fn === 'input' || fn.startsWith('input.'))) {
          const inp = extractInputDef(stmt.name, fn, stmt.init);
          if (inp) inputDefs.push(inp);
        }
      }
    }

    if (parsed.ast && Array.isArray(parsed.ast.body)) {
      for (const s of parsed.ast.body) scanStmt(s);
    }

    return {
      success: parsed.success,
      dialect: parsed.dialect,
      version: parsed.version,
      meta,
      inputDefs,
      diagnostics,
      ast: parsed.ast
    };
  }

  function evalLiteralStatic(node) {
    if (!node) return undefined;
    if (node.type === 'Literal') return node.value;
    if (node.type === 'Unary' && node.op === '-' && node.argument && node.argument.type === 'Literal') {
      return -Number(node.argument.value);
    }
    if (node.type === 'Ident' || node.type === 'Member') {
      const p = memberPath(node);
      if (p === 'true') return true;
      if (p === 'false') return false;
      if (p && p.startsWith('color.')) return TA.resolveColor(p.slice(6), '#12D6E8');
      if (p === 'close' || p === 'open' || p === 'high' || p === 'low' || p === 'hl2' || p === 'hlc3' || p === 'ohlc4') {
        return p;
      }
    }
    return undefined;
  }

  function extractInputDef(varName, fnName, callNode) {
    const args = callNode.args || [];
    const named = callNode.named || {};
    let type = 'float';
    if (fnName === 'input.int') type = 'int';
    else if (fnName === 'input.float') type = 'float';
    else if (fnName === 'input.bool') type = 'bool';
    else if (fnName === 'input.string') type = 'string';
    else if (fnName === 'input.color') type = 'color';
    else if (fnName === 'input.source') type = 'source';
    else if (fnName === 'input.timeframe') type = 'string';

    let defNode = named.defval !== undefined ? named.defval : args[0];
    let titleNode = named.title || named.label;

    // ClassiQa param("Label", defval, min:, max:, step:)
    if (fnName === 'param') {
      if (args[0] && args[0].type === 'Literal' && typeof args[0].value === 'string' && args.length >= 2) {
        titleNode = args[0];
        defNode = named.defval !== undefined ? named.defval : args[1];
      } else if (args[1] && args[1].type === 'Literal' && typeof args[1].value === 'string') {
        titleNode = titleNode || args[1];
      }
    } else if (!titleNode && args[1]) {
      titleNode = args[1];
    }

    let defval = evalLiteralStatic(defNode);
    const title = (titleNode && titleNode.type === 'Literal') ? String(titleNode.value) : varName;

    if (fnName === 'param' || fnName === 'input') {
      if (typeof defval === 'boolean') type = 'bool';
      else if (typeof defval === 'number') type = Number.isInteger(defval) ? 'int' : 'float';
      else if (typeof defval === 'string') {
        if (/^#[0-9a-f]{3,8}$/i.test(defval)) type = 'color';
        else if (['close', 'open', 'high', 'low', 'hl2', 'hlc3', 'ohlc4'].includes(defval)) type = 'source';
        else type = 'string';
      }
    }

    if (defval === undefined) defval = type === 'bool' ? false : (type === 'string' ? '' : 0);

    const minval = evalLiteralStatic(named.minval || named.min);
    const maxval = evalLiteralStatic(named.maxval || named.max);
    const step = evalLiteralStatic(named.step);
    const group = evalLiteralStatic(named.group);
    let options = null;
    if (named.options && named.options.type === 'ArrayLiteral') {
      options = named.options.elements.map(evalLiteralStatic).filter(v => v !== undefined);
    }

    return {
      varName,
      type,
      title,
      defval,
      minval: typeof minval === 'number' ? minval : undefined,
      maxval: typeof maxval === 'number' ? maxval : undefined,
      step: typeof step === 'number' ? step : undefined,
      options,
      group: group ? String(group) : undefined
    };
  }

  /**
   * Execute source code on OHLCV candles with optional inputOverrides.
   */
  function run(source, candles, inputOverrides = {}, context = {}) {
    const t0 = Date.now();
    const analysis = analyze(source);
    const diagnostics = analysis.diagnostics.slice();

    if (!analysis.success) {
      return {
        success: false,
        dialect: analysis.dialect,
        version: analysis.version,
        meta: analysis.meta,
        placement: { overlay: true, mode: 'auto', reason: 'Compile error' },
        inputs: {},
        inputDefs: analysis.inputDefs,
        plots: [],
        levels: [],
        bands: [],
        backgrounds: [],
        signals: [],
        strategy: null,
        diagnostics,
        error: diagnostics.map(d => `Line ${d.line}: ${d.message}`).join('\n'),
        stats: { totalBars: Array.isArray(candles) ? candles.length : 0, execMs: Date.now() - t0 }
      };
    }

    const col = TA.buildColumnarCandles(candles || []);
    const n = col.length;
    const ast = analysis.ast;

    // Resolve inputs
    const inputs = {};
    for (const def of analysis.inputDefs) {
      const ov = inputOverrides && inputOverrides[def.varName] !== undefined ? inputOverrides[def.varName] : def.defval;
      if (def.type === 'int') inputs[def.varName] = Math.round(Number(ov));
      else if (def.type === 'float') inputs[def.varName] = Number(ov);
      else if (def.type === 'bool') inputs[def.varName] = Boolean(ov);
      else inputs[def.varName] = ov;
    }

    // Per-bar variable storage: varName -> Array(n)
    const varHist = new Map();
    const varProv = new Map();
    // Persistent `var` / `varip` values across bars
    const persistentVars = new Map();
    // User-defined functions
    const userFuncs = new Map();
    // Precomputed or incremental TA call-site states keyed by AST node
    const callStates = new WeakMap();

    // Output collectors
    const plotEntries = [];   // index -> { id, title, color, style, linewidth, display, provenanceTag, data, perBarColors }
    const plotByNode = new WeakMap();
    const levelEntries = [];  // index -> { id, price, color, linestyle, linewidth, title }
    const levelByNode = new WeakMap();
    const bandEntries = [];   // { id, kind, a, b, color, data, dynamic }
    const bandByNode = new WeakMap();
    const bgEntries = [];     // { id, offset, data }
    const bgByNode = new WeakMap();
    const signalEntries = []; // { time, barIndex, position, shape, color, text, size }
    const labelObjects = new Map(); // id -> { id, barIndex, price, text, color, textcolor, style, yloc, size, deleted }
    let nextLabelId = 1;
    let alertCount = 0;

    // Strategy backtest simulation state
    const initialCapital = (analysis.meta.initialCapital > 0) ? analysis.meta.initialCapital : 10000;
    const commissionRate = (analysis.meta.commissionValue > 0) ? analysis.meta.commissionValue / 100 : 0;
    let equity = initialCapital;
    let peakEquity = initialCapital;
    let maxDrawdownPct = 0;
    let openPos = null;
    const trades = [];
    const equityCurve = [];

    function calcUnrealized(pos, price) {
      if (!pos || !Number.isFinite(price)) return 0;
      return pos.dir === 'long' ? (price - pos.entryPrice) * pos.qty : (pos.entryPrice - price) * pos.qty;
    }

    function currentMtmEquity(barIdx) {
      const px = (barIdx >= 0 && barIdx < n) ? col.close[barIdx] : NaN;
      return equity + calcUnrealized(openPos, px);
    }

    function closePositionAt(barIdx, exitPrice, reasonLabel) {
      if (!openPos || !Number.isFinite(exitPrice)) return;
      const grossPnl = calcUnrealized(openPos, exitPrice);
      const notionalEntry = openPos.entryPrice * openPos.qty;
      const notionalExit = exitPrice * openPos.qty;
      const commission = commissionRate * (notionalEntry + notionalExit);
      const pnl = grossPnl - commission;
      const pnlPct = notionalEntry > 0 ? (pnl / notionalEntry) * 100 : 0;
      equity += pnl;
      trades.push({
        id: openPos.id,
        direction: openPos.dir,
        entryTime: openPos.entryTime,
        exitTime: col.time[barIdx],
        entryBar: openPos.entryBar,
        exitBar: barIdx,
        entryPrice: openPos.entryPrice,
        exitPrice,
        qty: openPos.qty,
        pnl,
        pnlPct,
        reason: reasonLabel || 'Close'
      });
      signalEntries.push({
        time: col.time[barIdx],
        barIndex: barIdx,
        position: openPos.dir === 'long' ? 'aboveBar' : 'belowBar',
        shape: 'circle',
        color: pnl >= 0 ? '#08D7B0' : '#FF5268',
        text: reasonLabel || 'CLOSE',
        size: 1
      });
      openPos = null;
    }

    function checkStopLimitExit(barIdx) {
      if (!openPos || barIdx <= openPos.entryBar) return;
      if (openPos.stopPrice === null && openPos.limitPrice === null) return;
      const lo = col.low[barIdx];
      const hi = col.high[barIdx];
      if (openPos.dir === 'long') {
        if (openPos.stopPrice !== null && Number.isFinite(lo) && lo <= openPos.stopPrice) {
          closePositionAt(barIdx, openPos.stopPrice, openPos.exitId || 'Stop');
        } else if (openPos.limitPrice !== null && Number.isFinite(hi) && hi >= openPos.limitPrice) {
          closePositionAt(barIdx, openPos.limitPrice, openPos.exitId || 'TP');
        }
      } else {
        if (openPos.stopPrice !== null && Number.isFinite(hi) && hi >= openPos.stopPrice) {
          closePositionAt(barIdx, openPos.stopPrice, openPos.exitId || 'Stop');
        } else if (openPos.limitPrice !== null && Number.isFinite(lo) && lo <= openPos.limitPrice) {
          closePositionAt(barIdx, openPos.limitPrice, openPos.exitId || 'TP');
        }
      }
    }

    // Built-in series lookup
    const builtinSeries = {
      open: col.open,
      high: col.high,
      low: col.low,
      close: col.close,
      volume: col.volume,
      hl2: col.hl2,
      hlc3: col.hlc3,
      ohlc4: col.ohlc4,
      time: col.time,
      bar_index: col.bar_index
    };

    function warnOnce(key, line, colNum, message, hint) {
      if (!warnOnce.seen) warnOnce.seen = new Set();
      if (warnOnce.seen.has(key)) return;
      warnOnce.seen.add(key);
      diagnostics.push({ severity: 'warning', line: line || 1, column: colNum || 1, message, hint: hint || '' });
    }
    warnOnce.seen = new Set();

    function infoOnce(key, line, message) {
      if (!infoOnce.seen) infoOnce.seen = new Set();
      if (infoOnce.seen.has(key)) return;
      infoOnce.seen.add(key);
      diagnostics.push({ severity: 'info', line: line || 1, column: 1, message, hint: '' });
    }
    infoOnce.seen = new Set();

    function getVarAt(name, bar) {
      if (bar < 0 || bar >= n) return NaN;
      if (builtinSeries[name]) return builtinSeries[name][bar];
      if (name === 'na') return NaN;
      if (name === 'true') return true;
      if (name === 'false') return false;
      const hist = varHist.get(name);
      if (hist) return hist[bar];
      return undefined;
    }

    function setVarAt(name, bar, val, isPersistent) {
      let hist = varHist.get(name);
      if (!hist) {
        hist = new Array(n).fill(NaN);
        varHist.set(name, hist);
      }
      hist[bar] = val;
      if (isPersistent) persistentVars.set(name, val);
    }

    function getOrInitCallState(node, factory) {
      let st = callStates.get(node);
      if (!st) {
        st = factory();
        callStates.set(node, st);
      }
      return st;
    }

    /** If a node is a simple built-in series or constant-expression, return Float64Array directly for O(N) vector TA! */
    function tryResolveStaticSeries(node, bar) {
      if (node && node.type === 'Ident' && builtinSeries[node.name]) {
        return builtinSeries[node.name];
      }
      if (node && node.type === 'Ident' && varHist.has(node.name)) {
        // Dynamic variable already populated for 0..bar (or 0..bar-1 if self-referencing)
        return null;
      }
      return null;
    }

    function evalTA(fnBare, callNode, bar, localEnv) {
      const args = callNode.args || [];
      const named = callNode.named || {};

      const isScalarParamOrLiteral = (nd) => {
        if (!nd) return false;
        if (nd.type === 'Literal' && typeof nd.value === 'number') return true;
        if (nd.type === 'Ident' && (nd.name in inputs)) {
          const def = analysis.inputDefs.find(d => d.varName === nd.name);
          return !def || (def.type === 'int' || def.type === 'float');
        }
        return false;
      };

      // Determine source + length for shorthand TA (ema(20) / ema(fastLen) vs ema(close, 20))
      const resolveSrcAndParams = (defaultLen = 14) => {
        const srcNode = named.source || named.src;
        if (srcNode) {
          return {
            srcNode,
            p1Node: named.length || args[0],
            p2Node: args[1],
            p3Node: args[2]
          };
        }
        if (args.length === 0) {
          return { srcNode: null, p1Node: null, p2Node: null, p3Node: null, defLen: defaultLen };
        }
        if (isScalarParamOrLiteral(args[0])) {
          return {
            srcIsClose: true,
            p1Val: evalExpr(args[0], bar, localEnv),
            p2Val: args[1] ? evalExpr(args[1], bar, localEnv) : undefined,
            p3Val: args[2] ? evalExpr(args[2], bar, localEnv) : undefined
          };
        }
        return {
          srcNode: args[0],
          p1Node: named.length || args[1],
          p2Node: args[2],
          p3Node: args[3]
        };
      };

      // Special multi-series TA without single src
      if (fnBare === 'tr') {
        const st = getOrInitCallState(callNode, () => ({ out: TA.tr(col) }));
        return st.out[bar];
      }
      if (fnBare === 'atr') {
        const lenNode = named.length || args[0];
        const L = Math.max(1, Math.round(toNum(lenNode ? evalExpr(lenNode, bar, localEnv) : 14) || 14));
        const st = getOrInitCallState(callNode, () => ({ len: L, out: TA.atr(col, L) }));
        if (st.len !== L) { st.len = L; st.out = TA.atr(col, L); }
        return st.out[bar];
      }
      if (fnBare === 'vwap') {
        const st = getOrInitCallState(callNode, () => ({ out: TA.vwap(col) }));
        return st.out[bar];
      }
      if (fnBare === 'obv') {
        const st = getOrInitCallState(callNode, () => ({ out: TA.obv(col.close, col.volume) }));
        return st.out[bar];
      }
      if (fnBare === 'mfi') {
        const p = resolveSrcAndParams(14);
        const L = Math.max(1, Math.round(toNum(p.p1Val !== undefined ? p.p1Val : (p.p1Node ? evalExpr(p.p1Node, bar, localEnv) : 14)) || 14));
        const st = getOrInitCallState(callNode, () => ({ len: L, out: TA.mfi(col.hlc3, col.volume, L) }));
        if (st.len !== L) { st.len = L; st.out = TA.mfi(col.hlc3, col.volume, L); }
        return st.out[bar];
      }
      if (fnBare === 'supertrend') {
        const f = toNum(args[0] ? evalExpr(args[0], bar, localEnv) : 3) || 3;
        const L = Math.max(1, Math.round(toNum(args[1] ? evalExpr(args[1], bar, localEnv) : 10) || 10));
        const st = getOrInitCallState(callNode, () => ({ f, L, res: TA.supertrend(col, f, L) }));
        if (st.f !== f || st.L !== L) { st.f = f; st.L = L; st.res = TA.supertrend(col, f, L); }
        return [st.res.value[bar], st.res.direction[bar]];
      }
      if (fnBare === 'stoch') {
        // stoch(source, high, low, length) in Pine, OR stoch(kLen, smoothK, dLen) in ClassiQa Script
        if (args.length === 4) {
          const srcNode = args[0], hiNode = args[1], loNode = args[2], lenNode = args[3];
          const L = Math.max(1, Math.round(toNum(evalExpr(lenNode, bar, localEnv)) || 14));
          const st = getOrInitCallState(callNode, () => ({ s: new Float64Array(n).fill(NaN), h: new Float64Array(n).fill(NaN), l: new Float64Array(n).fill(NaN) }));
          st.s[bar] = toNum(evalExpr(srcNode, bar, localEnv));
          st.h[bar] = toNum(evalExpr(hiNode, bar, localEnv));
          st.l[bar] = toNum(evalExpr(loNode, bar, localEnv));
          if (bar < L - 1) return NaN;
          let hh = -Infinity, ll = Infinity;
          for (let j = 0; j < L; j++) {
            if (st.h[bar - j] > hh) hh = st.h[bar - j];
            if (st.l[bar - j] < ll) ll = st.l[bar - j];
          }
          const span = hh - ll;
          return span === 0 ? 50 : ((st.s[bar] - ll) / span) * 100;
        }
        const kLen = Math.max(1, Math.round(toNum(args[0] ? evalExpr(args[0], bar, localEnv) : 14) || 14));
        const smK = Math.max(1, Math.round(toNum(args[1] ? evalExpr(args[1], bar, localEnv) : 3) || 3));
        const dLen = Math.max(1, Math.round(toNum(args[2] ? evalExpr(args[2], bar, localEnv) : 3) || 3));
        const st = getOrInitCallState(callNode, () => ({ kLen, smK, dLen, res: TA.stoch(col.high, col.low, col.close, kLen, smK, dLen) }));
        if (st.kLen !== kLen || st.smK !== smK || st.dLen !== dLen) {
          st.kLen = kLen; st.smK = smK; st.dLen = dLen;
          st.res = TA.stoch(col.high, col.low, col.close, kLen, smK, dLen);
        }
        return { k: st.res.k[bar], d: st.res.d[bar], __tuple: [st.res.k[bar], st.res.d[bar]] };
      }
      if (fnBare === 'crossover' || fnBare === 'crossunder') {
        const aVal = toNum(args[0] ? evalExpr(args[0], bar, localEnv) : NaN);
        const bVal = toNum(args[1] ? evalExpr(args[1], bar, localEnv) : NaN);
        const st = getOrInitCallState(callNode, () => ({ a: new Float64Array(n).fill(NaN), b: new Float64Array(n).fill(NaN) }));
        st.a[bar] = aVal;
        st.b[bar] = bVal;
        if (bar === 0) return false;
        const pa = st.a[bar - 1], pb = st.b[bar - 1];
        if (!Number.isFinite(aVal) || !Number.isFinite(bVal) || !Number.isFinite(pa) || !Number.isFinite(pb)) return false;
        return fnBare === 'crossover' ? (aVal > bVal && pa <= pb) : (aVal < bVal && pa >= pb);
      }
      if (fnBare === 'pivothigh' || fnBare === 'pivotlow') {
        // pivothigh([src], left, right)
        let srcVal, L, R;
        if (args.length === 2) {
          srcVal = fnBare === 'pivothigh' ? col.high[bar] : col.low[bar];
          L = Math.max(0, Math.round(toNum(evalExpr(args[0], bar, localEnv)) || 2));
          R = Math.max(0, Math.round(toNum(evalExpr(args[1], bar, localEnv)) || 2));
        } else {
          srcVal = toNum(evalExpr(args[0], bar, localEnv));
          L = Math.max(0, Math.round(toNum(evalExpr(args[1], bar, localEnv)) || 2));
          R = Math.max(0, Math.round(toNum(evalExpr(args[2], bar, localEnv)) || 2));
        }
        const st = getOrInitCallState(callNode, () => ({ buf: new Float64Array(n).fill(NaN) }));
        st.buf[bar] = srcVal;
        if (bar < L + R) return NaN;
        const pIdx = bar - R;
        const pv = st.buf[pIdx];
        if (!Number.isFinite(pv)) return NaN;
        if (fnBare === 'pivothigh') {
          for (let j = pIdx - L; j < pIdx; j++) if (!Number.isFinite(st.buf[j]) || st.buf[j] > pv) return NaN;
          for (let j = pIdx + 1; j <= pIdx + R; j++) if (!Number.isFinite(st.buf[j]) || st.buf[j] >= pv) return NaN;
          return pv;
        } else {
          for (let j = pIdx - L; j < pIdx; j++) if (!Number.isFinite(st.buf[j]) || st.buf[j] < pv) return NaN;
          for (let j = pIdx + 1; j <= pIdx + R; j++) if (!Number.isFinite(st.buf[j]) || st.buf[j] <= pv) return NaN;
          return pv;
        }
      }
      if (fnBare === 'valuewhen') {
        const cond = isTruthy(evalExpr(args[0], bar, localEnv));
        const src = evalExpr(args[1], bar, localEnv);
        const occ = Math.max(0, Math.round(toNum(args[2] ? evalExpr(args[2], bar, localEnv) : 0) || 0));
        const st = getOrInitCallState(callNode, () => ({ hits: [] }));
        if (cond) st.hits.push(src);
        const idx = st.hits.length - 1 - occ;
        return idx >= 0 ? st.hits[idx] : NaN;
      }
      if (fnBare === 'barssince') {
        const cond = isTruthy(evalExpr(args[0], bar, localEnv));
        const st = getOrInitCallState(callNode, () => ({ lastTrue: -1 }));
        if (cond) st.lastTrue = bar;
        return st.lastTrue >= 0 ? bar - st.lastTrue : NaN;
      }

      // Single-source TA functions
      const p = resolveSrcAndParams(14);
      const staticSrc = p.srcIsClose ? col.close : tryResolveStaticSeries(p.srcNode, bar);

      if (fnBare === 'macd') {
        const fastL = Math.max(1, Math.round(toNum(p.p1Val !== undefined ? p.p1Val : (p.p1Node ? evalExpr(p.p1Node, bar, localEnv) : 12)) || 12));
        const slowL = Math.max(1, Math.round(toNum(p.p2Val !== undefined ? p.p2Val : (p.p2Node ? evalExpr(p.p2Node, bar, localEnv) : 26)) || 26));
        const sigL = Math.max(1, Math.round(toNum(p.p3Val !== undefined ? p.p3Val : (p.p3Node ? evalExpr(p.p3Node, bar, localEnv) : 9)) || 9));
        if (staticSrc) {
          const st = getOrInitCallState(callNode, () => ({ fastL, slowL, sigL, res: TA.macd(staticSrc, fastL, slowL, sigL) }));
          if (st.fastL !== fastL || st.slowL !== slowL || st.sigL !== sigL) {
            st.fastL = fastL; st.slowL = slowL; st.sigL = sigL;
            st.res = TA.macd(staticSrc, fastL, slowL, sigL);
          }
          return { macd: st.res.macd[bar], signal: st.res.signal[bar], hist: st.res.hist[bar], __tuple: [st.res.macd[bar], st.res.signal[bar], st.res.hist[bar]] };
        }
        const st = getOrInitCallState(callNode, () => ({ buf: new Float64Array(n).fill(NaN) }));
        st.buf[bar] = toNum(evalExpr(p.srcNode, bar, localEnv));
        const res = TA.macd(st.buf.subarray(0, bar + 1), fastL, slowL, sigL);
        return { macd: res.macd[bar], signal: res.signal[bar], hist: res.hist[bar], __tuple: [res.macd[bar], res.signal[bar], res.hist[bar]] };
      }

      if (fnBare === 'bb') {
        const L = Math.max(1, Math.round(toNum(p.p1Val !== undefined ? p.p1Val : (p.p1Node ? evalExpr(p.p1Node, bar, localEnv) : 20)) || 20));
        const mult = toNum(p.p2Val !== undefined ? p.p2Val : (p.p2Node ? evalExpr(p.p2Node, bar, localEnv) : 2)) || 2;
        if (staticSrc) {
          const st = getOrInitCallState(callNode, () => ({ L, mult, res: TA.bb(staticSrc, L, mult) }));
          if (st.L !== L || st.mult !== mult) { st.L = L; st.mult = mult; st.res = TA.bb(staticSrc, L, mult); }
          return { mid: st.res.mid[bar], upper: st.res.upper[bar], lower: st.res.lower[bar], __tuple: [st.res.mid[bar], st.res.upper[bar], st.res.lower[bar]] };
        }
        const st = getOrInitCallState(callNode, () => ({ buf: new Float64Array(n).fill(NaN) }));
        st.buf[bar] = toNum(evalExpr(p.srcNode, bar, localEnv));
        const res = TA.bb(st.buf.subarray(0, bar + 1), L, mult);
        return { mid: res.mid[bar], upper: res.upper[bar], lower: res.lower[bar], __tuple: [res.mid[bar], res.upper[bar], res.lower[bar]] };
      }

      const lenRaw = p.p1Val !== undefined ? p.p1Val : (p.p1Node ? evalExpr(p.p1Node, bar, localEnv) : (fnBare === 'change' || fnBare === 'rising' || fnBare === 'falling' ? 1 : 14));
      const L = Math.max(1, Math.round(toNum(lenRaw) || 1));

      // Fast path for static OHLCV sources
      if (staticSrc && TA[fnBare]) {
        const st = getOrInitCallState(callNode, () => ({ L, out: TA[fnBare](staticSrc, L) }));
        if (st.L !== L) { st.L = L; st.out = TA[fnBare](staticSrc, L); }
        const val = st.out[bar];
        return (fnBare === 'rising' || fnBare === 'falling') ? Boolean(val) : val;
      }

      // Dynamic source incremental path (e.g. ta.sma(rsiVal, 9), ta.highestbars(rsi, xbars))
      const srcVal = p.srcIsClose ? col.close[bar] : toNum(evalExpr(p.srcNode, bar, localEnv));
      const st = getOrInitCallState(callNode, () => ({
        buf: new Float64Array(n).fill(NaN),
        emaPrev: NaN, seedSum: 0, seedCount: 0,
        rmaPrev: NaN, rmaGain: NaN, rmaLoss: NaN,
        cumAcc: 0
      }));
      st.buf[bar] = srcVal;

      if (fnBare === 'sma') {
        if (bar < L - 1) return NaN;
        let sum = 0;
        for (let j = 0; j < L; j++) {
          const v = st.buf[bar - j];
          if (!Number.isFinite(v)) return NaN;
          sum += v;
        }
        return sum / L;
      }
      if (fnBare === 'ema') {
        if (!Number.isFinite(srcVal)) return st.emaPrev;
        if (!Number.isFinite(st.emaPrev)) {
          st.seedSum += srcVal;
          st.seedCount++;
          if (st.seedCount === L) {
            st.emaPrev = st.seedSum / L;
            return st.emaPrev;
          }
          return NaN;
        }
        const k = 2 / (L + 1);
        st.emaPrev = srcVal * k + st.emaPrev * (1 - k);
        return st.emaPrev;
      }
      if (fnBare === 'rma') {
        if (!Number.isFinite(srcVal)) return NaN;
        if (!Number.isFinite(st.rmaPrev)) {
          st.seedSum += srcVal;
          st.seedCount++;
          if (st.seedCount === L) {
            st.rmaPrev = st.seedSum / L;
            return st.rmaPrev;
          }
          return NaN;
        }
        st.rmaPrev = (1 / L) * srcVal + (1 - 1 / L) * st.rmaPrev;
        return st.rmaPrev;
      }
      if (fnBare === 'wma') {
        if (bar < L - 1) return NaN;
        let sum = 0;
        const denom = (L * (L + 1)) / 2;
        for (let j = 0; j < L; j++) {
          const v = st.buf[bar - j];
          if (!Number.isFinite(v)) return NaN;
          sum += v * (L - j);
        }
        return sum / denom;
      }
      if (fnBare === 'highest') {
        if (bar < L - 1) return NaN;
        let mx = -Infinity;
        for (let j = 0; j < L; j++) {
          const v = st.buf[bar - j];
          if (!Number.isFinite(v)) return NaN;
          if (v > mx) mx = v;
        }
        return mx;
      }
      if (fnBare === 'lowest') {
        if (bar < L - 1) return NaN;
        let mn = Infinity;
        for (let j = 0; j < L; j++) {
          const v = st.buf[bar - j];
          if (!Number.isFinite(v)) return NaN;
          if (v < mn) mn = v;
        }
        return mn;
      }
      if (fnBare === 'highestbars') {
        if (bar < L - 1) return NaN;
        let mx = -Infinity, idx = 0;
        for (let j = 0; j < L; j++) {
          const v = st.buf[bar - j];
          if (!Number.isFinite(v)) return NaN;
          if (v > mx) { mx = v; idx = -j; }
        }
        return idx;
      }
      if (fnBare === 'lowestbars') {
        if (bar < L - 1) return NaN;
        let mn = Infinity, idx = 0;
        for (let j = 0; j < L; j++) {
          const v = st.buf[bar - j];
          if (!Number.isFinite(v)) return NaN;
          if (v < mn) { mn = v; idx = -j; }
        }
        return idx;
      }
      if (fnBare === 'stdev') {
        if (bar < L - 1) return NaN;
        let sum = 0;
        for (let j = 0; j < L; j++) {
          const v = st.buf[bar - j];
          if (!Number.isFinite(v)) return NaN;
          sum += v;
        }
        const m = sum / L;
        let acc = 0;
        for (let j = 0; j < L; j++) {
          const d = st.buf[bar - j] - m;
          acc += d * d;
        }
        return Math.sqrt(acc / L);
      }
      if (fnBare === 'change' || fnBare === 'mom') {
        if (bar < L) return NaN;
        return st.buf[bar] - st.buf[bar - L];
      }
      if (fnBare === 'roc') {
        if (bar < L || !st.buf[bar - L]) return NaN;
        return ((st.buf[bar] - st.buf[bar - L]) / st.buf[bar - L]) * 100;
      }
      if (fnBare === 'rising') {
        if (bar < L) return false;
        for (let j = 0; j < L; j++) {
          if (!Number.isFinite(st.buf[bar - j]) || !Number.isFinite(st.buf[bar - j - 1]) || st.buf[bar - j] <= st.buf[bar - j - 1]) return false;
        }
        return true;
      }
      if (fnBare === 'falling') {
        if (bar < L) return false;
        for (let j = 0; j < L; j++) {
          if (!Number.isFinite(st.buf[bar - j]) || !Number.isFinite(st.buf[bar - j - 1]) || st.buf[bar - j] >= st.buf[bar - j - 1]) return false;
        }
        return true;
      }
      if (fnBare === 'cum') {
        if (Number.isFinite(srcVal)) st.cumAcc += srcVal;
        return st.cumAcc;
      }
      if (fnBare === 'rsi') {
        const res = TA.rsi(st.buf.subarray(0, bar + 1), L);
        return res[bar];
      }
      if (fnBare === 'cci') {
        const res = TA.cci(st.buf.subarray(0, bar + 1), L);
        return res[bar];
      }

      return NaN;
    }

    function registerPlotForNode(callNode, title, color, style, linewidth, display, provenanceTag) {
      let entry = plotByNode.get(callNode);
      if (!entry) {
        const idx = plotEntries.length;
        entry = {
          id: `plot_${idx}`,
          title: title || `Plot ${idx + 1}`,
          color: color || '#12D6E8',
          style: style || 'line',
          linewidth: Math.max(1, Math.min(5, Number(linewidth) || 2)),
          display: display || 'all',
          provenanceTag: provenanceTag || null,
          data: new Array(n),
          __kind: 'plotHandle'
        };
        for (let k = 0; k < n; k++) entry.data[k] = { time: col.time[k], value: NaN };
        plotEntries.push(entry);
        plotByNode.set(callNode, entry);
      }
      return entry;
    }

    function registerLevelForNode(callNode, price, color, linestyle, linewidth, title) {
      let entry = levelByNode.get(callNode);
      if (!entry) {
        const idx = levelEntries.length;
        entry = {
          id: `level_${idx}`,
          price: Number(price),
          color: color || '#787B86',
          linestyle: linestyle || 'dashed',
          linewidth: Math.max(1, Math.min(4, Number(linewidth) || 1)),
          title: title || '',
          __kind: 'levelHandle'
        };
        levelEntries.push(entry);
        levelByNode.set(callNode, entry);
      }
      return entry;
    }

    function evalCall(callNode, bar, localEnv) {
      const fn = memberPath(callNode.callee);
      if (!fn) return NaN;
      const args = callNode.args || [];
      const named = callNode.named || {};

      // Ignore header declarations in bar loop
      if (fn === 'indicator' || fn === 'study' || fn === 'strategy') return null;

      // Strategy execution calls
      if (fn === 'strategy.entry') {
        const id = named.id !== undefined ? String(evalExpr(named.id, bar, localEnv)) : (args[0] ? String(evalExpr(args[0], bar, localEnv)) : 'Entry');
        const dirRaw = named.direction !== undefined ? evalExpr(named.direction, bar, localEnv) : (args[1] ? evalExpr(args[1], bar, localEnv) : 'long');
        const dir = String(dirRaw || 'long').toLowerCase() === 'short' ? 'short' : 'long';
        const qtyArg = named.qty !== undefined ? toNum(evalExpr(named.qty, bar, localEnv)) : (args[2] !== undefined ? toNum(evalExpr(args[2], bar, localEnv)) : NaN);
        const price = col.close[bar];
        if (!Number.isFinite(price) || price <= 0) return null;
        if (openPos && openPos.dir === dir) return null;
        if (openPos && openPos.dir !== dir) {
          closePositionAt(bar, price, 'Reverse');
        }
        const qty = (Number.isFinite(qtyArg) && qtyArg > 0) ? qtyArg : Math.max(0.0001, Math.max(0, equity) / price);
        openPos = {
          id,
          dir,
          entryBar: bar,
          entryTime: col.time[bar],
          entryPrice: price,
          qty,
          stopPrice: null,
          limitPrice: null,
          exitId: null
        };
        signalEntries.push({
          time: col.time[bar],
          barIndex: bar,
          position: dir === 'long' ? 'belowBar' : 'aboveBar',
          shape: dir === 'long' ? 'arrowUp' : 'arrowDown',
          color: dir === 'long' ? '#08D7B0' : '#FF5268',
          text: dir === 'long' ? 'BUY' : 'SELL',
          size: 1
        });
        return null;
      }
      if (fn === 'strategy.close' || fn === 'strategy.close_all') {
        const targetId = fn === 'strategy.close'
          ? (named.id !== undefined ? String(evalExpr(named.id, bar, localEnv)) : (args[0] ? String(evalExpr(args[0], bar, localEnv)) : null))
          : null;
        if (openPos && (!targetId || openPos.id === targetId)) {
          closePositionAt(bar, col.close[bar], 'CLOSE');
        }
        return null;
      }
      if (fn === 'strategy.exit') {
        const exitId = named.id !== undefined ? String(evalExpr(named.id, bar, localEnv)) : (args[0] ? String(evalExpr(args[0], bar, localEnv)) : 'Exit');
        const fromEntry = named.from_entry !== undefined ? String(evalExpr(named.from_entry, bar, localEnv)) : (args[1] ? String(evalExpr(args[1], bar, localEnv)) : null);
        const stopVal = named.stop !== undefined ? toNum(evalExpr(named.stop, bar, localEnv)) : NaN;
        const limitVal = named.limit !== undefined ? toNum(evalExpr(named.limit, bar, localEnv)) : NaN;
        if (openPos && (!fromEntry || openPos.id === fromEntry)) {
          openPos.exitId = exitId;
          if (Number.isFinite(stopVal)) openPos.stopPrice = stopVal;
          if (Number.isFinite(limitVal)) openPos.limitPrice = limitVal;
        }
        return null;
      }

      // Inputs
      if (fn === 'param' || fn === 'input' || fn.startsWith('input.')) {
        return NaN; // Handled in Assign statement via inputs map
      }

      // Alerts
      if (fn === 'alertcondition' || fn === 'alert') {
        if (bar === 0) {
          alertCount++;
          infoOnce('alert', callNode.line, `${fn}() recognized (${alertCount} alert rule declared; live notifications are not wired yet).`);
        }
        return null;
      }

      // request.security fallback
      if (fn === 'request.security' || fn === 'security') {
        infoOnce('req_sec', callNode.line, `${fn}() evaluated on active chart timeframe in ClassiQa Script.`);
        return args[2] ? evalExpr(args[2], bar, localEnv) : col.close[bar];
      }

      // Type casts
      if (fn === 'float' || fn === 'int') {
        return args[0] ? toNum(evalExpr(args[0], bar, localEnv)) : NaN;
      }
      if (fn === 'bool') {
        if (!args[0]) return false;
        const v = evalExpr(args[0], bar, localEnv);
        return typeof v === 'number' && Number.isNaN(v) ? false : Boolean(v);
      }
      if (fn === 'string' || fn === 'str.tostring') {
        const v = args[0] ? evalExpr(args[0], bar, localEnv) : '';
        return TA.isNa(v) ? 'na' : String(v);
      }
      if (fn === 'color' || fn === 'color.new') {
        const base = args[0] ? evalExpr(args[0], bar, localEnv) : '#12D6E8';
        const transp = args[1] !== undefined ? toNum(evalExpr(args[1], bar, localEnv)) : 0;
        return TA.colorNew(base, Number.isFinite(transp) ? transp : 0);
      }
      if (fn === 'color.rgb') {
        const r = Math.round(toNum(evalExpr(args[0], bar, localEnv)) || 0);
        const g = Math.round(toNum(evalExpr(args[1], bar, localEnv)) || 0);
        const b = Math.round(toNum(evalExpr(args[2], bar, localEnv)) || 0);
        const t = args[3] !== undefined ? toNum(evalExpr(args[3], bar, localEnv)) : 0;
        const a = Math.max(0, Math.min(1, 1 - (Number.isFinite(t) ? t : 0) / 100));
        return `rgba(${r}, ${g}, ${b}, ${a})`;
      }
      if (fn === 'na') {
        return args[0] ? TA.isNa(evalExpr(args[0], bar, localEnv)) : true;
      }
      if (fn === 'nz') {
        const v = args[0] ? evalExpr(args[0], bar, localEnv) : NaN;
        const rep = args[1] !== undefined ? evalExpr(args[1], bar, localEnv) : 0;
        return TA.nz(v, rep);
      }
      if (fn === 'iff') {
        return isTruthy(evalExpr(args[0], bar, localEnv))
          ? evalExpr(args[1], bar, localEnv)
          : evalExpr(args[2], bar, localEnv);
      }

      // Math functions
      if (fn.startsWith('math.') || ['abs', 'max', 'min', 'sqrt', 'pow', 'log', 'exp', 'round', 'floor', 'ceil', 'sign', 'avg', 'sum'].includes(fn)) {
        const mName = fn.startsWith('math.') ? fn.slice(5) : fn;
        const nums = args.map(a => toNum(evalExpr(a, bar, localEnv)));
        if (mName === 'abs') return Math.abs(nums[0]);
        if (mName === 'sqrt') return Math.sqrt(nums[0]);
        if (mName === 'pow') return Math.pow(nums[0], nums[1]);
        if (mName === 'log') return Math.log(nums[0]);
        if (mName === 'log10') return Math.log10(nums[0]);
        if (mName === 'exp') return Math.exp(nums[0]);
        if (mName === 'round') return Math.round(nums[0]);
        if (mName === 'floor') return Math.floor(nums[0]);
        if (mName === 'ceil') return Math.ceil(nums[0]);
        if (mName === 'sign') return Math.sign(nums[0]);
        if (mName === 'max') return nums.some(Number.isNaN) ? NaN : Math.max(...nums);
        if (mName === 'min') return nums.some(Number.isNaN) ? NaN : Math.min(...nums);
        if (mName === 'avg') return nums.some(Number.isNaN) ? NaN : nums.reduce((a, b) => a + b, 0) / nums.length;
        if (mName === 'sum') {
          const L = Math.max(1, Math.round(nums[1] || 1));
          const st = getOrInitCallState(callNode, () => ({ buf: new Float64Array(n).fill(NaN) }));
          st.buf[bar] = nums[0];
          if (bar < L - 1) return NaN;
          let s = 0;
          for (let j = 0; j < L; j++) {
            if (!Number.isFinite(st.buf[bar - j])) return NaN;
            s += st.buf[bar - j];
          }
          return s;
        }
      }

      // TA functions (both `ta.ema(...)` and bare `ema(...)`)
      const taBare = fn.startsWith('ta.') ? fn.slice(3) : fn;
      const TA_NAMES = new Set([
        'sma', 'ema', 'rma', 'wma', 'rsi', 'macd', 'bb', 'stdev', 'tr', 'atr',
        'stoch', 'supertrend', 'vwap', 'highest', 'lowest', 'highestbars', 'lowestbars',
        'pivothigh', 'pivotlow', 'crossover', 'crossunder', 'change', 'roc', 'mom',
        'rising', 'falling', 'obv', 'cci', 'mfi', 'cum', 'barssince', 'valuewhen'
      ]);
      if (TA_NAMES.has(taBare)) {
        return evalTA(taBare, callNode, bar, localEnv);
      }

      // Plotting: draw() / plot()
      if (fn === 'draw' || fn === 'plot') {
        const seriesNode = named.series || args[0];
        const rawVal = seriesNode ? evalExpr(seriesNode, bar, localEnv) : NaN;
        const numVal = toNum(rawVal);

        const titleNode = named.title || named.label || args[1];
        const colorNode = named.color || args[2];
        const widthNode = named.linewidth || named.width || args[3];
        const styleNode = named.style || args[4];
        const displayNode = named.display;

        const title = titleNode ? evalExpr(titleNode, bar, localEnv) : undefined;
        const rawCol = colorNode ? evalExpr(colorNode, bar, localEnv) : '#12D6E8';
        const opacity = named.opacity !== undefined ? toNum(evalExpr(named.opacity, bar, localEnv)) : undefined;
        let colCss = rawCol === null || (typeof rawCol === 'number' && Number.isNaN(rawCol)) ? null : TA.resolveColor(rawCol, '#12D6E8');
        if (colCss && Number.isFinite(opacity)) colCss = TA.colorWithOpacity(colCss, opacity);

        const lw = widthNode ? toNum(evalExpr(widthNode, bar, localEnv)) : 2;
        const stVal = styleNode ? String(evalExpr(styleNode, bar, localEnv)) : (named.type ? String(evalExpr(named.type, bar, localEnv)) : 'line');
        const disp = displayNode ? String(evalExpr(displayNode, bar, localEnv)) : 'all';
        const tag = inferProvenanceTag(seriesNode, varProv);

        const entry = registerPlotForNode(callNode, title, colCss, stVal, lw, disp, tag);
        if (Number.isFinite(numVal)) {
          const pt = { time: col.time[bar], value: numVal };
          if (colCss === null) pt.value = NaN;
          else if (colCss) pt.color = colCss;
          entry.data[bar] = pt;
        }
        return entry;
      }

      // Horizontal levels: level() / hline()
      if (fn === 'level' || fn === 'hline') {
        const priceNode = named.price || args[0];
        const titleNode = named.title || named.label || args[1];
        const colorNode = named.color || args[2];
        const styleNode = named.linestyle || named.style || args[3];
        const widthNode = named.linewidth || named.width || args[4];

        const price = toNum(priceNode ? evalExpr(priceNode, bar, localEnv) : 0);
        const title = titleNode ? String(evalExpr(titleNode, bar, localEnv)) : '';
        const rawCol = colorNode ? evalExpr(colorNode, bar, localEnv) : '#787B86';
        const colCss = TA.resolveColor(rawCol, '#787B86') || 'rgba(0,0,0,0)';
        const ls = styleNode ? String(evalExpr(styleNode, bar, localEnv)) : 'dashed';
        const lw = widthNode ? toNum(evalExpr(widthNode, bar, localEnv)) : 1;
        return registerLevelForNode(callNode, price, colCss, ls, lw, title);
      }

      // Zones / Fills: band() / fill()
      if (fn === 'band' || fn === 'fill') {
        const aNode = args[0];
        const bNode = args[1];
        const aVal = aNode ? evalExpr(aNode, bar, localEnv) : null;
        const bVal = bNode ? evalExpr(bNode, bar, localEnv) : null;
        const colNode = named.color || args[2];
        const rawCol = colNode ? evalExpr(colNode, bar, localEnv) : 'rgba(18, 214, 232, 0.14)';
        let colCss = (rawCol === null || (typeof rawCol === 'number' && Number.isNaN(rawCol)))
          ? null
          : TA.resolveColor(rawCol, 'rgba(18, 214, 232, 0.14)');
        if (colCss && named.opacity !== undefined) {
          colCss = TA.colorWithOpacity(colCss, toNum(evalExpr(named.opacity, bar, localEnv)));
        } else if (colCss && named.transp !== undefined) {
          colCss = TA.colorNew(colCss, toNum(evalExpr(named.transp, bar, localEnv)));
        }

        let entry = bandByNode.get(callNode);
        if (!entry) {
          const isLevel = aVal && aVal.__kind === 'levelHandle' && bVal && bVal.__kind === 'levelHandle';
          const isConst = typeof aVal === 'number' && typeof bVal === 'number' &&
                          aNode && aNode.type === 'Literal' && bNode && bNode.type === 'Literal';
          entry = {
            id: `band_${bandEntries.length}`,
            kind: (isLevel || isConst) ? 'level' : 'plot',
            aId: aVal && aVal.id ? aVal.id : null,
            bId: bVal && bVal.id ? bVal.id : null,
            aPrice: isLevel ? aVal.price : (isConst ? aVal : null),
            bPrice: isLevel ? bVal.price : (isConst ? bVal : null),
            color: colCss,
            pairs: (isLevel || isConst) ? null : new Array(n)
          };
          bandEntries.push(entry);
          bandByNode.set(callNode, entry);
        }
        if (entry.pairs) {
          const va = (aVal && aVal.__kind === 'plotHandle') ? aVal.data[bar].value : toNum(aVal);
          const vb = (bVal && bVal.__kind === 'plotHandle') ? bVal.data[bar].value : toNum(bVal);
          entry.pairs[bar] = {
            time: col.time[bar],
            a: Number.isFinite(va) ? va : null,
            b: Number.isFinite(vb) ? vb : null,
            color: colCss
          };
        }
        return entry;
      }

      // Background shading: bg() / bgcolor()
      if (fn === 'bg' || fn === 'bgcolor') {
        const arg0 = named.color || args[0];
        let val = arg0 ? evalExpr(arg0, bar, localEnv) : null;
        let colCss = null;
        if (typeof val === 'boolean') {
          if (val) {
            const cArg = named.color && arg0 !== named.color ? evalExpr(named.color, bar, localEnv) : (args[1] ? evalExpr(args[1], bar, localEnv) : '#12D6E8');
            const op = named.opacity !== undefined ? toNum(evalExpr(named.opacity, bar, localEnv)) : 0.14;
            colCss = TA.colorWithOpacity(TA.resolveColor(cArg, '#12D6E8'), Number.isFinite(op) ? op : 0.14);
          }
        } else if (typeof val === 'string') {
          colCss = TA.resolveColor(val, null);
          if (colCss && named.transp !== undefined) {
            colCss = TA.colorNew(colCss, toNum(evalExpr(named.transp, bar, localEnv)));
          } else if (colCss && named.opacity !== undefined) {
            colCss = TA.colorWithOpacity(colCss, toNum(evalExpr(named.opacity, bar, localEnv)));
          }
        }
        const offset = named.offset ? Math.round(toNum(evalExpr(named.offset, bar, localEnv)) || 0) : 0;
        let entry = bgByNode.get(callNode);
        if (!entry) {
          entry = { id: `bg_${bgEntries.length}`, offset, data: new Array(n).fill(null) };
          bgEntries.push(entry);
          bgByNode.set(callNode, entry);
        }
        const targetBar = bar + offset;
        if (colCss && targetBar >= 0 && targetBar < n) {
          entry.data[targetBar] = { time: col.time[targetBar], color: colCss };
        }
        return null;
      }

      // Signals & Markers: signal() / plotshape() / plotchar()
      if (fn === 'signal' || fn === 'plotshape' || fn === 'plotchar') {
        const condNode = named.series || args[0];
        const cond = condNode ? isTruthy(evalExpr(condNode, bar, localEnv)) : false;
        if (!cond) return null;

        let sideRaw = null;
        if (fn === 'signal') {
          sideRaw = named.side ? evalExpr(named.side, bar, localEnv) : (args[1] ? evalExpr(args[1], bar, localEnv) : 'buy');
        }
        const sideStr = String(sideRaw || '').toLowerCase();
        const isSell = sideStr === 'sell' || sideStr === 'short' || sideStr === 'down' || sideStr === 'bear';
        const isBuy = sideStr === 'buy' || sideStr === 'long' || sideStr === 'up' || sideStr === 'bull';

        const locRaw = named.location ? String(evalExpr(named.location, bar, localEnv)) : (isSell ? 'aboveBar' : 'belowBar');
        const shapeRaw = named.style || named.shape ? String(evalExpr(named.style || named.shape, bar, localEnv)) : (isSell ? 'arrowDown' : 'arrowUp');
        const defaultCol = isSell ? '#FF5268' : (isBuy ? '#08D7B0' : '#12D6E8');
        const colRaw = named.color ? evalExpr(named.color, bar, localEnv) : defaultCol;
        const color = TA.resolveColor(colRaw, defaultCol) || defaultCol;
        const textNode = named.text || named.label || (fn === 'signal' ? args[2] : null);
        const text = textNode ? String(evalExpr(textNode, bar, localEnv) || '') : (isSell ? 'SELL' : (isBuy ? 'BUY' : ''));

        signalEntries.push({
          time: col.time[bar],
          barIndex: bar,
          position: locRaw === 'aboveBar' ? 'aboveBar' : 'belowBar',
          shape: ['arrowUp', 'arrowDown', 'circle', 'square'].includes(shapeRaw) ? shapeRaw : (isSell ? 'arrowDown' : 'arrowUp'),
          color,
          text,
          size: 1
        });
        return null;
      }

      // Pine label.* (creates chart markers cleanly so RSI_Div_Lib labels render!)
      if (fn === 'label.new') {
        const xVal = Math.round(toNum(named.x !== undefined ? evalExpr(named.x, bar, localEnv) : (args[0] ? evalExpr(args[0], bar, localEnv) : bar)));
        const yVal = toNum(named.y !== undefined ? evalExpr(named.y, bar, localEnv) : (args[1] ? evalExpr(args[1], bar, localEnv) : col.close[bar]));
        const txt = named.text !== undefined ? evalExpr(named.text, bar, localEnv) : (args[2] ? evalExpr(args[2], bar, localEnv) : '');
        const colCss = TA.resolveColor(named.color ? evalExpr(named.color, bar, localEnv) : '#26B8FF', '#26B8FF');
        const styleVal = named.style ? String(evalExpr(named.style, bar, localEnv)) : 'arrowUp';
        const ylocVal = named.yloc ? String(evalExpr(named.yloc, bar, localEnv)) : 'price';
        const id = nextLabelId++;
        const lbl = {
          id,
          barIndex: Math.max(0, Math.min(n - 1, Number.isFinite(xVal) ? xVal : bar)),
          price: yVal,
          text: txt === null || (typeof txt === 'number' && Number.isNaN(txt)) ? '' : String(txt),
          color: colCss,
          style: styleVal,
          yloc: ylocVal,
          deleted: false
        };
        labelObjects.set(id, lbl);
        return id;
      }
      if (fn === 'label.set_text') {
        const id = evalExpr(args[0], bar, localEnv);
        const lbl = labelObjects.get(id);
        if (lbl) {
          const txt = evalExpr(args[1], bar, localEnv);
          lbl.text = (txt === null || (typeof txt === 'number' && Number.isNaN(txt))) ? '' : String(txt);
        }
        return null;
      }
      if (fn === 'label.delete') {
        const id = evalExpr(args[0], bar, localEnv);
        const lbl = labelObjects.get(id);
        if (lbl) lbl.deleted = true;
        return null;
      }

      if (fn === 'barcolor') {
        infoOnce('barcolor', callNode.line, 'barcolor() recognized (candle recoloring not applied in this release).');
        return null;
      }

      // User-defined function call
      if (userFuncs.has(fn)) {
        const u = userFuncs.get(fn);
        const subEnv = Object.create(localEnv || null);
        for (let idx = 0; idx < u.params.length; idx++) {
          const p = u.params[idx];
          const valNode = named[p.name] || args[idx] || p.defVal;
          subEnv[p.name] = valNode ? evalExpr(valNode, bar, localEnv) : NaN;
        }
        return evalExpr(u.body, bar, subEnv);
      }

      // Unknown function -> clear diagnostic with suggestion
      const suggestion = Parser.suggestName(fn);
      warnOnce(`fn:${fn}`, callNode.line, callNode.col, `Unknown function "${fn}()"`,
        suggestion ? `Did you mean "${suggestion}()"?` : 'Check function name and arguments.');
      return NaN;
    }

    function evalExpr(node, bar, localEnv) {
      if (!node) return NaN;
      switch (node.type) {
        case 'Literal':
          return node.value;

        case 'Ident': {
          if (localEnv && node.name in localEnv) return localEnv[node.name];
          if (node.name in inputs) return inputs[node.name];
          const v = getVarAt(node.name, bar);
          if (v !== undefined) return v;
          if (node.name in PINE_CONSTANTS) return PINE_CONSTANTS[node.name];
          const sug = Parser.suggestName(node.name);
          warnOnce(`id:${node.name}`, node.line, node.col, `Undefined identifier "${node.name}"`,
            sug ? `Did you mean "${sug}"?` : 'Assign this variable before referencing it.');
          return NaN;
        }

        case 'Member': {
          const p = memberPath(node);
          if (p) {
            if (p in PINE_CONSTANTS) return PINE_CONSTANTS[p];
            if (p.startsWith('color.')) return TA.resolveColor(p.slice(6), '#12D6E8');
            if (p === 'math.pi') return Math.PI;
            if (p === 'math.e') return Math.E;
            if (p === 'syminfo.ticker' || p === 'syminfo.tickerid') return context.symbol || 'SYMBOL';
            if (p === 'syminfo.mintick') return context.mintick || 0.01;
            if (p === 'timeframe.period') return context.interval || '1h';
            if (p === 'strategy.position_size') return openPos ? (openPos.dir === 'long' ? openPos.qty : -openPos.qty) : 0;
            if (p === 'strategy.equity') return currentMtmEquity(bar);
          }
          const obj = evalExpr(node.object, bar, localEnv);
          if (obj && typeof obj === 'object' && node.property in obj) {
            return obj[node.property];
          }
          return NaN;
        }

        case 'Index': {
          const offset = Math.round(toNum(evalExpr(node.index, bar, localEnv)));
          if (!Number.isFinite(offset) || offset < 0) return NaN;
          const targetBar = bar - offset;
          if (targetBar < 0 || targetBar >= n) return NaN;
          if (node.object.type === 'Ident') {
            const name = node.object.name;
            if (name in inputs) return inputs[name];
            const v = getVarAt(name, targetBar);
            return v === undefined ? NaN : v;
          }
          return evalExpr(node.object, targetBar, localEnv);
        }

        case 'Unary': {
          const v = evalExpr(node.argument, bar, localEnv);
          if (node.op === '-') return -toNum(v);
          if (node.op === '+') return +toNum(v);
          if (node.op === 'not') return !isTruthy(v);
          return v;
        }

        case 'Binary': {
          if (node.op === 'and') {
            return isTruthy(evalExpr(node.left, bar, localEnv)) && isTruthy(evalExpr(node.right, bar, localEnv));
          }
          if (node.op === 'or') {
            return isTruthy(evalExpr(node.left, bar, localEnv)) || isTruthy(evalExpr(node.right, bar, localEnv));
          }
          const l = evalExpr(node.left, bar, localEnv);
          const r = evalExpr(node.right, bar, localEnv);
          if (node.op === '+') {
            if (typeof l === 'string' || typeof r === 'string') return String(l) + String(r);
            return toNum(l) + toNum(r);
          }
          if (node.op === '-') return toNum(l) - toNum(r);
          if (node.op === '*') return toNum(l) * toNum(r);
          if (node.op === '/') {
            const rn = toNum(r);
            return rn === 0 ? NaN : toNum(l) / rn;
          }
          if (node.op === '%') return toNum(l) % toNum(r);
          if (node.op === '==') return (TA.isNa(l) && TA.isNa(r)) ? false : l === r;
          if (node.op === '!=') return (TA.isNa(l) && TA.isNa(r)) ? false : l !== r;
          if (node.op === '<') return toNum(l) < toNum(r);
          if (node.op === '<=') return toNum(l) <= toNum(r);
          if (node.op === '>') return toNum(l) > toNum(r);
          if (node.op === '>=') return toNum(l) >= toNum(r);
          return NaN;
        }

        case 'Ternary': {
          return isTruthy(evalExpr(node.test, bar, localEnv))
            ? evalExpr(node.consequent, bar, localEnv)
            : evalExpr(node.alternate, bar, localEnv);
        }

        case 'If': {
          if (isTruthy(evalExpr(node.test, bar, localEnv))) {
            return evalBlock(node.consequent, bar, localEnv);
          } else if (node.alternate) {
            return evalBlock(node.alternate, bar, localEnv);
          }
          return NaN;
        }

        case 'Switch': {
          const hasDisc = node.discriminant !== null && node.discriminant !== undefined;
          const disc = hasDisc ? evalExpr(node.discriminant, bar, localEnv) : true;
          for (const c of node.cases) {
            if (!c.test || (hasDisc ? evalExpr(c.test, bar, localEnv) === disc : isTruthy(evalExpr(c.test, bar, localEnv)))) {
              return evalBlock(c.body, bar, localEnv);
            }
          }
          return NaN;
        }

        case 'ArrayLiteral':
          return node.elements.map(el => evalExpr(el, bar, localEnv));

        case 'Call':
          return evalCall(node, bar, localEnv);

        default:
          return NaN;
      }
    }

    function evalBlock(stmts, bar, localEnv) {
      let lastVal = NaN;
      for (const s of stmts) {
        lastVal = execStmt(s, bar, localEnv);
      }
      return lastVal;
    }

    function execStmt(stmt, bar, localEnv) {
      if (!stmt) return NaN;
      if (stmt.type === 'Directive') return null;
      if (stmt.type === 'FuncDef') {
        if (bar === 0) userFuncs.set(stmt.name, stmt);
        return null;
      }
      if (stmt.type === 'If') {
        if (isTruthy(evalExpr(stmt.test, bar, localEnv))) {
          return evalBlock(stmt.consequent, bar, localEnv);
        } else if (stmt.alternate) {
          return evalBlock(stmt.alternate, bar, localEnv);
        }
        return NaN;
      }
      if (stmt.type === 'Switch') {
        return evalExpr(stmt, bar, localEnv);
      }
      if (stmt.type === 'TupleAssign') {
        if (bar === 0) {
          const t = inferProvenanceTag(stmt.init, varProv);
          if (t) for (const nm of stmt.names) varProv.set(nm, t);
        }
        const res = evalExpr(stmt.init, bar, localEnv);
        const vals = Array.isArray(res) ? res : (res && res.__tuple ? res.__tuple : []);
        for (let i = 0; i < stmt.names.length; i++) {
          setVarAt(stmt.names[i], bar, vals[i] !== undefined ? vals[i] : NaN, false);
        }
        return vals;
      }
      if (stmt.type === 'Assign') {
        if (bar === 0) {
          const t = inferProvenanceTag(stmt.init, varProv);
          if (t) varProv.set(stmt.name, t);
        }
        // Input declaration: read resolved input value
        if (stmt.init && stmt.init.type === 'Call') {
          const fn = memberPath(stmt.init.callee);
          if (fn && (fn === 'param' || fn === 'input' || fn.startsWith('input.'))) {
            const val = inputs[stmt.name];
            setVarAt(stmt.name, bar, val, false);
            return val;
          }
        }
        const isPersistDecl = stmt.varMode === 'var' || stmt.varMode === 'varip';
        if (isPersistDecl && bar > 0 && persistentVars.has(stmt.name)) {
          const cur = persistentVars.get(stmt.name);
          setVarAt(stmt.name, bar, cur, true);
          return cur;
        }
        let val = evalExpr(stmt.init, bar, localEnv);
        if (stmt.op === '+=' || stmt.op === '-=' || stmt.op === '*=' || stmt.op === '/=') {
          const prev = toNum(getVarAt(stmt.name, bar));
          const rhs = toNum(val);
          if (stmt.op === '+=') val = prev + rhs;
          else if (stmt.op === '-=') val = prev - rhs;
          else if (stmt.op === '*=') val = prev * rhs;
          else val = rhs === 0 ? NaN : prev / rhs;
        }
        const persist = isPersistDecl || persistentVars.has(stmt.name);
        setVarAt(stmt.name, bar, val, persist);
        return val;
      }
      if (stmt.type === 'ExprStmt') {
        return evalExpr(stmt.expr, bar, localEnv);
      }
      return NaN;
    }

    // Main bar loop
    for (let bar = 0; bar < n; bar++) {
      checkStopLimitExit(bar);
      for (const stmt of ast.body) {
        execStmt(stmt, bar, null);
      }
      const mtm = currentMtmEquity(bar);
      if (Number.isFinite(mtm)) {
        if (mtm > peakEquity) peakEquity = mtm;
        const dd = peakEquity > 0 ? ((peakEquity - mtm) / peakEquity) * 100 : 0;
        if (dd > maxDrawdownPct) maxDrawdownPct = dd;
        equityCurve.push({ time: col.time[bar], equity: mtm });
      }
    }

    // Convert surviving label.new() objects into chart signals
    for (const lbl of labelObjects.values()) {
      if (lbl.deleted) continue;
      const isDown = lbl.style === 'arrowDown' || String(lbl.text).toUpperCase() === 'BEAR';
      signalEntries.push({
        time: col.time[lbl.barIndex],
        barIndex: lbl.barIndex,
        position: lbl.yloc === 'abovebar' || isDown ? 'aboveBar' : 'belowBar',
        shape: isDown ? 'arrowDown' : 'arrowUp',
        color: lbl.color || (isDown ? '#FF5268' : '#08D7B0'),
        text: lbl.text || '',
        size: 1
      });
    }

    // Finalize band pairs (drop undefined gaps cleanly)
    const bands = bandEntries.map(b => ({
      id: b.id,
      kind: b.kind,
      aId: b.aId,
      bId: b.bId,
      aPrice: b.aPrice,
      bPrice: b.bPrice,
      color: b.color,
      pairs: b.pairs ? b.pairs.map((p, idx) => p || { time: col.time[idx], a: null, b: null, color: null }) : null
    }));

    const backgrounds = bgEntries.map(b => ({
      id: b.id,
      data: b.data.filter(Boolean)
    }));

    const placement = AutoPlacement.resolvePlacement({
      explicitOverlay: analysis.meta.explicitOverlay,
      plots: plotEntries,
      levels: levelEntries,
      signals: signalEntries,
      backgrounds,
      candles: candles || []
    });

    // Sort signals chronologically for Lightweight Charts v5
    signalEntries.sort((a, b) => a.time - b.time);

    let strategySummary = null;
    if (analysis.meta.isStrategy || trades.length > 0 || openPos) {
      const lastClose = n > 0 ? col.close[n - 1] : NaN;
      const finalEquity = (n > 0 && Number.isFinite(lastClose)) ? currentMtmEquity(n - 1) : equity;
      const netProfit = finalEquity - initialCapital;
      const netProfitPct = initialCapital > 0 ? (netProfit / initialCapital) * 100 : 0;
      const winningTrades = trades.filter(t => t.pnl > 0).length;
      const losingTrades = trades.filter(t => t.pnl <= 0).length;
      const totalTrades = trades.length;
      const winRatePct = totalTrades > 0 ? (winningTrades / totalTrades) * 100 : 0;
      const grossWin = trades.reduce((s, t) => s + (t.pnl > 0 ? t.pnl : 0), 0);
      const grossLoss = Math.abs(trades.reduce((s, t) => s + (t.pnl < 0 ? t.pnl : 0), 0));
      const profitFactor = grossLoss > 0 ? grossWin / grossLoss : (grossWin > 0 ? 99.99 : 0);
      strategySummary = {
        isStrategy: true,
        initialCapital,
        finalEquity,
        netProfit,
        netProfitPct,
        winRatePct,
        maxDrawdownPct,
        totalTrades,
        winningTrades,
        losingTrades,
        profitFactor,
        openPosition: openPos ? Object.assign({}, openPos) : null,
        trades,
        equityCurve
      };
    }

    return {
      success: true,
      dialect: analysis.dialect,
      version: analysis.version,
      meta: analysis.meta,
      placement,
      inputs,
      inputDefs: analysis.inputDefs,
      plots: plotEntries,
      levels: levelEntries,
      bands,
      backgrounds,
      signals: signalEntries,
      strategy: strategySummary,
      diagnostics,
      stats: {
        totalBars: n,
        execMs: Date.now() - t0
      }
    };
  }

  const Engine = {
    analyze,
    run
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Engine;
  }
  root.ClassiQaScript = root.ClassiQaScript || {};
  root.ClassiQaScript.Engine = Engine;
})(typeof window !== 'undefined' ? window : globalThis);
