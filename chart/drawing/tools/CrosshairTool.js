/**
 * ClassiQa Chart — Crosshair Tool
 */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../ToolRegistry'));
  } else {
    factory(root.ToolRegistry);
  }
})(typeof self !== 'undefined' ? self : this, function(ToolRegistry) {
  'use strict';

  const tool = {
    id: 'crosshair',
    category: 'cursor',
    label: 'Crosshair',
    icon: '<svg viewBox="0 0 24 24"><path d="M19 11h-6V5h-2v6H5v2h6v6h2v-6h6z" fill="currentColor"/></svg>',
    anchorsCount: 0,
    createMode: 'clicks',
    shortcut: 'Esc',
    defaultStyle: {},
    settingsSchema: [],
    render(ctx, drawing, view) {},
    hitTest(drawing, pt, view) { return false; },
    getHandles(drawing, view) { return []; }
  };

  if (ToolRegistry) {
    ToolRegistry.register(tool);
  }
  return tool;
});
