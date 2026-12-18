'use strict';

(() => {
  const worldView = document.querySelector('#world-view');
  const toolbar = document.querySelector('#world-window-toolbar');
  const dragHandle = document.querySelector('#world-window-drag-handle');
  const minimizeButton = document.querySelector('#world-window-minimize');
  const modeButton = document.querySelector('#world-window-mode-toggle');
  const modeLabel = document.querySelector('[data-world-window-mode-label]');
  const minimizedBar = document.querySelector('#world-window-minimized-bar');
  const restoreButton = document.querySelector('#world-window-restore-button');
  const minimizedExitButton = document.querySelector('#world-window-exit-minimized');
  const exitWorldButton = document.querySelector('#exit-world-button');

  if (!worldView || !toolbar || !dragHandle || !minimizeButton || !modeButton || !minimizedBar) return;

  const STORAGE_KEY = 'voxel-build-battle:world-window';
  const MIN_WIDTH = 420;
  const MIN_HEIGHT = 330;
  let mode = 'fullscreen';
  let dragging = null;
  let storedRect = readStoredRect();

  function readStoredRect() {
    try {
      const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (value && Number.isFinite(value.width) && Number.isFinite(value.height)
        && Number.isFinite(value.left) && Number.isFinite(value.top)) return value;
    } catch { /* Preferências locais são opcionais. */ }
    return null;
  }

  function saveRect() {
    if (mode !== 'windowed') return;
    const rect = worldView.getBoundingClientRect();
    storedRect = {
      left: Math.round(rect.left),
      top: Math.round(rect.top),
      width: Math.round(rect.width),
      height: Math.round(rect.height),
    };
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(storedRect)); } catch { /* armazenamento opcional */ }
  }

  function defaultWindowRect() {
    const width = Math.min(1120, Math.max(MIN_WIDTH, window.innerWidth - 40));
    const height = Math.min(760, Math.max(MIN_HEIGHT, window.innerHeight - 40));
    return {
      width,
      height,
      left: Math.max(12, Math.round((window.innerWidth - width) / 2)),
      top: Math.max(12, Math.round((window.innerHeight - height) / 2)),
    };
  }

  function clampRect(rect) {
    const width = Math.min(Math.max(MIN_WIDTH, rect.width), Math.max(MIN_WIDTH, window.innerWidth - 16));
    const height = Math.min(Math.max(MIN_HEIGHT, rect.height), Math.max(MIN_HEIGHT, window.innerHeight - 16));
    return {
      width,
      height,
      left: Math.min(Math.max(0, rect.left), Math.max(0, window.innerWidth - Math.min(width, 180))),
      top: Math.min(Math.max(0, rect.top), Math.max(0, window.innerHeight - 52)),
    };
  }

  function applyRect(rect) {
    const safe = clampRect(rect);
    worldView.style.left = `${safe.left}px`;
    worldView.style.top = `${safe.top}px`;
    worldView.style.width = `${safe.width}px`;
    worldView.style.height = `${safe.height}px`;
    worldView.style.right = 'auto';
    worldView.style.bottom = 'auto';
  }

  function syncControls() {
    const isFullscreen = mode === 'fullscreen';
    modeLabel.textContent = isFullscreen ? 'Janela' : 'Tela cheia';
    modeButton.title = isFullscreen ? 'Restaurar como janela' : 'Expandir para tela inteira';
    modeButton.setAttribute('aria-label', modeButton.title);
    modeButton.setAttribute('aria-pressed', String(isFullscreen));
    minimizeButton.disabled = mode === 'minimized';
    minimizedBar.classList.toggle('hidden', mode !== 'minimized');
  }

  function setMode(nextMode) {
    mode = nextMode;
    worldView.classList.toggle('is-window-fullscreen', mode === 'fullscreen');
    worldView.classList.toggle('is-windowed', mode === 'windowed');
    worldView.classList.toggle('is-minimized', mode === 'minimized');
    document.body.classList.toggle('world-fullscreen-active', mode === 'fullscreen');

    if (mode === 'windowed') {
      applyRect(storedRect || defaultWindowRect());
    } else {
      worldView.style.removeProperty('left');
      worldView.style.removeProperty('top');
      worldView.style.removeProperty('right');
      worldView.style.removeProperty('bottom');
      worldView.style.removeProperty('width');
      worldView.style.removeProperty('height');
    }

    syncControls();
    requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
  }

  function requestBrowserFullscreen() {
    if (document.fullscreenElement || typeof document.documentElement.requestFullscreen !== 'function') return;
    try {
      const request = document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      Promise.resolve(request).catch(() => {
        // A camada CSS ainda ocupa toda a área visível se o navegador bloquear fullscreen nativo.
      });
    } catch { /* Fallback CSS. */ }
  }

  function exitBrowserFullscreen() {
    if (!document.fullscreenElement || typeof document.exitFullscreen !== 'function') return;
    try {
      const request = document.exitFullscreen();
      Promise.resolve(request).catch(() => {});
    } catch { /* Estado CSS continua funcionando. */ }
  }

  function openFullscreen() {
    setMode('fullscreen');
    requestBrowserFullscreen();
  }

  function returnToPage() {
    if (document.pointerLockElement) document.exitPointerLock?.();
    exitBrowserFullscreen();
    mode = 'fullscreen';
    worldView.classList.remove('is-window-fullscreen', 'is-windowed', 'is-minimized');
    document.body.classList.remove('world-fullscreen-active');
    worldView.style.removeProperty('left');
    worldView.style.removeProperty('top');
    worldView.style.removeProperty('right');
    worldView.style.removeProperty('bottom');
    worldView.style.removeProperty('width');
    worldView.style.removeProperty('height');
    syncControls();
  }

  function minimize() {
    if (document.pointerLockElement) document.exitPointerLock?.();
    if (mode === 'windowed') saveRect();
    exitBrowserFullscreen();
    setMode('minimized');
  }

  function restore() {
    setMode('windowed');
  }

  function toggleWindowMode() {
    if (mode === 'windowed' || mode === 'minimized') {
      openFullscreen();
    } else {
      if (document.pointerLockElement) document.exitPointerLock?.();
      exitBrowserFullscreen();
      setMode('windowed');
    }
  }

  function onDragStart(event) {
    if (mode !== 'windowed' || event.button !== 0 || event.target.closest('button')) return;
    const rect = worldView.getBoundingClientRect();
    dragging = { pointerId: event.pointerId, offsetX: event.clientX - rect.left, offsetY: event.clientY - rect.top };
    dragHandle.setPointerCapture?.(event.pointerId);
    dragHandle.classList.add('is-dragging');
    event.preventDefault();
  }

  function onDragMove(event) {
    if (!dragging || event.pointerId !== dragging.pointerId) return;
    const currentRect = worldView.getBoundingClientRect();
    const rect = clampRect({
      width: currentRect.width,
      height: currentRect.height,
      left: event.clientX - dragging.offsetX,
      top: event.clientY - dragging.offsetY,
    });
    worldView.style.left = `${rect.left}px`;
    worldView.style.top = `${rect.top}px`;
  }

  function onDragEnd(event) {
    if (!dragging || event.pointerId !== dragging.pointerId) return;
    dragging = null;
    dragHandle.classList.remove('is-dragging');
    saveRect();
  }

  function onWindowResize() {
    if (mode !== 'windowed') return;
    const rect = worldView.getBoundingClientRect();
    applyRect({ width: rect.width, height: rect.height, left: rect.left, top: rect.top });
    saveRect();
  }

  modeButton.addEventListener('click', toggleWindowMode);
  minimizeButton.addEventListener('click', minimize);
  restoreButton?.addEventListener('click', restore);
  minimizedExitButton?.addEventListener('click', () => exitWorldButton?.click());
  dragHandle.addEventListener('pointerdown', onDragStart);
  dragHandle.addEventListener('pointermove', onDragMove);
  dragHandle.addEventListener('pointerup', onDragEnd);
  dragHandle.addEventListener('pointercancel', onDragEnd);
  window.addEventListener('resize', onWindowResize);

  const windowResizeObserver = typeof ResizeObserver !== 'undefined'
    ? new ResizeObserver(() => { if (mode === 'windowed') saveRect(); })
    : null;
  windowResizeObserver?.observe(worldView);

  window.voxelWorldWindow = { openFullscreen, returnToPage, minimize, restore, getMode: () => mode };
  syncControls();
})();
