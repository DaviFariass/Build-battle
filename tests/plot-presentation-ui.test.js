'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
const world = fs.readFileSync(path.join(root, 'public/world.js'), 'utf8');
const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');

test('painel de ambiente oferece escolha de fundo para a apresentação', () => {
  assert.match(html, /id="plot-backdrop-options"/);
  assert.match(html, /Fundo durante a avaliação/);
});

test('cliente oferece fundos original, montanhas, floresta, cidade e estúdio', () => {
  for (const id of ["id: 'none'", "id: 'mountains'", "id: 'forest'", "id: 'city'", "id: 'studio'"]) {
    assert.ok(world.includes(id), `opção ausente: ${id}`);
  }
});

test('cliente envia apenas o identificador do fundo, sem escolher plotId', () => {
  assert.match(world, /emit\('plot:presentation-backdrop',\s*\{\s*backdropId\s*\}/);
});

test('servidor valida e transmite alteração de fundo', () => {
  assert.match(server, /socket\.on\('plot:presentation-backdrop'/);
  assert.match(server, /roomManager\.updatePlotPresentationBackdrop/);
  assert.match(server, /emitBuildPlots\(roomCode\)/);
});

test('placas frontais são ocultadas durante a avaliação', () => {
  assert.match(world, /if\s*\(!isShowcasing\)\s*\{\s*const labelCanvas/);
});

test('avaliação permite capturar mouse, mas não permite construir ou remover', () => {
  assert.match(world, /function onCanvasClick\(\)\s*\{\s*if\s*\(\['reviewing', 'results'\]\.includes\(gameState\?\.phase\)\) return;/);
  assert.match(world, /function onCanvasClick\(\)[\s\S]{0,320}requestPointerLock/);
  assert.match(world, /function onCanvasMouseDown\(event\)\s*\{\s*if\s*\(gameState\?\.phase !== 'building'\) return;/);
  assert.match(world, /function onCanvasWheel\(event\)\s*\{\s*if\s*\(gameState\?\.phase !== 'building'\) return;/);
});

test('movimentação de avaliação é limitada aos arredores do terreno em exibição', () => {
  assert.match(world, /reviewMovementBounds\s*=\s*\{/);
  assert.match(world, /\['reviewing', 'results'\]\.includes\(gameState\?\.phase\) && reviewMovementBounds/);
  assert.match(world, /reviewMovementBounds\.minX/);
  assert.match(world, /reviewMovementBounds\.maxZ/);
});

test('fundo de apresentação é criado apenas para o terreno em avaliação e limpo na saída', () => {
  assert.match(world, /addReviewBackdrop\(plot\)/);
  assert.match(world, /clearReviewBackdrop\(\)/);
  assert.match(world, /presentationBackdropId/);
});
