/**
 * ============================================================================
 * DOMTreeAdapter — Two-way sync bridge between a live DOM root and TreeView
 * ============================================================================
 * Works locally via file:// (<script src="dom-adapter.js">) and via HTTP.
 */

(function (global) {
  'use strict';

  class DOMTreeAdapter {
    constructor(rootElement, options = {}) {
      this.rootElement = rootElement;
      this.ignoreSelectors = options.ignoreSelectors || ['script', 'style'];
      this.nodeToDom = new Map();
    }

    /**
     * Converts a live DOM element subtree into TreeView data format.
     */
    toTreeData(element = this.rootElement, depth = 0) {
      const id = 'dom_' + Math.random().toString(36).substring(2, 10);
      this.nodeToDom.set(id, element);

      const children = Array.from(element.children)
        .filter((el) => !this.ignoreSelectors.some((sel) => el.matches(sel)))
        .map((child) => this.toTreeData(child, depth + 1));

      return {
        id,
        label: this._formatElementLabel(element),
        expanded: depth < 2,
        children,
        meta: { tagName: element.tagName.toLowerCase() }
      };
    }

    /**
     * Returns event handlers ready to be spread into TreeView options.
     */
    createSyncHandlers(onMutationCallback = () => {}) {
      return {
        canDrop: (source, target, position) => {
          const targetDom = this.nodeToDom.get(target.id);
          if (!targetDom) return false;
          const voidTags = ['IMG', 'INPUT', 'BR', 'HR', 'META', 'LINK'];
          if (position === 'inside' && voidTags.includes(targetDom.tagName)) {
            return false;
          }
          return true;
        },

        onMove: ({ node, target, position }) => {
          const sourceDom = this.nodeToDom.get(node.id);
          const targetDom = this.nodeToDom.get(target.id);
          if (!sourceDom || !targetDom) return;

          if (position === 'inside') targetDom.appendChild(sourceDom);
          else if (position === 'before') targetDom.before(sourceDom);
          else if (position === 'after') targetDom.after(sourceDom);
          onMutationCallback('move', sourceDom);
        },

        onCopy: ({ sourceNode, clonedNode, target }) => {
          const sourceDom = this.nodeToDom.get(sourceNode.id);
          const targetDom = this.nodeToDom.get(target.id);
          if (!sourceDom || !targetDom) return;

          const clonedDom = sourceDom.cloneNode(true);
          targetDom.appendChild(clonedDom);
          this._registerClonedSubtree(clonedNode, clonedDom);
          onMutationCallback('copy', clonedDom);
        },

        onAdd: ({ node, parent }) => {
          const parentDom = this.nodeToDom.get(parent.id);
          if (!parentDom) return;

          const newEl = document.createElement('div');
          newEl.textContent = node.label;
          parentDom.appendChild(newEl);
          this.nodeToDom.set(node.id, newEl);
          node.label = this._formatElementLabel(newEl);
          onMutationCallback('add', newEl);
        },

        onRename: ({ node, newLabel }) => {
          const domEl = this.nodeToDom.get(node.id);
          if (!domEl) return;
          if (newLabel.startsWith('#')) {
            domEl.id = newLabel.slice(1);
            node.label = this._formatElementLabel(domEl);
          } else if (newLabel.startsWith('.')) {
            domEl.className = newLabel.slice(1);
            node.label = this._formatElementLabel(domEl);
          } else if (domEl.children.length === 0) {
            domEl.textContent = newLabel;
            node.label = this._formatElementLabel(domEl);
          }
          onMutationCallback('rename', domEl);
        },

        onDelete: ({ node }) => {
          const domEl = this.nodeToDom.get(node.id);
          if (domEl && domEl !== this.rootElement) {
            domEl.remove();
            this.nodeToDom.delete(node.id);
            onMutationCallback('delete', domEl);
          }
        },

        onSelect: ({ node }) => {
          this.nodeToDom.forEach((el) => (el.style.outline = ''));
          const domEl = this.nodeToDom.get(node.id);
          if (domEl) domEl.style.outline = '2px solid #0969da';
        }
      };
    }

    _registerClonedSubtree(treeNode, domEl) {
      this.nodeToDom.set(treeNode.id, domEl);
      const domChildren = Array.from(domEl.children);
      (treeNode.children || []).forEach((childNode, idx) => {
        if (domChildren[idx]) {
          this._registerClonedSubtree(childNode, domChildren[idx]);
        }
      });
    }

    _formatElementLabel(el) {
      let label = `<${el.tagName.toLowerCase()}>`;
      if (el.id) label += `#${el.id}`;
      if (el.classList.length) label += `.${Array.from(el.classList).join('.')}`;
      if (el.children.length === 0 && el.textContent.trim()) {
        const text = el.textContent.trim().slice(0, 24);
        label += ` "${text}${el.textContent.trim().length > 24 ? '…' : ''}"`;
      }
      return label;
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { DOMTreeAdapter };
  } else {
    global.DOMTreeAdapter = DOMTreeAdapter;
  }
})(typeof window !== 'undefined' ? window : globalThis);