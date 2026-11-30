/**
 * TSH-WebUI: TabViewWidget Blueprint
 * Reusable tabbed container supporting configurable tab bar position & alignment.
 */
window.TSH_Widgets = window.TSH_Widgets || {};

window.TSH_Widgets.TabViewWidget = (function () {
  'use strict';

  function create(options = {}) {
    const position = options.position === 'top' ? 'top' : 'bottom'; // 'bottom' | 'top'
    const align = options.align === 'right' ? 'right' : 'left';       // 'left' | 'right'
    const tabsSpec = Array.isArray(options.tabs) ? options.tabs : [];

    const root = document.createElement('div');
    root.className = `tsh-widget tsh-w-tabview tsh-tabs-${position}`;

    const pagesContainer = document.createElement('div');
    pagesContainer.className = 'tsh-w-tab-pages';

    const tabBar = document.createElement('div');
    tabBar.className = `tsh-w-tab-bar tsh-align-${align}`;

    const registry = new Map();

    function activateTab(tabId) {
      registry.forEach((entry, id) => {
        const isTarget = id === tabId;
        entry.button.classList.toggle('tsh-active', isTarget);
        entry.pane.classList.toggle('tsh-active', isTarget);
      });
      if (typeof options.onTabChange === 'function') {
        options.onTabChange(tabId);
      }
    }

    function addTab(tabDef) {
      const id = tabDef.id || `tab_${registry.size + 1}`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tsh-w-tab-btn';
      btn.textContent = tabDef.label || id;
      btn.dataset.tabId = id;

      const pane = document.createElement('div');
      pane.className = 'tsh-w-tab-pane';
      pane.dataset.tabId = id;

      if (tabDef.content instanceof HTMLElement) {
        pane.appendChild(tabDef.content);
      }

      btn.addEventListener('click', () => activateTab(id));

      tabBar.appendChild(btn);
      pagesContainer.appendChild(pane);
      registry.set(id, { button: btn, pane });

      if (tabDef.active || registry.size === 1) {
        activateTab(id);
      }

      return pane;
    }

    tabsSpec.forEach(addTab);

    root.appendChild(pagesContainer);
    root.appendChild(tabBar);

    return {
      element: root,
      addTab,
      activateTab,
      getPane: (id) => (registry.get(id) ? registry.get(id).pane : null)
    };
  }

  return { create };
})();