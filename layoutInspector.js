/**
 * TSH-WebUI: Layout Inspector & Interactive Hierarchy Tree Controller
 * - Traverses Tiled Panels, TabView Panes, Stacked Windows, and Catalog Widgets
 * - Fixes nested TabView traversal so propertiesDiv/sourceDiv/objectDiv appear in TreeView
 * - Executes live DOM reparenting/docking/swapping when nodes are dragged in TreeView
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

  function scanChildren(containerEl, childrenOut) {
    Array.from(containerEl.children).forEach((child) => {
      if (child.dataset.tshRole === 'splitter' || child.classList.contains('tsh-resizer')) {
        return;
      }

      // 1. Nested Tiled Panel
      if (child.dataset.tshRole === 'panel') {
        childrenOut.push(buildTreeFromElement(child));
        return;
      }

      // 2. Stacked Overlay Layer -> extract floating windows
      if (child.dataset.tshRole === 'stacked-layer') {
        Array.from(child.children).forEach((winEl) => {
          if (winEl.dataset.tshRole === 'float-window') {
            childrenOut.push(buildTreeFromElement(winEl));
          }
        });
        return;
      }

      // 3. TabViewWidget -> traverse into its tab panes so nested panels (sourceDiv, objectDiv, propertiesDiv) appear
      if (child.classList.contains('tsh-w-tabview')) {
        const panes = child.querySelectorAll(':scope > .tsh-w-tab-pages > .tsh-w-tab-pane');
        panes.forEach((pane) => {
          const paneId = ensureNodeId(pane);
          const tabId = pane.dataset.tabId || paneId;
          const paneChildren = [];
          scanChildren(pane, paneChildren);
          childrenOut.push({
            id: paneId,
            label: `Tab [${tabId}]`,
            icon: '▤',
            expanded: true,
            meta: { type: 'tab-pane', element: pane },
            children: paneChildren
          });
        });
        return;
      }

      // 4. Mounted Widget or Catalog Form
      if (child.classList.contains('tsh-widget')) {
        const wId = ensureNodeId(child);
        const tplId = child.dataset.tshTemplateId;
        const widgetType = tplId || Array.from(child.classList)
          .find((c) => c.startsWith('tsh-w-') && c !== 'tsh-widget') || 'widget';
        childrenOut.push({
          id: wId,
          label: widgetType.replace('tsh-w-', ''),
          icon: '❖',
          expanded: false,
          meta: { type: 'widget', element: child },
          children: []
        });
      }
    });
  }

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
      const dirTag = isHoriz ? ' [H]' : isVert ? ' [V]' : '';
      label = `${el.id || 'Panel'}${dirTag} ${ratio ? `(${ratio})` : ''}`.trim();
      icon = (isHoriz || isVert) ? '⊞' : '▭';
      type = 'panel';
    }

    const children = [];
    const scanRoot = role === 'float-window' ? el.querySelector('.tsh-win-body') : el;
    if (scanRoot) {
      scanChildren(scanRoot, children);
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

    // 1. Tree -> Workspace Selection
    treeWidget.instance.options.onSelect = ({ node }) => {
      const targetEl = idToElement.get(node.id) || node.meta?.element;
      if (!targetEl) return;
      highlightDomElement(targetEl);

      if (targetEl.dataset.tshRole === 'float-window' && window.TSH_Stacked) {
        window.TSH_Stacked.bringToFront(targetEl);
      }
      if (onInspect) onInspect(node, targetEl);
    };

    // 2. Interactive Hierarchy Drag & Drop inside TreeView
    treeWidget.instance.options.canDrop = (sourceNode, targetNode, position) => {
      const srcEl = idToElement.get(sourceNode.id);
      const tgtEl = idToElement.get(targetNode.id);
      if (!srcEl || !tgtEl || srcEl === tgtEl) return false;
      // Prevent dropping a parent into its own descendant
      if (srcEl.contains(tgtEl)) return false;

      const srcRole = srcEl.dataset.tshRole;
      const tgtRole = tgtEl.dataset.tshRole;

      // Floating window can be dropped inside any panel/host or before/after a panel
      if (srcRole === 'float-window') {
        return tgtRole === 'panel' || tgtRole === 'host';
      }
      // Sibling panels can be reordered before/after each other
      if (srcRole === 'panel' && tgtRole === 'panel' && srcEl.parentElement === tgtEl.parentElement) {
        return position === 'before' || position === 'after';
      }
      return false;
    };

    treeWidget.instance.options.onMove = ({ node, target, position }) => {
      const srcEl = idToElement.get(node.id);
      const tgtEl = idToElement.get(target.id);
      if (!srcEl || !tgtEl) return;

      const srcRole = srcEl.dataset.tshRole;
      const tgtRole = tgtEl.dataset.tshRole;

      // Case A: Moving a Floating Window in the hierarchy tree
      if (srcRole === 'float-window') {
        if (position === 'inside' && (tgtRole === 'host' || tgtRole === 'panel')) {
          // If target already has a stacked layer, reparent floating window to that host's stacked layer;
          // otherwise dock it into the leaf panel
          const existingLayer = tgtEl.querySelector(':scope > .tsh-stacked-layer');
          if (existingLayer && window.TSH_Stacked) {
            const oldHost = srcEl.parentElement?.parentElement;
            if (oldHost && oldHost !== tgtEl) {
              const winRect = srcEl.getBoundingClientRect();
              const tgtRect = tgtEl.getBoundingClientRect();
              existingLayer.appendChild(srcEl);
              window.TSH_Stacked.setBounds(srcEl, {
                x: Math.max(10, Math.round(winRect.left - tgtRect.left)),
                y: Math.max(10, Math.round(winRect.top - tgtRect.top))
              }, true);
            }
          } else if (window.TSH_LayoutBridge) {
            window.TSH_LayoutBridge.executeDock(srcEl, { targetPanel: tgtEl, zone: 'center' });
          }
        } else if ((position === 'before' || position === 'after') && tgtRole === 'panel' && window.TSH_LayoutBridge) {
          const zone = position === 'before' ? 'left' : 'right';
          window.TSH_LayoutBridge.executeDock(srcEl, { targetPanel: tgtEl, zone });
        }
      }

      // Case B: Reordering sibling Tiled Panels in the tree
      if (srcRole === 'panel' && tgtRole === 'panel' && srcEl.parentElement === tgtEl.parentElement) {
        const parent = srcEl.parentElement;
        const panels = Array.from(parent.children).filter((c) => c.dataset.tshRole === 'panel');
        const splitters = Array.from(parent.children).filter((c) => c.dataset.tshRole === 'splitter');

        // Reorder panels array
        const filtered = panels.filter((p) => p !== srcEl);
        const tgtIdx = filtered.indexOf(tgtEl);
        const insertAt = position === 'before' ? tgtIdx : tgtIdx + 1;
        filtered.splice(insertAt, 0, srcEl);

        // Rebuild alternating [panel, splitter, panel...] order
        filtered.forEach((p, idx) => {
          parent.appendChild(p);
          if (idx < splitters.length) {
            parent.appendChild(splitters[idx]);
          }
        });
        window.TSH_Splitter._applyPanelRatios(filtered);
      }

      setTimeout(refreshTree, 30);
    };

    // 3. Workspace -> Tree Selection
    rootHost.addEventListener('pointerdown', (e) => {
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

    // 4. Live MutationObserver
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

    refreshTree();

    return {
      refresh: refreshTree,
      getElementByNodeId: (id) => idToElement.get(id) || null
    };
  }

  return { attach };
})();