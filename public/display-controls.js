'use strict';

(() => {
  const button = document.querySelector('#fullscreen-toggle');
  if (!button) return;

  const icon = button.querySelector('[data-fullscreen-icon]');
  const label = button.querySelector('[data-fullscreen-label]');
  const root = document.documentElement;

  function syncFullscreenState() {
    const active = Boolean(document.fullscreenElement);
    button.setAttribute('aria-pressed', String(active));
    button.setAttribute('aria-label', active ? 'Sair da tela cheia' : 'Expandir para tela cheia');
    button.title = active ? 'Sair da tela cheia (Esc)' : 'Expandir tela';
    if (icon) icon.textContent = active ? '⤢' : '⛶';
    if (label) label.textContent = active ? 'Reduzir' : 'Tela cheia';
  }

  button.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (typeof root.requestFullscreen === 'function') {
        try {
          await root.requestFullscreen({ navigationUI: 'hide' });
        } catch {
          await root.requestFullscreen();
        }
      } else {
        button.title = 'Tela cheia não disponível neste navegador.';
      }
    } catch (error) {
      button.title = 'Não foi possível alterar o modo de tela cheia.';
      console.warn('Não foi possível alternar tela cheia:', error);
    }
    syncFullscreenState();
  });

  document.addEventListener('fullscreenchange', syncFullscreenState);
  document.addEventListener('fullscreenerror', syncFullscreenState);
  syncFullscreenState();
})();
