'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { RoomManager } = require('../src/server/room-manager');

const root = path.resolve(__dirname, '..');
const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'public/app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'public/styles.css'), 'utf8');

function createManager(options = {}) {
  const codes = ['OPEN01', 'FULL01', 'BUSY01'];
  return new RoomManager({
    maxPlayers: options.maxPlayers ?? 2,
    codeGenerator: () => codes.shift(),
    now: () => 1000,
    setTimeoutFn: () => null,
    clearTimeoutFn: () => {},
  });
}

test('diretório lista todas as salas e indica corretamente quais aceitam entrada', () => {
  const manager = createManager();
  assert.equal(manager.createRoom('host-open', 'Ana').ok, true);
  assert.equal(manager.createRoom('host-full', 'Bia').ok, true);
  assert.equal(manager.joinRoom('FULL01', 'guest-full', 'Caio').ok, true);
  assert.equal(manager.createRoom('host-busy', 'Duda').ok, true);
  manager.rooms.get('BUSY01').game.phase = 'building';

  const directory = manager.getPublicRoomDirectory();
  assert.equal(directory.length, 3);
  const byCode = new Map(directory.map((room) => [room.code, room]));

  assert.equal(byCode.get('OPEN01').joinable, true);
  assert.equal(byCode.get('OPEN01').statusLabel, 'Disponível');
  assert.equal(byCode.get('OPEN01').hostName, 'Ana');
  assert.equal(byCode.get('OPEN01').playerCount, 1);
  assert.equal(byCode.get('OPEN01').phaseLabel, 'Votação de tema');

  assert.equal(byCode.get('FULL01').joinable, false);
  assert.equal(byCode.get('FULL01').statusLabel, 'Sala cheia');
  assert.equal(byCode.get('FULL01').playerCount, 2);

  assert.equal(byCode.get('BUSY01').joinable, false);
  assert.equal(byCode.get('BUSY01').statusLabel, 'Partida em andamento');
  assert.equal(byCode.get('BUSY01').phaseLabel, 'Construção em andamento');
});


test('salas sem jogadores conectados ficam no diretório apenas como aguardando reconexão', () => {
  const manager = createManager();
  manager.createRoom('host-open', 'Ana');
  manager.disconnectPlayer('host-open');

  const [summary] = manager.getPublicRoomDirectory();
  assert.equal(summary.connectedPlayerCount, 0);
  assert.equal(summary.joinable, false);
  assert.equal(summary.statusLabel, 'Aguardando reconexão');
  const join = manager.joinRoom('OPEN01', 'new-player', 'Caio');
  assert.equal(join.ok, false);
  assert.match(join.error, /conectado|reconexão/i);
});

test('diretório público não expõe jogadores, construções ou tokens de reconexão', () => {
  const manager = createManager();
  manager.createRoom('host-open', 'Ana');
  const [summary] = manager.getPublicRoomDirectory();
  assert.deepEqual(Object.keys(summary).sort(), [
    'code', 'connectedPlayerCount', 'createdAt', 'hostName', 'joinable',
    'maxPlayers', 'phase', 'phaseLabel', 'playerCount', 'statusLabel', 'themeName',
  ].sort());
  assert.equal(JSON.stringify(summary).includes('resumeToken'), false);
});

test('servidor envia diretório inicial, responde à atualização manual e transmite mudanças', () => {
  assert.match(server, /socket\.emit\('rooms:directory', roomManager\.getPublicRoomDirectory\(\)\)/);
  assert.match(server, /socket\.on\('rooms:list'/);
  assert.match(server, /function emitRoomDirectory\(\)/);
  assert.match(server, /io\.emit\('rooms:directory', roomManager\.getPublicRoomDirectory\(\)\)/);
  assert.match(server, /emitRoomDirectory\(\);/);
});

test('tela inicial oferece diretório e deixa de solicitar código da sala', () => {
  assert.match(html, /id="room-directory-list"/);
  assert.match(html, /id="room-directory-count"/);
  assert.match(html, /id="refresh-rooms-button"/);
  assert.doesNotMatch(html, /id="join-room-form"/);
  assert.doesNotMatch(html, /id="room-code-input"/);
  assert.match(app, /function joinListedRoom\(roomCode\)/);
  assert.match(app, /function renderRoomDirectory\(\)/);
  assert.match(app, /function refreshRoomDirectory\(\)/);
  assert.match(app, /button\.addEventListener\('click', \(\) => joinListedRoom\(room\.code\)\)/);
  assert.match(css, /\.room-directory-item\s*\{/);
  assert.match(css, /\.room-directory-join\s*\{/);
});
