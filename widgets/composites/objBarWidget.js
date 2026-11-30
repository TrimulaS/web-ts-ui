/**
 * TSH-WebUI Composite: ObjBarWidget
 * Combines ToolBarWidget (4 Unicode actions) + ListViewWidget.
 */
window.TSH_Widgets = window.TSH_Widgets || {};

window.TSH_Widgets.ObjBarWidget = (function () {
  'use strict';

  function create(options = {}) {
    const root = document.createElement('div');
    root.className = 'tsh-widget tsh-w-composite-col';

    const handlers = options.onAction || {};

    const listInstance = window.TSH_Widgets.ListViewWidget.create({
      multiSelect: Boolean(options.multiSelect),
      items: options.items || [],
      onSelectionChange: options.onSelectionChange
    });

    const toolbarInstance = window.TSH_Widgets.ToolBarWidget.create({
      position: 'top',
      buttons: [
        { key: 'reload', symbol: '↻', title: 'Reload Objects', onClick: () => handlers.reload && handlers.reload(listInstance) },
        { key: 'save',   symbol: '⤓', title: 'Save Objects',   onClick: () => handlers.save && handlers.save(listInstance) },
        { key: 'add',    symbol: '＋', title: 'Add Object',     onClick: () => handlers.add && handlers.add(listInstance) },
        { key: 'delete', symbol: '✕', title: 'Delete Selected', onClick: () => handlers.delete && handlers.delete(listInstance) }
      ]
    });

    const body = document.createElement('div');
    body.className = 'tsh-w-composite-fill';
    body.appendChild(listInstance.element);

    root.appendChild(toolbarInstance.element);
    root.appendChild(body);

    return {
      element: root,
      listView: listInstance
    };
  }

  return { create };
})();