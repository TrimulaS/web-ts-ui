/**
 * TSH-WebUI: ListViewWidget Blueprint
 * Reusable list view supporting single or configurable multi-selection.
 */
window.TSH_Widgets = window.TSH_Widgets || {};

window.TSH_Widgets.ListViewWidget = (function () {
  'use strict';

  function create(options = {}) {
    const config = {
      multiSelect: Boolean(options.multiSelect),
      items: Array.isArray(options.items) ? options.items : [],
      onSelectionChange: typeof options.onSelectionChange === 'function' ? options.onSelectionChange : null
    };

    const ul = document.createElement('ul');
    ul.className = 'tsh-widget tsh-w-listview';

    let itemsData = [];
    const selectedIds = new Set();
    let lastClickedIndex = -1;

    function notify() {
      if (config.onSelectionChange) {
        config.onSelectionChange(getSelectedItems());
      }
    }

    function render() {
      ul.innerHTML = '';
      itemsData.forEach((item, index) => {
        const li = document.createElement('li');
        li.className = 'tsh-w-list-row';
        if (selectedIds.has(item.id)) {
          li.classList.add('tsh-selected');
        }

        const labelSpan = document.createElement('span');
        labelSpan.className = 'tsh-w-list-label';
        labelSpan.textContent = item.label;
        li.title = item.label;
        li.appendChild(labelSpan);

        li.addEventListener('click', (e) => {
          if (!config.multiSelect) {
            selectedIds.clear();
            selectedIds.add(item.id);
          } else if (e.shiftKey && lastClickedIndex >= 0) {
            const start = Math.min(lastClickedIndex, index);
            const end = Math.max(lastClickedIndex, index);
            if (!e.ctrlKey && !e.metaKey) selectedIds.clear();
            for (let i = start; i <= end; i++) {
              selectedIds.add(itemsData[i].id);
            }
          } else if (e.ctrlKey || e.metaKey) {
            if (selectedIds.has(item.id)) {
              selectedIds.delete(item.id);
            } else {
              selectedIds.add(item.id);
            }
          } else {
            selectedIds.clear();
            selectedIds.add(item.id);
          }

          lastClickedIndex = index;
          render();
          notify();
        });

        ul.appendChild(li);
      });
    }

    function setItems(newItems) {
      itemsData = newItems.map((it, idx) =>
        typeof it === 'string' ? { id: `item_${idx}`, label: it, data: it } : it
      );
      // Prune stale selections
      const validIds = new Set(itemsData.map((i) => i.id));
      for (const id of Array.from(selectedIds)) {
        if (!validIds.has(id)) selectedIds.delete(id);
      }
      render();
    }

    function addItem(item) {
      const normalized = typeof item === 'string'
        ? { id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, label: item, data: item }
        : item;
      itemsData.push(normalized);
      render();
      return normalized;
    }

    function removeSelected() {
      if (selectedIds.size === 0) return [];
      const removed = itemsData.filter((i) => selectedIds.has(i.id));
      itemsData = itemsData.filter((i) => !selectedIds.has(i.id));
      selectedIds.clear();
      lastClickedIndex = -1;
      render();
      notify();
      return removed;
    }

    function getSelectedItems() {
      return itemsData.filter((i) => selectedIds.has(i.id));
    }

    setItems(config.items);

    return {
      element: ul,
      setItems,
      addItem,
      removeSelected,
      getSelectedItems
    };
  }

  return { create };
})();