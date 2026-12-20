/**
 * ClassiQa Script — Starter Templates & Script Library Storage
 * Includes the 4 migrated test indicators (exact preserved source) plus
 * 4 zero-boilerplate ClassiQa Script starter templates.
 */
(function (root) {
  'use strict';

  const TEMPLATES = [
    // =========================================================
    // MIGRATED INDICATORS (preserved verbatim from legacy engine)
    // =========================================================
    {
      id: 'ramy85-ema-5',
      name: 'Ramy85 EMA 10 / 20 / 50 / 100 / 200',
      category: 'migrated',
      badge: 'Migrated · Pine v5',
      description: '5-EMA multi-horizon trend ribbon with per-line toggles and unified line width.',
      code: `//@version=5
indicator("Ramy85 EMA 10 / 20 / 50 / 100 / 200", overlay=true)

// ===== On / Off =====
showEMA10  = input.bool(true,  "EMA 10")
showEMA20  = input.bool(true,  "EMA 20")
showEMA50  = input.bool(true,  "EMA 50")
showEMA100 = input.bool(true,  "EMA 100")
showEMA200 = input.bool(true,  "EMA 200")

// ===== One Line Width Control =====
emaWidth = input.int(3, "EMA Line Width", minval=1, maxval=4)

// ===== EMAs =====
ema10  = ta.ema(close, 10)
ema20  = ta.ema(close, 20)
ema50  = ta.ema(close, 50)
ema100 = ta.ema(close, 100)
ema200 = ta.ema(close, 200)

// ===== Plots =====
plot(showEMA10  ? ema10  : na, color=color.red,    linewidth=emaWidth)
plot(showEMA20  ? ema20  : na, color=color.green,  linewidth=emaWidth)
plot(showEMA50  ? ema50  : na, color=color.blue,   linewidth=emaWidth)
plot(showEMA100 ? ema100 : na, color=color.purple, linewidth=emaWidth)
plot(showEMA200 ? ema200 : na, color=color.orange, linewidth=emaWidth)`
    },
    {
      id: 'dual-ema-ribbon',
      name: 'Dual EMA Trend Ribbon',
      category: 'migrated',
      badge: 'Migrated · Pine v5',
      description: 'Fast/Slow EMA trend ribbon with configurable lengths.',
      code: `//@version=5
indicator("Dual EMA Trend Ribbon", shorttitle="Dual EMA", overlay=true)

fastLen = input.int(9, title="Fast EMA Length", minval=1)
slowLen = input.int(21, title="Slow EMA Length", minval=1)

fastEMA = ta.ema(close, fastLen)
slowEMA = ta.ema(close, slowLen)

bullishCross = ta.crossover(fastEMA, slowEMA)
bearishCross = ta.crossunder(fastEMA, slowEMA)

plot(fastEMA, title="Fast EMA", color=color.cyan, linewidth=2)
plot(slowEMA, title="Slow EMA", color=color.orange, linewidth=2)`
    },
    {
      id: 'classica-strategy',
      name: 'classica_strategy.pine',
      category: 'migrated',
      badge: 'Pine v5 · Strategy',
      description: 'Dual EMA crossover trend strategy with live backtest metrics.',
      code: `//@version=5
strategy("ClassiQa EMA Trend Strategy", overlay=true, initial_capital=10000)

// Inputs & Moving Averages
fast_ema = ta.ema(close, 9)
slow_ema = ta.ema(close, 21)

buy_signal = ta.crossover(fast_ema, slow_ema)
sell_signal = ta.crossunder(fast_ema, slow_ema)

// Plotting on ClassiQa Chart
plot(fast_ema, color=#FFD33D, linewidth=2, title="Fast EMA")
plot(slow_ema, color=#00E5FF, linewidth=2, title="Slow EMA")

if (buy_signal)
    strategy.entry("Buy Long", strategy.long)

if (sell_signal)
    strategy.close("Buy Long")`
    },
    {
      id: 'rsi-momentum-filter',
      name: 'RSI & Momentum Filter',
      category: 'migrated',
      badge: 'Migrated · Pine v5',
      description: 'Wilder RSI oscillator with signal smoothing, overbought/oversold levels, and momentum bias.',
      code: `//@version=5
indicator("RSI & Momentum Filter", shorttitle="RSI-Mom", overlay=false)

rsiPeriod = input.int(14, title="RSI Period", minval=2)
overbought = input.int(70, title="Overbought Level")
oversold = input.int(30, title="Oversold Level")
smoothLength = input.int(9, title="Signal Smoothing")

rsiVal = ta.rsi(close, rsiPeriod)
signalLine = ta.sma(rsiVal, smoothLength)

regimeScore = 0.0
if rsiVal > overbought
    regimeScore := 1.0
else
    if rsiVal < oversold
        regimeScore := -1.0
    else
        regimeScore := 0.0

isRising = rsiVal > rsiVal[1] ? 1.0 : -1.0
momentumBias = regimeScore + isRising

highestRSI = ta.highest(rsiVal, 20)
lowestRSI = ta.lowest(rsiVal, 20)

hline(70, title="Overbought", color=color.red, linestyle="dashed")
hline(30, title="Oversold", color=color.green, linestyle="dashed")
hline(50, title="Midline", color=color.gray, linestyle="dashed")

plot(rsiVal, title="RSI", color=color.purple, linewidth=2)
plot(signalLine, title="Signal", color=color.yellow, linewidth=1)
plot(momentumBias, title="Momentum Bias", color=color.cyan, linewidth=1)`
    },
    {
      id: 'rsi-div-lib',
      name: 'RSI Div - Lib (Divergences)',
      category: 'migrated',
      badge: 'Migrated · Pine v5',
      description: 'Classic RSI divergence detector with overbought/oversold zones, pivots, and BULL/BEAR labels.',
      code: `// This Pine Script™ code is subject to the terms of the Mozilla Public License 2.0 at https://mozilla.org/MPL/2.0/
// © kiwihuntinghr.
//@version=5
// RSI Divergences v3.3
// Free for private use
indicator(title='Relative Strength Index - Divergences - Libertus', shorttitle='RSI Div - Lib')
len = input.int(14, minval=1, title='RSI Length')
ob = input.int(defval=70, title='Overbought', minval=0, maxval=100)
os = input.int(defval=30, title='Oversold', minval=0, maxval=100)
omid = input.int(defval=50, title='Midline value', minval=0, maxval=100)
omidh = input(defval=false, title='Hide midline')

// RSI code
rsi = ta.rsi(close, len)
band1 = hline(ob)
band0 = hline(os)
band3 = hline(omid, color=color.new(color.black, omidh ? 100 : 80))
plot(rsi, color=rsi > ob or rsi < os ? color.new(color.red, 0) : color.new(color.black, 0))
fill(band3, band1, color=color.new(color.lime, 96))
fill(band0, band3, color=color.new(color.red, 96))

// DIVS code
piv = input(false, 'Hide pivots?')
shrt = input(false, 'Shorter labels?')
hidel = input(false, 'Hide labels and color background')
xbars = input.int(defval=90, title='Div lookback period (bars)?', minval=1)
hb = math.abs(ta.highestbars(rsi, xbars))  // Finds bar with highest value in last X bars
lb = math.abs(ta.lowestbars(rsi, xbars))  // Finds bar with lowest value in last X bars

// Defining variable values, mandatory in Pine 3
max = float(na)
max_rsi = float(na)
min = float(na)
min_rsi = float(na)
pivoth = bool(na)
pivotl = bool(na)
divbear = bool(na)
divbull = bool(na)

// If bar with lowest / highest is current bar, use it's value
max := hb == 0 ? close : na(max[1]) ? close : max[1]
max_rsi := hb == 0 ? rsi : na(max_rsi[1]) ? rsi : max_rsi[1]
min := lb == 0 ? close : na(min[1]) ? close : min[1]
min_rsi := lb == 0 ? rsi : na(min_rsi[1]) ? rsi : min_rsi[1]

// Compare high of current bar being examined with previous bar's high
// If curr bar high is higher than the max bar high in the lookback window range
if close > max  // we have a new high
    max := close  // change variable "max" to use current bar's high value
    max
if rsi > max_rsi  // we have a new high
    max_rsi := rsi  // change variable "max_rsi" to use current bar's RSI value
    max_rsi
if close < min  // we have a new low
    min := close  // change variable "min" to use current bar's low value
    min
if rsi < min_rsi  // we have a new low
    min_rsi := rsi  // change variable "min_rsi" to use current bar's RSI value
    min_rsi

// Finds pivot point with at least 2 right candles with lower value
pivoth := max_rsi == max_rsi[2] and max_rsi[2] != max_rsi[3] ? true : na
pivotl := min_rsi == min_rsi[2] and min_rsi[2] != min_rsi[3] ? true : na

// Detects divergences between price and indicator with 1 candle delay so it filters out repeating divergences
if max[1] > max[2] and rsi[1] < max_rsi and rsi <= rsi[1]
    divbear := true
    divbear
if min[1] < min[2] and rsi[1] > min_rsi and rsi >= rsi[1]
    divbull := true
    divbull

// Alerts
alertcondition(divbear, title='Bear div', message='Bear div')
alertcondition(divbull, title='Bull div', message='Bull div')
alertcondition(pivoth, title='Pivot high', message='Pivot high')
alertcondition(pivotl, title='Pivot low', message='Pivot low')

// Plots divergences and pivots with offest
l = divbear ? label.new(bar_index - 1, rsi[1] + 1, 'BEAR', color=color.red, textcolor=color.white, style=label.style_label_down, yloc=yloc.price, size=size.small) : divbull ? label.new(bar_index - 1, rsi[1] - 1, 'BULL', color=color.green, textcolor=color.white, style=label.style_label_up, yloc=yloc.price, size=size.small) : pivoth ? label.new(bar_index - 2, max_rsi + 1, 'PIVOT', color=color.blue, textcolor=color.white, style=label.style_label_down, yloc=yloc.price, size=size.small) : pivotl ? label.new(bar_index - 2, min_rsi - 1, 'PIVOT', color=color.blue, textcolor=color.white, style=label.style_label_up, yloc=yloc.price, size=size.small) : na

// Shorter labels
if shrt
    label.set_text(l, na)
// Hides pivots or labels
if piv and (pivoth or pivotl) or hidel
    label.delete(l)
// Colors indicator background
bgcolor(hidel ? divbear ? color.new(color.red, 50) : divbull ? color.new(color.green, 50) : na : na, offset=-1, transp=90)
bgcolor(hidel ? piv ? na : pivoth or pivotl ? color.new(color.blue, 50) : na : na, offset=-2, transp=90)`
    },

    // =========================================================
    // CLASSIQA SCRIPT STARTERS (Zero-boilerplate native syntax)
    // =========================================================
    {
      id: 'cq-ema-signals',
      name: 'EMA Ribbon & Crossover Signals',
      category: 'native',
      badge: 'ClassiQa Script',
      description: 'Zero-boilerplate dual EMA with shaded cloud and automatic BUY/SELL signals.',
      code: `// ClassiQa Script — Zero boilerplate, auto-placed on price chart
name "EMA Ribbon & Signals"

fastLen = param("Fast EMA", 9, min: 2, max: 100)
slowLen = param("Slow EMA", 21, min: 5, max: 200)

fast = ema(fastLen)
slow = ema(slowLen)

p1 = draw(fast, label: "Fast EMA", color: "cyan", width: 2)
p2 = draw(slow, label: "Slow EMA", color: "amber", width: 2)

band(p1, p2, color: fast > slow ? "teal" : "red", opacity: 0.14)

signal(crossover(fast, slow), "buy", label: "BUY", color: "teal")
signal(crossunder(fast, slow), "sell", label: "SELL", color: "red")`
    },
    {
      id: 'cq-rsi-zones',
      name: 'RSI Zones & Extremes',
      category: 'native',
      badge: 'ClassiQa Script',
      description: 'Auto-detected sub-pane RSI with shaded 30-70 band and extreme background highlights.',
      code: `// ClassiQa Script — Auto-opens a dedicated sub-pane below the chart
name "RSI Zones & Extremes"

len = param("RSI Length", 14, min: 2, max: 50)
ob  = param("Overbought", 70, min: 50, max: 95)
os  = param("Oversold", 30, min: 5, max: 50)

r = rsi(len)

hi = level(ob, label: "Overbought", color: "red", style: "dashed")
lo = level(os, label: "Oversold", color: "teal", style: "dashed")
level(50, label: "Mid", color: "gray", style: "dotted")

band(hi, lo, color: "violet", opacity: 0.08)
bg(r > ob, color: "red", opacity: 0.12)
bg(r < os, color: "teal", opacity: 0.12)

draw(r, label: "RSI", color: r > ob ? "red" : r < os ? "teal" : "violet", width: 2)`
    },
    {
      id: 'cq-macd-hist',
      name: 'MACD Momentum Histogram',
      category: 'native',
      badge: 'ClassiQa Script',
      description: 'Clean MACD line, signal line, and color-coded momentum histogram.',
      code: `// ClassiQa Script — Auto-detected sub-pane momentum oscillator
name "MACD Momentum"

fast = param("Fast", 12, min: 2)
slow = param("Slow", 26, min: 5)
sig  = param("Signal", 9, min: 2)

m = macd(fast, slow, sig)

level(0, color: "gray", style: "dashed")
draw(m.hist, label: "Histogram", type: "histogram", color: m.hist >= 0 ? "teal" : "red")
draw(m.macd, label: "MACD", color: "cyan", width: 2)
draw(m.signal, label: "Signal", color: "amber", width: 1)`
    },
    {
      id: 'cq-bollinger',
      name: 'Bollinger Bands & Breakouts',
      category: 'native',
      badge: 'ClassiQa Script',
      description: 'Bollinger envelope with shaded channel and upper/lower breakout markers.',
      code: `// ClassiQa Script — Price overlay channel + breakout signals
name "Bollinger Breakouts"

len  = param("Length", 20, min: 5, max: 100)
mult = param("StdDev", 2.0, min: 0.5, max: 4.0, step: 0.1)

b = bb(len, mult)

u = draw(b.upper, label: "Upper", color: "blue", width: 1)
draw(b.mid, label: "Basis", color: "amber", width: 1)
l = draw(b.lower, label: "Lower", color: "blue", width: 1)

band(u, l, color: "blue", opacity: 0.10)

signal(crossover(close, b.upper), "buy", label: "BO", color: "teal")
signal(crossunder(close, b.lower), "sell", label: "BD", color: "red")`
    }
  ];

  class ClassiQaScriptStorage {
    constructor() {
      this.storageKey = 'classiqa_script_library_v1';
    }

    _read() {
      try {
        if (typeof localStorage === 'undefined') return null;
        const raw = localStorage.getItem(this.storageKey);
        return raw ? JSON.parse(raw) : null;
      } catch (_) {
        return null;
      }
    }

    _write(list) {
      try {
        if (typeof localStorage === 'undefined') return;
        localStorage.setItem(this.storageKey, JSON.stringify(list));
      } catch (_) {}
    }

    getAll() {
      let list = this._read();
      if (!Array.isArray(list) || list.length === 0) {
        list = TEMPLATES.map(t => ({
          id: t.id,
          name: t.name,
          category: t.category,
          badge: t.badge,
          description: t.description,
          code: t.code,
          builtIn: true,
          updatedAt: Date.now()
        }));
        this._write(list);
      } else {
        // Ensure all 4 migrated indicators & core templates are present if missing
        const ids = new Set(list.map(x => x.id));
        let changed = false;
        for (const t of TEMPLATES) {
          if (!ids.has(t.id)) {
            list.push({
              id: t.id,
              name: t.name,
              category: t.category,
              badge: t.badge,
              description: t.description,
              code: t.code,
              builtIn: true,
              updatedAt: Date.now()
            });
            changed = true;
          }
        }
        if (changed) this._write(list);
      }
      return list;
    }

    get(id) {
      return this.getAll().find(s => s.id === id) || null;
    }

    save(script) {
      const list = this.getAll();
      const now = Date.now();
      const id = script.id || ('cqs_' + now + '_' + Math.random().toString(36).slice(2, 6));
      const idx = list.findIndex(s => s.id === id);
      const item = {
        id,
        name: (script.name || 'Custom Script').trim(),
        category: script.category || 'user',
        badge: script.badge || 'Custom',
        description: script.description || '',
        code: script.code || '',
        builtIn: idx >= 0 ? Boolean(list[idx].builtIn) : false,
        updatedAt: now
      };
      if (idx >= 0) list[idx] = item;
      else list.unshift(item);
      this._write(list);
      return item;
    }

    remove(id) {
      const list = this.getAll().filter(s => s.id !== id);
      this._write(list);
      return true;
    }
  }

  const TemplatesAPI = {
    TEMPLATES,
    ClassiQaScriptStorage
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TemplatesAPI;
  }
  root.ClassiQaScript = root.ClassiQaScript || {};
  root.ClassiQaScript.TEMPLATES = TEMPLATES;
  root.ClassiQaScript.Storage = ClassiQaScriptStorage;
})(typeof window !== 'undefined' ? window : globalThis);
