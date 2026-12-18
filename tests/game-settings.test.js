'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../public/settings-core.js');

test('preferências padrão mantêm áudio, partículas e qualidade alta', () => {
  assert.deepEqual(core.normalizeSettings(null), {
    soundsEnabled: true,
    volume: 65,
    particlesEnabled: true,
    graphicsQuality: 'high',
    reducedMotion: false,
  });
});

test('preferências persistidas são normalizadas e valores inválidos são descartados', () => {
  assert.deepEqual(core.normalizeSettings({
    soundsEnabled: false,
    volume: 140,
    particlesEnabled: false,
    graphicsQuality: 'ultra',
    reducedMotion: true,
    extra: 'não deve persistir',
  }), {
    soundsEnabled: false,
    volume: 100,
    particlesEnabled: false,
    graphicsQuality: 'high',
    reducedMotion: true,
  });
});

test('volume aceita somente faixa de 0 a 100 e trata valores não numéricos', () => {
  assert.equal(core.normalizeSettings({ volume: -12 }).volume, 0);
  assert.equal(core.normalizeSettings({ volume: 44.7 }).volume, 45);
  assert.equal(core.normalizeSettings({ volume: 'alto' }).volume, 65);
  assert.equal(core.getVolumeFactor(25), 0.25);
});

test('qualidade gráfica oferece perfis progressivos de resolução e sombras', () => {
  const low = core.getGraphicsProfile('low');
  const medium = core.getGraphicsProfile('medium');
  const high = core.getGraphicsProfile('high');
  assert.equal(low.shadows, false);
  assert.equal(medium.shadows, true);
  assert.equal(high.shadows, true);
  assert.ok(low.pixelRatioCap < medium.pixelRatioCap);
  assert.ok(medium.pixelRatioCap < high.pixelRatioCap);
  assert.ok(low.shadowMapSize < medium.shadowMapSize);
  assert.ok(medium.shadowMapSize < high.shadowMapSize);
});
