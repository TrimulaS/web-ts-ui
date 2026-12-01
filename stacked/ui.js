/**
 * TSH-WebUI: Stacked Layout UI & Interaction Layer
 * Full-header drag (with configurable modifier overlay docking), header RMB context menu, and 8-way resize.
 */
(function (ns, cfg) {
  'use strict';

  let activeWinMenu = null;

  function closeWinMenu() {
    if (activeWinMenu) {
      activeWinMenu.remove();
      activeWinMenu = null;
    }
  }

  document.addEventListener('pointerdown', (e) => {
    if (activeWinMenu && !activeWinMenu.contains(e.target)) {
      closeWinMenu();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeWinMenu();
    }
  });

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

  function showWindowMenu(x, y, winEl) {
    closeWinMenu();

    const menu = document.createElement('div');
    menu.className = 'tsh-context-menu';

    const header = document.createElement('div');
    header.className = 'tsh-menu-header tsh-badge-stacked';
    header.textContent = 'STACKED LAYER';
    menu.appendChild(header);

    const addOption = (label, onClick, isDanger = false) => {
      const item = document.createElement('div');
      item.className = 'tsh-menu-item' + (isDanger ? ' tsh-danger' : '');
      item.textContent = label;
      item.onclick = () => {
        onClick();
        closeWinMenu();
      };
      menu.appendChild(item);
    };

    const isMax = winEl.dataset.maximized === 'true';
    addOption(isMax ? 'Restore Size' : 'Maximize Window', () => ns.toggleMaximize(winEl));
    addOption('Bring to Front', () => ns.bringToFront(winEl));
    addOption('Send to Back', () => ns.sendToBack(winEl));

    // Recursive Tiled Splitting inside this Floating Window
    if (window.TSH_Splitter) {
      const divSplit = document.createElement('div');
      divSplit.className = 'tsh-menu-divider';
      menu.appendChild(divSplit);

      addOption('Split Window Horizontally', () => ns.splitWindow(winEl, 'horizontal', 2));
      addOption('Split Window Vertically', () => ns.splitWindow(winEl, 'vertical', 2));
    }

    // Sliding Catalog Submenu (Mount Content ▸)
    if (window.TSH_WidgetCatalog) {
      const divCat = document.createElement('div');
      divCat.className = 'tsh-menu-divider';
      menu.appendChild(divCat);

      const mountItem = document.createElement('div');
      mountItem.className = 'tsh-menu-item tsh-menu-has-sub';
      mountItem.innerHTML = '<span>Mount Content</span><span>▸</span>';

      const sub1 = document.createElement('div');
      sub1.className = 'tsh-submenu';

      window.TSH_WidgetCatalog.getGrouped().forEach((group) => {
        const catItem = document.createElement('div');
        catItem.className = 'tsh-menu-item tsh-menu-has-sub';
        catItem.innerHTML = `<span>${group.label}</span><span>▸</span>`;

        const sub2 = document.createElement('div');
        sub2.className = 'tsh-submenu';

        group.items.forEach((tpl) => {
          const leafItem = document.createElement('div');
          leafItem.className = 'tsh-menu-item';
          leafItem.textContent = tpl.name;
          leafItem.onclick = (ev) => {
            ev.stopPropagation();
            const body = winEl.querySelector('.tsh-win-body');
            if (body) {
              body.classList.remove('tsh-host', 'tsh-panel', 'tsh-split-horizontal', 'tsh-split-vertical');
              delete body.dataset.tshRole;
              body.style.backgroundColor = '';
              body.innerHTML = '';

              const inst = window.TSH_WidgetCatalog.createInstance(tpl.id);
              body.appendChild(inst.element);

              const titleEl = winEl.querySelector('.tsh-win-title');
              if (titleEl) titleEl.textContent = tpl.name;
            }
            closeWinMenu();
          };
          sub2.appendChild(leafItem);
        });

        catItem.appendChild(sub2);
        sub1.appendChild(catItem);
      });

      mountItem.appendChild(sub1);
      menu.appendChild(mountItem);
    }

    // Bridge Docking Option
    if (window.TSH_LayoutBridge && typeof window.TSH_LayoutBridge.dockWindowToTiled === 'function') {
      const divDock = document.createElement('div');
      divDock.className = 'tsh-menu-divider';
      menu.appendChild(divDock);
      addOption('Dock into Tiled Viewport', () => window.TSH_LayoutBridge.dockWindowToTiled(winEl));
    }

    const divClose = document.createElement('div');
    divClose.className = 'tsh-menu-divider';
    menu.appendChild(divClose);
    addOption('Close Window', () => ns.closeWindow(winEl), true);

    document.body.appendChild(menu);

    const menuRect = menu.getBoundingClientRect();
    const left = Math.min(window.innerWidth - menuRect.width - 8, Math.max(8, x));
    const top = Math.min(window.innerHeight - menuRect.height - 8, Math.max(8, y));

    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
    activeWinMenu = menu;
  }

  ns._bindWindowEvents = function (winEl, header) {
    winEl.addEventListener('pointerdown', () => {
      ns.bringToFront(winEl);
    });

    // Prevent background tiled panels from intercepting right-clicks inside floating windows
    winEl.addEventListener('contextmenu', (e) => {
      e.stopPropagation();
    });

    // Full-header drag (hold configured dock modifier while dragging to trigger Overlay Layer drop-zone docking)
    header.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      e.preventDefault();
      ns.bringToFront(winEl);
      closeWinMenu();

      const startX = e.clientX;
      const startY = e.clientY;
      const origLeft = parseFloat(winEl.style.left) || 0;
      const origTop = parseFloat(winEl.style.top) || 0;
      let moved = false;
      let activeDropTarget = null;

      header.setPointerCapture(e.pointerId);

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
        header.releasePointerCapture(ev.pointerId);
        header.removeEventListener('pointermove', onMove);
        header.removeEventListener('pointerup', onUp);

        if (window.TSH_Overlay) {
          window.TSH_Overlay.clear();
        }
        if (activeDropTarget && window.TSH_LayoutBridge) {
          window.TSH_LayoutBridge.executeDock(winEl, activeDropTarget);
        }
      }

      header.addEventListener('pointermove', onMove);
      header.addEventListener('pointerup', onUp);
    });

    header.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      ns.bringToFront(winEl);
      showWindowMenu(e.clientX, e.clientY, winEl);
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