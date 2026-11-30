/**
 * TSH-WebUI Primitive Adapter: TreeViewWidget
 * Wraps the Shadow-DOM TreeView class to match TSH_Widgets factory conventions,
 * injects TSH theme tokens, disables mutations in read-only mode, and adds
 * revealNode(id) to auto-expand ancestor branches and scroll into view.
 */
window.TSH_Widgets = window.TSH_Widgets || {};

window.TSH_Widgets.TreeViewWidget = (function () {
  'use strict';

  function create(options = {}) {
    const readOnly = options.readOnly !== undefined ? Boolean(options.readOnly) : true;

    const host = document.createElement('div');
    host.className = 'tsh-widget tsh-w-treeview';
    host.style.width = '100%';
    host.style.height = '100%';
    host.style.boxSizing = 'border-box';

    // Map TSH theme variables onto TreeView Shadow DOM CSS custom properties
    host.style.setProperty('--tv-bg', 'var(--tsh-bg-panel)');
    host.style.setProperty('--tv-color', 'var(--tsh-text-primary)');
    host.style.setProperty('--tv-border', 'transparent');
    host.style.setProperty('--tv-hover-bg', 'var(--tsh-bg-hover)');
    host.style.setProperty('--tv-selected-bg', 'var(--tsh-bg-selected)');
    host.style.setProperty('--tv-selected-color', 'var(--tsh-text-selected)');
    host.style.setProperty('--tv-drop-accent', 'var(--tsh-bg-selected)');
    host.style.setProperty('--tv-menu-bg', 'var(--tsh-menu-bg)');
    host.style.setProperty('--tv-font-size', '12px');

    const treeInstance = new window.TreeView(host, {
      data: options.data || [],
      // Override icons cleanly with standard Unicode symbols
      icons: options.icons || {
        collapsed: '▸',
        expanded: '▾',
        leaf: '▪'
      },
      canDrop: readOnly ? () => false : (options.canDrop || (() => true)),
      onSelect: options.onSelect || (() => {}),
      onMove: options.onMove || (() => {}),
      onChange: options.onChange || (() => {})
    });

    // In read-only inspection mode, prevent double-click inline rename and edit context menu
    if (readOnly && treeInstance.shadow) {
      treeInstance.shadow.addEventListener('dblclick', (e) => {
        e.stopPropagation();
      }, true);

      treeInstance.shadow.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
      }, true);
    }

    /**
     * Expands all ancestor nodes leading to targetId, selects it, and scrolls it into view.
     */
    function revealAndSelect(targetId, triggerCallback = false) {
      if (!targetId) return;

      const expandAncestors = (nodes) => {
        for (const node of nodes) {
          if (node.id === targetId) return true;
          if (node.children && node.children.length > 0) {
            if (expandAncestors(node.children)) {
              node.expanded = true;
              return true;
            }
          }
        }
        return false;
      };

      expandAncestors(treeInstance.data);
      treeInstance.selectedId = targetId;
      treeInstance.render();

      const rowEl = treeInstance.shadow?.querySelector(`.tv-row[data-id="${CSS.escape(targetId)}"]`);
      if (rowEl) {
        rowEl.scrollIntoView({ block: 'nearest' });
      }

      if (triggerCallback && typeof options.onSelect === 'function') {
        const node = treeInstance.getNodeById(targetId);
        if (node) options.onSelect({ node });
      }
    }

    /**
     * Updates tree data while preserving previously expanded branches and active selection.
     */
    function syncData(newData) {
      const expandedSet = new Set();
      const collectExpanded = (nodes) => {
        for (const n of nodes) {
          if (n.expanded) expandedSet.add(n.id);
          if (n.children) collectExpanded(n.children);
        }
      };
      collectExpanded(treeInstance.data);

      const prevSelected = treeInstance.selectedId;

      const applyExpanded = (nodes) => {
        for (const n of nodes) {
          if (expandedSet.has(n.id)) n.expanded = true;
          if (n.children) applyExpanded(n.children);
        }
      };
      applyExpanded(newData);

      treeInstance.setData(newData);
      if (prevSelected && treeInstance.getNodeById(prevSelected)) {
        revealAndSelect(prevSelected, false);
      }
    }

    return {
      element: host,
      instance: treeInstance,
      setData: syncData,
      revealAndSelect,
      expandAll: () => treeInstance.expandAll(),
      collapseAll: () => treeInstance.collapseAll(),
      getNodeById: (id) => treeInstance.getNodeById(id)
    };
  }

  return { create };
})();