/**
 * ============================================================================
 * TreeView UI Component (Shadow DOM Encapsulated, Universal Global / UMD)
 * ============================================================================
 *
 * Works both locally via file:// (<script src="treeview.js">) and via HTTP.
 *
 * FEATURES:
 * - Complete style isolation via Shadow DOM with CSS Custom Properties theming.
 * - Dynamic state icons (collapsed folder 📁, expanded folder 📂, leaf 📄)
 *   with support for custom per-node Unicode overrides.
 * - 3-zone Drag & Drop (before, inside, after) with circular-reference protection.
 * - Clipboard operations: Cut, Copy (deep clone with new IDs), and Paste.
 * - Context Popup Menu: Add Child, Rename, Cut, Copy, Paste, Delete,
 *   Expand Branch, Collapse Branch, Expand All, Collapse All.
 * - Full Keyboard Navigation: Arrow keys, Enter/F2 (rename), Ctrl+C/X/V, Delete.
 * - Data-source agnostic: emits granular events for external sync (DOM, DB, API).
 *
 * USAGE EXAMPLE:
 *   <script src="treeview.js"></script>
 *   <script>
 *     const tree = new TreeView('#my-container', {
 *       data: [
 *         {
 *           id: 'node-1',
 *           label: 'Root Folder',
 *           expanded: true,
 *           children: [
 *             { id: 'node-2', label: 'Document.txt' }
 *           ]
 *         }
 *       ],
 *       canDrop: (source, target, position) => true,
 *       onMove: ({ node, target, position }) => { ... },
 *       onCopy: ({ sourceNode, clonedNode, target }) => { ... },
 *       onAdd: ({ node, parent }) => { ... },
 *       onRename: ({ node, oldLabel, newLabel }) => { ... },
 *       onDelete: ({ node, parent }) => { ... },
 *       onSelect: ({ node }) => { ... }
 *     });
 *   </script>
 *
 * CSS THEMING VARIABLES (apply on the host container):
 *   --tv-bg, --tv-color, --tv-font, --tv-indent, --tv-hover-bg,
 *   --tv-selected-bg, --tv-selected-color, --tv-drop-accent, --tv-menu-bg
 * ============================================================================
 */

(function (global) {
  'use strict';

  class TreeView {
    constructor(container, options = {}) {
      this.host = typeof container === 'string'
        ? document.querySelector(container)
        : container;

      if (!this.host) {
        throw new Error('TreeView: Target container element not found.');
      }

      this.options = {
        data: [],
        icons: {
          collapsed: '📁',
          expanded: '📂',
          leaf: '📄'
        },
        canDrop: () => true,
        onMove: () => {},
        onCopy: () => {},
        onAdd: () => {},
        onRename: () => {},
        onDelete: () => {},
        onSelect: () => {},
        onChange: () => {},
        ...options
      };

      // Internal State
      this.data = this._normalizeData(this.options.data);
      this.selectedId = null;
      this.clipboard = null; // { mode: 'cut' | 'copy', nodeId: string }
      this.dragState = { draggedId: null, targetId: null, position: null };
      this.renamingId = null;

      this._initShadowDOM();
      this._bindGlobalEvents();
      this.render();
    }

    // ==========================================================================
    // Public API
    // ==========================================================================

    setData(newData) {
      this.data = this._normalizeData(newData);
      this.selectedId = null;
      this.clipboard = null;
      this.render();
    }

    getData() {
      return this._cloneValue(this.data);
    }

    getNodeById(id, list = this.data) {
      for (const node of list) {
        if (node.id === id) return node;
        if (node.children && node.children.length) {
          const found = this.getNodeById(id, node.children);
          if (found) return found;
        }
      }
      return null;
    }

    selectNode(id) {
      this.selectedId = id;
      const node = this.getNodeById(id);
      this.render();
      if (node) this.options.onSelect({ node });
    }

    expandAll() {
      this._traverse(this.data, (node) => {
        if (node.children && node.children.length) node.expanded = true;
      });
      this.render();
    }

    collapseAll() {
      this._traverse(this.data, (node) => {
        if (node.children && node.children.length) node.expanded = false;
      });
      this.render();
    }

    expandBranch(id = this.selectedId) {
      const target = this.getNodeById(id);
      if (!target) return;
      this._traverse([target], (node) => {
        if (node.children && node.children.length) node.expanded = true;
      });
      this.render();
    }

    collapseBranch(id = this.selectedId) {
      const target = this.getNodeById(id);
      if (!target) return;
      this._traverse([target], (node) => {
        if (node.children && node.children.length) node.expanded = false;
      });
      this.render();
    }

    // ==========================================================================
    // Shadow DOM & Styling Setup
    // ==========================================================================

    _initShadowDOM() {
      this.shadow = this.host.attachShadow({ mode: 'open' });

      const style = document.createElement('style');
      style.textContent = `
        :host {
          display: block;
          position: relative;
          user-select: none;
          font-family: var(--tv-font, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif);
          font-size: var(--tv-font-size, 13px);
          color: var(--tv-color, #24292f);
          background: var(--tv-bg, #ffffff);
          border: 1px solid var(--tv-border, #d0d7de);
          border-radius: 6px;
          overflow: auto;
          outline: none;
        }

        .tv-root {
          padding: 6px 0;
          min-height: 100%;
          box-sizing: border-box;
        }

        .tv-row {
          display: flex;
          align-items: center;
          height: 26px;
          padding-right: 12px;
          cursor: pointer;
          position: relative;
          white-space: nowrap;
          border-top: 2px solid transparent;
          border-bottom: 2px solid transparent;
          box-sizing: border-box;
        }

        .tv-row:hover {
          background-color: var(--tv-hover-bg, #f3f4f6);
        }

        .tv-row.is-selected {
          background-color: var(--tv-selected-bg, #ddf4ff);
          color: var(--tv-selected-color, #0969da);
          font-weight: 500;
        }

        .tv-row.is-cut {
          opacity: 0.45;
        }

        /* Drag & Drop Visual Indicators */
        .tv-row.drop-before {
          border-top-color: var(--tv-drop-accent, #0969da);
        }
        .tv-row.drop-after {
          border-bottom-color: var(--tv-drop-accent, #0969da);
        }
        .tv-row.drop-inside {
          background-color: var(--tv-drop-inside-bg, rgba(9, 105, 218, 0.15));
          outline: 1px dashed var(--tv-drop-accent, #0969da);
          outline-offset: -1px;
        }

        .tv-toggle {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 18px;
          height: 18px;
          margin-right: 2px;
          font-family: monospace;
          font-weight: bold;
          font-size: 13px;
          color: #57606a;
          border-radius: 3px;
          flex-shrink: 0;
        }

        .tv-toggle:hover:not(.is-empty) {
          background-color: rgba(0, 0, 0, 0.08);
          color: #1f2328;
        }

        .tv-toggle.is-empty {
          visibility: hidden;
        }

        .tv-icon {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 18px;
          margin-right: 6px;
          font-size: 14px;
          flex-shrink: 0;
        }

        .tv-label {
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .tv-rename-input {
          font: inherit;
          color: inherit;
          background: #fff;
          border: 1px solid var(--tv-drop-accent, #0969da);
          border-radius: 3px;
          padding: 1px 4px;
          outline: none;
          width: 180px;
        }

        /* Context Menu */
        .tv-menu {
          position: fixed;
          z-index: 9999;
          min-width: 195px;
          background: var(--tv-menu-bg, #ffffff);
          border: 1px solid #d0d7de;
          border-radius: 6px;
          box-shadow: 0 8px 24px rgba(140, 149, 159, 0.25);
          padding: 4px 0;
          display: none;
        }

        .tv-menu.is-open {
          display: block;
        }

        .tv-menu-item {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 6px 14px;
          cursor: pointer;
          color: #24292f;
          font-size: 12.5px;
        }

        .tv-menu-item:hover:not(.is-disabled) {
          background-color: #0969da;
          color: #ffffff;
        }

        .tv-menu-item:hover:not(.is-disabled) .tv-shortcut {
          color: rgba(255, 255, 255, 0.85);
        }

        .tv-menu-item.is-disabled {
          opacity: 0.4;
          cursor: not-allowed;
        }

        .tv-menu-item.is-danger:hover:not(.is-disabled) {
          background-color: #cf222e;
        }

        .tv-shortcut {
          font-size: 11px;
          color: #6e7781;
          margin-left: 16px;
        }

        .tv-separator {
          height: 1px;
          background-color: #d8dee4;
          margin: 4px 0;
        }
      `;

      this.rootEl = document.createElement('div');
      this.rootEl.className = 'tv-root';
      this.rootEl.setAttribute('role', 'tree');

      this.menuEl = document.createElement('div');
      this.menuEl.className = 'tv-menu';
      this.menuEl.setAttribute('role', 'menu');

      if (!this.host.hasAttribute('tabindex')) {
        this.host.setAttribute('tabindex', '0');
      }

      this.shadow.append(style, this.rootEl, this.menuEl);
    }

    // ==========================================================================
    // Rendering
    // ==========================================================================

    render() {
      this.rootEl.innerHTML = '';
      const fragment = document.createDocumentFragment();
      this._renderNodes(this.data, 0, fragment);
      this.rootEl.appendChild(fragment);
    }

    _renderNodes(nodes, depth, container) {
      const indentPx = 18;

      for (const node of nodes) {
        const hasChildren = Array.isArray(node.children) && node.children.length > 0;
        const isSelected = this.selectedId === node.id;
        const isCut = this.clipboard && this.clipboard.mode === 'cut' && this.clipboard.nodeId === node.id;

        const row = document.createElement('div');
        row.className = 'tv-row';
        row.dataset.id = node.id;
        row.draggable = this.renamingId !== node.id;
        row.style.paddingLeft = `${depth * indentPx + 6}px`;

        if (isSelected) row.classList.add('is-selected');
        if (isCut) row.classList.add('is-cut');

        // 1. Expand/Collapse Toggle (+ / -)
        const toggle = document.createElement('span');
        toggle.className = 'tv-toggle' + (hasChildren ? '' : ' is-empty');
        toggle.textContent = hasChildren ? (node.expanded ? '−' : '+') : '';
        toggle.addEventListener('click', (e) => {
          e.stopPropagation();
          if (hasChildren) {
            node.expanded = !node.expanded;
            this.render();
          }
        });

        // 2. State Unicode Icon
        const iconSpan = document.createElement('span');
        iconSpan.className = 'tv-icon';
        iconSpan.textContent = this._resolveIcon(node, hasChildren);

        row.append(toggle, iconSpan);

        // 3. Label or Inline Rename Input
        if (this.renamingId === node.id) {
          const input = document.createElement('input');
          input.type = 'text';
          input.className = 'tv-rename-input';
          input.value = node.label;

          const commitRename = () => {
            const trimmed = input.value.trim();
            this.renamingId = null;
            if (trimmed && trimmed !== node.label) {
              const oldLabel = node.label;
              node.label = trimmed;
              this.options.onRename({ node, oldLabel, newLabel: trimmed });
              this.options.onChange({ action: 'rename', data: this.getData() });
            }
            this.render();
            this.host.focus();
          };

          input.addEventListener('keydown', (e) => {
            e.stopPropagation();
            if (e.key === 'Enter') commitRename();
            if (e.key === 'Escape') {
              this.renamingId = null;
              this.render();
              this.host.focus();
            }
          });
          input.addEventListener('blur', commitRename);

          row.appendChild(input);
          requestAnimationFrame(() => {
            input.focus();
            input.select();
          });
        } else {
          const label = document.createElement('span');
          label.className = 'tv-label';
          label.textContent = node.label;
          row.appendChild(label);
        }

        this._attachRowEvents(row, node);
        container.appendChild(row);

        if (hasChildren && node.expanded) {
          this._renderNodes(node.children, depth + 1, container);
        }
      }
    }

    _resolveIcon(node, hasChildren) {
      if (node.icon) return node.icon;
      if (hasChildren) {
        return node.expanded ? this.options.icons.expanded : this.options.icons.collapsed;
      }
      return this.options.icons.leaf;
    }

    // ==========================================================================
    // Row Interactions & Drag-and-Drop
    // ==========================================================================

    _attachRowEvents(row, node) {
      row.addEventListener('click', (e) => {
        e.stopPropagation();
        this._hideContextMenu();
        this.selectNode(node.id);
      });

      row.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        this.renamingId = node.id;
        this.render();
      });

      row.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.selectNode(node.id);
        this._showContextMenu(e.clientX, e.clientY, node);
      });

      // --- Drag & Drop ---
      row.addEventListener('dragstart', (e) => {
        e.stopPropagation();
        this.dragState.draggedId = node.id;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', node.id);
      });

      row.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.stopPropagation();

        const draggedNode = this.getNodeById(this.dragState.draggedId);
        if (!draggedNode || draggedNode.id === node.id || this._isDescendant(draggedNode, node.id)) {
          e.dataTransfer.dropEffect = 'none';
          return;
        }

        const rect = row.getBoundingClientRect();
        const offsetY = e.clientY - rect.top;
        const ratio = offsetY / rect.height;

        let position = 'inside';
        if (ratio < 0.25) position = 'before';
        else if (ratio > 0.75) position = 'after';

        if (!this.options.canDrop(draggedNode, node, position)) {
          e.dataTransfer.dropEffect = 'none';
          return;
        }

        e.dataTransfer.dropEffect = 'move';
        this._clearDropClasses();
        row.classList.add(`drop-${position}`);
        this.dragState.targetId = node.id;
        this.dragState.position = position;
      });

      row.addEventListener('dragleave', (e) => {
        if (!row.contains(e.relatedTarget)) {
          row.classList.remove('drop-before', 'drop-inside', 'drop-after');
        }
      });

      row.addEventListener('drop', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this._clearDropClasses();

        const { draggedId, targetId, position } = this.dragState;
        if (draggedId && targetId && position) {
          this._executeMove(draggedId, targetId, position);
        }
        this.dragState = { draggedId: null, targetId: null, position: null };
      });

      row.addEventListener('dragend', () => {
        this._clearDropClasses();
        this.dragState = { draggedId: null, targetId: null, position: null };
      });
    }

    _clearDropClasses() {
      this.rootEl.querySelectorAll('.tv-row').forEach((el) => {
        el.classList.remove('drop-before', 'drop-inside', 'drop-after');
      });
    }

    // ==========================================================================
    // Context Menu
    // ==========================================================================

    _showContextMenu(clientX, clientY, node) {
      const hasChildren = Array.isArray(node.children) && node.children.length > 0;
      const canPaste = Boolean(this.clipboard && this.getNodeById(this.clipboard.nodeId));

      const menuItems = [
        { label: 'Add Child', action: () => this._addChild(node) },
        { label: 'Rename', shortcut: 'F2', action: () => { this.renamingId = node.id; this.render(); } },
        { separator: true },
        { label: 'Cut', shortcut: 'Ctrl+X', action: () => this._setClipboard('cut', node.id) },
        { label: 'Copy', shortcut: 'Ctrl+C', action: () => this._setClipboard('copy', node.id) },
        { label: 'Paste', shortcut: 'Ctrl+V', disabled: !canPaste, action: () => this._pasteInto(node) },
        { separator: true },
        { label: 'Delete', shortcut: 'Del', danger: true, action: () => this._deleteNode(node.id) },
        { separator: true },
        { label: 'Expand Branch', disabled: !hasChildren, action: () => this.expandBranch(node.id) },
        { label: 'Collapse Branch', disabled: !hasChildren, action: () => this.collapseBranch(node.id) },
        { label: 'Expand All', action: () => this.expandAll() },
        { label: 'Collapse All', action: () => this.collapseAll() }
      ];

      this.menuEl.innerHTML = '';
      for (const item of menuItems) {
        if (item.separator) {
          const sep = document.createElement('div');
          sep.className = 'tv-separator';
          this.menuEl.appendChild(sep);
          continue;
        }

        const div = document.createElement('div');
        div.className = 'tv-menu-item';
        if (item.disabled) div.classList.add('is-disabled');
        if (item.danger) div.classList.add('is-danger');

        const labelSpan = document.createElement('span');
        labelSpan.textContent = item.label;
        div.appendChild(labelSpan);

        if (item.shortcut) {
          const scSpan = document.createElement('span');
          scSpan.className = 'tv-shortcut';
          scSpan.textContent = item.shortcut;
          div.appendChild(scSpan);
        }

        if (!item.disabled) {
          div.addEventListener('click', (e) => {
            e.stopPropagation();
            this._hideContextMenu();
            item.action();
          });
        }

        this.menuEl.appendChild(div);
      }

      this.menuEl.classList.add('is-open');

      const menuRect = this.menuEl.getBoundingClientRect();
      const left = Math.min(clientX, window.innerWidth - menuRect.width - 8);
      const top = Math.min(clientY, window.innerHeight - menuRect.height - 8);
      this.menuEl.style.left = `${Math.max(4, left)}px`;
      this.menuEl.style.top = `${Math.max(4, top)}px`;
    }

    _hideContextMenu() {
      this.menuEl.classList.remove('is-open');
    }

    // ==========================================================================
    // Tree Mutations (Move, Copy/Paste, Add, Delete)
    // ==========================================================================

    _setClipboard(mode, nodeId) {
      this.clipboard = { mode, nodeId };
      this.render();
    }

    _pasteInto(targetNode) {
      if (!this.clipboard) return;
      const { mode, nodeId } = this.clipboard;
      const sourceNode = this.getNodeById(nodeId);
      if (!sourceNode) return;

      if (mode === 'cut') {
        if (sourceNode.id === targetNode.id || this._isDescendant(sourceNode, targetNode.id)) {
          return;
        }
        this._executeMove(sourceNode.id, targetNode.id, 'inside');
        this.clipboard = null;
      } else if (mode === 'copy') {
        if (!this.options.canDrop(sourceNode, targetNode, 'inside')) return;
        const cloned = this._deepCloneWithNewIds(sourceNode);
        if (!targetNode.children) targetNode.children = [];
        targetNode.children.push(cloned);
        targetNode.expanded = true;

        this.options.onCopy({ sourceNode, clonedNode: cloned, target: targetNode });
        this.options.onChange({ action: 'copy', data: this.getData() });
        this.selectNode(cloned.id);
      }
    }

    _executeMove(sourceId, targetId, position) {
      const sourceInfo = this._findParentAndIndex(sourceId);
      const targetNode = this.getNodeById(targetId);
      if (!sourceInfo || !targetNode) return;

      const [movedNode] = sourceInfo.list.splice(sourceInfo.index, 1);

      if (position === 'inside') {
        if (!targetNode.children) targetNode.children = [];
        targetNode.children.push(movedNode);
        targetNode.expanded = true;
      } else {
        const targetInfo = this._findParentAndIndex(targetId);
        const insertIndex = position === 'before' ? targetInfo.index : targetInfo.index + 1;
        targetInfo.list.splice(insertIndex, 0, movedNode);
      }

      this.options.onMove({ node: movedNode, target: targetNode, position });
      this.options.onChange({ action: 'move', data: this.getData() });
      this.selectNode(movedNode.id);
    }

    _addChild(parentNode) {
      const newNode = {
        id: this._generateId(),
        label: 'New Node',
        expanded: false,
        children: [],
        meta: {}
      };

      if (!parentNode.children) parentNode.children = [];
      parentNode.children.push(newNode);
      parentNode.expanded = true;

      this.options.onAdd({ node: newNode, parent: parentNode });
      this.options.onChange({ action: 'add', data: this.getData() });

      this.selectedId = newNode.id;
      this.renamingId = newNode.id;
      this.render();
    }

    _deleteNode(nodeId) {
      const info = this._findParentAndIndex(nodeId);
      if (!info) return;

      const [removedNode] = info.list.splice(info.index, 1);
      if (this.selectedId === nodeId) this.selectedId = null;
      if (this.clipboard && this.clipboard.nodeId === nodeId) this.clipboard = null;

      this.options.onDelete({ node: removedNode, parent: info.parent });
      this.options.onChange({ action: 'delete', data: this.getData() });
      this.render();
    }

    // ==========================================================================
    // Keyboard Navigation
    // ==========================================================================

    _bindGlobalEvents() {
      document.addEventListener('click', () => this._hideContextMenu());
      window.addEventListener('blur', () => this._hideContextMenu());

      this.host.addEventListener('keydown', (e) => {
        if (this.renamingId) return;

        const selectedNode = this.getNodeById(this.selectedId);
        const visibleIds = Array.from(this.rootEl.querySelectorAll('.tv-row')).map((r) => r.dataset.id);
        const currentIndex = visibleIds.indexOf(this.selectedId);

        if ((e.ctrlKey || e.metaKey) && selectedNode) {
          if (e.key.toLowerCase() === 'c') {
            e.preventDefault();
            this._setClipboard('copy', selectedNode.id);
            return;
          }
          if (e.key.toLowerCase() === 'x') {
            e.preventDefault();
            this._setClipboard('cut', selectedNode.id);
            return;
          }
          if (e.key.toLowerCase() === 'v') {
            e.preventDefault();
            this._pasteInto(selectedNode);
            return;
          }
        }

        switch (e.key) {
          case 'ArrowDown':
            e.preventDefault();
            if (visibleIds.length) {
              const nextIdx = currentIndex < visibleIds.length - 1 ? currentIndex + 1 : 0;
              this.selectNode(visibleIds[nextIdx]);
            }
            break;

          case 'ArrowUp':
            e.preventDefault();
            if (visibleIds.length) {
              const prevIdx = currentIndex > 0 ? currentIndex - 1 : visibleIds.length - 1;
              this.selectNode(visibleIds[prevIdx]);
            }
            break;

          case 'ArrowRight':
            e.preventDefault();
            if (selectedNode && selectedNode.children && selectedNode.children.length) {
              if (!selectedNode.expanded) {
                selectedNode.expanded = true;
                this.render();
              } else if (visibleIds[currentIndex + 1]) {
                this.selectNode(visibleIds[currentIndex + 1]);
              }
            }
            break;

          case 'ArrowLeft':
            e.preventDefault();
            if (selectedNode) {
              if (selectedNode.children && selectedNode.children.length && selectedNode.expanded) {
                selectedNode.expanded = false;
                this.render();
              } else {
                const parentInfo = this._findParentAndIndex(selectedNode.id);
                if (parentInfo && parentInfo.parent) this.selectNode(parentInfo.parent.id);
              }
            }
            break;

          case 'F2':
          case 'Enter':
            if (selectedNode) {
              e.preventDefault();
              this.renamingId = selectedNode.id;
              this.render();
            }
            break;

          case 'Delete':
            if (selectedNode) {
              e.preventDefault();
              this._deleteNode(selectedNode.id);
            }
            break;

          case 'Escape':
            this._hideContextMenu();
            if (this.clipboard) {
              this.clipboard = null;
              this.render();
            }
            break;
        }
      });
    }

    // ==========================================================================
    // Helpers
    // ==========================================================================

    _normalizeData(nodes) {
      return nodes.map((n) => ({
        id: n.id || this._generateId(),
        label: n.label != null ? n.label : 'Unnamed',
        icon: n.icon || null,
        expanded: Boolean(n.expanded),
        meta: n.meta || {},
        children: Array.isArray(n.children) ? this._normalizeData(n.children) : []
      }));
    }

    _deepCloneWithNewIds(node) {
      return {
        ...node,
        id: this._generateId(),
        meta: { ...node.meta },
        children: (node.children || []).map((child) => this._deepCloneWithNewIds(child))
      };
    }

    _findParentAndIndex(id, list = this.data, parent = null) {
      for (let i = 0; i < list.length; i++) {
        if (list[i].id === id) return { parent, list, index: i };
        if (list[i].children && list[i].children.length) {
          const res = this._findParentAndIndex(id, list[i].children, list[i]);
          if (res) return res;
        }
      }
      return null;
    }

    _isDescendant(parentNode, targetId) {
      if (!parentNode.children) return false;
      for (const child of parentNode.children) {
        if (child.id === targetId || this._isDescendant(child, targetId)) return true;
      }
      return false;
    }

    _traverse(nodes, callback) {
      for (const node of nodes) {
        callback(node);
        if (node.children && node.children.length) this._traverse(node.children, callback);
      }
    }

    _cloneValue(val) {
      return typeof structuredClone === 'function'
        ? structuredClone(val)
        : JSON.parse(JSON.stringify(val));
    }

    _generateId() {
      return 'tv_' + Math.random().toString(36).substring(2, 10);
    }
  }

  // Export for CommonJS or Browser Global
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { TreeView };
  } else {
    global.TreeView = TreeView;
  }
})(typeof window !== 'undefined' ? window : globalThis);