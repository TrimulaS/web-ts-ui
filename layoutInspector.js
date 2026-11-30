/**
 * TSH-WebUI: Layout Inspector & Bidirectional Tree Sync
 * Scans Tiled Panels, Stacked Windows, and Widgets into a TreeView data model
 * (excluding splitters/resizers) and synchronizes selection between DOM and TreeView.
 */
window.TSH_LayoutInspector = (function () {
  'use strict';

  let nodeCounter = 1;
  const idToElement = new Map();

  function ensureNodeId(el) {
    if (!el.dataset.tshNodeId) {
      el.dataset.tshNodeId = el.id || `tsh_node_${nodeCounter++}`;
    }
    idToElement.set(el.dataset.tshNodeId, el);
    return el.dataset.tshNodeId;
  }

  /**
   * Builds a clean tree node structure starting from a DOM container,
   * skipping splitters, resizers, and internal chrome.
   */
  function buildTreeFromElement(el) {
    const id = ensureNodeId(el);
    const role = el.dataset.tshRole || '';
    const isHoriz = el.classList.contains('tsh-split-horizontal');
    const isVert = el.classList.contains('tsh-split-vertical');

    let label = el.id || role || 'Area';
    let icon = '▫';
    let type = 'panel';

    if (role === 'host') {
      label = `${el.id || 'Host'} ${isHoriz ? '[H]' : isVert ? '[V]' : ''}`.trim();
      icon = '⌂';
      type = 'host';
    } else if (role === 'float-window') {
      const titleText = el.querySelector('.tsh-win-title')?.textContent || id;
      label = `${titleText} (Float)`;
      icon = '❐';
      type = 'window';
    } else if (role === 'panel') {
      const ratio = el.dataset.tshRatio ? `${Math.round(parseFloat(el.dataset.tshRatio))}%` : '';
      const dirTag = isHoriz ? ' [Split H]' : isVert ? ' [Split V]' : '';
      label = `${el.id || 'Panel'}${dirTag} ${ratio ? `(${ratio})` : ''}`.trim();
      icon = (isHoriz || isVert) ? '⊞' : '▭';
      type = 'panel';
    }

    const children = [];

    // If this element is a floating window, inspect its .tsh-win-body
    const scanRoot = role === 'float-window' ? el.querySelector('.tsh-win-body') : el;

    if (scanRoot) {
      Array.from(scanRoot.children).forEach((child) => {
        // Skip splitters and resize handles
        if (child.dataset.tshRole === 'splitter' || child.classList.contains('tsh-resizer')) {
          return;
        }

        // 1. Nested Tiled Panel
        if (child.dataset.tshRole === 'panel') {
          children.push(buildTreeFromElement(child));
          return;
        }

        // 2. Stacked Overlay Layer -> extract all floating windows inside it
        if (child.dataset.tshRole === 'stacked-layer') {
          Array.from(child.children).forEach((winEl) => {
            if (winEl.dataset.tshRole === 'float-window') {
              children.push(buildTreeFromElement(winEl));
            }
          });
          return;
        }

        // 3. Mounted Widget inside a leaf panel or window body
        if (child.classList.contains('tsh-widget')) {
          const wId = ensureNodeId(child);
          const widgetType = Array.from(child.classList)
            .find((c) => c.startsWith('tsh-w-') && c !== 'tsh-widget') || 'widget';
          children.push({
            id: wId,
            label: widgetType.replace('tsh-w-', '').toUpperCase(),
            icon: '❖',
            expanded: false,
            meta: { type: 'widget', element: child },
            children: []
          });
        }
      });
    }

    return {
      id,
      label,
      icon,
      expanded: true,
      meta: { type, element: el },
      children
    };
  }

  /**
   * Attaches live inspection and bidirectional selection sync between rootHost and treeWidget.
   */
  function attach(rootHost, treeWidget, options = {}) {
    const onInspect = typeof options.onInspect === 'function' ? options.onInspect : null;
    let activeHighlightEl = null;

    function highlightDomElement(el) {
      if (activeHighlightEl) {
        activeHighlightEl.style.outline = '';
        activeHighlightEl.style.outlineOffset = '';
      }
      if (el && el !== rootHost) {
        el.style.outline = '2px solid var(--tsh-bg-selected, #0078d7)';
        el.style.outlineOffset = '-2px';
        activeHighlightEl = el;
      } else {
        activeHighlightEl = null;
      }
    }

    function refreshTree() {
      idToElement.clear();
      const treeData = [buildTreeFromElement(rootHost)];
      treeWidget.setData(treeData);
    }

    // 1. Tree -> Workspace sync: clicking a tree node highlights the DOM area/window
    treeWidget.instance.options.onSelect = ({ node }) => {
      const targetEl = idToElement.get(node.id) || node.meta?.element;
      if (!targetEl) return;

      highlightDomElement(targetEl);

      // Bring floating window to front if selected in tree
      if (targetEl.dataset.tshRole === 'float-window' && window.TSH_Stacked) {
        window.TSH_Stacked.bringToFront(targetEl);
      }

      if (onInspect) {
        onInspect(node, targetEl);
      }
    };

    // 2. Workspace -> Tree sync: clicking any panel or floating window reveals it in TreeView
    rootHost.addEventListener('pointerdown', (e) => {
      // Ignore clicks inside the tree itself so we don't double-trigger
      if (treeWidget.element.contains(e.target)) return;

      const floatWin = e.target.closest('.tsh-float-win');
      const panel = e.target.closest('.tsh-panel');
      const target = floatWin || panel;

      if (target && rootHost.contains(target)) {
        const nodeId = ensureNodeId(target);
        highlightDomElement(target);
        treeWidget.revealAndSelect(nodeId, false);

        if (onInspect) {
          const node = treeWidget.getNodeById(nodeId);
          if (node) onInspect(node, target);
        }
      }
    }, true);

    // 3. Auto-refresh tree whenever panels/windows are added, removed, or split
    let refreshTimer = null;
    const observer = new MutationObserver(() => {
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(refreshTree, 50);
    });

    observer.observe(rootHost, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'data-tsh-ratio']
    });

    // Initial scan
    refreshTree();

    return {
      refresh: refreshTree,
      getElementByNodeId: (id) => idToElement.get(id) || null
    };
  }

  return { attach };
})();