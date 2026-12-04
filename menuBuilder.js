/**
 * TSH-WebUI: Shared Context Menu Builder
 * Unifies Tiled and Stacked popup menus with t-shade (beige) & s-shade (turquoise) highlights,
 * intuitive split spinners with uniform SVG icons, sliding catalog submenus, and 4-level Z-order controls.
 */
window.TSH_MenuBuilder = (function () {
  'use strict';

  let activeMenu = null;

  const SPLIT_ICONS = {
    // Rectangle with vertical center divider (cuts Left | Right)
    verticalCut: `<svg width="16" height="14" viewBox="0 0 16 14" style="vertical-align:middle; margin-right:6px; flex-shrink:0;">
      <rect x="1" y="1" width="14" height="12" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.4"/>
      <line x1="8" y1="1" x2="8" y2="13" stroke="currentColor" stroke-width="1.4"/>
    </svg>`,
    // Rectangle with horizontal center divider (cuts Top / Bottom)
    horizontalCut: `<svg width="16" height="14" viewBox="0 0 16 14" style="vertical-align:middle; margin-right:6px; flex-shrink:0;">
      <rect x="1" y="1" width="14" height="12" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.4"/>
      <line x1="1" y1="7" x2="15" y2="7" stroke="currentColor" stroke-width="1.4"/>
    </svg>`
  };

  function close() {
    if (activeMenu) {
      activeMenu.remove();
      activeMenu = null;
    }
  }

  document.addEventListener('pointerdown', (e) => {
    if (activeMenu && !activeMenu.contains(e.target)) {
      close();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
  });

  function isShadingEnabled() {
    return window.TSH_SettingsStore ? Boolean(window.TSH_SettingsStore.get('enableAreaShading')) : true;
  }

  function applyShade(el, shadeType) {
    if (!isShadingEnabled() || !shadeType) return;
    el.classList.add(shadeType === 'tiled' ? 'tsh-t-shade' : 'tsh-s-shade');
  }

  function createSpinnerItem(label, iconSvg, shadeType, onApply) {
    const item = document.createElement('div');
    item.className = 'tsh-menu-item';
    applyShade(item, shadeType);

    const leftWrap = document.createElement('span');
    leftWrap.style.display = 'inline-flex';
    leftWrap.style.alignItems = 'center';
    leftWrap.innerHTML = `${iconSvg}<span>${label}</span>`;

    const spin = document.createElement('input');
    spin.type = 'number';
    spin.min = '2';
    spin.max = '12';
    spin.value = '2';
    spin.className = 'tsh-menu-spinner';
    spin.onclick = (e) => e.stopPropagation();
    spin.onmousedown = (e) => e.stopPropagation();
    spin.onpointerdown = (e) => e.stopPropagation();

    item.appendChild(leftWrap);
    item.appendChild(spin);
    item.onclick = () => {
      const count = Math.max(2, parseInt(spin.value, 10) || 2);
      onApply(count);
      close();
    };
    return item;
  }

  function createActionItem(label, shadeType, onClick, isDanger = false) {
    const item = document.createElement('div');
    item.className = 'tsh-menu-item' + (isDanger ? ' tsh-danger' : '');
    applyShade(item, shadeType);
    item.textContent = label;
    item.onclick = () => {
      onClick();
      close();
    };
    return item;
  }

  function createNewWindowItem(localTargetEl) {
    const item = document.createElement('div');
    item.className = 'tsh-menu-item';
    applyShade(item, 'stacked');

    const labelSpan = document.createElement('span');
    labelSpan.textContent = 'New Floating Window';

    const scopeWrap = document.createElement('label');
    scopeWrap.style.display = 'inline-flex';
    scopeWrap.style.alignItems = 'center';
    scopeWrap.style.gap = '3px';
    scopeWrap.style.fontSize = '11px';
    scopeWrap.style.cursor = 'pointer';
    scopeWrap.title = 'Checked [⌂]: Mount in Root Host (hostDiv) | Unchecked: Nest inside clicked area';
    scopeWrap.onclick = (e) => e.stopPropagation();
    scopeWrap.onpointerdown = (e) => e.stopPropagation();

    const chk = document.createElement('input');
    chk.type = 'checkbox';
    chk.checked = true; // Default: mount in root hostDiv
    chk.style.margin = '0';
    chk.style.cursor = 'pointer';

    const sym = document.createElement('span');
    sym.textContent = '⌂';

    scopeWrap.appendChild(chk);
    scopeWrap.appendChild(sym);

    item.appendChild(labelSpan);
    item.appendChild(scopeWrap);

    item.onclick = () => {
      if (window.TSH_Stacked) {
        const rootHost = document.getElementById('hostDiv') || document.querySelector('.tsh-host');
        const targetHost = chk.checked ? rootHost : (localTargetEl || rootHost);
        window.TSH_Stacked.createWindow(targetHost, {
          title: chk.checked ? 'Floating Layer' : 'Nested Layer',
          width: 280,
          height: 190
        });
      }
      close();
    };

    return item;
  }

  function createDivider() {
    const div = document.createElement('div');
    div.className = 'tsh-menu-divider';
    return div;
  }

  function createMountSubmenu(onMountTemplate) {
    if (!window.TSH_WidgetCatalog) return null;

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
          onMountTemplate(tpl);
          close();
        };
        sub2.appendChild(leafItem);
      });

      catItem.appendChild(sub2);
      sub1.appendChild(catItem);
    });

    mountItem.appendChild(sub1);
    return mountItem;
  }

  function createOrderSubmenu(winEl) {
    const orderItem = document.createElement('div');
    orderItem.className = 'tsh-menu-item tsh-menu-has-sub';
    applyShade(orderItem, 'stacked');
    orderItem.innerHTML = '<span>Order</span><span>▸</span>';

    const sub = document.createElement('div');
    sub.className = 'tsh-submenu';

    sub.appendChild(createActionItem('Bring to Front', 'stacked', () => window.TSH_Stacked.bringToFront(winEl)));
    sub.appendChild(createActionItem('Bring Forward', 'stacked', () => window.TSH_Stacked.bringForward(winEl)));
    sub.appendChild(createActionItem('Send Backward', 'stacked', () => window.TSH_Stacked.sendBackward(winEl)));
    sub.appendChild(createActionItem('Send to Back', 'stacked', () => window.TSH_Stacked.sendToBack(winEl)));

    orderItem.appendChild(sub);
    return orderItem;
  }

  function positionAndOpen(menu, x, y) {
    close();
    document.body.appendChild(menu);
    const rect = menu.getBoundingClientRect();
    const posX = (x + rect.width > window.innerWidth) ? window.innerWidth - rect.width - 8 : x;
    const posY = (y + rect.height > window.innerHeight) ? window.innerHeight - rect.height - 8 : y;
    menu.style.left = `${Math.max(4, posX)}px`;
    menu.style.top = `${Math.max(4, posY)}px`;
    activeMenu = menu;
  }

  /**
   * Opens the unified context menu for a Tiled Panel or Tiled Splitter.
   */
  function showTiledMenu(x, y, target) {
    const menu = document.createElement('div');
    menu.className = 'tsh-context-menu';

    const isSplitter = target.dataset.tshRole === 'splitter';
    const header = document.createElement('div');
    header.className = 'tsh-menu-header tsh-badge-tiled';
    header.textContent = isSplitter ? 'TILED SPLITTER' : 'TILED AREA';
    menu.appendChild(header);

    if (isSplitter) {
      const currentlyHidden = target.querySelector('.tsh-splitter-btn')?.classList.contains('tsh-hidden');
      menu.appendChild(createActionItem(
        currentlyHidden ? 'Show Collapse Buttons' : 'Hide Collapse Buttons',
        'tiled',
        () => window.TSH_Splitter.setButtonsVisible(target, currentlyHidden)
      ));
      menu.appendChild(createActionItem('Equalize Adjacent (50 / 50)', 'tiled', () => window.TSH_Splitter.redistributeSpace(target, 50)));
      menu.appendChild(createActionItem('Equalize All Sibling Areas', 'tiled', () => window.TSH_Splitter.equalizeAllPanels(target.parentElement)));
      menu.appendChild(createActionItem('Swap Adjacent Areas', 'tiled', () => window.TSH_Splitter.swapPanels(target)));
      menu.appendChild(createDivider());
      menu.appendChild(createActionItem('Flip Cut Orientation', 'tiled', () => window.TSH_Splitter.toggleOrientation(target.parentElement)));
    } else {
      // Intuitive split names: vertical cut = Left/Right ('horizontal' flex); horizontal cut = Top/Bottom ('vertical' flex)
      menu.appendChild(createSpinnerItem('Split Left / Right', SPLIT_ICONS.verticalCut, 'tiled', (count) => {
        window.TSH_Splitter.split(target, 'horizontal', count);
      }));
      menu.appendChild(createSpinnerItem('Split Top / Bottom', SPLIT_ICONS.horizontalCut, 'tiled', (count) => {
        window.TSH_Splitter.split(target, 'vertical', count);
      }));

      const isLeaf = !target.classList.contains('tsh-split-horizontal') && !target.classList.contains('tsh-split-vertical');
      if (isLeaf) {
        const mountSub = createMountSubmenu((tpl) => {
          const bar = target.querySelector(':scope > .tsh-tiled-overlay-bar');
          const shield = target.querySelector(':scope > .tsh-tiled-drag-shield');
          target.innerHTML = '';
          if (bar) target.appendChild(bar);
          if (shield) target.appendChild(shield);
          const inst = window.TSH_WidgetCatalog.createInstance(tpl.id);
          target.appendChild(inst.element);
        });
        if (mountSub) {
          menu.appendChild(createDivider());
          menu.appendChild(mountSub);
        }
      }

      if (window.TSH_Stacked) {
        menu.appendChild(createDivider());
        menu.appendChild(createNewWindowItem(target));
      }

      if (target.parentElement && target.parentElement.dataset.tshRole) {
        menu.appendChild(createDivider());
        menu.appendChild(createActionItem('Flip Parent Cut Orientation', 'tiled', () => {
          window.TSH_Splitter.toggleOrientation(target.parentElement);
        }));
      }

      if (target.dataset.tshRole !== 'host') {
        menu.appendChild(createDivider());
        menu.appendChild(createActionItem('Close Area', 'tiled', () => {
          window.TSH_Splitter.removePanel(target);
        }, true));
      }
    }

    positionAndOpen(menu, x, y);
  }

  /**
   * Opens the unified context menu for a Stacked Floating Window.
   */
  function showStackedMenu(x, y, winEl) {
    const menu = document.createElement('div');
    menu.className = 'tsh-context-menu';

    const header = document.createElement('div');
    header.className = 'tsh-menu-header tsh-badge-stacked';
    header.textContent = 'STACKED LAYER';
    menu.appendChild(header);

    const isMax = winEl.dataset.maximized === 'true';
    menu.appendChild(createActionItem(isMax ? 'Restore Size' : 'Maximize Window', 'stacked', () => {
      window.TSH_Stacked.toggleMaximize(winEl);
    }));

    menu.appendChild(createOrderSubmenu(winEl));

    if (window.TSH_Splitter) {
      menu.appendChild(createDivider());
      menu.appendChild(createSpinnerItem('Split Left / Right', SPLIT_ICONS.verticalCut, 'tiled', (count) => {
        window.TSH_Stacked.splitWindow(winEl, 'horizontal', count);
      }));
      menu.appendChild(createSpinnerItem('Split Top / Bottom', SPLIT_ICONS.horizontalCut, 'tiled', (count) => {
        window.TSH_Stacked.splitWindow(winEl, 'vertical', count);
      }));
    }

    const body = winEl.querySelector(':scope > .tsh-win-body');
    const isLeafBody = body && !body.classList.contains('tsh-split-horizontal') && !body.classList.contains('tsh-split-vertical');
    if (isLeafBody) {
      const mountSub = createMountSubmenu((tpl) => {
        const shield = body.querySelector(':scope > .tsh-stacked-drag-shield');
        body.innerHTML = '';
        if (shield) body.appendChild(shield);
        const inst = window.TSH_WidgetCatalog.createInstance(tpl.id);
        body.appendChild(inst.element);
      });
      if (mountSub) {
        menu.appendChild(createDivider());
        menu.appendChild(mountSub);
      }
    }

    menu.appendChild(createDivider());
    menu.appendChild(createNewWindowItem(winEl.querySelector(':scope > .tsh-win-body')));

    menu.appendChild(createDivider());
    menu.appendChild(createActionItem('Close Area', 'stacked', () => {
      window.TSH_Stacked.closeWindow(winEl);
    }, true));

    positionAndOpen(menu, x, y);
  }

  return {
    close,
    showTiledMenu,
    showStackedMenu
  };
})();