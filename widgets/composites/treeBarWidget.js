/**
 * TSH-WebUI Composite: TreeBarWidget
 * Combines ToolBarWidget (Unicode actions) + Shadow-DOM TreeViewWidget.
 */
window.TSH_Widgets = window.TSH_Widgets || {};

window.TSH_Widgets.TreeBarWidget = (function () {
  'use strict';

  function create(options = {}) {
    const root = document.createElement('div');
    root.className = 'tsh-widget tsh-w-composite-col';

    const handlers = options.onAction || {};

    const treeInstance = window.TSH_Widgets.TreeViewWidget.create({
      readOnly: options.readOnly !== undefined ? options.readOnly : true,
      data: options.data || [],
      onSelect: options.onSelect
    });

    const toolbarInstance = window.TSH_Widgets.ToolBarWidget.create({
      position: 'top',
      buttons: [
        {
          key: 'refresh',
          symbol: '↻',
          title: 'Refresh Layout Tree',
          onClick: () => handlers.refresh && handlers.refresh(treeInstance)
        },
        {
          key: 'expandAll',
          symbol: '⊞',
          title: 'Expand All Branches',
          onClick: () => treeInstance.expandAll()
        },
        {
          key: 'collapseAll',
          symbol: '⊟',
          title: 'Collapse All Branches',
          onClick: () => treeInstance.collapseAll()
        },
        {
          key: 'addWin',
          symbol: '＋',
          title: 'Spawn Floating Window',
          onClick: () => handlers.addWin && handlers.addWin(treeInstance)
        }
      ]
    });

    const body = document.createElement('div');
    body.className = 'tsh-w-composite-fill';
    body.appendChild(treeInstance.element);

    root.appendChild(toolbarInstance.element);
    root.appendChild(body);

    return {
      element: root,
      treeView: treeInstance
    };
  }

  return { create };
})();