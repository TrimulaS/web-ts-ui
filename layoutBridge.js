/**
 * TSH-WebUI: Layout Bridge (Option C: Hybrid Tiled + Stacked + Overlay)
 * - Collision-free Drag-to-Dock and Center-Zone DOM Swapping for Tiled Panels
 * - Safe Undocking (ignores .tsh-stacked-layer and .tsh-tiled-overlay-bar)
 */
window.TSH_LayoutBridge = (function () {
  'use strict';

  let defaultTiledTarget = null;
  let defaultStackedHost = null;

  function registerTiledTarget(panelDiv) { defaultTiledTarget = panelDiv; }
  function registerStackedHost(hostDiv) { defaultStackedHost = hostDiv; }

  /**
   * Preview docking a Floating Window over any leaf Tiled Panel.
   */
  function previewDock(winEl, clientX, clientY) {
    if (!defaultTiledTarget || !window.TSH_Overlay) return null;

    const prevVis = winEl.style.visibility;
    winEl.style.visibility = 'hidden';
    const hitElements = document.elementsFromPoint(clientX, clientY);
    winEl.style.visibility = prevVis;

    const targetPanel = hitElements.find(
      (el) => el.classList && el.classList.contains('tsh-panel') && defaultTiledTarget.contains(el) &&
              !el.classList.contains('tsh-split-horizontal') &&
              !el.classList.contains('tsh-split-vertical')
    );

    if (!targetPanel) {
      window.TSH_Overlay.clear();
      return null;
    }

    return window.TSH_Overlay.highlightPanelDropZone(targetPanel, clientX, clientY);
  }

  /**
   * Preview moving/swapping a Tiled Panel over another Tiled Panel (blocks Collision A & B).
   */
  function previewTiledMove(sourcePanel, clientX, clientY) {
    if (!window.TSH_Overlay) return null;

    const hitElements = document.elementsFromPoint(clientX, clientY);
    const targetPanel = hitElements.find(
      (el) => el.classList && el.classList.contains('tsh-panel') &&
              el.dataset.tshRole === 'panel' &&
              !el.classList.contains('tsh-split-horizontal') &&
              !el.classList.contains('tsh-split-vertical')
    );

    // Collision A (Source === Target) & Collision B (Ancestor -> Descendant Cycle)
    if (!targetPanel || sourcePanel === targetPanel || sourcePanel.contains(targetPanel)) {
      window.TSH_Overlay.clear();
      return null;
    }

    const res = window.TSH_Overlay.highlightPanelDropZone(targetPanel, clientX, clientY);
    // Override center badge text to clearly indicate true DOM Swap
    if (res && res.zone === 'center') {
      const badge = document.querySelector('.tsh-overlay-badge');
      if (badge) badge.textContent = 'Swap Panels';
    }
    return res;
  }

  /**
   * Swaps two Tiled Panels anywhere in the DOM tree while preserving each slot's flex ratio.
   */
  function swapAnyPanels(panelA, panelB) {
    if (!panelA || !panelB || panelA === panelB || panelA.contains(panelB) || panelB.contains(panelA)) {
      return;
    }

    const parentA = panelA.parentElement;
    const parentB = panelB.parentElement;
    if (!parentA || !parentB) return;

    const ratioA = panelA.dataset.tshRatio;
    const ratioB = panelB.dataset.tshRatio;

    const placeholder = document.createElement('div');
    parentA.insertBefore(placeholder, panelA);
    parentB.insertBefore(panelA, panelB);
    parentA.insertBefore(panelB, placeholder);
    placeholder.remove();

    panelA.dataset.tshRatio = ratioB;
    panelB.dataset.tshRatio = ratioA;

    const siblingsA = Array.from(parentA.children).filter((c) => c.dataset.tshRole === 'panel');
    const siblingsB = Array.from(parentB.children).filter((c) => c.dataset.tshRole === 'panel');
    window.TSH_Splitter._applyPanelRatios(siblingsA);
    if (parentB !== parentA) {
      window.TSH_Splitter._applyPanelRatios(siblingsB);
    }
  }

  /**
   * Executes a Tiled Panel move (Center = Swap; Edge = Split Target & Move Content).
   */
  function executeTiledMove(sourcePanel, dropDescriptor) {
    if (!dropDescriptor || !dropDescriptor.targetPanel) return;
    const { targetPanel, zone } = dropDescriptor;
    if (sourcePanel === targetPanel || sourcePanel.contains(targetPanel)) return;

    if (zone === 'center') {
      swapAnyPanels(sourcePanel, targetPanel);
      return;
    }

    // Extract source panel's meaningful content, remove source panel, and split targetPanel
    const movedNodes = Array.from(sourcePanel.childNodes).filter(
      (n) => !(n instanceof HTMLElement && (n.classList.contains('tsh-tiled-overlay-bar') || n.dataset.tshRole === 'stacked-layer'))
    );

    window.TSH_Splitter.removePanel(sourcePanel);

    const orientation = (zone === 'left' || zone === 'right') ? 'horizontal' : 'vertical';
    const created = window.TSH_Splitter.split(targetPanel, orientation, 2);
    const destPanel = (zone === 'left' || zone === 'top') ? created[0] : created[1];
    const otherPanel = (zone === 'left' || zone === 'top') ? created[1] : created[0];

    if (zone === 'left' || zone === 'top') {
      Array.from(created[0].childNodes).forEach((n) => {
        if (!(n instanceof HTMLElement && n.classList.contains('tsh-tiled-overlay-bar'))) {
          otherPanel.appendChild(n);
        }
      });
    }

    movedNodes.forEach((n) => destPanel.appendChild(n));
  }

  /**
   * Executes docking a Floating Window into a Tiled Panel.
   */
  function executeDock(winEl, dropDescriptor) {
    if (!dropDescriptor || !dropDescriptor.targetPanel || !window.TSH_Splitter) return;
    const { targetPanel, zone } = dropDescriptor;
    const body = winEl.querySelector('.tsh-win-body');
    if (!body) return;

    const meaningfulTargetChildren = Array.from(targetPanel.children).filter(
      (c) => !c.classList.contains('tsh-tiled-overlay-bar') && c.dataset.tshRole !== 'stacked-layer'
    );
    const isTargetEmpty = meaningfulTargetChildren.length === 0 &&
      !targetPanel.classList.contains('tsh-split-horizontal') &&
      !targetPanel.classList.contains('tsh-split-vertical');

    let destinationPanel = targetPanel;

    if (!isTargetEmpty && zone !== 'center') {
      const orientation = (zone === 'left' || zone === 'right') ? 'horizontal' : 'vertical';
      const created = window.TSH_Splitter.split(targetPanel, orientation, 2);

      if (zone === 'left' || zone === 'top') {
        Array.from(created[0].childNodes).forEach((n) => {
          if (!(n instanceof HTMLElement && n.classList.contains('tsh-tiled-overlay-bar'))) {
            created[1].appendChild(n);
          }
        });
        destinationPanel = created[0];
      } else {
        destinationPanel = created[1];
      }
    } else if (!isTargetEmpty && zone === 'center') {
      const created = window.TSH_Splitter.split(targetPanel, 'horizontal', 2);
      destinationPanel = created[1];
    }

    while (body.firstChild) {
      destinationPanel.appendChild(body.firstChild);
    }

    window.TSH_Stacked.closeWindow(winEl);
  }

  function dockWindowToTiled(winEl) {
    if (!defaultTiledTarget) return;
    executeDock(winEl, { targetPanel: defaultTiledTarget, zone: 'right' });
  }

  /**
   * Safely undocks a Tiled Panel's widget content into a new Floating Window
   * (never touches .tsh-stacked-layer or .tsh-tiled-overlay-bar).
   */
  function undockPanelToWindow(panelDiv, title = 'Floating Panel') {
    const host = defaultStackedHost || defaultTiledTarget;
    if (!host || !window.TSH_Stacked || !panelDiv) return null;

    const movableNodes = Array.from(panelDiv.childNodes).filter(
      (n) => !(n instanceof HTMLElement && (n.classList.contains('tsh-tiled-overlay-bar') || n.dataset.tshRole === 'stacked-layer'))
    );

    if (movableNodes.length === 0) return null;

    const win = window.TSH_Stacked.createWindow(host, {
      title,
      width: 340,
      height: 240
    });

    movableNodes.forEach((n) => win.body.appendChild(n));

    if (panelDiv.dataset.tshRole === 'panel' && panelDiv.parentElement?.dataset.tshRole) {
      window.TSH_Splitter.removePanel(panelDiv);
    }
    return win;
  }

  return {
    registerTiledTarget,
    registerStackedHost,
    previewDock,
    previewTiledMove,
    swapAnyPanels,
    executeTiledMove,
    executeDock,
    dockWindowToTiled,
    undockPanelToWindow
  };
})();