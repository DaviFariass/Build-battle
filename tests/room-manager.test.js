'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { RoomManager } = require('../src/server/room-manager');

function managerWithCodes(codes, options = {}) {
  let index = 0;
  return new RoomManager({
    ...options,
    codeGenerator: () => codes[index++],
  });
}

test('cria uma sala com o criador como anfitrião', () => {
  const manager = managerWithCodes(['ABC234']);
  const result = manager.createRoom('socket-a', 'Davi');

  assert.equal(result.ok, true);
  assert.equal(result.room.code, 'ABC234');
  assert.deepEqual(manager.getPublicState('ABC234').players, [
    { id: 'socket-a', name: 'Davi', isHost: true },
  ]);
});

test('permite outro jogador entrar e sincroniza o estado público', () => {
  const manager = managerWithCodes(['ABC234']);
  manager.createRoom('socket-a', 'Davi');
  const result = manager.joinRoom('abc234', 'socket-b', 'Ana');

  assert.equal(result.ok, true);
  assert.equal(manager.getPublicState('ABC234').playerCount, 2);
});

test('rejeita código inexistente e nome repetido na mesma sala', () => {
  const manager = managerWithCodes(['ABC234']);
  manager.createRoom('socket-a', 'Davi');

  assert.equal(manager.joinRoom('ZZZZZZ', 'socket-b', 'Ana').ok, false);
  assert.match(manager.joinRoom('ABC234', 'socket-c', 'davi').error, /nome já está sendo usado/i);
});

test('transfere a liderança quando o anfitrião sai e remove salas vazias', () => {
  const manager = managerWithCodes(['ABC234']);
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');

  const departure = manager.removePlayer('socket-a');
  assert.equal(departure.hostChanged, true);
  assert.equal(manager.getPublicState('ABC234').hostId, 'socket-b');

  manager.removePlayer('socket-b');
  assert.equal(manager.countRooms(), 0);
});

test('respeita o limite de jogadores', () => {
  const manager = managerWithCodes(['ABC234'], { maxPlayers: 2 });
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');

  const result = manager.joinRoom('ABC234', 'socket-c', 'Caio');
  assert.equal(result.ok, false);
  assert.match(result.error, /cheia/i);
});
