'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

let motion;
test('carrega as funções puras de animação dos avatares', async () => {
  motion = await import('../public/avatar-motion.mjs');
  assert.equal(typeof motion.isDoubleTap, 'function');
  assert.equal(typeof motion.getAvatarAnimationPose, 'function');
});

test('duplo toque só ativa dentro da janela configurada', () => {
  const { isDoubleTap, SPACE_DOUBLE_TAP_WINDOW_MS } = motion;
  assert.equal(isDoubleTap(0, 100), false);
  assert.equal(isDoubleTap(100, 100 + SPACE_DOUBLE_TAP_WINDOW_MS), true);
  assert.equal(isDoubleTap(100, 100 + SPACE_DOUBLE_TAP_WINDOW_MS + 1), false);
  assert.equal(isDoubleTap(200, 199), false);
});

test('pose ociosa mantém braços e pernas em posição natural', () => {
  const pose = motion.getAvatarAnimationPose({ horizontalSpeed: 0, verticalSpeed: 0, phase: 1 });
  assert.equal(pose.mode, 'idle');
  assert.equal(pose.leftLegX, 0);
  assert.equal(pose.rightLegX, 0);
  assert.ok(Math.abs(pose.leftArmX) < 0.03);
});

test('pose de caminhada alterna braços e pernas em sentidos opostos', () => {
  const pose = motion.getAvatarAnimationPose({ horizontalSpeed: 4, phase: Math.PI / 2 });
  assert.equal(pose.mode, 'walking');
  assert.ok(pose.leftLegX > 0);
  assert.ok(pose.rightLegX < 0);
  assert.ok(pose.leftArmX < 0);
  assert.ok(pose.rightArmX > 0);
});

test('pose de corrida aumenta a amplitude dos membros', () => {
  const walking = motion.getAvatarAnimationPose({ horizontalSpeed: 5, phase: Math.PI / 2 });
  const running = motion.getAvatarAnimationPose({ horizontalSpeed: 7.5, phase: Math.PI / 2 });
  assert.equal(running.mode, 'running');
  assert.ok(Math.abs(running.leftLegX) > Math.abs(walking.leftLegX));
});

test('pose de salto é diferente da caminhada', () => {
  const pose = motion.getAvatarAnimationPose({ horizontalSpeed: 0, verticalSpeed: 4 });
  assert.equal(pose.mode, 'jumping');
  assert.notEqual(pose.leftArmX, pose.leftLegX);
});

test('pose de queda é reconhecida', () => {
  const pose = motion.getAvatarAnimationPose({ horizontalSpeed: 0, verticalSpeed: -4 });
  assert.equal(pose.mode, 'falling');
});

test('pose de voo mantém braços estendidos e não anima caminhada', () => {
  const pose = motion.getAvatarAnimationPose({ horizontalSpeed: 8, verticalSpeed: 3, flightMode: true, phase: 2 });
  assert.equal(pose.mode, 'flying');
  assert.equal(pose.leftArmX, pose.rightArmX);
  assert.equal(pose.leftLegX, -pose.rightLegX);
});
