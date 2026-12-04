/**
 * TSH-WebUI: Stacked Layout UI & Interaction Layer
 * - Whole-area dragging & s-shade highlighting when UI-config-key (Space) is held
 * - Dynamic Shift-key docking switch mid-drag + live drag frame outline
 * - Adaptive edge-peek strip drag & context menu
 * - UI context menu gated by UI-config-key so inner widgets & nested tiled panels keep their right-click
 */
(function (ns, cfg) {
  'use strict';

  ns._bindWindowEvents = function (winEl, header, shield, edgeStrip) {
    winEl.addEventListener('pointerdown', () => {
      ns.bringToFront(winEl);
    });

    function startWindowDrag(handleEl, e) {
      if (e.button !== 0) return;
      e.stopPropagation();
      e.preventDefault();
      ns.bringToFront(winEl);
      if (window.TSH_MenuBuilder) window.TSH_MenuBuilder.close();

      const startX = e.clientX;
      const startY = e.clientY;
      const origLeft = parseFloat(winEl.style.left) || 0;
      const origTop = parseFloat(winEl.style.top) || 0;
      const winTitle = winEl.querySelector('.tsh-win-title')?.textContent || 'Floating Window';
      let moved = false;
      let activeDropTarget = null;
      let lastClientX = e.clientX;
      let lastClientY = e.clientY;
      let dockModifierHeld = false;

      const getDockModKey = () => (window.TSH_SettingsStore && window.TSH_SettingsStore.get('hotkeyDockModifier')) || 'Shift';

      function isDockModEvent(ev) {
        const mod = getDockModKey();
        if (mod === 'Shift') return ev.shiftKey;
        if (mod === 'Control') return ev.ctrlKey;
        if (mod === 'Alt') return ev.altKey;
        return ev.shiftKey;
      }

      function updateDragVisuals(clientX, clientY, isDocking) {
        if (window.TSH_Overlay) {
          window.TSH_Overlay.drawDragOutline(winEl.getBoundingClientRect(), `${isDocking ? 'Docking' : 'Moving'}: ${winTitle}`);
        }
        if (isDocking && window.TSH_LayoutBridge && typeof window.TSH_LayoutBridge.previewDock === 'function') {
          activeDropTarget = window.TSH_LayoutBridge.previewDock(winEl, clientX, clientY);
        } else if (window.TSH_Overlay) {
          window.TSH_Overlay.clearDropZone();
          activeDropTarget = null;
        }
      }

      function onKeyToggleDock(kev) {
        if (!moved) return;
        const mod = getDockModKey();
        if (kev.key === mod || (mod === 'Control' && kev.key === 'Control')) {
          dockModifierHeld = kev.type === 'keydown';
          updateDragVisuals(lastClientX, lastClientY, dockModifierHeld);
        }
      }

      document.addEventListener('keydown', onKeyToggleDock);
      document.addEventListener('keyup', onKeyToggleDock);
      handleEl.setPointerCapture(e.pointerId);

      function onMove(ev) {
        lastClientX = ev.clientX;
        lastClientY = ev.clientY;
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
          dockModifierHeld = isDockModEvent(ev);
          updateDragVisuals(ev.clientX, ev.clientY, dockModifierHeld);
          if (window.TSH_Splitter?.refreshAdaptiveTiledBars) {
            window.TSH_Splitter.refreshAdaptiveTiledBars();
          }
        }
      }

      function onUp(ev) {
        handleEl.releasePointerCapture(ev.pointerId);
        handleEl.removeEventListener('pointermove', onMove);
        handleEl.removeEventListener('pointerup', onUp);
        document.removeEventListener('keydown', onKeyToggleDock);
        document.removeEventListener('keyup', onKeyToggleDock);

        if (window.TSH_Overlay) {
          window.TSH_Overlay.clear();
        }
        if (activeDropTarget && window.TSH_LayoutBridge) {
          window.TSH_LayoutBridge.executeDock(winEl, activeDropTarget);
        }
      }

      handleEl.addEventListener('pointermove', onMove);
      handleEl.addEventListener('pointerup', onUp);
    }

    // Bind drag to top title bar, full-area UI-config-key shield, and adaptive edge-peek strip
    header.addEventListener('pointerdown', (e) => startWindowDrag(header, e));
    if (shield) {
      shield.addEventListener('pointerdown', (e) => startWindowDrag(shield, e));
    }
    if (edgeStrip) {
      edgeStrip.addEventListener('pointerdown', (e) => startWindowDrag(edgeStrip, e));
      edgeStrip.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        ns.bringToFront(winEl);
        if (window.TSH_MenuBuilder) {
          window.TSH_MenuBuilder.showStackedMenu(e.clientX, e.clientY, winEl);
        }
      });
    }

    // UI Context Menu: works on header RMB OR anywhere on window when UI-config-key is active
    header.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      ns.bringToFront(winEl);
      if (window.TSH_MenuBuilder) {
        window.TSH_MenuBuilder.showStackedMenu(e.clientX, e.clientY, winEl);
      }
    });

    winEl.addEventListener('contextmenu', (e) => {
      const nestedTiled = e.target.closest('.tsh-panel, .tsh-splitter');
      if (nestedTiled && winEl.contains(nestedTiled)) {
        return; // Let splitter/ui.js handle nested tiled panels inside this window
      }

      if (document.body.classList.contains('tsh-ui-config-active')) {
        e.preventDefault();
        e.stopPropagation();
        ns.bringToFront(winEl);
        if (window.TSH_MenuBuilder) {
          window.TSH_MenuBuilder.showStackedMenu(e.clientX, e.clientY, winEl);
        }
      }
    });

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
          if (window.TSH_Splitter?.refreshAdaptiveTiledBars) {
            window.TSH_Splitter.refreshAdaptiveTiledBars();
          }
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