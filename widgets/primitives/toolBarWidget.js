/**
 * TSH-WebUI Primitive: ToolBarWidget
 * Configurable row of Unicode icon buttons separated by vertical dividers.
 */
window.TSH_Widgets = window.TSH_Widgets || {};

window.TSH_Widgets.ToolBarWidget = (function () {
  'use strict';

  function create(options = {}) {
    const position = options.position === 'bottom' ? 'bottom' : 'top';
    const buttons = Array.isArray(options.buttons) ? options.buttons : [];

    const bar = document.createElement('div');
    bar.className = `tsh-w-toolbar ${position === 'bottom' ? 'tsh-toolbar-bottom' : ''}`;

    buttons.forEach((btnDef, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tsh-w-toolbar-btn';
      btn.textContent = btnDef.symbol || '?';
      btn.title = btnDef.title || btnDef.key || '';
      btn.dataset.key = btnDef.key || `btn_${idx}`;

      btn.addEventListener('click', () => {
        if (typeof btnDef.onClick === 'function') {
          btnDef.onClick();
        }
      });

      bar.appendChild(btn);

      if (idx < buttons.length - 1) {
        const sep = document.createElement('div');
        sep.className = 'tsh-w-toolbar-sep';
        bar.appendChild(sep);
      }
    });

    return { element: bar };
  }

  return { create };
})();