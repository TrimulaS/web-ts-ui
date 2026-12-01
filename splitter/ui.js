/**
 * TSH-WebUI: Splitter UI & Interaction Layer
 * Manages pointer dragging, collapse button triggers, tiled overlay bars, and RMB context menus.
 */
(function (ns, cfg) {
  'use strict';

  let activeMenu = null;

  function closeContextMenu() {
    if (activeMenu) {
      activeMenu.remove();
      activeMenu = null;
    }
  }

  // Close RMB menu on outside click or Escape key
  document.addEventListener('mousedown', (e) => {
    if (activeMenu && !activeMenu.contains(e.target)) {
      closeContextMenu();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeContextMenu();
    }

    if (e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    const configuredKey = (window.TSH_SettingsStore && window.TSH_SettingsStore.get('hotkeyTiledOverlay')) || 'Space';
    if (e.code === configuredKey || e.key === configuredKey) {
      e.preventDefault();
      document.body.classList.add('tsh-show-tiled-bars');
    }
  });

  document.addEventListener('keyup', (e) => {
    const configuredKey = (window.TSH_SettingsStore && window.TSH_SettingsStore.get('hotkeyTiledOverlay')) || 'Space';
    if (e.code === configuredKey || e.key === configuredKey) {
      document.body.classList.remove('tsh-show-tiled-bars');
    }
  });

  window.addEventListener('blur', () => {
    document.body.classList.remove('tsh-show-tiled-bars');
  });

  /**
   * Drag-to-Dock or Center-Swap handler for Tiled Panel Overlay Bars.
   */
  ns._bindTiledOverlayBar = function (panel, bar) {
    bar.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || panel.dataset.tshRole === 'host') return;
      e.stopPropagation();
      e.preventDefault();
      closeContextMenu();

      let activeDrop = null;
      bar.setPointerCapture(e.pointerId);

      function onMove(ev) {
        if (window.TSH_LayoutBridge && typeof window.TSH_LayoutBridge.previewTiledMove === 'function') {
          activeDrop = window.TSH_LayoutBridge.previewTiledMove(panel, ev.clientX, ev.clientY);
        }
      }

      function onUp(ev) {
        bar.releasePointerCapture(ev.pointerId);
        bar.removeEventListener('pointermove', onMove);
        bar.removeEventListener('pointerup', onUp);
        if (window.TSH_Overlay) window.TSH_Overlay.clear();

        if (activeDrop && window.TSH_LayoutBridge) {
          window.TSH_LayoutBridge.executeTiledMove(panel, activeDrop);
        }
      }

      bar.addEventListener('pointermove', onMove);
      bar.addEventListener('pointerup', onUp);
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
      closeContextMenu();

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
   * Builds and displays the custom RMB popup menu.
   */
  function showContextMenu(x, y, target) {
    closeContextMenu();

    const menu = document.createElement('div');
    menu.className = 'tsh-context-menu';

    const isSplitter = target.dataset.tshRole === 'splitter';
    const header = document.createElement('div');
    header.className = 'tsh-menu-header tsh-badge-tiled';
    header.textContent = isSplitter ? 'TILED SPLITTER' : 'TILED PANEL';
    menu.appendChild(header);

    if (isSplitter) {
      // Option: Toggle collapse buttons
      const btnToggle = document.createElement('div');
      btnToggle.className = 'tsh-menu-item';
      const currentlyHidden = target.querySelector('.tsh-splitter-btn')?.classList.contains('tsh-hidden');
      btnToggle.textContent = currentlyHidden ? 'Show Collapse Buttons' : 'Hide Collapse Buttons';
      btnToggle.onclick = () => {
        ns.setButtonsVisible(target, currentlyHidden);
        closeContextMenu();
      };
      menu.appendChild(btnToggle);

      // Option: Reset 50/50
      const btnReset = document.createElement('div');
      btnReset.className = 'tsh-menu-item';
      btnReset.textContent = 'Equalize Adjacent (50 / 50)';
      btnReset.onclick = () => {
        ns.redistributeSpace(target, 50);
        closeContextMenu();
      };
      menu.appendChild(btnReset);

      // Option: Flip parent orientation
      const btnFlip = document.createElement('div');
      btnFlip.className = 'tsh-menu-item';
      btnFlip.textContent = 'Flip Orientation (H ↔ V)';
      btnFlip.onclick = () => {
        ns.toggleOrientation(target.parentElement);
        closeContextMenu();
      };
      menu.appendChild(btnFlip);

      // Option: Equalize All Sibling Panels
      const btnEqualAll = document.createElement('div');
      btnEqualAll.className = 'tsh-menu-item';
      btnEqualAll.textContent = 'Equalize All Sibling Panels';
      btnEqualAll.onclick = () => {
        ns.equalizeAllPanels(target.parentElement);
        closeContextMenu();
      };
      menu.appendChild(btnEqualAll);

      // Option: Swap Adjacent Panels
      const btnSwap = document.createElement('div');
      btnSwap.className = 'tsh-menu-item';
      btnSwap.textContent = 'Swap Adjacent Panels';
      btnSwap.onclick = () => {
        ns.swapPanels(target);
        closeContextMenu();
      };
      menu.appendChild(btnSwap);
    } else {
      // Panel Menu: Split Horizontally with Spinner
      const itemHoriz = document.createElement('div');
      itemHoriz.className = 'tsh-menu-item';
      const labelH = document.createElement('span');
      labelH.textContent = 'Split Horizontally';
      const spinH = document.createElement('input');
      spinH.type = 'number';
      spinH.min = '2';
      spinH.max = '12';
      spinH.value = '2';
      spinH.className = 'tsh-menu-spinner';
      spinH.onclick = (e) => e.stopPropagation();
      spinH.onmousedown = (e) => e.stopPropagation();

      itemHoriz.appendChild(labelH);
      itemHoriz.appendChild(spinH);
      itemHoriz.onclick = () => {
        const count = Math.max(2, parseInt(spinH.value, 10) || 2);
        ns.split(target, 'horizontal', count);
        closeContextMenu();
      };
      menu.appendChild(itemHoriz);

      // Panel Menu: Split Vertically with Spinner
      const itemVert = document.createElement('div');
      itemVert.className = 'tsh-menu-item';
      const labelV = document.createElement('span');
      labelV.textContent = 'Split Vertically';
      const spinV = document.createElement('input');
      spinV.type = 'number';
      spinV.min = '2';
      spinV.max = '12';
      spinV.value = '2';
      spinV.className = 'tsh-menu-spinner';
      spinV.onclick = (e) => e.stopPropagation();
      spinV.onmousedown = (e) => e.stopPropagation();

      itemVert.appendChild(labelV);
      itemVert.appendChild(spinV);
      itemVert.onclick = () => {
        const count = Math.max(2, parseInt(spinV.value, 10) || 2);
        ns.split(target, 'vertical', count);
        closeContextMenu();
      };
      menu.appendChild(itemVert);

      // Sliding Catalog Submenu (Mount Content ▸)
      if (window.TSH_WidgetCatalog && !target.classList.contains('tsh-split-horizontal') && !target.classList.contains('tsh-split-vertical')) {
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
              // Preserve overlay bar while clearing old content
              const bar = target.querySelector(':scope > .tsh-tiled-overlay-bar');
              target.innerHTML = '';
              if (bar) target.appendChild(bar);
              const inst = window.TSH_WidgetCatalog.createInstance(tpl.id);
              target.appendChild(inst.element);
              closeContextMenu();
            };
            sub2.appendChild(leafItem);
          });

          catItem.appendChild(sub2);
          sub1.appendChild(catItem);
        });

        mountItem.appendChild(sub1);
        menu.appendChild(mountItem);
      }

      // Pop Out Panel to Floating Window or Spawn Floating Window inside Panel
      if (window.TSH_LayoutBridge && window.TSH_Stacked) {
        const divFloat = document.createElement('div');
        divFloat.className = 'tsh-menu-divider';
        menu.appendChild(divFloat);

        const hasMountableContent = Array.from(target.childNodes).some(
          (n) => !(n instanceof HTMLElement && n.classList.contains('tsh-tiled-overlay-bar'))
        );

        if (target.dataset.tshRole !== 'host' && hasMountableContent) {
          const itemUndock = document.createElement('div');
          itemUndock.className = 'tsh-menu-item';
          itemUndock.textContent = 'Pop Out to Floating Window';
          itemUndock.onclick = () => {
            window.TSH_LayoutBridge.undockPanelToWindow(target, target.id || 'Floating Panel');
            closeContextMenu();
          };
          menu.appendChild(itemUndock);
        }

        const itemNewWin = document.createElement('div');
        itemNewWin.className = 'tsh-menu-item';
        itemNewWin.textContent = 'New Floating Window Here';
        itemNewWin.onclick = () => {
          const tpl = window.TSH_WidgetCatalog ? window.TSH_WidgetCatalog.getAll()[0] : null;
          const content = tpl ? window.TSH_WidgetCatalog.createInstance(tpl.id).element : 'Empty Window';
          window.TSH_Stacked.createWindow(target, {
            title: tpl ? tpl.name : 'Window',
            width: 300,
            height: 240,
            content
          });
          closeContextMenu();
        };
        menu.appendChild(itemNewWin);
      }

      // Flip parent orientation if inside a split
      if (target.parentElement && target.parentElement.dataset.tshRole) {
        const div1 = document.createElement('div');
        div1.className = 'tsh-menu-divider';
        menu.appendChild(div1);

        const itemFlip = document.createElement('div');
        itemFlip.className = 'tsh-menu-item';
        itemFlip.textContent = 'Flip Parent Orientation';
        itemFlip.onclick = () => {
          ns.toggleOrientation(target.parentElement);
          closeContextMenu();
        };
        menu.appendChild(itemFlip);
      }

      // Remove Panel (only if not root host)
      if (target.dataset.tshRole !== 'host') {
        const div2 = document.createElement('div');
        div2.className = 'tsh-menu-divider';
        menu.appendChild(div2);

        const itemRemove = document.createElement('div');
        itemRemove.className = 'tsh-menu-item tsh-danger';
        itemRemove.textContent = 'Remove Panel';
        itemRemove.onclick = () => {
          ns.removePanel(target);
          closeContextMenu();
        };
        menu.appendChild(itemRemove);
      }
    }

    document.body.appendChild(menu);

    // Keep menu inside viewport bounds
    const rect = menu.getBoundingClientRect();
    const posX = (x + rect.width > window.innerWidth) ? window.innerWidth - rect.width - 8 : x;
    const posY = (y + rect.height > window.innerHeight) ? window.innerHeight - rect.height - 8 : y;
    menu.style.left = `${Math.max(4, posX)}px`;
    menu.style.top = `${Math.max(4, posY)}px`;

    activeMenu = menu;
  }

  /**
   * Global contextmenu delegate for TSH panels and splitters.
   */
  document.addEventListener('contextmenu', (e) => {
    if (cfg.REQUIRE_CTRL_FOR_RMB && !e.ctrlKey) return;

    // Allow native browser context menu (Cut/Copy/Paste) inside editable areas or form inputs
    if (e.target.closest('[contenteditable="true"], input, textarea')) {
      return;
    }

    const splitter = e.target.closest('.tsh-splitter');
    if (splitter) {
      e.preventDefault();
      showContextMenu(e.clientX, e.clientY, splitter);
      return;
    }

    const panel = e.target.closest('.tsh-panel');
    if (panel) {
      e.preventDefault();
      showContextMenu(e.clientX, e.clientY, panel);
    }
  });

})(window.TSH_Splitter, window.TSH_SPLITTER_CONFIG);