'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { RoomManager, PLOT_FLOOR_PALETTE } = require('../src/server/room-manager');

function createManager(codes = ['ABC234']) {
  let index = 0;
  return new RoomManager({
    codeGenerator: () => codes[index++] || `ROOM${index}`,
    setTimeoutFn: () => Symbol('test-timer'),
    clearTimeoutFn: () => {},
  });
}

test('a paleta do piso contém apenas cores sólidas identificadas', () => {
  assert.ok(PLOT_FLOOR_PALETTE.length >= 8);
  for (const color of PLOT_FLOOR_PALETTE) {
    assert.match(color.id, /^[a-z]+$/);
    assert.match(color.hex, /^#[0-9a-f]{6}$/i);
    assert.ok(color.name);
  }
});

test('cada terreno recebe uma cor sólida padrão publicada no snapshot', () => {
  const manager = createManager();
  manager.createRoom('socket-a', 'Davi');
  const plots = manager.getPublicPlots('ABC234', 'socket-a');
  assert.equal(plots.length, 8);
  for (const plot of plots) {
    assert.ok(PLOT_FLOOR_PALETTE.some((color) => color.id === plot.floorColorId));
    assert.match(plot.floorColor, /^#[0-9a-f]{6}$/i);
  }
});

test('jogador altera somente a cor sólida do próprio terreno', () => {
  const manager = createManager();
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');

  const resultA = manager.updatePlotFloorColor('ABC234', 'socket-a', 'purple');
  assert.equal(resultA.ok, true);
  assert.equal(resultA.plotId, 'P1');
  assert.equal(resultA.floorColor, '#9674bd');

  const resultB = manager.updatePlotFloorColor('ABC234', 'socket-b', 'blue');
  assert.equal(resultB.ok, true);
  assert.equal(resultB.plotId, 'P2');

  const plots = manager.getPublicPlots('ABC234', 'socket-a');
  assert.equal(plots.find((plot) => plot.id === 'P1').floorColorId, 'purple');
  assert.equal(plots.find((plot) => plot.id === 'P2').floorColorId, 'blue');
});

test('cor inválida é recusada sem alterar o piso', () => {
  const manager = createManager();
  manager.createRoom('socket-a', 'Davi');
  const before = manager.getPublicPlots('ABC234', 'socket-a').find((plot) => plot.id === 'P1');

  const result = manager.updatePlotFloorColor('ABC234', 'socket-a', '#ff00ff');
  assert.equal(result.ok, false);

  const after = manager.getPublicPlots('ABC234', 'socket-a').find((plot) => plot.id === 'P1');
  assert.equal(after.floorColorId, before.floorColorId);
  assert.equal(after.floorColor, before.floorColor);
});

test('jogador não conectado não pode personalizar o piso', () => {
  const manager = createManager();
  manager.createRoom('socket-a', 'Davi');
  manager.disconnectPlayer('socket-a');

  const result = manager.updatePlotFloorColor('ABC234', 'socket-a', 'red');
  assert.equal(result.ok, false);
  assert.match(result.error, /não pertence mais/i);
});

test('personalização é bloqueada durante a avaliação', () => {
  const manager = createManager();
  manager.createRoom('socket-a', 'Davi');
  const room = manager.rooms.get('ABC234');
  room.game.phase = 'reviewing';

  const result = manager.updatePlotFloorColor('ABC234', 'socket-a', 'orange');
  assert.equal(result.ok, false);
  assert.match(result.error, /antes ou durante a construção/i);
});

test('a cor do terreno volta ao padrão quando o proprietário sai', () => {
  const manager = createManager();
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  const before = manager.getPublicPlots('ABC234', 'socket-a').find((plot) => plot.id === 'P1');

  manager.updatePlotFloorColor('ABC234', 'socket-a', 'purple');
  manager.removePlayer('socket-a');
  const after = manager.getPublicPlots('ABC234').find((plot) => plot.id === 'P1');

  assert.equal(after.floorColorId, before.floorColorId);
  assert.equal(after.floorColor, before.floorColor);
});

test('cliente não escolhe plotId: a cor é sempre aplicada ao terreno vinculado ao socket', () => {
  const manager = createManager();
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');

  // A API recebe apenas o id de cor; mesmo que o payload do cliente inclua
  // um plotId malicioso, a camada do servidor deve usar a propriedade da sessão.
  const maliciousPayload = { colorId: 'red', plotId: 'P1' };
  const result = manager.updatePlotFloorColor('ABC234', 'socket-b', maliciousPayload.colorId);
  assert.equal(result.ok, true);
  assert.equal(result.plotId, 'P2');

  const plots = manager.getPublicPlots('ABC234');
  assert.notEqual(plots.find((plot) => plot.id === 'P1').floorColorId, 'red');
  assert.equal(plots.find((plot) => plot.id === 'P2').floorColorId, 'red');
});
