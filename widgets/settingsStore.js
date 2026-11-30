/**
 * TSH-WebUI: Centralized Settings Store
 * Synchronizes General, UI, and All Settings views, persists to localStorage,
 * and supports JSON file export/import for cross-PC migration.
 */
window.TSH_SettingsStore = (function () {
  'use strict';

  const STORAGE_KEY = 'tsh_webui_settings_v1';

  const SCHEMA = [
    {
      key: 'hostMarginPx',
      label: 'Host Margin (px)',
      category: 'UI',
      type: 'number',
      min: 0,
      max: 100,
      defaultValue: 10
    },
    {
      key: 'hostBorderPx',
      label: 'Host Border (px)',
      category: 'UI',
      type: 'number',
      min: 0,
      max: 20,
      defaultValue: 1
    },
    {
      key: 'theme',
      label: 'Interface Theme',
      category: 'UI',
      type: 'select',
      options: ['light', 'gray', 'dark'],
      defaultValue: 'light'
    },
    {
      key: 'splitterThicknessPx',
      label: 'Splitter Size (px)',
      category: 'UI',
      type: 'number',
      min: 2,
      max: 20,
      defaultValue: 6
    },
    {
      key: 'showSplitterButtons',
      label: 'Splitter Collapse Buttons',
      category: 'UI',
      type: 'boolean',
      defaultValue: false
    },
    {
      key: 'multiSelectLists',
      label: 'List Multi-Selection',
      category: 'General',
      type: 'boolean',
      defaultValue: true
    },
    {
      key: 'confirmDelete',
      label: 'Confirm Object Delete',
      category: 'General',
      type: 'boolean',
      defaultValue: false
    },
    {
      key: 'workspaceTitle',
      label: 'Workspace Name',
      category: 'General',
      type: 'text',
      defaultValue: 'ObjectViewer_Default'
    }
  ];

  const state = {};
  const listeners = new Set();

  function initDefaults() {
    SCHEMA.forEach((def) => {
      state[def.key] = def.defaultValue;
    });
  }

  function loadFromStorage() {
    initDefaults();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        SCHEMA.forEach((def) => {
          if (parsed[def.key] !== undefined) {
            state[def.key] = parsed[def.key];
          }
        });
      }
    } catch (e) {
      console.warn('[TSH_SettingsStore] localStorage unavailable:', e);
    }
  }

  function saveToStorage() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('[TSH_SettingsStore] Failed to save to localStorage:', e);
    }
  }

  function set(key, value, source = null) {
    const def = SCHEMA.find((d) => d.key === key);
    if (!def) return;

    let coerced = value;
    if (def.type === 'number') {
      coerced = Number(value);
      if (isNaN(coerced)) coerced = def.defaultValue;
      if (def.min !== undefined) coerced = Math.max(def.min, coerced);
      if (def.max !== undefined) coerced = Math.min(def.max, coerced);
    } else if (def.type === 'boolean') {
      coerced = Boolean(value);
    } else {
      coerced = String(value);
    }

    state[key] = coerced;
    saveToStorage();
    notify(key, coerced, source);
  }

  function notify(changedKey, value, source) {
    listeners.forEach((fn) => fn(changedKey, value, { ...state }, source));
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function resetToDefaults() {
    initDefaults();
    saveToStorage();
    notify('*', null, 'reset');
  }

  function exportToFile() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tsh-webui-settings.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  function importFromFile(onComplete) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const parsed = JSON.parse(ev.target.result);
          SCHEMA.forEach((def) => {
            if (parsed[def.key] !== undefined) {
              set(def.key, parsed[def.key], 'import');
            }
          });
          if (typeof onComplete === 'function') onComplete(true);
        } catch (err) {
          alert('Invalid settings JSON file.');
          if (typeof onComplete === 'function') onComplete(false);
        }
      };
      reader.readAsText(file);
    };
    input.click();
  }

  loadFromStorage();

  return {
    getSchema: () => SCHEMA.map((s) => ({ ...s })),
    get: (key) => state[key],
    getAll: () => ({ ...state }),
    set,
    subscribe,
    resetToDefaults,
    exportToFile,
    importFromFile
  };
})();