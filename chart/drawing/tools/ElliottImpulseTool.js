/**
 * ClassiQa Chart — Elliott Impulse Wave Tool (1-2-3-4-5)
 */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../ToolRegistry'), require('../DrawingView'));
  } else {
    factory(root.ToolRegistry, root.DrawingView);
  }
})(typeof self !== 'undefined' ? self : this, function(ToolRegistry, DrawingView) {
  'use strict';

  function getLabels(style) {
    if (style && style.labelStyle === 'roman') {
      return ['I', 'II', 'III', 'IV', 'V'];
    }
    return ['1', '2', '3', '4', '5'];
  }

  const tool = {
    id: 'elliott_impulse',
    category: 'patterns',
    label: 'Elliott Impulse Wave (1-2-3-4-5)',
    icon: '<span style="font-weight:bold;color:var(--cyan,#12D6E8);font-size:12px;">1-5</span>',
    anchorsCount: 5,
    createMode: 'clicks',
    shortcut: '',
    defaultStyle: {
      color: '#12D6E8',
      showWaveLines: true,
      lineWidth: 2,
      degree: 'Minor',
      labelStyle: 'numbers',
      showLabels: true,
      showHandles: true
    },
    settingsSchema: [
      { key: 'color', type: 'color', label: 'Color', tab: 'style' },
      { key: 'lineWidth', type: 'number', label: 'Line Width', min: 1, max: 6, tab: 'style' },
      { key: 'showWaveLines', type: 'boolean', label: 'Show Wave Lines', tab: 'style' },
      { key: 'degree', type: 'select', label: 'Degree', options: ['Submicro', 'Micro', 'Subminuette', 'Minuette', 'Subminor', 'Minor', 'Intermediate', 'Primary', 'Cycle', 'Supercycle', 'Grand Supercycle'], tab: 'style' },
      { key: 'labelStyle', type: 'select', label: 'Label Style', options: ['numbers', 'roman'], tab: 'style' },
      { key: 'showLabels', type: 'boolean', label: 'Show Labels', tab: 'style' },
      { key: 'showHandles', type: 'boolean', label: 'Show Handles', tab: 'style' }
    ],

    render(ctx, drawing, view, isSelected) {
      if (!drawing.anchors || drawing.anchors.length < 2) return;
      const pts = drawing.anchors.map(a => view.toScreen(a));
      const valid = pts.filter(Boolean);
      if (valid.length < 2) return;

      const style = Object.assign({}, tool.defaultStyle, drawing.style);
      const strokeColor = style.color || '#12D6E8';
      const lineWidth = Number(style.lineWidth) || 2;
      const labels = getLabels(style);

      ctx.save();

      // 1. Draw Wave lines
      if (style.showWaveLines !== false) {
        ctx.beginPath();
        let started = false;
        pts.forEach(p => {
          if (!p) return;
          if (!started) { ctx.moveTo(p.x, p.y); started = true; }
          else { ctx.lineTo(p.x, p.y); }
        });
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = isSelected ? lineWidth + 1 : lineWidth;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        if (isSelected) {
          ctx.shadowColor = strokeColor;
          ctx.shadowBlur = 6;
        }
        ctx.stroke();
      }

      // 2. Draw Labels
      if (style.showLabels !== false) {
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        pts.forEach((p, idx) => {
          if (!p) return;
          const isPeak = idx > 0 && idx < pts.length - 1 &&
            pts[idx - 1] && pts[idx + 1] &&
            p.y < pts[idx - 1].y && p.y < pts[idx + 1].y;
          const yOffset = isPeak ? -18 : 18;
          const lx = p.x;
          const ly = p.y + yOffset;

          // Box
          ctx.shadowBlur = 0;
          ctx.fillStyle = 'rgba(6, 19, 33, 0.85)';
          ctx.fillRect(lx - 9, ly - 9, 18, 18);
          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = 1;
          ctx.strokeRect(lx - 9, ly - 9, 18, 18);

          // Text
          ctx.fillStyle = strokeColor;
          ctx.fillText(labels[idx] || (idx + 1), lx, ly);
        });
      }

      ctx.restore();
    },

    hitTest(drawing, pt, view) {
      if (!drawing.anchors || drawing.anchors.length < 2) return false;
      const pts = drawing.anchors.map(a => view.toScreen(a));
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        if (a && b) {
          if (DrawingView.distToSegment(pt, a, b) <= 10) return true;
        }
      }
      for (let i = 0; i < pts.length; i++) {
        if (pts[i] && DrawingView.dist(pt, pts[i]) <= 12) return true;
      }
      return false;
    },

    getHandles(drawing, view) {
      if (!drawing.anchors) return [];
      return drawing.anchors.map((a, idx) => {
        const pt = view.toScreen(a);
        return pt ? { x: pt.x, y: pt.y, index: idx } : null;
      }).filter(Boolean);
    },

    // SVG projection method for exact backward compatibility with test suites inspecting DOM
    renderSvg(svgParent, drawing, view, isSelected, selectedAnchorIndex, dragState) {
      const screenCoords = drawing.anchors.map(a => view.toScreen(a));
      const valid = screenCoords.filter(p => p !== null);
      if (valid.length < 2) return;

      const style = Object.assign({}, tool.defaultStyle, drawing.style);
      const labels = getLabels(style);
      const strokeColor = style.color || '#12D6E8';
      const lineWidth = Number(style.lineWidth) || 2;

      const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      group.setAttribute('class', 'drawing-group impulse' + (isSelected ? ' selected' : ''));
      group.setAttribute('data-id', drawing.id);

      let pathD = '';
      screenCoords.forEach(pt => {
        if (!pt) return;
        pathD += (pathD === '' ? 'M ' : ' L ') + pt.x.toFixed(1) + ' ' + pt.y.toFixed(1);
      });

      // Hit path
      const hitPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      hitPath.setAttribute('d', pathD);
      hitPath.setAttribute('class', 'drawing-hit-path');
      group.appendChild(hitPath);

      // Visible path
      if (style.showWaveLines !== false) {
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', pathD);
        path.setAttribute('class', 'drawing-path impulse' + (isSelected ? ' selected' : ''));
        path.style.stroke = strokeColor;
        path.style.strokeWidth = (isSelected ? lineWidth + 1 : lineWidth) + 'px';
        if (isSelected) {
          path.style.filter = `drop-shadow(0 0 6px ${strokeColor})`;
        }
        group.appendChild(path);
      }

      // Labels
      if (style.showLabels !== false) {
        const labelsGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        labelsGroup.setAttribute('class', 'drawing-labels-layer');
        screenCoords.forEach((pt, idx) => {
          if (!pt) return;
          const labelText = labels[idx] != null ? labels[idx] : (idx + 1);
          const labelG = document.createElementNS('http://www.w3.org/2000/svg', 'g');
          labelG.setAttribute('class', 'drawing-label-group');

          const isPeak = idx > 0 && idx < screenCoords.length - 1 &&
            screenCoords[idx - 1] && screenCoords[idx + 1] &&
            pt.y < screenCoords[idx - 1].y && pt.y < screenCoords[idx + 1].y;
          const yOffset = isPeak ? -18 : 18;
          const lx = pt.x;
          const ly = pt.y + yOffset;

          const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
          rect.setAttribute('x', (lx - 9).toFixed(1));
          rect.setAttribute('y', (ly - 9).toFixed(1));
          rect.setAttribute('width', '18');
          rect.setAttribute('height', '18');
          rect.setAttribute('class', 'drawing-label-rect impulse');
          rect.style.stroke = strokeColor;

          const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
          text.setAttribute('x', lx.toFixed(1));
          text.setAttribute('y', ly.toFixed(1));
          text.setAttribute('class', 'drawing-label-text impulse');
          text.style.fill = strokeColor;
          text.textContent = labelText;

          labelG.appendChild(rect);
          labelG.appendChild(text);
          labelsGroup.appendChild(labelG);
        });
        group.appendChild(labelsGroup);
      }

      // Anchors
      const anchorsGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      anchorsGroup.setAttribute('class', 'drawing-anchors-layer');

      screenCoords.forEach((pt, idx) => {
        if (!pt) return;
        const isDraggingThisAnchor = dragState && dragState.drawingId === drawing.id && dragState.anchorIndex === idx;
        const isThisAnchorSelected = isSelected && selectedAnchorIndex === idx;

        const anchorG = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        anchorG.setAttribute('class', 'drawing-anchor-group');

        const hitCircle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        hitCircle.setAttribute('cx', pt.x.toFixed(1));
        hitCircle.setAttribute('cy', pt.y.toFixed(1));
        hitCircle.setAttribute('r', '18');
        hitCircle.setAttribute('class', 'drawing-anchor-hit');
        hitCircle.setAttribute('data-id', drawing.id);
        hitCircle.setAttribute('data-index', idx);

        const anchor = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        anchor.setAttribute('cx', pt.x.toFixed(1));
        anchor.setAttribute('cy', pt.y.toFixed(1));
        let anchorClass = 'drawing-anchor impulse';
        if (isSelected) anchorClass += ' selected';
        if (isThisAnchorSelected) anchorClass += ' active-anchor';
        if (isDraggingThisAnchor) anchorClass += ' active-drag-anchor';
        anchor.setAttribute('class', anchorClass);
        anchor.setAttribute('data-id', drawing.id);
        anchor.setAttribute('data-index', idx);
        anchor.style.stroke = strokeColor;
        if (isSelected) {
          anchor.style.filter = `drop-shadow(0 0 5px ${strokeColor})`;
        }
        if (style.showHandles === false && !isSelected) {
          anchor.style.display = 'none';
        }

        anchorG.appendChild(hitCircle);
        anchorG.appendChild(anchor);
        anchorsGroup.appendChild(anchorG);
      });
      group.appendChild(anchorsGroup);

      svgParent.appendChild(group);
    }
  };

  if (ToolRegistry) {
    ToolRegistry.register(tool);
  }
  return tool;
});
