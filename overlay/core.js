/**
 * TSH-WebUI: Overlay Layer Core Engine
 * Renders 5-zone drop targets and lightweight dragging frame outlines.
 */
(function (ns, cfg) {
  'use strict';

  let overlayRoot = null;
  let dropZoneEl = null;
  let badgeEl = null;
  let dragOutlineEl = null;
  let dragTagEl = null;

  function ensureLayer() {
    if (!overlayRoot) {
      overlayRoot = document.createElement('div');
      overlayRoot.className = 'tsh-overlay-layer';
      overlayRoot.style.zIndex = cfg.Z_INDEX;

      dropZoneEl = document.createElement('div');
      dropZoneEl.className = 'tsh-overlay-dropzone';
      dropZoneEl.style.display = 'none';
      dropZoneEl.style.backgroundColor = cfg.HIGHLIGHT_BG;
      dropZoneEl.style.border = cfg.HIGHLIGHT_BORDER;

      badgeEl = document.createElement('span');
      badgeEl.className = 'tsh-overlay-badge';
      dropZoneEl.appendChild(badgeEl);

      dragOutlineEl = document.createElement('div');
      dragOutlineEl.className = 'tsh-overlay-drag-outline';
      dragTagEl = document.createElement('span');
      dragTagEl.className = 'tsh-overlay-drag-tag';
      dragOutlineEl.appendChild(dragTagEl);

      overlayRoot.appendChild(dropZoneEl);
      overlayRoot.appendChild(dragOutlineEl);
      document.body.appendChild(overlayRoot);
    }
  }

  ns.highlightPanelDropZone = function (targetPanel, clientX, clientY) {
    if (!(targetPanel instanceof HTMLElement)) {
      ns.clearDropZone();
      return null;
    }

    ensureLayer();
    const rect = targetPanel.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      ns.clearDropZone();
      return null;
    }

    const relX = (clientX - rect.left) / rect.width;
    const relY = (clientY - rect.top) / rect.height;
    const edge = cfg.EDGE_THRESHOLD_RATIO;

    let zone = 'center';
    let preview = { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
    let label = 'Dock Into Area';

    if (relX < edge) {
      zone = 'left';
      preview.width = rect.width * 0.5;
      label = 'Split Left';
    } else if (relX > 1 - edge) {
      zone = 'right';
      preview.left = rect.left + rect.width * 0.5;
      preview.width = rect.width * 0.5;
      label = 'Split Right';
    } else if (relY < edge) {
      zone = 'top';
      preview.height = rect.height * 0.5;
      label = 'Split Top';
    } else if (relY > 1 - edge) {
      zone = 'bottom';
      preview.top = rect.top + rect.height * 0.5;
      preview.height = rect.height * 0.5;
      label = 'Split Bottom';
    }

    dropZoneEl.style.display = 'flex';
    dropZoneEl.style.left = `${Math.round(preview.left)}px`;
    dropZoneEl.style.top = `${Math.round(preview.top)}px`;
    dropZoneEl.style.width = `${Math.round(preview.width)}px`;
    dropZoneEl.style.height = `${Math.round(preview.height)}px`;
    badgeEl.textContent = label;

    return { targetPanel, zone };
  };

  ns.drawDragOutline = function (rect, label = 'Moving') {
    ensureLayer();
    dragOutlineEl.style.display = 'block';
    dragOutlineEl.style.left = `${Math.round(rect.left)}px`;
    dragOutlineEl.style.top = `${Math.round(rect.top)}px`;
    dragOutlineEl.style.width = `${Math.round(rect.width)}px`;
    dragOutlineEl.style.height = `${Math.round(rect.height)}px`;
    dragTagEl.textContent = label;
  };

  ns.clearDropZone = function () {
    if (dropZoneEl) dropZoneEl.style.display = 'none';
  };

  ns.clear = function () {
    ns.clearDropZone();
    if (dragOutlineEl) dragOutlineEl.style.display = 'none';
  };

})(window.TSH_Overlay, window.TSH_OVERLAY_CONFIG);