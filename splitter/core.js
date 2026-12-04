/**
 * TSH-WebUI: Splitter Core Engine
 * Pure DOM layout manipulation, strict inner box-model math, and public API.
 */
(function (ns, cfg) {
  'use strict';

  function logError(method, msg, detail = '') {
    if (cfg.DEBUG_LOG_ERRORS) {
      console.error(`[TSH_Splitter.${method}] ${msg}`, detail);
    }
  }

  function validateElement(el, method, name = 'element') {
    if (!(el instanceof HTMLElement)) {
      logError(method, `Invalid ${name}: expected HTMLElement.`, el);
      return false;
    }
    return true;
  }

  function generatePastelColor() {
    const hue = Math.floor(Math.random() * 360);
    return `hsl(${hue}, 65%, 82%)`;
  }

  function applyPanelDebugStyle(panel) {
    if (cfg.DEBUG_RANDOM_COLORS && !panel.dataset.tshHasCustomBg) {
      panel.style.backgroundColor = generatePastelColor();
    }
  }

  /**
   * Synchronizes empty-state class (.tsh-is-empty) and ensures leaf panels
   * contain a .tsh-tiled-drag-shield with its top .tsh-tiled-overlay-bar label.
   */
  ns._syncPanelEmptyState = function (panel) {
    if (!(panel instanceof HTMLElement) || !panel.classList.contains('tsh-panel')) return;

    const isSplit =
      panel.classList.contains('tsh-split-horizontal') ||
      panel.classList.contains('tsh-split-vertical');

    if (isSplit) {
      panel.classList.remove('tsh-is-empty');
      return;
    }

    let shield = panel.querySelector(':scope > .tsh-tiled-drag-shield');
    if (!shield) {
      shield = document.createElement('div');
      shield.className = 'tsh-tiled-drag-shield';

      const bar = document.createElement('div');
      bar.className = 'tsh-tiled-overlay-bar';
      bar.textContent = panel.id || 'Tiled Area';
      shield.appendChild(bar);

      panel.appendChild(shield);
      if (typeof ns._bindTiledDragShield === 'function') {
        ns._bindTiledDragShield(panel, shield, bar);
      }
    } else {
      const bar = shield.querySelector(':scope > .tsh-tiled-overlay-bar');
      if (bar && panel.id && bar.textContent !== panel.id) {
        bar.textContent = panel.id;
      }
    }

    const meaningfulChildren = Array.from(panel.children).filter(
      (c) => !c.classList.contains('tsh-tiled-drag-shield') && c.dataset.tshRole !== 'stacked-layer'
    );
    panel.classList.toggle('tsh-is-empty', meaningfulChildren.length === 0);
  };

  /**
   * Computes exact available internal content size along the split axis,
   * subtracting parent padding, all splitter thicknesses, and child margins.
   */
  ns._getAvailableInnerSpace = function (parentContainer, isHoriz) {
    const style = window.getComputedStyle(parentContainer);
    const padStart = parseFloat(isHoriz ? style.paddingLeft : style.paddingTop) || 0;
    const padEnd = parseFloat(isHoriz ? style.paddingRight : style.paddingBottom) || 0;

    // clientWidth/clientHeight excludes border & scrollbar, includes padding
    const innerDimension = (isHoriz ? parentContainer.clientWidth : parentContainer.clientHeight) - padStart - padEnd;

    let fixedOccupied = 0;
    Array.from(parentContainer.children).forEach((child) => {
      const cStyle = window.getComputedStyle(child);
      const mStart = parseFloat(isHoriz ? cStyle.marginLeft : cStyle.marginTop) || 0;
      const mEnd = parseFloat(isHoriz ? cStyle.marginRight : cStyle.marginBottom) || 0;
      fixedOccupied += mStart + mEnd;

      if (child.dataset.tshRole === 'splitter') {
        fixedOccupied += cfg.SPLITTER_THICKNESS_PX;
      }
    });

    return Math.max(0, innerDimension - fixedOccupied);
  };

  /**
   * Applies exact bounded flex sizing to a list of sibling panels so their sum
   * never exceeds 100% of the owning container's internal content area.
   */
  ns._applyPanelRatios = function (panels) {
    const totalRatio = panels.reduce((sum, p) => sum + (parseFloat(p.dataset.tshRatio) || 0), 0);

    panels.forEach((panel) => {
      const rawRatio = parseFloat(panel.dataset.tshRatio) || 0;
      const normalizedPct = totalRatio > 0 ? (rawRatio / totalRatio) * 100 : (100 / panels.length);
      panel.dataset.tshRatio = normalizedPct.toFixed(6);

      // Using flex-grow = normalizedPct, flex-shrink = 1, flex-basis = 0px
      // guarantees exact proportional distribution of remaining inner space
      // after splitter thicknesses, borders, padding, and margins are subtracted,
      // preventing any sub-pixel overflow beyond the owning div.
      if (normalizedPct <= 0.0001) {
        panel.style.flex = '0 0 0px';
        panel.style.overflow = 'hidden';
      } else {
        panel.style.flex = `${normalizedPct.toFixed(6)} 1 0px`;
        if (!panel.classList.contains('tsh-split-horizontal') &&
            !panel.classList.contains('tsh-split-vertical')) {
          panel.style.overflow = 'auto';
        }
      }
    });
  };

  /**
   * Initializes a root container as a TSH Splitter host.
   */
  ns.init = function (hostDiv) {
    if (!validateElement(hostDiv, 'init', 'hostDiv')) return null;
    hostDiv.classList.add('tsh-host', 'tsh-panel');
    hostDiv.dataset.tshRole = 'host';
    applyPanelDebugStyle(hostDiv);

    ns._syncPanelEmptyState(hostDiv);

    if (!hostDiv._tshEmptyStateObserver) {
      const observer = new MutationObserver((mutations) => {
        const panelsToSync = new Set();

        mutations.forEach((mutation) => {
          const changedNodes = [...mutation.addedNodes, ...mutation.removedNodes];
          const hasMeaningfulChange = changedNodes.some(
            (node) => !(node instanceof HTMLElement) || !node.classList.contains('tsh-tiled-drag-shield')
          );

          if (!hasMeaningfulChange) return;

          if (mutation.target instanceof HTMLElement) {
            const panel = mutation.target.closest('.tsh-panel');
            if (panel) panelsToSync.add(panel);
          }

          mutation.addedNodes.forEach((node) => {
            if (node instanceof HTMLElement) {
              if (node.classList.contains('tsh-panel')) {
                panelsToSync.add(node);
              }
              node.querySelectorAll('.tsh-panel').forEach((subPanel) => panelsToSync.add(subPanel));
            }
          });
        });

        panelsToSync.forEach((panel) => ns._syncPanelEmptyState(panel));
      });

      observer.observe(hostDiv, { childList: true, subtree: true });
      hostDiv._tshEmptyStateObserver = observer;
    }

    return hostDiv;
  };

  /**
   * Creates a styled splitter element with collapse buttons.
   */
  ns._createSplitterElement = function (orientation) {
    const splitter = document.createElement('div');
    splitter.className = 'tsh-splitter';
    splitter.dataset.tshRole = 'splitter';
    splitter.style.backgroundColor = cfg.SPLITTER_COLOR;

    if (orientation === 'horizontal') {
      splitter.style.width = `${cfg.SPLITTER_THICKNESS_PX}px`;
      splitter.style.height = '100%';
    } else {
      splitter.style.height = `${cfg.SPLITTER_THICKNESS_PX}px`;
      splitter.style.width = '100%';
    }

    const btnBefore = document.createElement('button');
    btnBefore.type = 'button';
    btnBefore.className = 'tsh-splitter-btn' + (cfg.SHOW_BUTTONS_DEFAULT ? '' : ' tsh-hidden');
    btnBefore.dataset.dir = 'before';
    btnBefore.title = 'Collapse prior panel';

    const btnAfter = document.createElement('button');
    btnAfter.type = 'button';
    btnAfter.className = 'tsh-splitter-btn' + (cfg.SHOW_BUTTONS_DEFAULT ? '' : ' tsh-hidden');
    btnAfter.dataset.dir = 'after';
    btnAfter.title = 'Collapse next panel';

    ns._updateSplitterButtonIcons(splitter, orientation);

    splitter.appendChild(btnBefore);
    splitter.appendChild(btnAfter);

    if (typeof ns._bindSplitterEvents === 'function') {
      ns._bindSplitterEvents(splitter);
    }

    return splitter;
  };

  ns._updateSplitterButtonIcons = function (splitter, orientation) {
    const btnBefore = splitter.querySelector('[data-dir="before"]');
    const btnAfter = splitter.querySelector('[data-dir="after"]');
    if (!btnBefore || !btnAfter) return;

    if (orientation === 'horizontal') {
      btnBefore.textContent = '◀';
      btnAfter.textContent = '▶';
    } else {
      btnBefore.textContent = '▲';
      btnAfter.textContent = '▼';
    }
  };

  /**
   * Splits targetPanel into N panels or wraps an array of existing DOM nodes.
   */
  ns.split = function (targetPanel, orientation, itemsOrCount, proportions = null) {
    if (!validateElement(targetPanel, 'split', 'targetPanel')) return [];
    if (orientation !== 'horizontal' && orientation !== 'vertical') {
      logError('split', `Orientation must be 'horizontal' or 'vertical'. Received: ${orientation}`);
      return [];
    }

    let items = [];
    if (typeof itemsOrCount === 'number' && itemsOrCount >= 2) {
      for (let i = 0; i < Math.floor(itemsOrCount); i++) {
        const p = document.createElement('div');
        p.className = 'tsh-panel';
        p.dataset.tshRole = 'panel';
        applyPanelDebugStyle(p);
        items.push(p);
      }
    } else if (Array.isArray(itemsOrCount) && itemsOrCount.length >= 2) {
      items = itemsOrCount.map((el) => {
        if (!el.classList.contains('tsh-panel')) {
          const wrapper = document.createElement('div');
          wrapper.className = 'tsh-panel';
          wrapper.dataset.tshRole = 'panel';
          wrapper.appendChild(el);
          return wrapper;
        }
        el.dataset.tshRole = 'panel';
        return el;
      });
    } else {
      logError('split', 'itemsOrCount must be a number >= 2 or an Array of >= 2 elements.');
      return [];
    }

    // Calculate normalized percentages
    let ratios = [];
    if (Array.isArray(proportions) && proportions.length === items.length) {
      const sum = proportions.reduce((acc, v) => acc + Number(v), 0);
      if (sum <= 0) {
        logError('split', 'Proportions sum must be > 0.');
        return [];
      }
      ratios = proportions.map((v) => (Number(v) / sum) * 100);
    } else {
      const equal = 100 / items.length;
      ratios = items.map(() => equal);
    }

    // Strip overlay drag shield from targetPanel before moving existing widget content
    const oldShield = targetPanel.querySelector(':scope > .tsh-tiled-drag-shield');
    if (oldShield) oldShield.remove();

    // Preserve existing content or nested split tree inside the first new panel
    const isAlreadySplit = targetPanel.classList.contains('tsh-split-horizontal') ||
                           targetPanel.classList.contains('tsh-split-vertical');

    if (!isAlreadySplit && targetPanel.childNodes.length > 0 && typeof itemsOrCount === 'number') {
      while (targetPanel.firstChild) {
        items[0].appendChild(targetPanel.firstChild);
      }
    } else if (isAlreadySplit && typeof itemsOrCount === 'number') {
      const existingWrapper = document.createElement('div');
      existingWrapper.className = 'tsh-panel ' +
        (targetPanel.classList.contains('tsh-split-horizontal') ? 'tsh-split-horizontal' : 'tsh-split-vertical');
      existingWrapper.dataset.tshRole = 'panel';
      while (targetPanel.firstChild) {
        existingWrapper.appendChild(targetPanel.firstChild);
      }
      items[0].appendChild(existingWrapper);
      ns._syncPanelEmptyState(existingWrapper);
    } else {
      targetPanel.innerHTML = '';
    }

    // Configure targetPanel as split container
    targetPanel.classList.remove('tsh-split-horizontal', 'tsh-split-vertical');
    targetPanel.classList.add(`tsh-split-${orientation}`);
    targetPanel.style.backgroundColor = 'transparent';

    items.forEach((panel, idx) => {
      panel.dataset.tshRatio = ratios[idx].toFixed(6);
      targetPanel.appendChild(panel);
      ns._syncPanelEmptyState(panel);

      if (idx < items.length - 1) {
        const splitter = ns._createSplitterElement(orientation);
        targetPanel.appendChild(splitter);
      }
    });

    ns._applyPanelRatios(items);
    ns._syncPanelEmptyState(targetPanel);
    return items;
  };

  /**
   * Redistributes space either across all children of a parent panel (array of %)
   * OR between the two immediate siblings of a splitter (single prior %).
   */
  ns.redistributeSpace = function (parentOrSplitter, proportionsOrPriorPercent) {
    if (!validateElement(parentOrSplitter, 'redistributeSpace', 'parentOrSplitter')) return false;

    // Case 1: Passed a Splitter element and a single number (e.g., 10 -> 10% prior, 90% next of their combined pool)
    if (parentOrSplitter.dataset.tshRole === 'splitter') {
      const priorPct = Number(proportionsOrPriorPercent);
      if (isNaN(priorPct) || priorPct < 0 || priorPct > 100) {
        logError('redistributeSpace', 'Prior percentage must be between 0 and 100.');
        return false;
      }

      const prevPanel = parentOrSplitter.previousElementSibling;
      const nextPanel = parentOrSplitter.nextElementSibling;
      const parent = parentOrSplitter.parentElement;
      if (!prevPanel || !nextPanel || !parent) return false;

      const panels = Array.from(parent.children).filter((c) => c.dataset.tshRole === 'panel');
      const prevRatio = parseFloat(prevPanel.dataset.tshRatio) || 50;
      const nextRatio = parseFloat(nextPanel.dataset.tshRatio) || 50;
      const combinedPool = prevRatio + nextRatio;

      const newPrevRatio = combinedPool * (priorPct / 100);
      const newNextRatio = combinedPool - newPrevRatio;

      prevPanel.dataset.tshRatio = newPrevRatio.toFixed(6);
      nextPanel.dataset.tshRatio = newNextRatio.toFixed(6);

      ns._applyPanelRatios(panels);
      return true;
    }

    // Case 2: Passed a Parent container and an array of proportions
    if (Array.isArray(proportionsOrPriorPercent)) {
      const panels = Array.from(parentOrSplitter.children).filter((c) => c.dataset.tshRole === 'panel');
      if (panels.length !== proportionsOrPriorPercent.length) {
        logError('redistributeSpace', `Expected ${panels.length} proportions, got ${proportionsOrPriorPercent.length}.`);
        return false;
      }

      const sum = proportionsOrPriorPercent.reduce((a, b) => a + Number(b), 0);
      if (sum <= 0) return false;

      panels.forEach((panel, i) => {
        const pct = (Number(proportionsOrPriorPercent[i]) / sum) * 100;
        panel.dataset.tshRatio = pct.toFixed(6);
      });

      ns._applyPanelRatios(panels);
      return true;
    }

    logError('redistributeSpace', 'Invalid arguments combination.');
    return false;
  };

  /**
   * Flips a split container between horizontal and vertical orientation.
   */
  ns.toggleOrientation = function (targetPanel) {
    if (!validateElement(targetPanel, 'toggleOrientation', 'targetPanel')) return false;

    const isHoriz = targetPanel.classList.contains('tsh-split-horizontal');
    const isVert = targetPanel.classList.contains('tsh-split-vertical');
    if (!isHoriz && !isVert) {
      logError('toggleOrientation', 'Target element is not a split container.');
      return false;
    }

    const newOrientation = isHoriz ? 'vertical' : 'horizontal';
    targetPanel.classList.remove('tsh-split-horizontal', 'tsh-split-vertical');
    targetPanel.classList.add(`tsh-split-${newOrientation}`);

    const splitters = Array.from(targetPanel.children).filter((c) => c.dataset.tshRole === 'splitter');
    splitters.forEach((splitter) => {
      if (newOrientation === 'horizontal') {
        splitter.style.width = `${cfg.SPLITTER_THICKNESS_PX}px`;
        splitter.style.height = '100%';
      } else {
        splitter.style.height = `${cfg.SPLITTER_THICKNESS_PX}px`;
        splitter.style.width = '100%';
      }
      ns._updateSplitterButtonIcons(splitter, newOrientation);
    });

    const panels = Array.from(targetPanel.children).filter((c) => c.dataset.tshRole === 'panel');
    ns._applyPanelRatios(panels);

    return true;
  };

  /**
   * Removes a panel and its adjacent splitter, redistributing space to siblings
   * and collapsing single-child branches cleanly back into their owner.
   */
  ns.removePanel = function (panelDiv) {
    if (!validateElement(panelDiv, 'removePanel', 'panelDiv')) return false;
    const parent = panelDiv.parentElement;
    if (!parent || panelDiv.dataset.tshRole === 'host') {
      logError('removePanel', 'Cannot remove root host container.');
      return false;
    }

    const prevSplitter = panelDiv.previousElementSibling;
    const nextSplitter = panelDiv.nextElementSibling;
    const freedRatio = parseFloat(panelDiv.dataset.tshRatio) || 0;

    // Identify adjacent sibling to absorb freed space
    let recipientPanel = null;
    if (nextSplitter && nextSplitter.dataset.tshRole === 'splitter') {
      recipientPanel = nextSplitter.nextElementSibling;
      nextSplitter.remove();
    } else if (prevSplitter && prevSplitter.dataset.tshRole === 'splitter') {
      recipientPanel = prevSplitter.previousElementSibling;
      prevSplitter.remove();
    }

    panelDiv.remove();

    const remainingPanels = Array.from(parent.children).filter((c) => c.dataset.tshRole === 'panel');

    // If only 1 panel remains, unwrap it cleanly into the parent container
    if (remainingPanels.length === 1) {
      const lastPanel = remainingPanels[0];
      parent.classList.remove('tsh-split-horizontal', 'tsh-split-vertical');

      if (lastPanel.classList.contains('tsh-split-horizontal')) {
        parent.classList.add('tsh-split-horizontal');
      } else if (lastPanel.classList.contains('tsh-split-vertical')) {
        parent.classList.add('tsh-split-vertical');
      } else if (lastPanel.style.backgroundColor) {
        parent.style.backgroundColor = lastPanel.style.backgroundColor;
      }

      while (lastPanel.firstChild) {
        parent.appendChild(lastPanel.firstChild);
      }
      lastPanel.remove();

      // Re-apply ratios if parent is itself a child of an outer split container
      if (parent.parentElement &&
          (parent.parentElement.classList.contains('tsh-split-horizontal') ||
           parent.parentElement.classList.contains('tsh-split-vertical'))) {
        const parentSiblings = Array.from(parent.parentElement.children)
          .filter((c) => c.dataset.tshRole === 'panel');
        ns._applyPanelRatios(parentSiblings);
      }

      ns._syncPanelEmptyState(parent);
      return true;
    }

    // Otherwise give freed ratio to the recipient sibling and re-normalize
    if (recipientPanel && remainingPanels.length > 1) {
      const currentRecipientRatio = parseFloat(recipientPanel.dataset.tshRatio) || 0;
      recipientPanel.dataset.tshRatio = (currentRecipientRatio + freedRatio).toFixed(6);
      ns._applyPanelRatios(remainingPanels);
    }

    ns._syncPanelEmptyState(parent);
    return true;
  };

  /**
   * Shows or hides collapse buttons on a specific splitter (or all splitters if passed a container).
   */
  ns.setButtonsVisible = function (splitterOrContainer, isVisible) {
    if (!validateElement(splitterOrContainer, 'setButtonsVisible')) return;
    const targets = splitterOrContainer.dataset.tshRole === 'splitter'
      ? [splitterOrContainer]
      : Array.from(splitterOrContainer.querySelectorAll('.tsh-splitter'));

    targets.forEach((splitter) => {
      splitter.querySelectorAll('.tsh-splitter-btn').forEach((btn) => {
        btn.classList.toggle('tsh-hidden', !isVisible);
      });
    });
  };

  /**
   * Collapses 'before' or 'after' adjacent panel to 0%, or restores previous ratio if clicked again.
   */
  ns.collapseSplitter = function (splitterDiv, direction) {
    if (!validateElement(splitterDiv, 'collapseSplitter', 'splitterDiv')) return;
    const prevPanel = splitterDiv.previousElementSibling;
    const nextPanel = splitterDiv.nextElementSibling;
    if (!prevPanel || !nextPanel) return;

    const prevRatio = parseFloat(prevPanel.dataset.tshRatio) || 0;
    const nextRatio = parseFloat(nextPanel.dataset.tshRatio) || 0;
    const combined = prevRatio + nextRatio;

    if (direction === 'before' && prevRatio < 0.1 && splitterDiv.dataset.savedPrevPct) {
      ns.redistributeSpace(splitterDiv, parseFloat(splitterDiv.dataset.savedPrevPct));
      delete splitterDiv.dataset.savedPrevPct;
      return;
    }
    if (direction === 'after' && nextRatio < 0.1 && splitterDiv.dataset.savedPrevPct) {
      ns.redistributeSpace(splitterDiv, parseFloat(splitterDiv.dataset.savedPrevPct));
      delete splitterDiv.dataset.savedPrevPct;
      return;
    }

    if (combined > 0) {
      splitterDiv.dataset.savedPrevPct = ((prevRatio / combined) * 100).toFixed(4);
    }

    if (direction === 'before') {
      ns.redistributeSpace(splitterDiv, 0);
    } else if (direction === 'after') {
      ns.redistributeSpace(splitterDiv, 100);
    }
  };

  /**
   * Equalizes space across all direct child panels of a split container (100 / N %).
   */
  ns.equalizeAllPanels = function (containerDiv) {
    if (!validateElement(containerDiv, 'equalizeAllPanels', 'containerDiv')) return false;
    const panels = Array.from(containerDiv.children).filter((c) => c.dataset.tshRole === 'panel');
    if (panels.length < 2) {
      logError('equalizeAllPanels', 'Container must have at least 2 child panels.');
      return false;
    }
    const equalPct = 100 / panels.length;
    panels.forEach((p) => {
      p.dataset.tshRatio = equalPct.toFixed(6);
    });
    ns._applyPanelRatios(panels);
    return true;
  };

  /**
   * Swaps the two panels immediately adjacent to splitterDiv while keeping their flex proportions intact.
   */
  ns.swapPanels = function (splitterDiv) {
    if (!validateElement(splitterDiv, 'swapPanels', 'splitterDiv')) return false;
    if (splitterDiv.dataset.tshRole !== 'splitter') {
      logError('swapPanels', 'Target must be a splitter element.');
      return false;
    }

    const prevPanel = splitterDiv.previousElementSibling;
    const nextPanel = splitterDiv.nextElementSibling;
    const parent = splitterDiv.parentElement;
    if (!prevPanel || !nextPanel || !parent) return false;

    // Swap stored ratios so the physical split position remains stable while panels switch sides
    const prevRatio = prevPanel.dataset.tshRatio;
    prevPanel.dataset.tshRatio = nextPanel.dataset.tshRatio;
    nextPanel.dataset.tshRatio = prevRatio;

    // Move nextPanel before prevPanel, then place splitterDiv between them
    parent.insertBefore(nextPanel, prevPanel);
    parent.insertBefore(splitterDiv, prevPanel);

    const panels = Array.from(parent.children).filter((c) => c.dataset.tshRole === 'panel');
    ns._applyPanelRatios(panels);
    return true;
  };

})(window.TSH_Splitter, window.TSH_SPLITTER_CONFIG);