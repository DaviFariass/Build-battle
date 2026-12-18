'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const worldSource = fs.readFileSync(path.join(__dirname, '../public/world.js'), 'utf8');
const styleSource = fs.readFileSync(path.join(__dirname, '../public/styles.css'), 'utf8');

test('olhos do avatar ficam no lado frontal da cabeça (eixo -Z)', () => {
  assert.match(worldSource, /addPart\(-0\.105, 1\.62, -0\.218, 0\.055, 0\.07, 0\.025, materials\[3\]\)/);
  assert.match(worldSource, /addPart\(0\.105, 1\.62, -0\.218, 0\.055, 0\.07, 0\.025, materials\[3\]\)/);
});

test('inventário e hotbar usam miniaturas de cubos com três faces', () => {
  assert.match(worldSource, /function createBlockCubeIcon\(block, sizeClass\)/);
  assert.match(worldSource, /for \(const face of \['top', 'left', 'right'\]\)/);
  assert.match(worldSource, /createBlockCubeIcon\(block, 'block-cube-hotbar'\)/);
  assert.match(worldSource, /createBlockCubeIcon\(block, 'block-cube-inventory'\)/);
});

test('miniaturas possuem relevo e padrões específicos por tipo de bloco', () => {
  assert.match(styleSource, /\.block-cube-top/);
  assert.match(styleSource, /\.block-cube-left/);
  assert.match(styleSource, /\.block-cube-right/);
  assert.match(styleSource, /data-block-type="grass"/);
  assert.match(styleSource, /data-block-type\*=\"wood\"/);
  assert.match(styleSource, /data-block-type\*=?\"stone\"/);
  assert.match(styleSource, /data-block-type="brick"/);
});
