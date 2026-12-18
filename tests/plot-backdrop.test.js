'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  RoomManager,
  PLOT_PRESENTATION_BACKDROPS,
} = require('../src/server/room-manager');

function createManager() {
  let index = 0;
  return new RoomManager({
    codeGenerator: () => ['ABC234', 'DEF567'][index++] || `ROOM${index}`,
    setTimeoutFn: () => Symbol('test-timer'),
    clearTimeoutFn: () => {},
  });
}

function getPlot(manager, plotId) {
  return manager.getPublicPlots('ABC234').find((plot) => plot.id === plotId);
}

test('catálogo de fundos contém opções distintas e opção original', () => {
  const ids = PLOT_PRESENTATION_BACKDROPS.map((item) => item.id);
  assert.deepEqual(ids, ['none', 'mountains', 'forest', 'city', 'studio']);
  assert.equal(new Set(ids).size, ids.length);
});

test('cada terreno começa com o fundo original', () => {
  const manager = createManager();
  manager.createRoom('socket-a', 'Davi');
  for (const plot of manager.getPublicPlots('ABC234')) {
    assert.equal(plot.presentationBackdropId, 'none');
    assert.equal(plot.presentationBackdropName, 'Original');
  }
});

test('jogador escolhe fundo apenas para o próprio terreno', () => {
  const manager = createManager();
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');

  const first = manager.updatePlotPresentationBackdrop('ABC234', 'socket-a', 'mountains');
  const second = manager.updatePlotPresentationBackdrop('ABC234', 'socket-b', 'city');

  assert.equal(first.ok, true);
  assert.equal(first.plotId, 'P1');
  assert.equal(first.presentationBackdropName, 'Montanhas');
  assert.equal(second.ok, true);
  assert.equal(second.plotId, 'P2');
  assert.equal(getPlot(manager, 'P1').presentationBackdropId, 'mountains');
  assert.equal(getPlot(manager, 'P2').presentationBackdropId, 'city');
});

test('cliente não consegue escolher o plot de outro jogador', () => {
  const manager = createManager();
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  const result = manager.updatePlotPresentationBackdrop('ABC234', 'socket-b', 'forest');
  assert.equal(result.plotId, 'P2');
  assert.equal(getPlot(manager, 'P1').presentationBackdropId, 'none');
  assert.equal(getPlot(manager, 'P2').presentationBackdropId, 'forest');
});

test('fundo inválido não altera as configurações', () => {
  const manager = createManager();
  manager.createRoom('socket-a', 'Davi');
  const result = manager.updatePlotPresentationBackdrop('ABC234', 'socket-a', 'volcano');
  assert.equal(result.ok, false);
  assert.equal(getPlot(manager, 'P1').presentationBackdropId, 'none');
});

test('jogador desconectado não pode alterar o fundo', () => {
  const manager = createManager();
  manager.createRoom('socket-a', 'Davi');
  manager.disconnectPlayer('socket-a');
  const result = manager.updatePlotPresentationBackdrop('ABC234', 'socket-a', 'studio');
  assert.equal(result.ok, false);
  assert.match(result.error, /não pertence mais/i);
});

test('fundo só pode ser alterado antes ou durante a construção', () => {
  const manager = createManager();
  manager.createRoom('socket-a', 'Davi');
  const room = manager.rooms.get('ABC234');
  for (const phase of ['build-ended', 'reviewing', 'results']) {
    room.game.phase = phase;
    assert.equal(manager.updatePlotPresentationBackdrop('ABC234', 'socket-a', 'mountains').ok, false);
  }
  assert.equal(getPlot(manager, 'P1').presentationBackdropId, 'none');
  room.game.phase = 'building';
  assert.equal(manager.updatePlotPresentationBackdrop('ABC234', 'socket-a', 'mountains').ok, true);
});

test('fundo aparece no snapshot do mundo e sobrevive à reconexão', () => {
  const manager = createManager();
  const created = manager.createRoom('socket-a', 'Davi');
  manager.updatePlotPresentationBackdrop('ABC234', 'socket-a', 'studio');
  manager.disconnectPlayer('socket-a');
  const resumed = manager.resumePlayer('ABC234', 'socket-a-new', created.resumeToken);
  assert.equal(resumed.ok, true);
  const state = manager.getBuildState('ABC234', 'socket-a-new');
  const ownPlot = state.state.plots.find((plot) => plot.id === state.state.ownPlotId);
  assert.equal(ownPlot.presentationBackdropId, 'studio');
});

test('alterar o piso ou clima preserva o fundo selecionado', () => {
  const manager = createManager();
  manager.createRoom('socket-a', 'Davi');
  manager.updatePlotPresentationBackdrop('ABC234', 'socket-a', 'forest');
  manager.updatePlotFloorColor('ABC234', 'socket-a', 'purple');
  manager.updatePlotEnvironment('ABC234', 'socket-a', 'sunset', 'snow');
  const plot = getPlot(manager, 'P1');
  assert.equal(plot.presentationBackdropId, 'forest');
  assert.equal(plot.floorColorId, 'purple');
  assert.equal(plot.timeOfDayId, 'sunset');
  assert.equal(plot.weatherId, 'snow');
});

test('fundo volta ao original quando o terreno é liberado', () => {
  const manager = createManager();
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  manager.updatePlotPresentationBackdrop('ABC234', 'socket-a', 'city');
  manager.removePlayer('socket-a');
  assert.equal(getPlot(manager, 'P1').presentationBackdropId, 'none');
});
