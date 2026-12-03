/**
 * TSH-WebUI: Stacked Layout UI & Interaction Layer
 * Full-header & drag-shield dragging (with configurable modifier overlay docking),
 * RMB context menu delegation to TSH_MenuBuilder, and 8-way resize.
 */
(function (ns, cfg) {
  'use strict';

  function closeMenus() {
    if (window.TSH_MenuBuilder && typeof window.TSH_MenuBuilder.close === 'function') {
      window.TSH_MenuBuilder.close();
    }
  }

  /**
   * Checks whether the configured dock modifier key (default: 'Shift') is pressed on the pointer event.
   */
  function isDockModifierPressed(ev) {
    const mod = (window.TSH_SettingsStore && window.TSH_SettingsStore.get('hotkeyDockModifier')) || 'Shift';
    switch (mod) {
      case 'Control':
      case 'Ctrl':
        return ev.ctrlKey;
      case 'Alt':
        return ev.altKey;
      case 'Meta':
        return ev.metaKey;
      case 'Shift':
      default:
        return ev.shiftKey;
    }
  }

  /**
   * Attaches shared drag-to-move, modifier-docking, and RMB context menu handlers
   * to a drag handle element (header or .tsh-stacked-drag-shield).
   */
  function attachDragAndMenuHandlers(handleEl, winEl) {
    if (!handleEl) return;

    handleEl.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      e.preventDefault();
      ns.bringToFront(winEl);
      closeMenus();

      const startX = e.clientX;
      const startY = e.clientY;
      const origLeft = parseFloat(winEl.style.left) || 0;
      const origTop = parseFloat(winEl.style.top) || 0;
      let moved = false;
      let activeDropTarget = null;

      handleEl.setPointerCapture(e.pointerId);

      function onMove(ev) {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (!moved && Math.hypot(dx, dy) > 3) {
          moved = true;
          if (winEl.dataset.maximized === 'true') {
            ns.toggleMaximize(winEl);
          }
        }
        if (moved) {
          ns.setBounds(winEl, { x: origLeft + dx, y: origTop + dy }, true);

          // If configured dock modifier is held and LayoutBridge + Overlay are active, preview Tiled drop zones
          if (isDockModifierPressed(ev) && window.TSH_LayoutBridge && typeof window.TSH_LayoutBridge.previewDock === 'function') {
            activeDropTarget = window.TSH_LayoutBridge.previewDock(winEl, ev.clientX, ev.clientY);
          } else if (window.TSH_Overlay) {
            window.TSH_Overlay.clear();
            activeDropTarget = null;
          }
        }
      }

      function onUp(ev) {
        handleEl.releasePointerCapture(ev.pointerId);
        handleEl.removeEventListener('pointermove', onMove);
        handleEl.removeEventListener('pointerup', onUp);

        if (window.TSH_Overlay) {
          window.TSH_Overlay.clear();
        }
        if (activeDropTarget && window.TSH_LayoutBridge) {
          window.TSH_LayoutBridge.executeDock(winEl, activeDropTarget);
        }
      }

      handleEl.addEventListener('pointermove', onMove);
      handleEl.addEventListener('pointerup', onUp);
    });

    handleEl.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      ns.bringToFront(winEl);
      if (window.TSH_MenuBuilder && typeof window.TSH_MenuBuilder.showStackedMenu === 'function') {
        window.TSH_MenuBuilder.showStackedMenu(e.clientX, e.clientY, winEl);
      }
    });
  }

  ns._bindWindowEvents = function (winEl, header) {
    winEl.addEventListener('pointerdown', () => {
      ns.bringToFront(winEl);
    });

    // Prevent background tiled panels from intercepting right-clicks inside floating windows
    winEl.addEventListener('contextmenu', (e) => {
      e.stopPropagation();
    });

    // Bind shared drag & RMB menu to both header and .tsh-stacked-drag-shield
    const dragShield = winEl.querySelector('.tsh-stacked-drag-shield');
    attachDragAndMenuHandlers(header, winEl);
    attachDragAndMenuHandlers(dragShield, winEl);

    header.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      ns.toggleMaximize(winEl);
    });

    // 8-Direction Resize Handles
    winEl.querySelectorAll('.tsh-resizer').forEach((handle) => {
      handle.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || winEl.dataset.maximized === 'true') return;
        e.stopPropagation();
        e.preventDefault();
        ns.bringToFront(winEl);

        const dir = handle.dataset.resizeDir;
        const startX = e.clientX;
        const startY = e.clientY;
        const startLeft = parseFloat(winEl.style.left) || 0;
        const startTop = parseFloat(winEl.style.top) || 0;
        const startW = parseFloat(winEl.style.width) || cfg.DEFAULT_WIDTH_PX;
        const startH = parseFloat(winEl.style.height) || cfg.DEFAULT_HEIGHT_PX;

        handle.setPointerCapture(e.pointerId);

        function onResizeMove(ev) {
          const dx = ev.clientX - startX;
          const dy = ev.clientY - startY;

          let nextX = startLeft;
          let nextY = startTop;
          let nextW = startW;
          let nextH = startH;

          if (dir.includes('e')) nextW = startW + dx;
          if (dir.includes('s')) nextH = startH + dy;
          if (dir.includes('w')) {
            const possibleW = startW - dx;
            if (possibleW >= cfg.MIN_WIDTH_PX) {
              nextW = possibleW;
              nextX = startLeft + dx;
            }
          }
          if (dir.includes('n')) {
            const possibleH = startH - dy;
            if (possibleH >= cfg.MIN_HEIGHT_PX) {
              nextH = possibleH;
              nextY = startTop + dy;
            }
          }

          ns.setBounds(winEl, { x: nextX, y: nextY, width: nextW, height: nextH }, true);
        }

        function onResizeUp(ev) {
          handle.releasePointerCapture(ev.pointerId);
          handle.removeEventListener('pointermove', onResizeMove);
          handle.removeEventListener('pointerup', onResizeUp);
        }

        handle.addEventListener('pointermove', onResizeMove);
        handle.addEventListener('pointerup', onResizeUp);
      });
    });
  };

})(window.TSH_Stacked, window.TSH_STACKED_CONFIG);