/**
 * TSH-WebUI: Splitter UI & Interaction Layer
 * Manages pointer dragging, collapse button triggers, tiled drag shields, adaptive tiled bars, and RMB context menu delegation.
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

  /**
   * Positions leaf panel grab bars along the longest visible inner edge whenever
   * any panel border is clipped off-screen relative to hostDiv.
   */
  ns.refreshAdaptiveTiledBars = function () {
    const rootHost = document.getElementById('hostDiv') || document.querySelector('.tsh-host');
    if (!rootHost) return;
    const hostRect = rootHost.getBoundingClientRect();

    document.querySelectorAll('.tsh-panel:not(.tsh-split-horizontal):not(.tsh-split-vertical)').forEach((panel) => {
      const bar = panel.querySelector(':scope > .tsh-tiled-drag-shield > .tsh-tiled-overlay-bar');
      if (!bar) return;

      const pRect = panel.getBoundingClientRect();
      // Compute visible intersection with root hostDiv
      const visLeft = Math.max(hostRect.left, pRect.left);
      const visRight = Math.min(hostRect.right, pRect.right);
      const visTop = Math.max(hostRect.top, pRect.top);
      const visBottom = Math.min(hostRect.bottom, pRect.bottom);

      const visW = visRight - visLeft;
      const visH = visBottom - visTop;

      // Fully hidden / covered outside host bounds -> hide bar until parent is moved back
      if (visW <= 4 || visH <= 4) {
        bar.style.display = 'none';
        return;
      }

      bar.style.display = 'flex';
      bar.style.cssText = 'display: flex;';
      const label = panel.id || 'Tiled Area';

      const topClipped = pRect.top < hostRect.top - 1;
      const bottomClipped = pRect.bottom > hostRect.bottom + 1;
      const leftClipped = pRect.left < hostRect.left - 1;
      const rightClipped = pRect.right > hostRect.right + 1;

      // Standard unclipped top bar
      if (!topClipped && !leftClipped && !rightClipped) {
        bar.style.top = '0px';
        bar.style.left = '0px';
        bar.style.right = '0px';
        bar.style.height = '20px';
        bar.textContent = label;
        return;
      }

      // Clipped: dock grab strip along the longest visible inner border
      const offsetTop = Math.max(0, visTop - pRect.top);
      const offsetLeft = Math.max(0, visLeft - pRect.left);

      if (visH >= visW) {
        bar.style.top = `${offsetTop}px`;
        bar.style.height = `${visH}px`;
        bar.style.width = '18px';
        bar.textContent = '⋮';
        if (leftClipped) {
          bar.style.right = `${Math.max(0, pRect.right - visRight)}px`;
        } else {
          bar.style.left = `${offsetLeft}px`;
        }
      } else {
        bar.style.left = `${offsetLeft}px`;
        bar.style.width = `${visW}px`;
        bar.style.height = '18px';
        bar.textContent = label;
        if (topClipped) {
          bar.style.bottom = `${Math.max(0, pRect.bottom - visBottom)}px`;
        } else {
          bar.style.top = `${offsetTop}px`;
        }
      }
    });
  };

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeMenus();
    }

    if (isTypingTarget(e)) return;
    const keyName = (window.TSH_SettingsStore && window.TSH_SettingsStore.get('hotkeyTiledOverlay')) || 'Space';
    if (e.code === keyName || e.key === keyName) {
      e.preventDefault();
      document.body.classList.add('tsh-ui-config-active');
      ns.refreshAdaptiveTiledBars();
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
   * Drag-to-Dock or Center-Swap handler for Tiled Panel Drag Shields and Overlay Bars.
   */
  ns._bindTiledDragShield = function (panel, shield, bar) {
    function startTiledDrag(handleEl, e) {
      if (e.button !== 0 || panel.dataset.tshRole === 'host') return;
      e.stopPropagation();
      e.preventDefault();
      closeMenus();

      const startX = e.clientX;
      const startY = e.clientY;
      const origRect = panel.getBoundingClientRect();
      let activeDrop = null;

      handleEl.setPointerCapture(e.pointerId);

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
        handleEl.releasePointerCapture(ev.pointerId);
        handleEl.removeEventListener('pointermove', onMove);
        handleEl.removeEventListener('pointerup', onUp);
        if (window.TSH_Overlay) window.TSH_Overlay.clear();
        if (activeDrop && window.TSH_LayoutBridge && typeof window.TSH_LayoutBridge.executeTiledMove === 'function') {
          window.TSH_LayoutBridge.executeTiledMove(panel, activeDrop);
        }
        ns.refreshAdaptiveTiledBars();
      }

      handleEl.addEventListener('pointermove', onMove);
      handleEl.addEventListener('pointerup', onUp);
    }

    if (shield) {
      shield.addEventListener('pointerdown', (e) => startTiledDrag(shield, e));
    }
    if (bar) {
      bar.addEventListener('pointerdown', (e) => startTiledDrag(bar, e));
    }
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
        ns.refreshAdaptiveTiledBars();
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
        ns.refreshAdaptiveTiledBars();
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
    const floatWin = e.target.closest('.tsh-float-win');

    // If the right-click occurred inside a Floating Window, ONLY treat it as a Tiled Panel
    // if that Tiled Panel is nested *inside* the Floating Window (not the background host behind it).
    if (floatWin && (!panel || !floatWin.contains(panel))) {
      return;
    }

    if (panel) {
      e.preventDefault();
      if (window.TSH_MenuBuilder && typeof window.TSH_MenuBuilder.showTiledMenu === 'function') {
        window.TSH_MenuBuilder.showTiledMenu(e.clientX, e.clientY, panel);
      }
    }
  });

})(window.TSH_Splitter, window.TSH_SPLITTER_CONFIG);