/**
 * ClassiQa Chart — DrawingModel
 * Standard data model, serialization, and migration for chart drawings.
 * Works in browser (window.DrawingModel) and Node.js (module.exports).
 */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.DrawingModel = factory();
  }
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';

  function generateId(prefix = 'drw') {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function defaultVisibility() {
    return {
      ticks:   { enabled: true },
      seconds: { enabled: true, min: 1, max: 59 },
      minutes: { enabled: true, min: 1, max: 59 },
      hours:   { enabled: true, min: 1, max: 24 },
      days:    { enabled: true, min: 1, max: 366 },
      weeks:   { enabled: true, min: 1, max: 52 },
      months:  { enabled: true, min: 1, max: 12 },
      ranges:  { enabled: false }
    };
  }

  function normalizeDrawing(raw) {
    if (!raw || typeof raw !== 'object') return null;

    // Detect legacy Elliott wave drawings
    let toolId = raw.toolId;
    if (!toolId && raw.type) {
      if (raw.type === 'impulse') toolId = 'elliott_impulse';
      else if (raw.type === 'correction') toolId = 'elliott_correction';
      else toolId = raw.type;
    }
    if (!toolId) toolId = 'trendline';

    // Normalize anchors / points
    let anchors = [];
    if (Array.isArray(raw.anchors)) {
      anchors = raw.anchors.map(a => ({ time: Number(a.time), price: Number(a.price) }));
    } else if (Array.isArray(raw.points)) {
      anchors = raw.points.map(p => ({ time: Number(p.time), price: Number(p.price) }));
    }

    const style = Object.assign({}, raw.style || {});
    // Copy top-level legacy style props if present
    if (raw.color && !style.color) style.color = raw.color;
    if (!style.color) style.color = (toolId === 'elliott_impulse' || raw.type === 'impulse') ? '#12D6E8' : '#26B8FF';
    if (raw.lineWidth != null && style.lineWidth == null) style.lineWidth = raw.lineWidth;
    if (style.lineWidth == null) style.lineWidth = 2;
    if (raw.lineStyle && !style.lineStyle) style.lineStyle = raw.lineStyle;
    if (raw.fillColor && !style.fillColor) style.fillColor = raw.fillColor;
    if (raw.opacity != null && style.opacity == null) style.opacity = raw.opacity;
    if (raw.showWaveLines != null && style.showWaveLines == null) style.showWaveLines = raw.showWaveLines;
    if (style.showWaveLines == null) style.showWaveLines = true;
    if (raw.degree && !style.degree) style.degree = raw.degree;
    if (!style.degree) style.degree = 'Minor';
    if (raw.labelStyle && !style.labelStyle) style.labelStyle = raw.labelStyle;
    if (!style.labelStyle) style.labelStyle = 'numbers';
    if (raw.showLabels != null && style.showLabels == null) style.showLabels = raw.showLabels;
    if (style.showLabels == null) style.showLabels = true;
    if (raw.showHandles != null && style.showHandles == null) style.showHandles = raw.showHandles;
    if (style.showHandles == null) style.showHandles = true;

    const props = Object.assign({}, raw.props || {});
    if (raw.originInterval && !props.originInterval) props.originInterval = raw.originInterval;
    if (raw.text && !props.text) props.text = raw.text;
    if (raw.title && !props.title) props.title = raw.title;

    const defVis = defaultVisibility();
    const mergedVis = {};
    Object.keys(defVis).forEach(k => {
      mergedVis[k] = Object.assign({}, defVis[k], (raw.visibility && raw.visibility[k]) ? raw.visibility[k] : {});
    });

    const d = {
      id: raw.id || generateId(toolId.startsWith('elliott') ? 'ew' : 'drw'),
      toolId: toolId,
      symbol: raw.symbol || 'SOLUSDT',
      anchors: anchors,
      style: style,
      props: props,
      locked: !!raw.locked,
      visible: raw.visible !== false,
      createdAt: raw.createdAt || Date.now(),
      zIndex: typeof raw.zIndex === 'number' ? raw.zIndex : 0,
      visibility: mergedVis
    };

    // Backward compatibility getters/setters for legacy code and test suites
    Object.defineProperty(d, 'points', {
      get() { return this.anchors; },
      set(val) { this.anchors = val; },
      enumerable: true,
      configurable: true
    });

    Object.defineProperty(d, 'type', {
      get() {
        if (this.toolId === 'elliott_impulse') return 'impulse';
        if (this.toolId === 'elliott_correction') return 'correction';
        return this.toolId;
      },
      set(val) {
        if (val === 'impulse') this.toolId = 'elliott_impulse';
        else if (val === 'correction') this.toolId = 'elliott_correction';
        else this.toolId = val;
      },
      enumerable: true,
      configurable: true
    });

    // Legacy direct style accessors expected by tests (e.g. d.color, d.lineWidth, etc.)
    ['color', 'lineWidth', 'lineStyle', 'showWaveLines', 'degree', 'labelStyle', 'showLabels', 'showHandles'].forEach(prop => {
      Object.defineProperty(d, prop, {
        get() { return this.style[prop]; },
        set(val) { this.style[prop] = val; },
        enumerable: true,
        configurable: true
      });
    });

    return d;
  }

  function createDrawing({ toolId, symbol, anchors = [], style = {}, props = {}, locked = false, visible = true, zIndex = 0 }) {
    const raw = {
      id: generateId(toolId && toolId.startsWith('elliott') ? 'ew' : 'drw'),
      toolId,
      symbol,
      anchors,
      style,
      props,
      locked,
      visible,
      createdAt: Date.now(),
      zIndex,
      visibility: defaultVisibility()
    };
    return normalizeDrawing(raw);
  }

  function cloneDrawing(d, deltaTime = 0, deltaPrice = 0) {
    const cloned = normalizeDrawing(JSON.parse(JSON.stringify(d)));
    cloned.id = generateId(cloned.toolId && cloned.toolId.startsWith('elliott') ? 'ew' : 'drw');
    cloned.createdAt = Date.now();
    if (deltaTime !== 0 || deltaPrice !== 0) {
      cloned.anchors = cloned.anchors.map(a => ({
        time: a.time + deltaTime,
        price: a.price + deltaPrice
      }));
    }
    return cloned;
  }

  function serialize(drawings) {
    return JSON.stringify(drawings.map(d => ({
      id: d.id,
      toolId: d.toolId,
      type: d.type,
      symbol: d.symbol,
      anchors: d.anchors,
      points: d.anchors,
      style: d.style,
      props: d.props,
      locked: d.locked,
      visible: d.visible,
      createdAt: d.createdAt,
      zIndex: d.zIndex,
      visibility: d.visibility,
      // Persist legacy top-level styles for compatibility
      color: d.style.color,
      lineWidth: d.style.lineWidth,
      showWaveLines: d.style.showWaveLines,
      degree: d.style.degree,
      labelStyle: d.style.labelStyle,
      showLabels: d.style.showLabels,
      showHandles: d.style.showHandles,
      originInterval: d.props.originInterval
    })));
  }

  function deserialize(rawString, targetSymbol = null) {
    try {
      if (!rawString) return [];
      const parsed = JSON.parse(rawString);
      if (!Array.isArray(parsed)) return [];
      const list = parsed.map(normalizeDrawing).filter(Boolean);
      if (targetSymbol) {
        return list.filter(d => !d.symbol || d.symbol === targetSymbol);
      }
      return list;
    } catch (e) {
      console.warn('ClassiQa DrawingModel: failed to deserialize drawings', e);
      return [];
    }
  }

  return {
    generateId,
    defaultVisibility,
    normalizeDrawing,
    createDrawing,
    cloneDrawing,
    serialize,
    deserialize
  };
});
