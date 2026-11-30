/**
 * TSH-WebUI Composite: AllSettingsWidget
 * Top: 2-column typed TableWidget (Parameter | Value) filling available space.
 * Bottom: ToolBarWidget with Reset Defaults (↻), Export JSON (⤓), and Import JSON (⤒).
 */
window.TSH_Widgets = window.TSH_Widgets || {};

window.TSH_Widgets.AllSettingsWidget = (function () {
  'use strict';

  function create(settingsStore) {
    const root = document.createElement('div');
    root.className = 'tsh-widget tsh-w-composite-col';

    const schema = settingsStore.getSchema();

    function buildTableRows() {
      const current = settingsStore.getAll();
      return schema.map((def) => ({
        id: def.key,
        parameter: def.label,
        value: current[def.key],
        cellType: def.type,
        options: def.options,
        min: def.min,
        max: def.max
      }));
    }

    const tableWidget = window.TSH_Widgets.TableWidget.create({
      columns: [
        { key: 'parameter', label: 'Parameter', type: 'readonly', width: '55%' },
        { key: 'value', label: 'Value', width: '45%' }
      ],
      rows: buildTableRows(),
      onCellChange: (rowId, colKey, newValue) => {
        if (colKey === 'value') {
          settingsStore.set(rowId, newValue, 'all_table');
        }
      }
    });

    // Keep table cells synchronized when General or UI tabs modify settings
    settingsStore.subscribe((changedKey, newValue, fullState, source) => {
      if (source === 'all_table') return;
      if (changedKey === '*') {
        tableWidget.setRows(buildTableRows());
      } else {
        tableWidget.updateCell(changedKey, 'value', newValue);
      }
    });

    const bottomToolbar = window.TSH_Widgets.ToolBarWidget.create({
      position: 'bottom',
      buttons: [
        {
          key: 'reload',
          symbol: '↻',
          title: 'Reset All Settings to Default',
          onClick: () => settingsStore.resetToDefaults()
        },
        {
          key: 'save',
          symbol: '⤓',
          title: 'Export Settings JSON (Migrate to Another PC)',
          onClick: () => settingsStore.exportToFile()
        },
        {
          key: 'load',
          symbol: '⤒',
          title: 'Import Settings JSON File',
          onClick: () => settingsStore.importFromFile()
        }
      ]
    });

    const tableContainer = document.createElement('div');
    tableContainer.className = 'tsh-w-composite-fill';
    tableContainer.appendChild(tableWidget.element);

    root.appendChild(tableContainer);
    root.appendChild(bottomToolbar.element);

    return {
      element: root,
      table: tableWidget
    };
  }

  return { create };
})();