'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
const world = fs.readFileSync(path.join(root, 'public/world.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'public/styles.css'), 'utf8');
const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');

test('interface possui botão e painel de clima e horário', () => {
  assert.match(html, /id="plot-environment-toggle"/);
  assert.match(html, /id="plot-environment-panel"/);
  assert.match(html, /id="plot-time-options"/);
  assert.match(html, /id="plot-weather-options"/);
});

test('cliente oferece opções de dia, pôr do sol, noite, limpo, chuva e neve', () => {
  for (const option of ["id: 'day'", "id: 'sunset'", "id: 'night'", "id: 'clear'", "id: 'rain'", "id: 'snow'"]) {
    assert.ok(world.includes(option), `opção ausente: ${option}`);
  }
});

test('cliente envia horário e clima sem enviar plotId', () => {
  assert.match(world, /emit\('plot:environment',\s*\{\s*timeOfDayId,\s*weatherId\s*\}/);
  assert.match(world, /socket\.on\('build:plots',\s*onPlotsUpdated\)/);
});

test('efeitos de clima usam limites do próprio terreno e partículas locais', () => {
  assert.match(world, /minX:\s*plot\.minX\s*\+\s*0\.5/);
  assert.match(world, /maxX:\s*plot\.maxX\s*-\s*0\.5/);
  assert.match(world, /new THREE\.(Points|LineSegments)/);
  assert.match(world, /updatePlotWeather\(delta/);
});

test('horário local não altera céu ou iluminação global da arena', () => {
  assert.match(world, /A camada de cor fica estritamente dentro do terreno/);
  assert.match(world, /new THREE\.PointLight\(timeVisual\.light/);
  assert.doesNotMatch(world, /scene\.background\s*=\s*.*plot/i);
});

test('CSS mantém o painel de ambiente integrado ao HUD', () => {
  assert.match(css, /\.plot-environment-panel/);
  assert.match(css, /\.environment-choice-options/);
  assert.match(css, /\.environment-choice-button\.is-selected/);
});

test('servidor valida e transmite as alterações de ambiente', () => {
  assert.match(server, /socket\.on\('plot:environment'/);
  assert.match(server, /roomManager\.updatePlotEnvironment/);
  assert.match(server, /emitBuildPlots\(roomCode\)/);
});
