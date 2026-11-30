/**
 * TSH-WebUI: Layout Bridge (Option C: Hybrid Tiled + Stacked + Overlay)
 * Coordinates bidirectional transitions between Tiled Splitter Panels and Stacked Floating Windows.
 */
window.TSH_LayoutBridge = (function () {
  'use strict';

  let defaultTiledTarget = null;
  let defaultStackedHost = null;

  function registerTiledTarget(panelDiv) {
    defaultTiledTarget = panelDiv;
  }

  function registerStackedHost(hostDiv) {
    defaultStackedHost = hostDiv;
  }

  /**
   * Finds the leaf .tsh-panel underneath (clientX, clientY) inside the registered tiled area
   * and triggers TSH_Overlay to draw the directional drop preview.
   */
  function previewDock(winEl, clientX, clientY) {
    if (!defaultTiledTarget || !window.TSH_Overlay) return null;

    // Temporarily hide floating window from hit-testing so elementsFromPoint sees the panel underneath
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
   * Executes a directional dock ('left', 'right', 'top', 'bottom', 'center') into targetPanel.
   */
  function executeDock(winEl, dropDescriptor) {
    if (!dropDescriptor || !dropDescriptor.targetPanel || !window.TSH_Splitter) return;
    const { targetPanel, zone } = dropDescriptor;
    const body = winEl.querySelector('.tsh-win-body');
    if (!body) return;

    const isTargetEmpty = targetPanel.childNodes.length === 0 &&
      !targetPanel.classList.contains('tsh-split-horizontal') &&
      !targetPanel.classList.contains('tsh-split-vertical');

    let destinationPanel = targetPanel;

    if (!isTargetEmpty && zone !== 'center') {
      const orientation = (zone === 'left' || zone === 'right') ? 'horizontal' : 'vertical';
      const created = window.TSH_Splitter.split(targetPanel, orientation, 2);

      if (zone === 'left' || zone === 'top') {
        // Move existing content from created[0] to created[1] so new widget takes left/top
        while (created[0].firstChild) {
          created[1].appendChild(created[0].firstChild);
        }
        destinationPanel = created[0];
      } else {
        destinationPanel = created[1];
      }
    } else if (!isTargetEmpty && zone === 'center') {
      const created = window.TSH_Splitter.split(targetPanel, 'horizontal', 2);
      destinationPanel = created[1];
    }

    // Preserve internal splitter structure if the floating window was itself split
    if (body.classList.contains('tsh-split-horizontal') || body.classList.contains('tsh-split-vertical')) {
      const dir = body.classList.contains('tsh-split-horizontal') ? 'horizontal' : 'vertical';
      destinationPanel.classList.add(`tsh-split-${dir}`);
    }

    while (body.firstChild) {
      destinationPanel.appendChild(body.firstChild);
    }

    window.TSH_Stacked.closeWindow(winEl);
  }

  /**
   * Quick-dock via menu click into the default registered tiled target.
   */
  function dockWindowToTiled(winEl) {
    if (!defaultTiledTarget) return;
    executeDock(winEl, { targetPanel: defaultTiledTarget, zone: 'right' });
  }

  /**
   * Undocks a Tiled Panel's contents into a new Floating Window.
   */
  function undockPanelToWindow(panelDiv, title = 'Undocked Panel') {
    const host = defaultStackedHost || defaultTiledTarget;
    if (!host || !window.TSH_Stacked || !panelDiv) return null;

    const wrapper = document.createDocumentFragment();
    while (panelDiv.firstChild) {
      wrapper.appendChild(panelDiv.firstChild);
    }

    const win = window.TSH_Stacked.createWindow(host, {
      title,
      width: 340,
      height: 240
    });
    win.body.appendChild(wrapper);

    if (panelDiv.dataset.tshRole === 'panel' && panelDiv.parentElement?.dataset.tshRole) {
      window.TSH_Splitter.removePanel(panelDiv);
    }
    return win;
  }

  return {
    registerTiledTarget,
    registerStackedHost,
    previewDock,
    executeDock,
    dockWindowToTiled,
    undockPanelToWindow
  };
})();