/**
 * ClassiQa Script — Dual-Syntax Lexer, Dialect Detector & Recursive-Descent Parser
 * Accepts BOTH zero-boilerplate ClassiQa Script AND raw TradingView Pine Script v4/v5.
 * Emits AST + structured line/column diagnostics with friendly fix hints.
 */
(function (root) {
  'use strict';

  const KEYWORDS = new Set([
    'var', 'varip', 'if', 'else', 'switch', 'for', 'to', 'by', 'while',
    'and', 'or', 'not', 'true', 'false', 'na', 'return',
    'name', 'pane'
  ]);

  const TYPE_KEYWORDS = new Set(['int', 'float', 'bool', 'string', 'color', 'series']);

  const KNOWN_BUILTINS = [
    'open', 'high', 'low', 'close', 'volume', 'hl2', 'hlc3', 'ohlc4', 'time', 'bar_index',
    'ema', 'sma', 'rma', 'wma', 'rsi', 'macd', 'bb', 'atr', 'stoch', 'supertrend', 'vwap',
    'stdev', 'highest', 'lowest', 'highestbars', 'lowestbars', 'pivothigh', 'pivotlow',
    'crossover', 'crossunder', 'change', 'roc', 'mom', 'rising', 'falling', 'obv', 'cci', 'mfi',
    'draw', 'plot', 'level', 'hline', 'band', 'fill', 'bg', 'bgcolor', 'signal', 'plotshape', 'plotchar',
    'param', 'input', 'indicator', 'study', 'strategy', 'alertcondition', 'nz', 'na', 'iff', 'barcolor',
    'ta', 'math', 'color', 'label', 'line', 'box', 'plot', 'hline', 'shape', 'location', 'size', 'yloc', 'xloc'
  ];

  function levenshtein(a, b) {
    const m = a.length, n = b.length;
    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        dp[i][j] = Math.min(
          dp[i - 1][j] + 1,
          dp[i][j - 1] + 1,
          dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
        );
      }
    }
    return dp[m][n];
  }

  function suggestName(name) {
    let best = null;
    let bestD = 3;
    const low = name.toLowerCase();
    for (const k of KNOWN_BUILTINS) {
      const d = levenshtein(low, k);
      if (d < bestD) { bestD = d; best = k; }
    }
    return best;
  }

  function detectDialect(source) {
    const src = String(source || '');
    const versionMatch = src.match(/\/\/\s*@version\s*=\s*(\d+)/i);
    if (versionMatch) {
      return { dialect: 'pine', version: parseInt(versionMatch[1], 10) || 5 };
    }
    if (/\b(?:indicator|study|strategy)\s*\(/.test(src) ||
        /\b(?:ta|input|color|math|label|barmerge|syminfo|strategy)\s*\./.test(src) ||
        /\b(?:plot|hline|fill|bgcolor|plotshape|plotchar)\s*\(/.test(src) ||
        /:=/.test(src)) {
      const isV4 = /\bstudy\s*\(/.test(src) || /\b(?:ema|sma|rsi|macd|crossover|crossunder)\s*\(/.test(src) && !/\bta\./.test(src) && /\btransp\s*=/.test(src);
      return { dialect: 'pine', version: isV4 ? 4 : 5 };
    }
    return { dialect: 'classiqa', version: 1 };
  }

  /**
   * Tokenize source with indentation awareness (INDENT / DEDENT / NEWLINE)
   * matching Python/Pine block scoping while ignoring newlines inside (), [].
   */
  function tokenize(source, diagnostics) {
    const tokens = [];
    const lines = String(source || '').replace(/\r\n?/g, '\n').split('\n');
    const indentStack = [0];
    let bracketDepth = 0;
    let inBlockComment = false;

    for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
      const lineNum = lineIdx + 1;
      const rawLine = lines[lineIdx];
      let i = 0;
      const len = rawLine.length;

      // Handle leading block comment continuation
      if (inBlockComment) {
        const endIdx = rawLine.indexOf('*/');
        if (endIdx < 0) continue;
        i = endIdx + 2;
        inBlockComment = false;
      }

      // Measure indentation when not inside brackets
      let indent = 0;
      if (bracketDepth === 0) {
        while (i < len && (rawLine[i] === ' ' || rawLine[i] === '\t')) {
          indent += rawLine[i] === '\t' ? 4 : 1;
          i++;
        }
      } else {
        while (i < len && (rawLine[i] === ' ' || rawLine[i] === '\t')) i++;
      }

      // Skip blank or comment-only lines
      if (i >= len) continue;
      if (rawLine[i] === '/' && rawLine[i + 1] === '/') continue;
      if (rawLine[i] === '/' && rawLine[i + 1] === '*') {
        const closePos = rawLine.indexOf('*/', i + 2);
        if (closePos < 0) { inBlockComment = true; continue; }
        i = closePos + 2;
        while (i < len && (rawLine[i] === ' ' || rawLine[i] === '\t')) i++;
        if (i >= len || (rawLine[i] === '/' && rawLine[i + 1] === '/')) continue;
      }

      // Emit INDENT / DEDENT if at top-level bracket depth
      if (bracketDepth === 0) {
        const prevIndent = indentStack[indentStack.length - 1];
        if (indent > prevIndent) {
          indentStack.push(indent);
          tokens.push({ type: 'INDENT', value: indent, line: lineNum, col: 1 });
        } else if (indent < prevIndent) {
          while (indentStack.length > 1 && indentStack[indentStack.length - 1] > indent) {
            indentStack.pop();
            tokens.push({ type: 'DEDENT', value: indent, line: lineNum, col: 1 });
          }
        }
      }

      while (i < len) {
        const ch = rawLine[i];
        if (ch === ' ' || ch === '\t') { i++; continue; }
        if (ch === '/' && rawLine[i + 1] === '/') break;
        if (ch === '/' && rawLine[i + 1] === '*') {
          const closePos = rawLine.indexOf('*/', i + 2);
          if (closePos < 0) { inBlockComment = true; break; }
          i = closePos + 2;
          continue;
        }
        // Line continuation backslash
        if (ch === '\\' && rawLine.slice(i + 1).trim() === '') break;

        const col = i + 1;

        // Strings
        if (ch === '"' || ch === "'") {
          const quote = ch;
          i++;
          let str = '';
          let closed = false;
          while (i < len) {
            const c = rawLine[i];
            if (c === '\\' && i + 1 < len) {
              const nx = rawLine[i + 1];
              str += nx === 'n' ? '\n' : (nx === 't' ? '\t' : nx);
              i += 2;
            } else if (c === quote) {
              closed = true;
              i++;
              break;
            } else {
              str += c;
              i++;
            }
          }
          if (!closed) {
            diagnostics.push({
              severity: 'error',
              line: lineNum,
              column: col,
              message: `Unterminated string literal starting with ${quote}`,
              hint: `Add a closing ${quote} at the end of the text.`
            });
          }
          tokens.push({ type: 'STRING', value: str, line: lineNum, col });
          continue;
        }

        // Hex color literal (#RRGGBB or #RRGGBBAA or #RGB)
        if (ch === '#') {
          const hexM = rawLine.slice(i).match(/^#([0-9a-fA-F]{3,8})/);
          if (hexM) {
            tokens.push({ type: 'STRING', value: hexM[0], line: lineNum, col });
            i += hexM[0].length;
            continue;
          }
        }

        // Numbers (including .5 or 1.25e-3)
        if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(rawLine[i + 1] || ''))) {
          const numM = rawLine.slice(i).match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/);
          if (numM) {
            tokens.push({ type: 'NUMBER', value: parseFloat(numM[0]), line: lineNum, col });
            i += numM[0].length;
            continue;
          }
        }

        // Multi-char operators
        const two = rawLine.slice(i, i + 2);
        if ([':=', '+=', '-=', '*=', '/=', '==', '!=', '<=', '>=', '=>', '&&', '||'].includes(two)) {
          tokens.push({ type: 'OP', value: two, line: lineNum, col });
          i += 2;
          continue;
        }

        // Single-char operators & punctuation
        if ('+-*/%<>=?:!.,()[]'.includes(ch)) {
          if (ch === '(' || ch === '[') bracketDepth++;
          else if ((ch === ')' || ch === ']') && bracketDepth > 0) bracketDepth--;
          const type = '()[].,:?'.includes(ch) ? ch : 'OP';
          tokens.push({ type, value: ch, line: lineNum, col });
          i++;
          continue;
        }

        // Identifiers & Keywords
        if (/[a-zA-Z_]/.test(ch)) {
          const idM = rawLine.slice(i).match(/^[a-zA-Z_][a-zA-Z0-9_]*/);
          const word = idM[0];
          const type = KEYWORDS.has(word) ? 'KW' : 'IDENT';
          tokens.push({ type, value: word, line: lineNum, col });
          i += word.length;
          continue;
        }

        // Unexpected character
        diagnostics.push({
          severity: 'error',
          line: lineNum,
          column: col,
          message: `Unexpected character "${ch}"`,
          hint: 'Remove this character or wrap text inside quotes.'
        });
        i++;
      }

      if (bracketDepth === 0) {
        const last = tokens[tokens.length - 1];
        if (last && last.type !== 'NEWLINE' && last.type !== 'INDENT' && last.type !== 'DEDENT') {
          tokens.push({ type: 'NEWLINE', value: '\n', line: lineNum, col: len + 1 });
        }
      }
    }

    while (indentStack.length > 1) {
      indentStack.pop();
      tokens.push({ type: 'DEDENT', value: 0, line: lines.length, col: 1 });
    }
    tokens.push({ type: 'EOF', value: null, line: lines.length, col: 1 });
    return tokens;
  }

  class Parser {
    constructor(tokens, diagnostics) {
      this.tokens = tokens;
      this.diagnostics = diagnostics;
      this.pos = 0;
    }

    peek(offset = 0) {
      const idx = this.pos + offset;
      return idx < this.tokens.length ? this.tokens[idx] : this.tokens[this.tokens.length - 1];
    }

    advance() {
      const t = this.peek();
      if (this.pos < this.tokens.length - 1) this.pos++;
      return t;
    }

    match(type, value) {
      const t = this.peek();
      if (t.type !== type) return false;
      if (value !== undefined && t.value !== value) return false;
      this.advance();
      return t;
    }

    skipNewlines() {
      while (this.peek().type === 'NEWLINE') this.advance();
    }

    err(tok, message, hint) {
      this.diagnostics.push({
        severity: 'error',
        line: tok ? tok.line : 1,
        column: tok ? tok.col : 1,
        message,
        hint: hint || ''
      });
    }

    syncToNextLine() {
      while (this.peek().type !== 'NEWLINE' && this.peek().type !== 'DEDENT' && this.peek().type !== 'EOF') {
        this.advance();
      }
      if (this.peek().type === 'NEWLINE') this.advance();
    }

    parseProgram() {
      const body = [];
      this.skipNewlines();
      while (this.peek().type !== 'EOF') {
        if (this.peek().type === 'DEDENT') { this.advance(); continue; }
        if (this.peek().type === 'INDENT') { this.advance(); continue; }
        const stmt = this.parseStatement();
        if (stmt) body.push(stmt);
        this.skipNewlines();
      }
      return { type: 'Program', body };
    }

    parseBlock() {
      this.skipNewlines();
      if (!this.match('INDENT')) {
        // Single-line block fallback
        const s = this.parseStatement();
        return s ? [s] : [];
      }
      const stmts = [];
      this.skipNewlines();
      while (this.peek().type !== 'DEDENT' && this.peek().type !== 'EOF') {
        const s = this.parseStatement();
        if (s) stmts.push(s);
        this.skipNewlines();
      }
      this.match('DEDENT');
      return stmts;
    }

    parseStatement() {
      const t = this.peek();

      // ClassiQa directive: name "My Title"
      if (t.type === 'KW' && t.value === 'name' && this.peek(1).type === 'STRING') {
        this.advance();
        const str = this.advance();
        return { type: 'Directive', kind: 'name', value: str.value, line: t.line, col: t.col };
      }

      // ClassiQa directive: pane "overlay" | "sub" | "auto"
      if (t.type === 'KW' && t.value === 'pane' && (this.peek(1).type === 'STRING' || this.peek(1).type === 'IDENT')) {
        this.advance();
        const val = this.advance();
        return { type: 'Directive', kind: 'pane', value: String(val.value), line: t.line, col: t.col };
      }

      // If statement
      if (t.type === 'KW' && t.value === 'if') {
        return this.parseIf(false);
      }

      // Switch statement (basic support)
      if (t.type === 'KW' && t.value === 'switch') {
        return this.parseSwitch();
      }

      // Tuple destructuring: [a, b, c] = expr
      if (t.type === '[') {
        const save = this.pos;
        const names = this.tryParseTupleTargets();
        if (names && (this.peek().type === 'OP' && (this.peek().value === '=' || this.peek().value === ':='))) {
          const op = this.advance().value;
          const init = this.parseExpr();
          return { type: 'TupleAssign', names, op, init, line: t.line, col: t.col };
        }
        this.pos = save;
      }

      // var / varip / typed declarations: var float x = 0.0
      if ((t.type === 'KW' && (t.value === 'var' || t.value === 'varip')) ||
          (t.type === 'IDENT' && TYPE_KEYWORDS.has(t.value) && this.peek(1).type === 'IDENT')) {
        const isVar = (t.type === 'KW');
        if (isVar) this.advance();
        let varType = null;
        if (this.peek().type === 'IDENT' && TYPE_KEYWORDS.has(this.peek().value) && this.peek(1).type === 'IDENT') {
          varType = this.advance().value;
        }
        const idTok = this.peek();
        if (idTok.type !== 'IDENT') {
          this.err(idTok, 'Expected variable name in declaration.', 'Example: var count = 0');
          this.syncToNextLine();
          return null;
        }
        this.advance();
        if (!(this.peek().type === 'OP' && this.peek().value === '=')) {
          this.err(this.peek(), `Expected "=" after "${idTok.value}"`, `Example: ${idTok.value} = 0`);
          this.syncToNextLine();
          return null;
        }
        this.advance();
        const init = this.parseExpr();
        return { type: 'Assign', name: idTok.value, varMode: isVar ? t.value : 'let', varType, op: '=', init, line: t.line, col: t.col };
      }

      // Inline user-defined function: f(a, b) => expr
      if (t.type === 'IDENT' && this.peek(1).type === '(') {
        const save = this.pos;
        const fn = this.tryParseUdf();
        if (fn) return fn;
        this.pos = save;
      }

      // Assignment / reassignment: name (= | := | += | -= | *= | /=) expr
      if (t.type === 'IDENT' && this.peek(1).type === 'OP' &&
          ['=', ':=', '+=', '-=', '*=', '/='].includes(this.peek(1).value)) {
        const idTok = this.advance();
        const op = this.advance().value;
        const init = this.parseExpr();
        return { type: 'Assign', name: idTok.value, varMode: op === '=' ? 'let' : 'reassign', op, init, line: t.line, col: t.col };
      }

      // Expression statement
      const expr = this.parseExpr();
      if (!expr) {
        this.syncToNextLine();
        return null;
      }
      return { type: 'ExprStmt', expr, line: t.line, col: t.col };
    }

    tryParseTupleTargets() {
      if (!this.match('[')) return null;
      const names = [];
      while (this.peek().type !== ']' && this.peek().type !== 'EOF') {
        const id = this.peek();
        if (id.type !== 'IDENT') return null;
        this.advance();
        names.push(id.value);
        if (!this.match(',')) break;
      }
      if (!this.match(']')) return null;
      return names.length ? names : null;
    }

    tryParseUdf() {
      const nameTok = this.advance();
      if (!this.match('(')) return null;
      const params = [];
      while (this.peek().type !== ')' && this.peek().type !== 'EOF') {
        if (this.peek().type === 'IDENT' && TYPE_KEYWORDS.has(this.peek().value) && this.peek(1).type === 'IDENT') {
          this.advance(); // skip optional param type
        }
        const p = this.peek();
        if (p.type !== 'IDENT') return null;
        this.advance();
        let defVal = null;
        if (this.match('OP', '=')) {
          defVal = this.parseExpr();
        }
        params.push({ name: p.value, defVal });
        if (!this.match(',')) break;
      }
      if (!this.match(')')) return null;
      if (!this.match('OP', '=>')) return null;
      const body = this.parseExpr();
      return { type: 'FuncDef', name: nameTok.value, params, body, line: nameTok.line, col: nameTok.col };
    }

    parseIf(asExpr) {
      const tok = this.advance(); // 'if'
      const test = this.parseExpr();
      const consequent = this.parseBlock();
      let alternate = null;
      this.skipNewlines();
      if (this.peek().type === 'KW' && this.peek().value === 'else') {
        this.advance();
        if (this.peek().type === 'KW' && this.peek().value === 'if') {
          alternate = [this.parseIf(asExpr)];
        } else {
          alternate = this.parseBlock();
        }
      }
      return { type: 'If', test, consequent, alternate, asExpr, line: tok.line, col: tok.col };
    }

    parseSwitch() {
      const tok = this.advance(); // 'switch'
      let discriminant = null;
      if (this.peek().type !== 'NEWLINE' && this.peek().type !== 'INDENT') {
        discriminant = this.parseExpr();
      }
      this.skipNewlines();
      const cases = [];
      if (this.match('INDENT')) {
        this.skipNewlines();
        while (this.peek().type !== 'DEDENT' && this.peek().type !== 'EOF') {
          let test = null;
          if (this.peek().type === 'OP' && this.peek().value === '=>') {
            this.advance();
          } else {
            test = this.parseExpr();
            this.match('OP', '=>');
          }
          const body = this.peek().type === 'NEWLINE' ? this.parseBlock() : [this.parseStatement()];
          cases.push({ test, body });
          this.skipNewlines();
        }
        this.match('DEDENT');
      }
      return { type: 'Switch', discriminant, cases, line: tok.line, col: tok.col };
    }

    parseExpr() {
      return this.parseTernary();
    }

    parseTernary() {
      const cond = this.parseOr();
      if (!cond) return null;
      if (this.match('?')) {
        const cons = this.parseTernary();
        if (!this.match(':')) {
          this.err(this.peek(), 'Expected ":" in ternary expression (cond ? a : b).', 'Add ":" followed by the fallback value.');
          return cons;
        }
        const alt = this.parseTernary();
        return { type: 'Ternary', test: cond, consequent: cons, alternate: alt, line: cond.line, col: cond.col };
      }
      return cond;
    }

    parseOr() {
      let left = this.parseAnd();
      while ((this.peek().type === 'KW' && this.peek().value === 'or') ||
             (this.peek().type === 'OP' && this.peek().value === '||')) {
        const op = this.advance();
        const right = this.parseAnd();
        left = { type: 'Binary', op: 'or', left, right, line: op.line, col: op.col };
      }
      return left;
    }

    parseAnd() {
      let left = this.parseEquality();
      while ((this.peek().type === 'KW' && this.peek().value === 'and') ||
             (this.peek().type === 'OP' && this.peek().value === '&&')) {
        const op = this.advance();
        const right = this.parseEquality();
        left = { type: 'Binary', op: 'and', left, right, line: op.line, col: op.col };
      }
      return left;
    }

    parseEquality() {
      let left = this.parseCompare();
      while (this.peek().type === 'OP' && (this.peek().value === '==' || this.peek().value === '!=')) {
        const op = this.advance();
        const right = this.parseCompare();
        left = { type: 'Binary', op: op.value, left, right, line: op.line, col: op.col };
      }
      return left;
    }

    parseCompare() {
      let left = this.parseAdd();
      while (this.peek().type === 'OP' && ['<', '<=', '>', '>='].includes(this.peek().value)) {
        const op = this.advance();
        const right = this.parseAdd();
        left = { type: 'Binary', op: op.value, left, right, line: op.line, col: op.col };
      }
      return left;
    }

    parseAdd() {
      let left = this.parseMul();
      while (this.peek().type === 'OP' && (this.peek().value === '+' || this.peek().value === '-')) {
        const op = this.advance();
        const right = this.parseMul();
        left = { type: 'Binary', op: op.value, left, right, line: op.line, col: op.col };
      }
      return left;
    }

    parseMul() {
      let left = this.parseUnary();
      while (this.peek().type === 'OP' && ['*', '/', '%'].includes(this.peek().value)) {
        const op = this.advance();
        const right = this.parseUnary();
        left = { type: 'Binary', op: op.value, left, right, line: op.line, col: op.col };
      }
      return left;
    }

    parseUnary() {
      const t = this.peek();
      if ((t.type === 'OP' && (t.value === '-' || t.value === '+' || t.value === '!')) ||
          (t.type === 'KW' && t.value === 'not')) {
        this.advance();
        const arg = this.parseUnary();
        return { type: 'Unary', op: t.value === '!' ? 'not' : t.value, argument: arg, line: t.line, col: t.col };
      }
      return this.parsePostfix();
    }

    parsePostfix() {
      let expr = this.parsePrimary();
      if (!expr) return null;
      while (true) {
        if (this.match('.')) {
          const prop = this.peek();
          if (prop.type !== 'IDENT' && prop.type !== 'KW') {
            this.err(prop, 'Expected property name after ".".', 'Example: ta.ema or color.cyan');
            break;
          }
          this.advance();
          expr = { type: 'Member', object: expr, property: prop.value, line: prop.line, col: prop.col };
        } else if (this.match('(')) {
          expr = this.parseCallArgs(expr);
        } else if (this.match('[')) {
          const index = this.parseExpr();
          if (!this.match(']')) {
            this.err(this.peek(), 'Expected closing "]".', 'Add "]" after lookback offset, e.g. close[1].');
          }
          expr = { type: 'Index', object: expr, index, line: expr.line, col: expr.col };
        } else {
          break;
        }
      }
      return expr;
    }

    parseCallArgs(callee) {
      const args = [];
      const named = {};
      while (this.peek().type !== ')' && this.peek().type !== 'EOF') {
        // Support BOTH Pine `key=val` AND ClassiQa `key: val`
        const p0 = this.peek();
        const p1 = this.peek(1);
        if ((p0.type === 'IDENT' || p0.type === 'KW') &&
            ((p1.type === 'OP' && p1.value === '=') || p1.type === ':')) {
          const key = this.advance().value;
          this.advance(); // '=' or ':'
          const val = this.parseExpr();
          named[key] = val;
        } else {
          const val = this.parseExpr();
          if (val) args.push(val);
        }
        if (!this.match(',')) break;
      }
      if (!this.match(')')) {
        this.err(this.peek(), 'Expected closing ")" in function call.', 'Check for a missing comma or closing parenthesis.');
      }
      return { type: 'Call', callee, args, named, line: callee.line, col: callee.col };
    }

    parsePrimary() {
      const t = this.peek();
      if (t.type === 'NUMBER') { this.advance(); return { type: 'Literal', kind: 'number', value: t.value, line: t.line, col: t.col }; }
      if (t.type === 'STRING') { this.advance(); return { type: 'Literal', kind: 'string', value: t.value, line: t.line, col: t.col }; }
      if (t.type === 'KW' && t.value === 'true') { this.advance(); return { type: 'Literal', kind: 'bool', value: true, line: t.line, col: t.col }; }
      if (t.type === 'KW' && t.value === 'false') { this.advance(); return { type: 'Literal', kind: 'bool', value: false, line: t.line, col: t.col }; }
      if (t.type === 'KW' && t.value === 'na') { this.advance(); return { type: 'Literal', kind: 'na', value: NaN, line: t.line, col: t.col }; }
      if (t.type === 'KW' && t.value === 'if') {
        return this.parseIf(true);
      }
      if (t.type === 'KW' && t.value === 'switch') {
        return this.parseSwitch();
      }
      if (t.type === '[') {
        this.advance();
        const elements = [];
        while (this.peek().type !== ']' && this.peek().type !== 'EOF') {
          elements.push(this.parseExpr());
          if (!this.match(',')) break;
        }
        this.match(']');
        return { type: 'ArrayLiteral', elements, line: t.line, col: t.col };
      }
      if (t.type === '(') {
        this.advance();
        const inner = this.parseExpr();
        if (!this.match(')')) {
          this.err(this.peek(), 'Expected closing ")".', 'Match every "(" with a ")".');
        }
        return inner;
      }
      // Type cast syntax: float(na), int(x), bool(na), color(c), string(x)
      if (t.type === 'IDENT' || (t.type === 'KW' && (t.value === 'name' || t.value === 'pane'))) {
        this.advance();
        return { type: 'Ident', name: t.value, line: t.line, col: t.col };
      }

      this.err(t, `Unexpected token "${t.value ?? t.type}"`, 'Check syntax near this expression.');
      return null;
    }
  }

  function parse(source) {
    const diagnostics = [];
    const { dialect, version } = detectDialect(source);
    const tokens = tokenize(source, diagnostics);
    const parser = new Parser(tokens, diagnostics);
    const ast = parser.parseProgram();
    return {
      success: diagnostics.every(d => d.severity !== 'error'),
      dialect,
      version,
      ast,
      diagnostics
    };
  }

  const ParserAPI = {
    parse,
    detectDialect,
    suggestName
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = ParserAPI;
  }
  root.ClassiQaScript = root.ClassiQaScript || {};
  root.ClassiQaScript.Parser = ParserAPI;
})(typeof window !== 'undefined' ? window : globalThis);
