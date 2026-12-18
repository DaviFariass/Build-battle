'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  RoomManager,
  PLOT_TIME_OF_DAY_OPTIONS,
  PLOT_WEATHER_OPTIONS,
} = require('../src/server/room-manager');

function createManager() {
  let index = 0;
  return new RoomManager({
    codeGenerator: () => ['ABC234', 'DEF567'][index++] || `ROOM${index}`,
    setTimeoutFn: () => Symbol('test-timer'),
    clearTimeoutFn: () => {},
  });
}

function plot(manager, id) {
  return manager.getPublicPlots('ABC234').find((entry) => entry.id === id);
}

test('catálogo ambiental contém três horários e três climas válidos', () => {
  assert.deepEqual(PLOT_TIME_OF_DAY_OPTIONS.map((item) => item.id), ['day', 'sunset', 'night']);
  assert.deepEqual(PLOT_WEATHER_OPTIONS.map((item) => item.id), ['clear', 'rain', 'snow']);
});

test('cada terreno começa em dia e clima limpo no snapshot', () => {
  const manager = createManager();
  manager.createRoom('socket-a', 'Davi');
  for (const item of manager.getPublicPlots('ABC234')) {
    assert.equal(item.timeOfDayId, 'day');
    assert.equal(item.weatherId, 'clear');
  }
});

test('jogador altera somente o horário e clima do próprio terreno', () => {
  const manager = createManager();
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');

  const result = manager.updatePlotEnvironment('ABC234', 'socket-a', 'sunset', 'rain');
  assert.equal(result.ok, true);
  assert.equal(result.plotId, 'P1');
  assert.equal(plot(manager, 'P1').timeOfDayId, 'sunset');
  assert.equal(plot(manager, 'P1').weatherId, 'rain');
  assert.equal(plot(manager, 'P2').timeOfDayId, 'day');
  assert.equal(plot(manager, 'P2').weatherId, 'clear');
});

test('cliente não escolhe plotId: ambiente usa o terreno da sessão', () => {
  const manager = createManager();
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');

  const maliciousPayload = { timeOfDayId: 'night', weatherId: 'snow', plotId: 'P1' };
  const result = manager.updatePlotEnvironment(
    'ABC234', 'socket-b', maliciousPayload.timeOfDayId, maliciousPayload.weatherId,
  );

  assert.equal(result.ok, true);
  assert.equal(result.plotId, 'P2');
  assert.equal(plot(manager, 'P1').timeOfDayId, 'day');
  assert.equal(plot(manager, 'P2').timeOfDayId, 'night');
});

test('horário ou clima inválido é recusado sem alterar as configurações', () => {
  const manager = createManager();
  manager.createRoom('socket-a', 'Davi');
  assert.equal(manager.updatePlotEnvironment('ABC234', 'socket-a', 'midnight', 'rain').ok, false);
  assert.equal(manager.updatePlotEnvironment('ABC234', 'socket-a', 'night', 'storm').ok, false);
  assert.equal(plot(manager, 'P1').timeOfDayId, 'day');
  assert.equal(plot(manager, 'P1').weatherId, 'clear');
});

test('jogador desconectado não pode personalizar o ambiente', () => {
  const manager = createManager();
  manager.createRoom('socket-a', 'Davi');
  manager.disconnectPlayer('socket-a');
  const result = manager.updatePlotEnvironment('ABC234', 'socket-a', 'night', 'snow');
  assert.equal(result.ok, false);
  assert.match(result.error, /não pertence mais/i);
});

test('clima e horário são bloqueados durante avaliação e resultados', () => {
  const manager = createManager();
  manager.createRoom('socket-a', 'Davi');
  const room = manager.rooms.get('ABC234');
  for (const phase of ['reviewing', 'results', 'build-ended']) {
    room.game.phase = phase;
    const result = manager.updatePlotEnvironment('ABC234', 'socket-a', 'night', 'rain');
    assert.equal(result.ok, false, `fase ${phase} deveria bloquear a personalização`);
  }
  assert.equal(plot(manager, 'P1').timeOfDayId, 'day');
});

test('alterar a cor do piso preserva clima e horário', () => {
  const manager = createManager();
  manager.createRoom('socket-a', 'Davi');
  manager.updatePlotEnvironment('ABC234', 'socket-a', 'sunset', 'snow');
  manager.updatePlotFloorColor('ABC234', 'socket-a', 'purple');
  assert.equal(plot(manager, 'P1').floorColorId, 'purple');
  assert.equal(plot(manager, 'P1').timeOfDayId, 'sunset');
  assert.equal(plot(manager, 'P1').weatherId, 'snow');
});

test('as configurações ambientais voltam ao padrão quando o dono sai definitivamente', () => {
  const manager = createManager();
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  manager.updatePlotEnvironment('ABC234', 'socket-a', 'night', 'rain');
  manager.removePlayer('socket-a');
  assert.equal(plot(manager, 'P1').timeOfDayId, 'day');
  assert.equal(plot(manager, 'P1').weatherId, 'clear');
});


test('configurações ambientais aparecem no snapshot completo do mundo', () => {
  const manager = createManager();
  manager.createRoom('socket-a', 'Davi');
  manager.updatePlotEnvironment('ABC234', 'socket-a', 'night', 'snow');
  const result = manager.getBuildState('ABC234', 'socket-a');
  const ownPlot = result.state.plots.find((item) => item.id === result.state.ownPlotId);
  assert.equal(ownPlot.timeOfDayId, 'night');
  assert.equal(ownPlot.weatherId, 'snow');
});

test('configurações ambientais sobrevivem a uma reconexão dentro do prazo', () => {
  const manager = createManager();
  const created = manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  manager.updatePlotEnvironment('ABC234', 'socket-a', 'sunset', 'rain');
  manager.disconnectPlayer('socket-a');

  const resumed = manager.resumePlayer('ABC234', 'socket-a-new', created.resumeToken);
  assert.equal(resumed.ok, true);
  const state = manager.getBuildState('ABC234', 'socket-a-new');
  const ownPlot = state.state.plots.find((item) => item.id === state.state.ownPlotId);
  assert.equal(ownPlot.timeOfDayId, 'sunset');
  assert.equal(ownPlot.weatherId, 'rain');
});

test('servidor aceita personalização durante a construção e bloqueia fora das fases permitidas', () => {
  const manager = createManager();
  manager.createRoom('socket-a', 'Davi');
  const room = manager.rooms.get('ABC234');
  room.game.phase = 'building';
  assert.equal(manager.updatePlotEnvironment('ABC234', 'socket-a', 'night', 'rain').ok, true);
  room.game.phase = 'build-ended';
  assert.equal(manager.updatePlotEnvironment('ABC234', 'socket-a', 'day', 'clear').ok, false);
});
