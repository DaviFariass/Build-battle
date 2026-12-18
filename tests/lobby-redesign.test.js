'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'public/styles.css'), 'utf8');
const app = fs.readFileSync(path.join(root, 'public/app.js'), 'utf8');

const requiredLobbyIds = [
  'lobby-view', 'leave-room-button', 'room-code-value', 'copy-code-button',
  'theme-phase-pill', 'theme-vote-status', 'theme-options',
  'theme-result', 'review-panel-lobby', 'results-panel', 'results-podium',
  'results-ranking', 'next-round-button', 'player-count', 'players-list',
  'enter-world-button', 'lobby-feedback'
];

test('redesign mantém todos os pontos de integração funcionais do lobby', () => {
  for (const id of requiredLobbyIds) {
    assert.match(html, new RegExp(`id="${id}"`), `ID ausente: ${id}`);
  }
  assert.match(html, /class="theme-panel"/);
  assert.match(app, /querySelector\(['"]#theme-options['"]\)/);
  assert.match(app, /querySelector\(['"]#players-list['"]\)/);
  assert.match(app, /querySelector\(['"]#next-round-button['"]\)/);
});

test('lobby recebe paisagem voxel decorativa sem imagens ou serviços externos', () => {
  assert.match(html, /lobby-hero-art/);
  assert.match(html, /lobby-art-sun/);
  assert.match(html, /lobby-art-cloud/);
  assert.match(html, /lobby-art-hill/);
  assert.match(html, /lobby-art-ground/);
  assert.doesNotMatch(html, /<img[^>]+https?:\/\//i);
});

test('lobby aproveita largura maior e oferece layout responsivo', () => {
  assert.match(css, /body:has\(#lobby-view:not\(\.hidden\)\) \.page-shell/);
  assert.match(css, /max-width:\s*1540px/);
  assert.match(css, /@media\s*\(max-width:\s*1050px\)/);
  assert.match(css, /@media\s*\(max-width:\s*820px\)/);
  assert.match(css, /@media\s*\(max-width:\s*560px\)/);
  assert.match(css, /html:fullscreen body:has\(#lobby-view:not\(\.hidden\)\)/);
});

test('cards de tema, jogadores, código e painel de início recebem tratamento voxel', () => {
  assert.match(css, /\.theme-option\s*\{/);
  assert.match(css, /\.players-panel, \.waiting-panel/);
  assert.match(css, /\.room-code-card\s*\{/);
  assert.match(css, /\.waiting-panel \.button-primary/);
  assert.match(css, /\.player-avatar\s*\{/);
});
