'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'public/styles.css'), 'utf8');
const controls = fs.readFileSync(path.join(root, 'public/display-controls.js'), 'utf8');

test('tela inicial usa layout amplo com coluna visual e painel de partida', () => {
  assert.match(html, /class="home-landing-grid"/);
  assert.match(html, /class="home-world-column"/);
  assert.match(html, /class="home-play-column"/);
  assert.match(html, /id="create-room-button"/);
  assert.match(html, /id="room-directory-list"/);
  assert.match(html, /id="refresh-rooms-button"/);
});

test('paisagem voxel decorativa é local e não depende de imagens externas', () => {
  assert.match(html, /voxel-scene-sun/);
  assert.match(html, /voxel-scene-cloud/);
  assert.match(html, /voxel-scene-hill/);
  assert.match(css, /\.home-world-column::before/);
  assert.match(css, /\.voxel-scene-ground/);
  assert.doesNotMatch(html, /<img[^>]+https?:\/\//i);
});

test('cabeçalho apresenta controle acessível de tela cheia', () => {
  assert.match(html, /id="fullscreen-toggle"/);
  assert.match(html, /aria-pressed="false"/);
  assert.match(html, /src="\/display-controls\.js"/);
  assert.match(controls, /requestFullscreen/);
  assert.match(controls, /exitFullscreen/);
  assert.match(controls, /fullscreenchange/);
});

test('layout amplo e responsivo contempla telas menores e modo fullscreen', () => {
  assert.match(css, /max-width:\s*1680px/);
  assert.match(css, /@media\s*\(max-width:\s*820px\)/);
  assert.match(css, /@media\s*\(max-width:\s*560px\)/);
  assert.match(css, /html:fullscreen/);
});
