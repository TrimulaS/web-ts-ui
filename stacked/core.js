/**
 * TSH-WebUI: Stacked Layout Core Engine
 * Manages floating Z-order windows, normalized proportional scaling, and recursive splitting.
 */
(function (ns, cfg) {
  'use strict';

  const hostRegistry = new WeakMap();

  function logError(method, msg, detail = '') {
    if (cfg.DEBUG_LOG_ERRORS) {
      console.error(`[TSH_Stacked.${method}] ${msg}`, detail);
    }
  }

  function getHostContext(hostDiv) {
    return hostRegistry.get(hostDiv) || null;
  }

  /**
   * Initializes a stacked window overlay inside hostDiv.
   */
  ns.init = function (hostDiv) {
    if (!(hostDiv instanceof HTMLElement)) {
      logError('init', 'Invalid hostDiv');
      return null;
    }
    if (hostRegistry.has(hostDiv)) {
      return hostRegistry.get(hostDiv).layerEl;
    }

    const computedPos = window.getComputedStyle(hostDiv).position;
    if (computedPos === 'static') {
      hostDiv.style.position = 'relative';
    }

    const layerEl = document.createElement('div');
    layerEl.className = 'tsh-stacked-layer';
    layerEl.dataset.tshRole = 'stacked-layer';
    layerEl.style.zIndex = cfg.BASE_Z_INDEX;
    hostDiv.appendChild(layerEl);

    const ctx = {
      hostDiv,
      layerEl,
      windows: [],
      cascadeStep: 0
    };

    // Recompute pixel geometry from stored normalized ratios on host resize
    const resizeObs = new ResizeObserver(() => {
      const hostW = layerEl.clientWidth;
      const hostH = layerEl.clientHeight;
      if (hostW <= 0 || hostH <= 0) return;

      ctx.windows.forEach((winEl) => {
        if (winEl.dataset.maximized === 'true') {
          winEl.style.left = '0px';
          winEl.style.top = '0px';
          winEl.style.width = `${hostW}px`;
          winEl.style.height = `${hostH}px`;
        } else if (winEl.dataset.ratioW) {
          const rx = parseFloat(winEl.dataset.ratioX) || 0;
          const ry = parseFloat(winEl.dataset.ratioY) || 0;
          const rw = parseFloat(winEl.dataset.ratioW) || 0.3;
          const rh = parseFloat(winEl.dataset.ratioH) || 0.3;

          // Apply clamped pixels WITHOUT overwriting the stored normalized ratios
          ns.setBounds(winEl, {
            x: Math.round(rx * hostW),
            y: Math.round(ry * hostH),
            width: Math.round(rw * hostW),
            height: Math.round(rh * hostH)
          }, false);
        }
      });
    });

    resizeObs.observe(hostDiv);
    ctx.resizeObs = resizeObs;
    hostRegistry.set(hostDiv, ctx);
    return layerEl;
  };

  /**
   * Clamps and applies window position & dimensions inside hostDiv bounds.
   * When updateRatios is true (user drag/resize), records normalized proportions.
   */
  ns.setBounds = function (winEl, bounds, updateRatios = true) {
    const layerEl = winEl.parentElement;
    if (!layerEl) return;
    const hostW = layerEl.clientWidth;
    const hostH = layerEl.clientHeight;

    let w = bounds.width !== undefined ? bounds.width : parseFloat(winEl.style.width);
    let h = bounds.height !== undefined ? bounds.height : parseFloat(winEl.style.height);
    let x = bounds.x !== undefined ? bounds.x : parseFloat(winEl.style.left);
    let y = bounds.y !== undefined ? bounds.y : parseFloat(winEl.style.top);

    w = Math.max(cfg.MIN_WIDTH_PX, Math.min(w, hostW));
    h = Math.max(cfg.MIN_HEIGHT_PX, Math.min(h, hostH));
    x = Math.max(0, Math.min(x, Math.max(0, hostW - w)));
    y = Math.max(0, Math.min(y, Math.max(0, hostH - h)));

    winEl.style.left = `${x}px`;
    winEl.style.top = `${y}px`;
    winEl.style.width = `${w}px`;
    winEl.style.height = `${h}px`;

    if (updateRatios && hostW > 0 && hostH > 0) {
      winEl.dataset.ratioX = (x / hostW).toFixed(6);
      winEl.dataset.ratioY = (y / hostH).toFixed(6);
      winEl.dataset.ratioW = (w / hostW).toFixed(6);
      winEl.dataset.ratioH = (h / hostH).toFixed(6);
    }
  };

  /**
   * Splits a floating window's internal body using TSH_Splitter (if loaded).
   */
  ns.splitWindow = function (winEl, orientation = 'horizontal', count = 2) {
    if (!window.TSH_Splitter) {
      logError('splitWindow', 'TSH_Splitter module is not loaded.');
      return [];
    }
    const body = winEl.querySelector('.tsh-win-body');
    if (!body) return [];

    if (!body.classList.contains('tsh-host')) {
      window.TSH_Splitter.init(body);
      body.style.backgroundColor = 'transparent';
    }
    return window.TSH_Splitter.split(body, orientation, count);
  };

  /**
   * Creates and mounts a floating window in hostDiv.
   */
  ns.createWindow = function (hostDiv, options = {}) {
    const ctx = getHostContext(hostDiv) || (ns.init(hostDiv) && getHostContext(hostDiv));
    if (!ctx) return null;

    const winId = options.id || `win_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const winEl = document.createElement('div');
    winEl.className = 'tsh-float-win';
    winEl.dataset.tshRole = 'float-window';
    winEl.dataset.winId = winId;

    const header = document.createElement('div');
    header.className = 'tsh-win-header';

    const titleEl = document.createElement('span');
    titleEl.className = 'tsh-win-title';
    titleEl.textContent = options.title || winId;

    const pill = document.createElement('div');
    pill.className = 'tsh-win-pill';
    pill.textContent = '•••';
    pill.title = 'Window Actions (Split, Dock, Z-Order, Close)';

    header.appendChild(titleEl);
    header.appendChild(pill);

    const body = document.createElement('div');
    body.className = 'tsh-win-body';
    if (options.content instanceof HTMLElement) {
      body.appendChild(options.content);
    } else if (typeof options.content === 'string') {
      body.innerHTML = options.content;
    }

    winEl.appendChild(header);
    winEl.appendChild(body);

    ['n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se'].forEach((dir) => {
      const r = document.createElement('div');
      r.className = `tsh-resizer tsh-resizer-${dir}`;
      r.dataset.resizeDir = dir;
      winEl.appendChild(r);
    });

    ctx.layerEl.appendChild(winEl);
    ctx.windows.push(winEl);

    const offset = (ctx.cascadeStep++ % 8) * cfg.CASCADE_OFFSET_PX + 24;
    ns.setBounds(winEl, {
      x: options.x !== undefined ? options.x : offset,
      y: options.y !== undefined ? options.y : offset,
      width: options.width || cfg.DEFAULT_WIDTH_PX,
      height: options.height || cfg.DEFAULT_HEIGHT_PX
    }, true);

    if (typeof ns._bindWindowEvents === 'function') {
      ns._bindWindowEvents(winEl, pill, header);
    }

    ns.bringToFront(winEl);

    return {
      id: winId,
      element: winEl,
      body,
      setTitle: (t) => { titleEl.textContent = t; }
    };
  };

  function syncZIndices(ctx) {
    ctx.windows.forEach((win, idx) => {
      win.style.zIndex = cfg.BASE_Z_INDEX + idx + 1;
      win.classList.toggle('tsh-focused', idx === ctx.windows.length - 1);
    });
  }

  ns.bringToFront = function (winEl) {
    const hostDiv = winEl.parentElement?.parentElement;
    const ctx = getHostContext(hostDiv);
    if (!ctx) return;
    const idx = ctx.windows.indexOf(winEl);
    if (idx !== -1) {
      ctx.windows.splice(idx, 1);
      ctx.windows.push(winEl);
      syncZIndices(ctx);
    }
  };

  ns.sendToBack = function (winEl) {
    const hostDiv = winEl.parentElement?.parentElement;
    const ctx = getHostContext(hostDiv);
    if (!ctx) return;
    const idx = ctx.windows.indexOf(winEl);
    if (idx !== -1) {
      ctx.windows.splice(idx, 1);
      ctx.windows.unshift(winEl);
      syncZIndices(ctx);
    }
  };

  ns.toggleMaximize = function (winEl) {
    const layerEl = winEl.parentElement;
    if (!layerEl) return;

    if (winEl.dataset.maximized === 'true') {
      winEl.dataset.maximized = 'false';
      winEl.classList.remove('tsh-maximized');
      ns.setBounds(winEl, {
        x: parseFloat(winEl.dataset.prevX) || 24,
        y: parseFloat(winEl.dataset.prevY) || 24,
        width: parseFloat(winEl.dataset.prevW) || cfg.DEFAULT_WIDTH_PX,
        height: parseFloat(winEl.dataset.prevH) || cfg.DEFAULT_HEIGHT_PX
      }, true);
    } else {
      winEl.dataset.prevX = parseFloat(winEl.style.left) || 0;
      winEl.dataset.prevY = parseFloat(winEl.style.top) || 0;
      winEl.dataset.prevW = parseFloat(winEl.style.width) || cfg.DEFAULT_WIDTH_PX;
      winEl.dataset.prevH = parseFloat(winEl.style.height) || cfg.DEFAULT_HEIGHT_PX;
      winEl.dataset.maximized = 'true';
      winEl.classList.add('tsh-maximized');
      winEl.style.left = '0px';
      winEl.style.top = '0px';
      winEl.style.width = `${layerEl.clientWidth}px`;
      winEl.style.height = `${layerEl.clientHeight}px`;
    }
    ns.bringToFront(winEl);
  };

  ns.closeWindow = function (winEl) {
    const hostDiv = winEl.parentElement?.parentElement;
    const ctx = getHostContext(hostDiv);
    if (ctx) {
      const idx = ctx.windows.indexOf(winEl);
      if (idx !== -1) ctx.windows.splice(idx, 1);
      syncZIndices(ctx);
    }
    winEl.remove();
  };

  ns.getWindows = function (hostDiv) {
    const ctx = getHostContext(hostDiv);
    return ctx ? [...ctx.windows] : [];
  };

})(window.TSH_Stacked, window.TSH_STACKED_CONFIG);