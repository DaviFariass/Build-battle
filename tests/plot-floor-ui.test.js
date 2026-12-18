'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
const world = fs.readFileSync(path.join(root, 'public/world.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'public/styles.css'), 'utf8');

test('interface oferece um controle compacto para personalizar o piso', () => {
  assert.match(html, /id="plot-color-toggle"/);
  assert.match(html, /id="plot-color-panel"/);
  assert.match(html, /id="plot-color-options"/);
});

test('paleta do cliente contém apenas amostras de cores sólidas', () => {
  assert.match(world, /plotFloorPalette\s*=\s*\[/);
  assert.match(world, /hex:\s*'#[0-9a-f]{6}'/i);
  assert.match(world, /className\s*=\s*'plot-color-swatch'/);
  assert.doesNotMatch(world, /new THREE\.TextureLoader\(\).*plotFloor/i);
});

test('terreno renderiza a cor recebida do servidor sem textura e sem transparência', () => {
  assert.match(world, /typeof plot\.floorColor === 'string'/);
  assert.match(world, /transparent:\s*false/);
  assert.match(world, /opacity:\s*1/);
});

test('cliente envia somente o identificador da cor e renderiza atualizações dos plots', () => {
  assert.match(world, /emit\('plot:floor-color',\s*\{\s*colorId\s*\}/);
  assert.match(world, /socket\.on\('build:plots',\s*onPlotsUpdated\)/);
  assert.match(world, /isPlotColorCustomizationAllowed/);
});

test('painel de cor usa somente o terreno atribuído ao jogador', () => {
  assert.match(world, /buildState\.plots\.find\(\(plot\) => plot\.id === buildState\.ownPlotId\)/);
  assert.match(css, /\.plot-color-options/);
  assert.match(css, /\.plot-color-swatch/);
});
