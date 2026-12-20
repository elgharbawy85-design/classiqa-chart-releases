/**
 * ClassiQa Chart — ToolRegistry
 * Universal registry for drawing tools and tool categories.
 * Works in both browser (window.ToolRegistry) and Node.js (module.exports).
 */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ToolRegistry = factory();
  }
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';

  const FAVORITES_STORAGE_KEY = 'classiqa_drawing_favorites';

  const CATEGORIES = [
    { id: 'cursor', label: 'Cursor', icon: '<svg viewBox="0 0 24 24"><path d="M19 11h-6V5h-2v6H5v2h6v6h2v-6h6z" fill="currentColor"/></svg>' },
    { id: 'lines', label: 'Lines', icon: '<svg viewBox="0 0 24 24"><path d="M3.5 18.5l17-13" stroke="currentColor" stroke-width="2" fill="none"/></svg>' },
    { id: 'fib', label: 'Fibonacci & Gann', icon: '<svg viewBox="0 0 24 24"><path d="M3 5h18v2H3zm0 4h18v2H3zm0 4h18v2H3zm0 4h18v2H3z" fill="currentColor"/></svg>' },
    { id: 'patterns', label: 'Patterns', icon: '<svg viewBox="0 0 24 24"><path d="M3 17l6-10 5 6 7-9" stroke="currentColor" stroke-width="2" fill="none"/></svg>' },
    { id: 'forecast', label: 'Forecasting & Measure', icon: '<svg viewBox="0 0 24 24"><path d="M21 6H3c-1.1 0-2 .9-2 2v8c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm0 10H3V8h2v4h2V8h2v4h2V8h2v4h2V8h2v4h2V8h3v8z" fill="currentColor"/></svg>' },
    { id: 'shapes', label: 'Shapes', icon: '<svg viewBox="0 0 24 24"><path d="M3 3h18v18H3V3zm2 2v14h14V5H5z" fill="currentColor"/></svg>' },
    { id: 'annotation', label: 'Annotation', icon: '<svg viewBox="0 0 24 24"><path d="M5 4v3h5.5v12h3V7H19V4z" fill="currentColor"/></svg>' },
    { id: 'icons', label: 'Icons', icon: '<svg viewBox="0 0 24 24"><path d="M12 2l2.4 7.2h7.6l-6.1 4.5 2.3 7.3-6.2-4.6-6.2 4.6 2.3-7.3-6.1-4.5h7.6z" fill="currentColor"/></svg>' }
  ];

  // Default catalog of all tools according to TradingView specifications
  const DEFAULT_CATALOG = [
    // --- CURSOR ---
    { id: 'crosshair', category: 'cursor', section: 'CURSOR', label: 'Crosshair', icon: '<svg viewBox="0 0 24 24"><path d="M19 11h-6V5h-2v6H5v2h6v6h2v-6h6z" fill="currentColor"/></svg>', implemented: true },
    { id: 'dot_cursor', category: 'cursor', section: 'CURSOR', label: 'Dot', icon: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4" fill="currentColor"/></svg>', implemented: false },
    { id: 'arrow_cursor', category: 'cursor', section: 'CURSOR', label: 'Arrow', icon: '<svg viewBox="0 0 24 24"><path d="M4 4l14 6-6 3-3 6z" fill="currentColor"/></svg>', implemented: false },
    { id: 'eraser', category: 'cursor', section: 'CURSOR', label: 'Eraser', icon: '<svg viewBox="0 0 24 24"><path d="M16 3l5 5-10 10H6v-5z" fill="currentColor"/></svg>', implemented: false },

    // --- LINES ---
    // Section: LINES
    { id: 'trendline', category: 'lines', section: 'LINES', label: 'Trendline', shortcut: 'Alt+T', icon: '<svg viewBox="0 0 24 24"><path d="M3.5 18.5l17-13" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="3.5" cy="18.5" r="2.5" fill="currentColor"/><circle cx="20.5" cy="5.5" r="2.5" fill="currentColor"/></svg>', implemented: true },
    { id: 'ray', category: 'lines', section: 'LINES', label: 'Ray', icon: '<svg viewBox="0 0 24 24"><path d="M4 18l16-12" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="4" cy="18" r="2.5" fill="currentColor"/><path d="M16 6h4v4" stroke="currentColor" stroke-width="2" fill="none"/></svg>', implemented: true },
    { id: 'info_line', category: 'lines', section: 'LINES', label: 'Info line', icon: '<svg viewBox="0 0 24 24"><path d="M4 18l16-12" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="4" cy="18" r="2.5" fill="currentColor"/><circle cx="20" cy="6" r="2.5" fill="currentColor"/><circle cx="12" cy="12" r="3" fill="var(--cyan,#12D6E8)"/></svg>', implemented: true },
    { id: 'extended_line', category: 'lines', section: 'LINES', label: 'Extended line', icon: '<svg viewBox="0 0 24 24"><path d="M2 19l20-14" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="7" cy="15.5" r="2.5" fill="currentColor"/><circle cx="17" cy="8.5" r="2.5" fill="currentColor"/></svg>', implemented: true },
    { id: 'trend_angle', category: 'lines', section: 'LINES', label: 'Trend angle', icon: '<svg viewBox="0 0 24 24"><path d="M4 18h16M4 18l14-10" stroke="currentColor" stroke-width="2" fill="none"/><path d="M9 18a5 5 0 0 0-2-3.5" stroke="currentColor" stroke-width="1.5" fill="none"/><circle cx="4" cy="18" r="2.5" fill="currentColor"/></svg>', implemented: true },
    { id: 'horizontal_line', category: 'lines', section: 'LINES', label: 'Horizontal line', shortcut: 'Alt+H', icon: '<svg viewBox="0 0 24 24"><path d="M2 12h20" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/></svg>', implemented: true },
    { id: 'horizontal_ray', category: 'lines', section: 'LINES', label: 'Horizontal ray', shortcut: 'Alt+J', icon: '<svg viewBox="0 0 24 24"><path d="M6 12h16" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="6" cy="12" r="2.5" fill="currentColor"/><path d="M18 9l3 3-3 3" stroke="currentColor" stroke-width="2" fill="none"/></svg>', implemented: true },
    { id: 'vertical_line', category: 'lines', section: 'LINES', label: 'Vertical line', shortcut: 'Alt+V', icon: '<svg viewBox="0 0 24 24"><path d="M12 2v20" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/></svg>', implemented: true },
    { id: 'crossline', category: 'lines', section: 'LINES', label: 'Crossline', shortcut: 'Alt+C', icon: '<svg viewBox="0 0 24 24"><path d="M2 12h20M12 2v20" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/></svg>', implemented: true },
    // Section: CHANNELS
    { id: 'parallel_channel', category: 'lines', section: 'CHANNELS', label: 'Parallel channel', icon: '<svg viewBox="0 0 24 24"><path d="M3 17l18-9M3 11l18-9" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="3" cy="17" r="2" fill="currentColor"/><circle cx="21" cy="8" r="2" fill="currentColor"/><circle cx="3" cy="11" r="2" fill="currentColor"/></svg>', implemented: true },
    { id: 'regression_trend', category: 'lines', section: 'CHANNELS', label: 'Regression trend', icon: '<svg viewBox="0 0 24 24"><path d="M3 19l18-12M3 14l18-12M3 24l18-12" stroke="currentColor" stroke-width="1.5" fill="none"/><circle cx="5" cy="18" r="2" fill="currentColor"/><circle cx="19" cy="8" r="2" fill="currentColor"/></svg>', implemented: true },
    { id: 'flat_top_bottom', category: 'lines', section: 'CHANNELS', label: 'Flat top/bottom', icon: '<svg viewBox="0 0 24 24"><path d="M3 7h18M3 17l18-6" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>', implemented: true },
    { id: 'disjoint_channel', category: 'lines', section: 'CHANNELS', label: 'Disjoint channel', icon: '<svg viewBox="0 0 24 24"><path d="M3 15l18-8M3 19l18-4" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>', implemented: true },
    // Section: PITCHFORKS
    { id: 'pitchfork', category: 'lines', section: 'PITCHFORKS', label: 'Pitchfork', icon: '<svg viewBox="0 0 24 24"><path d="M3 12h8m0-7v14m0-14l10 3m-10 4l10 4m-10 4l10 4" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>', implemented: false },
    { id: 'schiff_pitchfork', category: 'lines', section: 'PITCHFORKS', label: 'Schiff pitchfork', icon: '<svg viewBox="0 0 24 24"><path d="M3 8l8 4m0-6v12m0-12l10 2m-10 4l10 4m-10 4l10 4" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>', implemented: false },
    { id: 'modified_schiff_pitchfork', category: 'lines', section: 'PITCHFORKS', label: 'Modified Schiff pitchfork', icon: '<svg viewBox="0 0 24 24"><path d="M3 10l8 2m0-6v12m0-12l10 2m-10 4l10 4m-10 4l10 4" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>', implemented: false },
    { id: 'inside_pitchfork', category: 'lines', section: 'PITCHFORKS', label: 'Inside pitchfork', icon: '<svg viewBox="0 0 24 24"><path d="M3 14l8-2m0-6v12m0-12l10 2m-10 4l10 4m-10 4l10 4" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>', implemented: false },

    // --- FIBONACCI & GANN ---
    // Section: FIBONACCI
    { id: 'fib_retracement', category: 'fib', section: 'FIBONACCI', label: 'Fib retracement', icon: '<svg viewBox="0 0 24 24"><path d="M3 5h18M3 9h18M3 13h18M3 17h18M3 21h18" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>', implemented: false },
    { id: 'trend_fib_extension', category: 'fib', section: 'FIBONACCI', label: 'Trend-based fib extension', icon: '<svg viewBox="0 0 24 24"><path d="M3 19l6-8 6 4 6-10M3 15h18M3 9h18" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>', implemented: false },
    { id: 'fib_channel', category: 'fib', section: 'FIBONACCI', label: 'Fib channel', icon: '<svg viewBox="0 0 24 24"><path d="M3 18l18-9M3 14l18-9M3 10l18-9" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>', implemented: false },
    { id: 'fib_time_zone', category: 'fib', section: 'FIBONACCI', label: 'Fib time zone', icon: '<svg viewBox="0 0 24 24"><path d="M4 3v18M7 3v18M12 3v18M20 3v18" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>', implemented: false },
    { id: 'fib_speed_fan', category: 'fib', section: 'FIBONACCI', label: 'Fib speed resistance fan', icon: '<svg viewBox="0 0 24 24"><path d="M3 21l18-18M3 21l18-12M3 21l18-6" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>', implemented: false },
    { id: 'trend_fib_time', category: 'fib', section: 'FIBONACCI', label: 'Trend-based fib time', icon: '<svg viewBox="0 0 24 24"><path d="M3 18l8-10 8 6M6 3v18M14 3v18M21 3v18" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>', implemented: false },
    { id: 'fib_circles', category: 'fib', section: 'FIBONACCI', label: 'Fib circles', icon: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.2" fill="none"/><circle cx="12" cy="12" r="6" stroke="currentColor" stroke-width="1.2" fill="none"/><circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="1.2" fill="none"/></svg>', implemented: false },
    { id: 'fib_spiral', category: 'fib', section: 'FIBONACCI', label: 'Fib spiral', icon: '<svg viewBox="0 0 24 24"><path d="M12 12a2 2 0 0 1 2 2 4 4 0 0 1-4 4 6 6 0 0 1-6-6 8 8 0 0 1 8-8 10 10 0 0 1 10 10" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>', implemented: false },
    { id: 'fib_speed_arcs', category: 'fib', section: 'FIBONACCI', label: 'Fib speed resistance arcs', icon: '<svg viewBox="0 0 24 24"><path d="M3 21a18 18 0 0 1 18-18M3 21a12 12 0 0 1 12-12M3 21a6 6 0 0 1 6-6" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>', implemented: false },
    { id: 'fib_wedge', category: 'fib', section: 'FIBONACCI', label: 'Fib wedge', icon: '<svg viewBox="0 0 24 24"><path d="M3 18l18-12M3 18l18-4M3 18l18-8" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>', implemented: false },
    { id: 'pitchfan', category: 'fib', section: 'FIBONACCI', label: 'Pitchfan', icon: '<svg viewBox="0 0 24 24"><path d="M3 12l18-9M3 12l18 0M3 12l18 9" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>', implemented: false },
    // Section: GANN
    { id: 'gann_box', category: 'fib', section: 'GANN', label: 'Gann box', icon: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" stroke="currentColor" stroke-width="1.5" fill="none"/><path d="M3 3l18 18M3 21l18-18M12 3v18M3 12h18" stroke="currentColor" stroke-width="1" fill="none"/></svg>', implemented: false },
    { id: 'gann_square_fixed', category: 'fib', section: 'GANN', label: 'Gann square fixed', icon: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" stroke="currentColor" stroke-width="1.5" fill="none"/><path d="M4 4l16 16M4 20l16-16" stroke="currentColor" stroke-width="1" fill="none"/></svg>', implemented: false },
    { id: 'gann_square', category: 'fib', section: 'GANN', label: 'Gann square', icon: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" stroke="currentColor" stroke-width="1.5" fill="none"/><circle cx="12" cy="12" r="8" stroke="currentColor" stroke-width="1" fill="none"/></svg>', implemented: false },
    { id: 'gann_fan', category: 'fib', section: 'GANN', label: 'Gann fan', icon: '<svg viewBox="0 0 24 24"><path d="M3 21l18-18M3 21l18-14M3 21l18-10M3 21l18-6M3 21l18-2M3 21l14-18M3 21l10-18M3 21l6-18M3 21l2-18" stroke="currentColor" stroke-width="1" fill="none"/></svg>', implemented: false },

    // --- PATTERNS ---
    // Section: PATTERNS
    { id: 'elliott_impulse', category: 'patterns', section: 'PATTERNS', label: 'Elliott impulse wave (1-2-3-4-5)', icon: '<svg viewBox="0 0 24 24"><path d="M3 17l4-7 4 5 5-9 5 4" stroke="currentColor" stroke-width="2" fill="none"/><text x="2" y="22" font-size="7" fill="currentColor">1-5</text></svg>', implemented: true },
    { id: 'elliott_correction', category: 'patterns', section: 'PATTERNS', label: 'Elliott correction wave (A-B-C)', icon: '<svg viewBox="0 0 24 24"><path d="M3 7l6 10 6-6 6 9" stroke="currentColor" stroke-width="2" fill="none"/><text x="2" y="22" font-size="7" fill="currentColor">A-C</text></svg>', implemented: true },
    { id: 'xabcd_pattern', category: 'patterns', section: 'PATTERNS', label: 'XABCD pattern', icon: '<svg viewBox="0 0 24 24"><path d="M3 17l4-10 5 6 4-7 5 9" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>', implemented: false },
    { id: 'cypher_pattern', category: 'patterns', section: 'PATTERNS', label: 'Cypher pattern', icon: '<svg viewBox="0 0 24 24"><path d="M3 18l5-12 5 7 4-9 4 10" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>', implemented: false },
    { id: 'head_shoulders', category: 'patterns', section: 'PATTERNS', label: 'Head and shoulders', icon: '<svg viewBox="0 0 24 24"><path d="M2 17l4-6 4 4 3-9 3 9 4-4 4 6" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>', implemented: false },
    { id: 'abcd_pattern', category: 'patterns', section: 'PATTERNS', label: 'ABCD pattern', icon: '<svg viewBox="0 0 24 24"><path d="M3 16l6-10 6 7 6-9" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>', implemented: false },
    { id: 'triangle_pattern', category: 'patterns', section: 'PATTERNS', label: 'Triangle pattern', icon: '<svg viewBox="0 0 24 24"><path d="M3 7l18 5L3 17z" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>', implemented: false },
    { id: 'three_drives', category: 'patterns', section: 'PATTERNS', label: 'Three drives pattern', icon: '<svg viewBox="0 0 24 24"><path d="M2 18l4-5 3 2 4-5 3 2 4-5" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>', implemented: false },

    // --- FORECASTING & MEASURE ---
    // Section: FORECASTING & MEASURE
    { id: 'long_position', category: 'forecast', section: 'FORECASTING & MEASURE', label: 'Long position', icon: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="8" fill="rgba(8,153,129,0.3)" stroke="#089981"/><rect x="4" y="12" width="16" height="8" fill="rgba(242,54,69,0.3)" stroke="#f23645"/></svg>', implemented: false },
    { id: 'short_position', category: 'forecast', section: 'FORECASTING & MEASURE', label: 'Short position', icon: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="8" fill="rgba(242,54,69,0.3)" stroke="#f23645"/><rect x="4" y="12" width="16" height="8" fill="rgba(8,153,129,0.3)" stroke="#089981"/></svg>', implemented: false },
    { id: 'price_range', category: 'forecast', section: 'FORECASTING & MEASURE', label: 'Price range', icon: '<svg viewBox="0 0 24 24"><path d="M12 4v16M8 8l4-4 4 4M8 16l4 4 4-4" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>', implemented: false },
    { id: 'date_range', category: 'forecast', section: 'FORECASTING & MEASURE', label: 'Date range', icon: '<svg viewBox="0 0 24 24"><path d="M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>', implemented: false },
    { id: 'date_price_range', category: 'forecast', section: 'FORECASTING & MEASURE', label: 'Date and price range', icon: '<svg viewBox="0 0 24 24"><rect x="4" y="6" width="16" height="12" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 2" fill="none"/></svg>', implemented: false },
    { id: 'projection', category: 'forecast', section: 'FORECASTING & MEASURE', label: 'Projection', icon: '<svg viewBox="0 0 24 24"><path d="M3 18c6-2 10-12 18-12" stroke="currentColor" stroke-width="1.5" stroke-dasharray="3 3" fill="none"/></svg>', implemented: false },
    { id: 'bars_pattern', category: 'forecast', section: 'FORECASTING & MEASURE', label: 'Bars pattern', icon: '<svg viewBox="0 0 24 24"><path d="M5 8v8M9 4v16M13 7v10M17 5v14M21 9v6" stroke="currentColor" stroke-width="1.5"/></svg>', implemented: false },

    // --- SHAPES ---
    // Section: SHAPES
    { id: 'brush', category: 'shapes', section: 'SHAPES', label: 'Brush', icon: '<svg viewBox="0 0 24 24"><path d="M7 14c-2 2-3 4-3 5 0 1 1 2 2 2 1 0 3-1 5-3l8-8-4-4z" fill="currentColor"/></svg>', implemented: false },
    { id: 'highlighter', category: 'shapes', section: 'SHAPES', label: 'Highlighter', icon: '<svg viewBox="0 0 24 24"><path d="M15 3l6 6-9 9H6v-6z" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>', implemented: false },
    { id: 'arrow', category: 'shapes', section: 'SHAPES', label: 'Arrow', icon: '<svg viewBox="0 0 24 24"><path d="M4 18l14-12M12 6h6v6" stroke="currentColor" stroke-width="2" fill="none"/></svg>', implemented: false },
    { id: 'arrow_marker', category: 'shapes', section: 'SHAPES', label: 'Arrow marker', icon: '<svg viewBox="0 0 24 24"><path d="M12 4l6 8h-4v8h-4v-8H6z" fill="currentColor"/></svg>', implemented: false },
    { id: 'rectangle', category: 'shapes', section: 'SHAPES', label: 'Rectangle', icon: '<svg viewBox="0 0 24 24"><rect x="4" y="6" width="16" height="12" stroke="currentColor" stroke-width="2" fill="none"/></svg>', implemented: false },
    { id: 'rotated_rectangle', category: 'shapes', section: 'SHAPES', label: 'Rotated rectangle', icon: '<svg viewBox="0 0 24 24"><path d="M6 6l12 3-3 12-12-3z" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>', implemented: false },
    { id: 'circle', category: 'shapes', section: 'SHAPES', label: 'Circle', icon: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" stroke="currentColor" stroke-width="2" fill="none"/></svg>', implemented: false },
    { id: 'ellipse', category: 'shapes', section: 'SHAPES', label: 'Ellipse', icon: '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="12" rx="9" ry="5" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>', implemented: false },
    { id: 'triangle', category: 'shapes', section: 'SHAPES', label: 'Triangle', icon: '<svg viewBox="0 0 24 24"><path d="M12 4l9 16H3z" stroke="currentColor" stroke-width="2" fill="none"/></svg>', implemented: false },
    { id: 'arc', category: 'shapes', section: 'SHAPES', label: 'Arc', icon: '<svg viewBox="0 0 24 24"><path d="M4 18a10 10 0 0 1 16 0" stroke="currentColor" stroke-width="2" fill="none"/></svg>', implemented: false },
    { id: 'polyline', category: 'shapes', section: 'SHAPES', label: 'Polyline', icon: '<svg viewBox="0 0 24 24"><path d="M3 18l6-10 6 6 6-8" stroke="currentColor" stroke-width="2" fill="none"/></svg>', implemented: false },
    { id: 'path', category: 'shapes', section: 'SHAPES', label: 'Path', icon: '<svg viewBox="0 0 24 24"><path d="M4 18c4-12 12-12 16 0" stroke="currentColor" stroke-width="2" fill="none"/></svg>', implemented: false },
    { id: 'curve', category: 'shapes', section: 'SHAPES', label: 'Curve', icon: '<svg viewBox="0 0 24 24"><path d="M3 16c6-10 12-4 18-8" stroke="currentColor" stroke-width="2" fill="none"/></svg>', implemented: false },

    // --- ANNOTATION ---
    // Section: ANNOTATION
    { id: 'text', category: 'annotation', section: 'ANNOTATION', label: 'Text', icon: '<svg viewBox="0 0 24 24"><path d="M5 5h14v3h-5.5v11h-3V8H5z" fill="currentColor"/></svg>', implemented: false },
    { id: 'anchored_text', category: 'annotation', section: 'ANNOTATION', label: 'Anchored text', icon: '<svg viewBox="0 0 24 24"><path d="M5 5h14v3h-5.5v11h-3V8H5z" fill="currentColor"/><circle cx="5" cy="19" r="2" fill="currentColor"/></svg>', implemented: false },
    { id: 'note', category: 'annotation', section: 'ANNOTATION', label: 'Note', icon: '<svg viewBox="0 0 24 24"><path d="M4 4h16v12l-4 4H4z" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>', implemented: false },
    { id: 'price_label', category: 'annotation', section: 'ANNOTATION', label: 'Price label', icon: '<svg viewBox="0 0 24 24"><path d="M4 8l6-4h10v16H10l-6-4z" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>', implemented: false },
    { id: 'price_note', category: 'annotation', section: 'ANNOTATION', label: 'Price note', icon: '<svg viewBox="0 0 24 24"><path d="M4 6h16v10H10l-4 3z" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>', implemented: false },
    { id: 'callout', category: 'annotation', section: 'ANNOTATION', label: 'Callout', icon: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="11" rx="2" stroke="currentColor" stroke-width="1.5" fill="none"/><path d="M8 15l-3 4 5-4" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>', implemented: false },
    { id: 'comment', category: 'annotation', section: 'ANNOTATION', label: 'Comment', icon: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" stroke="currentColor" stroke-width="1.5" fill="none"/><path d="M9 10h6M9 14h4" stroke="currentColor" stroke-width="1.5"/></svg>', implemented: false },
    { id: 'flag_mark', category: 'annotation', section: 'ANNOTATION', label: 'Flag mark', icon: '<svg viewBox="0 0 24 24"><path d="M6 3v18M6 4h12l-3 5 3 5H6" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>', implemented: false },
    { id: 'signpost', category: 'annotation', section: 'ANNOTATION', label: 'Signpost', icon: '<svg viewBox="0 0 24 24"><path d="M12 2v20M5 6h12l3 3-3 3H5z" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>', implemented: false },

    // --- ICONS ---
    // Section: ICONS
    { id: 'emoji_picker', category: 'icons', section: 'ICONS', label: 'Emoji/icon picker', icon: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.5" fill="none"/><circle cx="9" cy="10" r="1.5" fill="currentColor"/><circle cx="15" cy="10" r="1.5" fill="currentColor"/><path d="M8 14c1 2 3 3 4 3s3-1 4-3" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>', implemented: false },
    { id: 'image', category: 'icons', section: 'ICONS', label: 'Image', icon: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="2" stroke="currentColor" stroke-width="1.5" fill="none"/><circle cx="8.5" cy="8.5" r="1.5" fill="currentColor"/><path d="M20 15l-5-5-8 8" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>', implemented: false }
  ];

  class Registry {
    constructor() {
      this._tools = new Map();
      this._subscribers = new Set();
      this._favorites = this._loadFavorites();
      this._initCatalog();
    }

    _initCatalog() {
      DEFAULT_CATALOG.forEach(item => {
        this._tools.set(item.id, Object.assign({}, item));
      });
    }

    _loadFavorites() {
      try {
        if (typeof localStorage !== 'undefined') {
          const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
          if (raw) return new Set(JSON.parse(raw));
        }
      } catch (e) {}
      return new Set();
    }

    _saveFavorites() {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(Array.from(this._favorites)));
        }
      } catch (e) {}
      this._notify();
    }

    _notify() {
      for (const fn of this._subscribers) {
        try { fn(); } catch (e) { console.error('ToolRegistry subscriber error:', e); }
      }
    }

    subscribe(fn) {
      this._subscribers.add(fn);
      return () => this._subscribers.delete(fn);
    }

    getCategories() {
      return CATEGORIES.slice();
    }

    register(def) {
      if (!def || typeof def !== 'object') throw new Error('Invalid tool definition');
      if (!def.id) throw new Error('Tool definition requires id');
      if (!def.label) throw new Error(`Tool ${def.id} requires label`);
      if (!def.category) def.category = 'lines';
      if (typeof def.anchorsCount !== 'number' && typeof def.anchorsCount !== 'function') {
        def.anchorsCount = 2;
      }
      if (!def.createMode) def.createMode = 'clicks';
      if (!def.defaultStyle) def.defaultStyle = {};
      if (def.implemented === undefined) {
        def.implemented = typeof def.render === 'function';
      }

      const existing = this._tools.get(def.id);
      if (existing) {
        // Merge with existing catalog item preserving section and metadata
        const merged = Object.assign({}, existing, def);
        this._tools.set(def.id, merged);
        this._notify();
        return merged;
      }

      this._tools.set(def.id, def);
      this._notify();
      return def;
    }

    unregister(id) {
      const deleted = this._tools.delete(id);
      if (deleted) this._notify();
      return deleted;
    }

    get(id) {
      return this._tools.get(id) || null;
    }

    getAll() {
      return Array.from(this._tools.values());
    }

    getByCategory(catId) {
      return this.getAll().filter(t => t.category === catId);
    }

    isFavorite(id) {
      return this._favorites.has(id);
    }

    toggleFavorite(id) {
      if (this._favorites.has(id)) {
        this._favorites.delete(id);
      } else {
        this._favorites.add(id);
      }
      this._saveFavorites();
      return this.isFavorite(id);
    }

    getFavorites() {
      return this.getAll().filter(t => this._favorites.has(t.id));
    }

    clear() {
      this._tools.clear();
      this._initCatalog();
      this._notify();
    }
  }

  return new Registry();
});
