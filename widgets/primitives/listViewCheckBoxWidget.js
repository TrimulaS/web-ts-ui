/**
 * TSH-WebUI: ListViewCheckBoxWidget Blueprint
 * List view with leading checkboxes per row and configurable multi-selection.
 */
window.TSH_Widgets = window.TSH_Widgets || {};

window.TSH_Widgets.ListViewCheckBoxWidget = (function () {
  'use strict';

  function create(options = {}) {
    const config = {
      multiSelect: options.multiSelect !== undefined ? Boolean(options.multiSelect) : true,
      items: Array.isArray(options.items) ? options.items : [],
      onCheckChange: typeof options.onCheckChange === 'function' ? options.onCheckChange : null
    };

    const ul = document.createElement('ul');
    ul.className = 'tsh-widget tsh-w-listview';

    let itemsData = [];
    const checkedIds = new Set();

    function notify() {
      if (config.onCheckChange) {
        config.onCheckChange(getCheckedItems());
      }
    }

    function toggleItem(id, forceState = null) {
      const nextState = forceState !== null ? forceState : !checkedIds.has(id);
      if (!config.multiSelect && nextState) {
        checkedIds.clear();
      }
      if (nextState) {
        checkedIds.add(id);
      } else {
        checkedIds.delete(id);
      }
      render();
      notify();
    }

    function render() {
      ul.innerHTML = '';
      itemsData.forEach((item) => {
        const li = document.createElement('li');
        li.className = 'tsh-w-list-row';
        if (checkedIds.has(item.id)) {
          li.classList.add('tsh-selected');
        }

        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.className = 'tsh-w-list-cb';
        cb.checked = checkedIds.has(item.id);
        cb.addEventListener('click', (e) => {
          e.stopPropagation();
          toggleItem(item.id, cb.checked);
        });

        const labelSpan = document.createElement('span');
        labelSpan.className = 'tsh-w-list-label';
        labelSpan.textContent = item.label;
        li.title = item.label;

        li.appendChild(cb);
        li.appendChild(labelSpan);

        li.addEventListener('click', () => toggleItem(item.id));

        ul.appendChild(li);
      });
    }

    function setItems(newItems) {
      itemsData = newItems.map((it, idx) => {
        const obj = typeof it === 'string' ? { id: `cb_${idx}`, label: it, data: it } : it;
        if (obj.checked) checkedIds.add(obj.id);
        return obj;
      });
      render();
    }

    function getCheckedItems() {
      return itemsData.filter((i) => checkedIds.has(i.id));
    }

    setItems(config.items);

    return {
      element: ul,
      setItems,
      getCheckedItems
    };
  }

  return { create };
})();