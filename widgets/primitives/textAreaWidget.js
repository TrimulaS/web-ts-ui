/**
 * TSH-WebUI: TextAreaWidget Blueprint
 * Non-editable text container supporting full text selection and native copy.
 */
window.TSH_Widgets = window.TSH_Widgets || {};

window.TSH_Widgets.TextAreaWidget = (function () {
  'use strict';

  function create(options = {}) {
    const root = document.createElement('div');
    root.className = 'tsh-widget tsh-w-textarea';
    root.setAttribute('tabindex', '0');

    // Allow native browser Copy menu when right-clicking selected text
    root.addEventListener('contextmenu', (e) => {
      const selection = window.getSelection();
      if (selection && selection.toString().length > 0) {
        e.stopPropagation();
      }
    });

    function setText(text) {
      root.textContent = text != null ? String(text) : '';
    }

    function appendLine(line) {
      root.textContent += (root.textContent ? '\n' : '') + String(line);
      root.scrollTop = root.scrollHeight;
    }

    function getText() {
      return root.textContent;
    }

    if (options.text) {
      setText(options.text);
    }

    return {
      element: root,
      setText,
      appendLine,
      getText
    };
  }

  return { create };
})();