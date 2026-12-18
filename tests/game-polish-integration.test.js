'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const html = read('public/index.html');
const app = read('public/app.js');
const world = read('public/world.js');
const settings = read('public/settings.js');
const styles = read('public/styles.css');

test('settings-core e settings são carregados antes da aplicação e do mundo', () => {
  const coreIndex = html.indexOf('/settings-core.js');
  const settingsIndex = html.indexOf('/settings.js');
  const appIndex = html.indexOf('/app.js');
  const worldIndex = html.indexOf('/world.js');
  assert.ok(coreIndex >= 0 && settingsIndex > coreIndex);
  assert.ok(appIndex > settingsIndex && worldIndex > appIndex);
});

test('menu de configurações contém áudio, volume, partículas, qualidade e movimento reduzido', () => {
  for (const id of [
    'settings-open-button', 'settings-overlay', 'settings-dialog', 'settings-close-button',
    'setting-sounds-enabled', 'setting-volume', 'setting-particles-enabled',
    'setting-graphics-quality', 'setting-reduced-motion', 'settings-reset-button',
  ]) assert.match(html, new RegExp(`id="${id}"`));
  assert.match(settings, /localStorage\.setItem/);
  assert.match(settings, /voxel:settings-changed/);
});

test('o painel de configurações fecha com Escape e ao clicar fora', () => {
  assert.match(settings, /event\.key === 'Escape'/);
  assert.match(settings, /event\.target === elements\.overlay/);
  assert.match(settings, /event\.key === 'Tab'/);
});

test('efeitos sonoros incluem ações de construção, votação, contagem e vitória', () => {
  for (const sound of ['block-place', 'block-break', 'undo', 'vote', 'countdown-tick', 'build-start', 'review', 'victory']) {
    assert.ok(settings.includes(sound), `som ausente: ${sound}`);
  }
  assert.match(app, /voxelSettings\?\.play\('vote'\)/);
  assert.match(app, /handlePhaseFeedback\(game\)/);
  assert.match(world, /voxelSettings\?\.play\(eventName === 'build:place' \? 'block-place' : 'block-break'\)/);
});

test('preferências gráficas afetam pixel ratio, sombras e partículas climáticas no Three.js', () => {
  assert.match(world, /getGraphicsProfile\(visualSettings\.graphicsQuality\)/);
  assert.match(world, /renderer\.setPixelRatio/);
  assert.match(world, /renderer\.shadowMap\.enabled = profile\.shadows/);
  assert.match(world, /weatherParticleObjects\.forEach/);
  assert.match(world, /if \(!visualSettings\.particlesEnabled\) return/);
  assert.match(world, /voxel:settings-changed/);
});

test('transições de fase respeitam preferência de movimento reduzido', () => {
  assert.match(settings, /settings\.reducedMotion/);
  assert.match(styles, /data-reduced-motion="true"/);
  assert.match(styles, /prefers-reduced-motion: reduce/);
  assert.match(app, /voxelSettings\?\.animate/);
});

test('modal e menu são responsivos e mantêm foco visível', () => {
  assert.match(styles, /\.settings-overlay/);
  assert.match(styles, /@media \(max-width: 600px\)/);
  assert.match(styles, /\.settings-dialog button:focus-visible/);
});
