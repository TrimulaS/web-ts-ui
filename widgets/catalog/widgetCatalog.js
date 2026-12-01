/**
 * TSH-WebUI Catalog: Hierarchical Mountable Registry
 * Ordered into: Windows (Forms) -> Groups (Composites) -> Components (Primitives).
 */
window.TSH_WidgetCatalog = (function () {
  'use strict';

  const CATEGORY_ORDER = ['Forms', 'Composites', 'Primitives'];
  const templates = new Map();

  function register(def) {
    templates.set(def.id, def);
  }

  function getGrouped() {
    const groups = CATEGORY_ORDER.map((cat) => ({
      category: cat,
      label: cat === 'Forms' ? 'Windows (Forms)' : cat === 'Composites' ? 'Groups (Composites)' : 'Components (Primitives)',
      items: []
    }));

    templates.forEach((tpl) => {
      const target = groups.find((g) => g.category === tpl.category) || groups[0];
      target.items.push(tpl);
    });

    return groups.filter((g) => g.items.length > 0);
  }

  function createInstance(templateId) {
    const def = templates.get(templateId);
    if (!def) {
      const fallback = document.createElement('div');
      fallback.style.padding = '8px';
      fallback.textContent = `Unknown template: ${templateId}`;
      return { element: fallback, templateId };
    }
    const inst = def.factory();
    inst.element.dataset.tshTemplateId = templateId;
    return inst;
  }

  // 1. Windows (Forms)
  register({
    id: 'form_html5_controls',
    name: 'HTML5 Controls Form',
    category: 'Forms',
    factory: () => {
      const wrap = document.createElement('form');
      wrap.className = 'tsh-widget';
      wrap.style.padding = '10px';
      wrap.style.overflow = 'auto';
      wrap.style.gap = '8px';
      wrap.onsubmit = (e) => e.preventDefault();
      wrap.innerHTML = `
        <div style="font-weight:600; font-size:12px; border-bottom:1px solid var(--tsh-border); padding-bottom:4px;">
          Node Parameters (HTML5 Controls)
        </div>
        <label class="tsh-w-field">
          <span class="tsh-w-label">Entity Name (Text)</span>
          <input type="text" class="tsh-w-control" value="Actor_Mesh_01">
        </label>
        <div style="display:flex; gap:8px;">
          <label class="tsh-w-field" style="flex:1;">
            <span class="tsh-w-label">Scale (Number)</span>
            <input type="number" class="tsh-w-control" value="1.0" step="0.1">
          </label>
          <label class="tsh-w-field" style="flex:1;">
            <span class="tsh-w-label">Tint (Color)</span>
            <input type="color" class="tsh-w-control" value="#0078d7" style="height:26px; padding:1px;">
          </label>
        </div>
        <label class="tsh-w-field">
          <span class="tsh-w-label">Opacity / Weight (Range)</span>
          <input type="range" min="0" max="100" value="75" style="width:100%;">
        </label>
        <label class="tsh-w-field">
          <span class="tsh-w-label">Render Mode (Select)</span>
          <select class="tsh-w-control">
            <option value="pbr">PBR Lit</option>
            <option value="unlit">Unlit Flat</option>
            <option value="wire">Wireframe</option>
          </select>
        </label>
        <div style="display:flex; gap:12px; align-items:center; font-size:12px;">
          <label><input type="checkbox" checked> Cast Shadows</label>
          <label><input type="checkbox"> Static</label>
        </div>
        <div style="display:flex; gap:10px; align-items:center; font-size:12px;">
          <span class="tsh-w-label">Axis:</span>
          <label><input type="radio" name="ax_${Math.random()}" checked> X</label>
          <label><input type="radio" name="ax_${Math.random()}"> Y</label>
          <label><input type="radio" name="ax_${Math.random()}"> Z</label>
        </div>
        <label class="tsh-w-field">
          <span class="tsh-w-label">Build Date & Load</span>
          <div style="display:flex; gap:6px; align-items:center;">
            <input type="date" class="tsh-w-control" value="2026-12-01" style="flex:1;">
            <progress value="68" max="100" style="width:70px; height:14px;"></progress>
          </div>
        </label>
        <label class="tsh-w-field">
          <span class="tsh-w-label">Notes (Textarea)</span>
          <textarea class="tsh-w-control" rows="2">Ready for scene export.</textarea>
        </label>
      `;
      return { element: wrap, templateId: 'form_html5_controls' };
    }
  });

  // 2. Groups (Composites)
  register({
    id: 'comp_obj_bar',
    name: 'Object Manager Bar',
    category: 'Composites',
    factory: () => {
      const w = window.TSH_Widgets.ObjBarWidget.create({
        multiSelect: true,
        items: ['Node_Alpha', 'Node_Beta', 'Node_Gamma']
      });
      return { element: w.element, templateId: 'comp_obj_bar' };
    }
  });

  // 3. Components (Primitives)
  register({
    id: 'prim_layer_checklist',
    name: 'Checkbox ListView',
    category: 'Primitives',
    factory: () => {
      const w = window.TSH_Widgets.ListViewCheckBoxWidget.create({
        multiSelect: true,
        items: [
          { id: 'lyr_geo', label: 'Geometry Mesh', checked: true },
          { id: 'lyr_wire', label: 'Wireframe Overlay', checked: true },
          { id: 'lyr_gizmo', label: 'Transform Gizmos', checked: true },
          { id: 'lyr_grid', label: 'World Grid', checked: false }
        ]
      });
      return { element: w.element, templateId: 'prim_layer_checklist' };
    }
  });

  register({
    id: 'prim_text_console',
    name: 'Read-Only TextArea',
    category: 'Primitives',
    factory: () => {
      const w = window.TSH_Widgets.TextAreaWidget.create({
        text: '[Console] Instance ready.\nSelect text and right-click to copy.'
      });
      return { element: w.element, templateId: 'prim_text_console' };
    }
  });

  register({
    id: 'prim_metrics_table',
    name: 'Editable Data Table',
    category: 'Primitives',
    factory: () => {
      const w = window.TSH_Widgets.TableWidget.create({
        columns: [
          { key: 'metric', label: 'Metric', type: 'readonly', width: '55%' },
          { key: 'val', label: 'Value', type: 'text', width: '45%' }
        ],
        rows: [
          { id: 'm_fps', metric: 'Frame Rate', val: '60 FPS' },
          { id: 'm_draw', metric: 'Draw Calls', val: '142' },
          { id: 'm_mem', metric: 'GPU Memory', val: '418 MB' }
        ]
      });
      return { element: w.element, templateId: 'prim_metrics_table' };
    }
  });

  return {
    register,
    getGrouped,
    getAll: () => Array.from(templates.values()),
    createInstance
  };
})();