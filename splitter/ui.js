/**
 * TSH-WebUI: Splitter UI & Interaction Layer
 * Manages pointer dragging, collapse button triggers, and RMB context menus.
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
    if (e.key === 'Escape') closeContextMenu();
  });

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
    header.className = 'tsh-menu-header';
    header.textContent = isSplitter ? 'Splitter Options' : 'Panel Options';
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