/**
 * TSH-WebUI: Splitter UI & Interaction Layer
 * Manages pointer dragging, collapse button triggers, tiled drag shields, and RMB context menu delegation.
 */
(function (ns, cfg) {
  'use strict';

  function closeMenus() {
    if (window.TSH_MenuBuilder && typeof window.TSH_MenuBuilder.close === 'function') {
      window.TSH_MenuBuilder.close();
    }
  }

  function isTypingTarget(e) {
    const path = e.composedPath ? e.composedPath() : [e.target];
    return path.some((el) =>
      el instanceof HTMLElement &&
      (el.matches('input, textarea, select, [contenteditable="true"]') || el.isContentEditable)
    );
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeMenus();
    }

    if (isTypingTarget(e)) return;
    const keyName = (window.TSH_SettingsStore && window.TSH_SettingsStore.get('hotkeyTiledOverlay')) || 'Space';
    if (e.code === keyName || e.key === keyName) {
      e.preventDefault();
      document.body.classList.add('tsh-ui-config-active');
    }
  });

  document.addEventListener('keyup', (e) => {
    const keyName = (window.TSH_SettingsStore && window.TSH_SettingsStore.get('hotkeyTiledOverlay')) || 'Space';
    if (e.code === keyName || e.key === keyName) {
      document.body.classList.remove('tsh-ui-config-active');
    }
  });

  window.addEventListener('blur', () => {
    document.body.classList.remove('tsh-ui-config-active');
  });

  /**
   * Drag-to-Dock or Center-Swap handler for Tiled Panel Drag Shields.
   */
  ns._bindTiledDragShield = function (panel, shield) {
    shield.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || panel.dataset.tshRole === 'host') return;
      e.stopPropagation();
      e.preventDefault();
      closeMenus();

      const startX = e.clientX;
      const startY = e.clientY;
      const origRect = panel.getBoundingClientRect();
      let activeDrop = null;

      shield.setPointerCapture(e.pointerId);

      function onMove(ev) {
        if (window.TSH_Overlay && typeof window.TSH_Overlay.drawDragOutline === 'function') {
          const offsetX = ev.clientX - startX;
          const offsetY = ev.clientY - startY;
          window.TSH_Overlay.drawDragOutline({
            left: origRect.left + offsetX,
            top: origRect.top + offsetY,
            width: origRect.width,
            height: origRect.height
          }, `Moving: ${panel.id || 'Tiled Area'}`);
        }
        if (window.TSH_LayoutBridge && typeof window.TSH_LayoutBridge.previewTiledMove === 'function') {
          activeDrop = window.TSH_LayoutBridge.previewTiledMove(panel, ev.clientX, ev.clientY);
        }
      }

      function onUp(ev) {
        shield.releasePointerCapture(ev.pointerId);
        shield.removeEventListener('pointermove', onMove);
        shield.removeEventListener('pointerup', onUp);
        if (window.TSH_Overlay) window.TSH_Overlay.clear();
        if (activeDrop && window.TSH_LayoutBridge && typeof window.TSH_LayoutBridge.executeTiledMove === 'function') {
          window.TSH_LayoutBridge.executeTiledMove(panel, activeDrop);
        }
      }

      shield.addEventListener('pointermove', onMove);
      shield.addEventListener('pointerup', onUp);
    });
  };

  /**
   * Binds hover, drag, and button events to a newly created splitter element.
   */
  ns._bindSplitterEvents = function (splitter) {
    // Hover styling
    splitter.addEventListener('mouseenter', () => {
      if (!splitter.dataset.dragging) {
        splitter.style.backgroundColor = cfg.SPLITTER_HOVER_COLOR;
      }
    });

    splitter.addEventListener('mouseleave', () => {
      if (!splitter.dataset.dragging) {
        splitter.style.backgroundColor = cfg.SPLITTER_COLOR;
      }
    });

    // Collapse buttons
    splitter.querySelectorAll('.tsh-splitter-btn').forEach((btn) => {
      btn.addEventListener('mousedown', (e) => e.stopPropagation());
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        ns.collapseSplitter(splitter, btn.dataset.dir);
      });
    });

    // Drag resizing
    splitter.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return; // Left-click only
      e.preventDefault();
      closeMenus();

      const parent = splitter.parentElement;
      const prevPanel = splitter.previousElementSibling;
      const nextPanel = splitter.nextElementSibling;
      if (!parent || !prevPanel || !nextPanel) return;

      const isHoriz = parent.classList.contains('tsh-split-horizontal');
      const parentRect = parent.getBoundingClientRect();
      const panels = Array.from(parent.children).filter((c) => c.dataset.tshRole === 'panel');
      const totalSplitterPx = (panels.length - 1) * cfg.SPLITTER_THICKNESS_PX;
      const availablePx = (isHoriz ? parentRect.width : parentRect.height) - totalSplitterPx;

      if (availablePx <= 0) return;

      const startCoord = isHoriz ? e.clientX : e.clientY;
      const startPrevRatio = parseFloat(prevPanel.dataset.tshRatio) || 50;
      const startNextRatio = parseFloat(nextPanel.dataset.tshRatio) || 50;
      const combinedRatio = startPrevRatio + startNextRatio;
      const minRatio = (cfg.MIN_PANEL_SIZE_PX / availablePx) * 100;

      splitter.dataset.dragging = 'true';
      splitter.style.backgroundColor = cfg.SPLITTER_ACTIVE_COLOR;
      document.body.style.cursor = isHoriz ? 'col-resize' : 'row-resize';

      function onMouseMove(moveEvent) {
        const currentCoord = isHoriz ? moveEvent.clientX : moveEvent.clientY;
        const deltaPx = currentCoord - startCoord;
        const deltaRatio = (deltaPx / availablePx) * 100;

        let newPrevRatio = startPrevRatio + deltaRatio;
        let newNextRatio = combinedRatio - newPrevRatio;

        // Enforce minimum panel size constraints
        if (newPrevRatio < minRatio) {
          newPrevRatio = Math.min(minRatio, combinedRatio / 2);
          newNextRatio = combinedRatio - newPrevRatio;
        } else if (newNextRatio < minRatio) {
          newNextRatio = Math.min(minRatio, combinedRatio / 2);
          newPrevRatio = combinedRatio - newNextRatio;
        }

        prevPanel.dataset.tshRatio = newPrevRatio.toFixed(6);
        nextPanel.dataset.tshRatio = newNextRatio.toFixed(6);

        prevPanel.style.flex = `0 0 calc(${newPrevRatio}% - ${(totalSplitterPx * (newPrevRatio / 100)).toFixed(3)}px)`;
        nextPanel.style.flex = `0 0 calc(${newNextRatio}% - ${(totalSplitterPx * (newNextRatio / 100)).toFixed(3)}px)`;
      }

      function onMouseUp() {
        delete splitter.dataset.dragging;
        splitter.style.backgroundColor = cfg.SPLITTER_COLOR;
        document.body.style.cursor = '';
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
      }

      document.addEventListener('mousemove', onMouseMove);
      document.addEventListener('mouseup', onMouseUp);
    });
  };

  /**
   * Global contextmenu delegate for TSH panels and splitters.
   */
  document.addEventListener('contextmenu', (e) => {
    const isUiConfigActive = document.body.classList.contains('tsh-ui-config-active');

    const splitter = e.target.closest('.tsh-splitter');
    if (splitter) {
      e.preventDefault();
      if (window.TSH_MenuBuilder && typeof window.TSH_MenuBuilder.showTiledMenu === 'function') {
        window.TSH_MenuBuilder.showTiledMenu(e.clientX, e.clientY, splitter);
      }
      return;
    }

    // Only intercept panel right-clicks when UI-config-key (Space) is held
    if (!isUiConfigActive) return;

    const panel = e.target.closest('.tsh-panel');
    if (panel) {
      e.preventDefault();
      if (window.TSH_MenuBuilder && typeof window.TSH_MenuBuilder.showTiledMenu === 'function') {
        window.TSH_MenuBuilder.showTiledMenu(e.clientX, e.clientY, panel);
      }
    }
  });

})(window.TSH_Splitter, window.TSH_SPLITTER_CONFIG);