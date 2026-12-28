'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'public', 'index.html'), 'utf8');
const world = fs.readFileSync(path.join(root, 'public', 'world.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'public', 'styles.css'), 'utf8');

test('painel lateral quadrado reúne tema, jogadores, terreno, blocos e ferramentas', () => {
  const sidebarStart = html.indexOf('class="world-build-hud world-side-scoreboard"');
  const sidebarEnd = html.indexOf('</aside>', sidebarStart);
  assert.ok(sidebarStart >= 0 && sidebarEnd > sidebarStart);
  const sidebar = html.slice(sidebarStart, sidebarEnd);
  for (const id of [
    'world-phase-label', 'world-hud-theme-name', 'world-player-count',
    'world-plot-name', 'world-block-count', 'world-block-count-fill',
    'inventory-toggle', 'undo-build-button', 'plot-color-toggle',
    'plot-environment-toggle', 'world-chat-toggle',
  ]) assert.ok(sidebar.includes(`id="${id}"`), `faltou ${id} no painel lateral`);
  assert.match(css, /\.world-build-hud\.world-side-scoreboard[\s\S]*border-radius:\s*2px/);
});

test('cronômetro fica centralizado no topo e exibe uma barra de progresso atualizada', () => {
  assert.match(html, /class="world-timer-top"/);
  assert.match(html, /id="world-time-left"/);
  assert.match(html, /id="world-timer-progress-track"/);
  assert.match(html, /id="world-timer-progress-fill"/);
  assert.match(world, /gameState\.buildStartedAt/);
  assert.match(world, /worldTimerProgressFill\.style\.width/);
  assert.match(world, /lastHudRefreshAt >= 200/);
  assert.match(css, /\.world-timer-top[\s\S]*left:\s*50%/);
});

test('céu diurno usa azul claro e neblina azulada', () => {
  assert.match(world, /new THREE\.Color\(0xbfe6ff\)/);
  assert.match(world, /new THREE\.Fog\(0xcbe9fb/);
  assert.match(world, /new THREE\.Color\(0x78bdf0\)/);
});

test('cabines privadas têm revestimento de madeira trabalhada, claraboia e iluminação interna', () => {
  assert.match(world, /const woodCanvas = document\.createElement\('canvas'\)/);
  assert.match(world, /const plankColors =/);
  assert.match(world, /const skyGlass = new THREE\.MeshStandardMaterial/);
  assert.match(world, /const interiorLight = new THREE\.PointLight/);
  assert.match(world, /const shouldKeepBoothClosed = \['theme-voting', 'theme-selected', 'build-countdown', 'building', 'build-ended'\]/);
});
