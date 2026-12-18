'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'public/styles.css'), 'utf8');
const controls = fs.readFileSync(path.join(root, 'public/world-window-controls.js'), 'utf8');
const world = fs.readFileSync(path.join(root, 'public/world.js'), 'utf8');

test('mundo 3D possui controles de janela, minimizar, restaurar e voltar ao lobby', () => {
  for (const id of [
    'world-window-toolbar', 'world-window-drag-handle', 'world-window-minimize',
    'world-window-mode-toggle', 'world-window-minimized-bar', 'world-window-restore-button',
    'world-window-exit-minimized', 'exit-world-button',
  ]) assert.match(html, new RegExp(`id="${id}"`), `ID ausente: ${id}`);
  assert.match(html, /world-window-controls\.js/);
});

test('ao entrar, o mundo abre maximizado e tenta usar tela cheia nativa com fallback CSS', () => {
  assert.match(world, /voxelWorldWindow\?\.openFullscreen\(\)/);
  assert.match(controls, /requestFullscreen/);
  assert.match(controls, /is-window-fullscreen/);
});

test('janela flutuante pode ser movida, redimensionada e minimizada', () => {
  assert.match(controls, /pointerdown/);
  assert.match(controls, /pointermove/);
  assert.match(controls, /applyRect/);
  assert.match(controls, /setMode\('minimized'\)/);
  assert.match(css, /resize:\s*both/);
  assert.match(css, /\.world-view\.is-windowed/);
  assert.match(css, /\.world-view\.is-minimized/);
});

test('preferências de posição e tamanho da janela são preservadas localmente', () => {
  assert.match(controls, /localStorage\.getItem\(STORAGE_KEY\)/);
  assert.match(controls, /localStorage\.setItem\(STORAGE_KEY/);
});

test('Three.js recalcula o tamanho do renderer ao redimensionar a janela', () => {
  assert.match(world, /new ResizeObserver\(\(\) => resizeRenderer\(\)\)/);
  assert.match(world, /worldResizeObserver\?\.disconnect\(\)/);
  assert.match(world, /!worldView\.classList\.contains\('is-minimized'\)\) renderer\.render/);
});
