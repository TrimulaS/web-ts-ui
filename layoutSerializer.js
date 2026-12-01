/**
 * TSH-WebUI: Workspace Layout Serializer
 * Saves and restores complete nested Tiled + Stacked + Catalog Form hierarchies to JSON.
 */
window.TSH_LayoutSerializer = (function () {
  'use strict';

  const LAYOUT_STORAGE_KEY = 'tsh_webui_workspace_layout_v1';

  function serializeElement(el) {
    const role = el.dataset.tshRole || '';
    const isHoriz = el.classList.contains('tsh-split-horizontal');
    const isVert = el.classList.contains('tsh-split-vertical');

    const node = {
      id: el.id || null,
      role,
      ratio: el.dataset.tshRatio ? parseFloat(el.dataset.tshRatio) : null,
      orientation: isHoriz ? 'horizontal' : isVert ? 'vertical' : null,
      children: [],
      floatingWindows: [],
      templateId: null
    };

    const scanRoot = role === 'float-window' ? el.querySelector('.tsh-win-body') : el;
    if (!scanRoot) return node;

    Array.from(scanRoot.children).forEach((child) => {
      if (child.dataset.tshRole === 'panel') {
        node.children.push(serializeElement(child));
      } else if (child.dataset.tshRole === 'stacked-layer') {
        Array.from(child.children).forEach((winEl) => {
          if (winEl.dataset.tshRole === 'float-window') {
            const winData = serializeElement(winEl);
            winData.title = winEl.querySelector('.tsh-win-title')?.textContent || 'Window';
            winData.bounds = {
              x: parseFloat(winEl.style.left) || 20,
              y: parseFloat(winEl.style.top) || 20,
              width: parseFloat(winEl.style.width) || 300,
              height: parseFloat(winEl.style.height) || 200
            };
            node.floatingWindows.push(winData);
          }
        });
      } else if (child.dataset.tshTemplateId) {
        node.templateId = child.dataset.tshTemplateId;
      }
    });

    return node;
  }

  function restoreNode(containerEl, snapshot) {
    // Restore mounted catalog widget if leaf
    if (snapshot.templateId && window.TSH_WidgetCatalog) {
      const inst = window.TSH_WidgetCatalog.createInstance(snapshot.templateId);
      containerEl.appendChild(inst.element);
    }

    // Restore nested tiled splits
    if (snapshot.orientation && Array.isArray(snapshot.children) && snapshot.children.length >= 2) {
      const ratios = snapshot.children.map((c) => c.ratio || (100 / snapshot.children.length));
      const createdPanels = window.TSH_Splitter.split(containerEl, snapshot.orientation, snapshot.children.length, ratios);
      createdPanels.forEach((panelEl, idx) => {
        const childSnap = snapshot.children[idx];
        if (childSnap.id) panelEl.id = childSnap.id;
        restoreNode(panelEl, childSnap);
      });
    }

    // Restore floating windows scoped to this container
    if (Array.isArray(snapshot.floatingWindows) && snapshot.floatingWindows.length > 0 && window.TSH_Stacked) {
      window.TSH_Stacked.init(containerEl);
      snapshot.floatingWindows.forEach((winSnap) => {
        const winObj = window.TSH_Stacked.createWindow(containerEl, {
          id: winSnap.id,
          title: winSnap.title,
          x: winSnap.bounds?.x,
          y: winSnap.bounds?.y,
          width: winSnap.bounds?.width,
          height: winSnap.bounds?.height
        });
        restoreNode(winObj.body, winSnap);
      });
    }
  }

  function saveToLocalStorage(viewRootEl) {
    const data = serializeElement(viewRootEl);
    localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(data));
    return data;
  }

  function exportLayoutFile(viewRootEl) {
    const data = serializeElement(viewRootEl);
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tsh-workspace-layout.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  function importLayoutFile(viewRootEl, onDone) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const snap = JSON.parse(ev.target.result);
          viewRootEl.innerHTML = '';
          viewRootEl.className = 'tsh-panel';
          viewRootEl.dataset.tshRole = 'panel';
          restoreNode(viewRootEl, snap);
          if (onDone) onDone(true);
        } catch (err) {
          alert('Invalid workspace layout JSON.');
          if (onDone) onDone(false);
        }
      };
      reader.readAsText(file);
    };
    input.click();
  }

  return {
    serializeElement,
    restoreNode,
    saveToLocalStorage,
    exportLayoutFile,
    importLayoutFile
  };
})();