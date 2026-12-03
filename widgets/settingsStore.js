/**
 * TSH-WebUI: Centralized Settings Store
 * Supports segmented categories (General, UI, Hotkeys), synchronized All-Settings table,
 * localStorage persistence, and full or hotkeys-only JSON export/import across PCs.
 */
window.TSH_SettingsStore = (function () {
  'use strict';

  const STORAGE_KEY = 'tsh_webui_settings_v2';

  const SCHEMA = [
    // UI Category
    { key: 'theme', label: 'Interface Theme', category: 'UI', type: 'select', options: ['light', 'gray', 'dark'], defaultValue: 'light' },
    { key: 'enableAreaShading', label: 'Tiled / Stacked Shading', category: 'UI', type: 'boolean', defaultValue: true },
    { key: 'showWindowTitles', label: 'Show Window Titles', category: 'UI', type: 'boolean', defaultValue: true },
    { key: 'hostMarginPx', label: 'Host Margin (px)', category: 'UI', type: 'number', min: 0, max: 100, defaultValue: 10 },
    { key: 'hostBorderPx', label: 'Host Border (px)', category: 'UI', type: 'number', min: 0, max: 20, defaultValue: 1 },
    { key: 'splitterThicknessPx', label: 'Splitter Size (px)', category: 'UI', type: 'number', min: 2, max: 20, defaultValue: 6 },
    { key: 'showSplitterButtons', label: 'Splitter Collapse Buttons', category: 'UI', type: 'boolean', defaultValue: false },
    { key: 'windowMinVisiblePct', label: 'Window Edge Peek (%)', category: 'UI', type: 'number', min: 1, max: 50, defaultValue: 5 },

    // Hotkeys Category (Maya-style modifier keys)
    { key: 'hotkeyTiledOverlay', label: 'Reveal Tiled Title Bars', category: 'Hotkeys', type: 'text', defaultValue: 'Space' },
    { key: 'hotkeyDockModifier', label: 'Dock Window Modifier', category: 'Hotkeys', type: 'select', options: ['Shift', 'Control', 'Alt'], defaultValue: 'Shift' },
    { key: 'hotkeyQuickClose', label: 'Close Focused Window', category: 'Hotkeys', type: 'text', defaultValue: 'Escape' },

    // General Category
    { key: 'multiSelectLists', label: 'List Multi-Selection', category: 'General', type: 'boolean', defaultValue: true },
    { key: 'confirmDelete', label: 'Confirm Object Delete', category: 'General', type: 'boolean', defaultValue: false },
    { key: 'workspaceTitle', label: 'Workspace Name', category: 'General', type: 'text', defaultValue: 'ObjectViewer_Default' }
  ];

  const state = {};
  const listeners = new Set();

  function initDefaults() {
    SCHEMA.forEach((def) => { state[def.key] = def.defaultValue; });
  }

  function loadFromStorage() {
    initDefaults();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        // Support both flat and segmented { UI, Hotkeys, General } JSON payloads
        const flat = parsed.sections
          ? { ...parsed.sections.UI, ...parsed.sections.Hotkeys, ...parsed.sections.General }
          : parsed;
        SCHEMA.forEach((def) => {
          if (flat[def.key] !== undefined) state[def.key] = flat[def.key];
        });
      }
    } catch (e) {
      console.warn('[TSH_SettingsStore] localStorage unavailable:', e);
    }
  }

  function saveToStorage() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(buildExportPayload()));
    } catch (e) {
      console.warn('[TSH_SettingsStore] Save failed:', e);
    }
  }

  function buildExportPayload(categoryFilter = null) {
    const sections = { UI: {}, Hotkeys: {}, General: {} };
    SCHEMA.forEach((def) => {
      if (!categoryFilter || def.category === categoryFilter) {
        sections[def.category][def.key] = state[def.key];
      }
    });
    return {
      format: 'TSH-WebUI-Settings',
      version: 2,
      scope: categoryFilter || 'All',
      sections
    };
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
      coerced = String(value).trim() || def.defaultValue;
    }

    state[key] = coerced;
    saveToStorage();
    listeners.forEach((fn) => fn(key, coerced, { ...state }, source));
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function resetToDefaults() {
    initDefaults();
    saveToStorage();
    listeners.forEach((fn) => fn('*', null, { ...state }, 'reset'));
  }

  function exportToFile(categoryFilter = null) {
    const payload = buildExportPayload(categoryFilter);
    const filename = categoryFilter
      ? `tsh-settings-${categoryFilter.toLowerCase()}.json`
      : 'tsh-settings-all.json';
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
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
          const flat = parsed.sections
            ? { ...parsed.sections.UI, ...parsed.sections.Hotkeys, ...parsed.sections.General }
            : parsed;
          SCHEMA.forEach((def) => {
            if (flat[def.key] !== undefined) set(def.key, flat[def.key], 'import');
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