'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const worldSource = fs.readFileSync(path.join(__dirname, '../public/world.js'), 'utf8');
const managerSource = fs.readFileSync(path.join(__dirname, '../src/server/room-manager.js'), 'utf8');

test('world usa duplo toque de Espaço para alternar o voo e mantém F como atalho', () => {
  assert.match(worldSource, /isDoubleTap\(lastSpaceTapAt, now, SPACE_DOUBLE_TAP_WINDOW_MS\)/);
  assert.match(worldSource, /if \(key === 'f'.*toggleFlightMode\(\)/s);
  assert.match(worldSource, /let lastSpaceTapAt = 0/);
});

test('estado de voo é transmitido mesmo quando a posição não muda', () => {
  assert.match(worldSource, /flightMode,\s*\};\s*const previous = lastMovementBroadcast/);
  assert.match(worldSource, /current\.flightMode !== previous\.flightMode/);
});

test('avatares possuem pivôs animáveis para braços e pernas', () => {
  assert.match(worldSource, /createLimbPivot\(-0\.39/);
  assert.match(worldSource, /createLimbPivot\(0\.39/);
  assert.match(worldSource, /createLimbPivot\(-0\.16/);
  assert.match(worldSource, /createLimbPivot\(0\.16/);
  assert.match(worldSource, /avatar\.leftLeg\.rotation\.x/);
  assert.match(worldSource, /avatar\.rightLeg\.rotation\.x/);
});

test('servidor persiste o estado de voo na posição pública', () => {
  assert.match(managerSource, /flightMode: rawPosition\.flightMode === true/);
  assert.match(managerSource, /position: \{ \.\.\.getPlotSpawnPosition\(PLOT_DEFINITIONS\[0\]\), flightMode: false \}/);
});
