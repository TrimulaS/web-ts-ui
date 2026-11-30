/**
 * TSH-WebUI Primitive: TableWidget
 * Reusable data grid supporting typed cells (readonly, text, number, select, boolean).
 */
window.TSH_Widgets = window.TSH_Widgets || {};

window.TSH_Widgets.TableWidget = (function () {
  'use strict';

  function create(options = {}) {
    const columns = Array.isArray(options.columns) ? options.columns : [];
    const onCellChange = typeof options.onCellChange === 'function' ? options.onCellChange : null;

    const wrap = document.createElement('div');
    wrap.className = 'tsh-widget tsh-w-table-wrap';

    const table = document.createElement('table');
    table.className = 'tsh-w-table';

    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    columns.forEach((col) => {
      const th = document.createElement('th');
      th.textContent = col.label || col.key;
      if (col.width) th.style.width = col.width;
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);

    const tbody = document.createElement('tbody');
    table.appendChild(thead);
    table.appendChild(tbody);
    wrap.appendChild(table);

    const cellControls = new Map(); // rowId -> { colKey -> inputElement }

    function buildCellEditor(row, col) {
      const cellType = col.type || row.cellType || 'readonly';
      const val = row[col.key];

      if (cellType === 'readonly') {
        const span = document.createElement('span');
        span.textContent = val != null ? String(val) : '';
        span.title = span.textContent;
        return { node: span, update: (v) => { span.textContent = v; } };
      }

      if (cellType === 'select') {
        const sel = document.createElement('select');
        sel.className = 'tsh-w-cell-select';
        const opts = col.options || row.options || [];
        opts.forEach((opt) => {
          const o = document.createElement('option');
          const optVal = typeof opt === 'object' ? opt.value : opt;
          const optLbl = typeof opt === 'object' ? opt.label : opt;
          o.value = optVal;
          o.textContent = optLbl;
          if (String(optVal) === String(val)) o.selected = true;
          sel.appendChild(o);
        });
        sel.addEventListener('change', () => {
          row[col.key] = sel.value;
          if (onCellChange) onCellChange(row.id, col.key, sel.value, row);
        });
        return { node: sel, update: (v) => { sel.value = String(v); } };
      }

      if (cellType === 'boolean') {
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = Boolean(val);
        cb.addEventListener('change', () => {
          row[col.key] = cb.checked;
          if (onCellChange) onCellChange(row.id, col.key, cb.checked, row);
        });
        return { node: cb, update: (v) => { cb.checked = Boolean(v); } };
      }

      // 'text' or 'number'
      const inp = document.createElement('input');
      inp.type = cellType === 'number' ? 'number' : 'text';
      inp.className = 'tsh-w-cell-input';
      if (row.min !== undefined) inp.min = row.min;
      if (row.max !== undefined) inp.max = row.max;
      inp.value = val != null ? String(val) : '';

      inp.addEventListener('change', () => {
        const parsed = cellType === 'number' ? Number(inp.value) : inp.value;
        row[col.key] = parsed;
        if (onCellChange) onCellChange(row.id, col.key, parsed, row);
      });

      return { node: inp, update: (v) => { inp.value = String(v); } };
    }

    function setRows(rows) {
      tbody.innerHTML = '';
      cellControls.clear();

      rows.forEach((row, idx) => {
        const rowId = row.id || `row_${idx}`;
        const tr = document.createElement('tr');
        const rowControlMap = {};

        columns.forEach((col) => {
          const td = document.createElement('td');
          const editor = buildCellEditor(row, col);
          td.appendChild(editor.node);
          tr.appendChild(td);
          rowControlMap[col.key] = editor;
        });

        cellControls.set(rowId, rowControlMap);
        tbody.appendChild(tr);
      });
    }

    function updateCell(rowId, colKey, newValue) {
      const rowMap = cellControls.get(rowId);
      if (rowMap && rowMap[colKey]) {
        rowMap[colKey].update(newValue);
      }
    }

    if (Array.isArray(options.rows)) {
      setRows(options.rows);
    }

    return {
      element: wrap,
      setRows,
      updateCell
    };
  }

  return { create };
})();