'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  RoomManager,
  PLOT_DEFINITIONS,
  RECONNECT_GRACE_MS,
} = require('../src/server/room-manager');

function createFakeClock(startAt = 1_900_000_000_000) {
  let time = startAt;
  let nextId = 1;
  const tasks = new Map();
  return {
    now: () => time,
    setTimeoutFn(callback, delay) {
      const id = nextId++;
      tasks.set(id, { callback, dueAt: time + Math.max(0, Number(delay) || 0) });
      return id;
    },
    clearTimeoutFn(id) { tasks.delete(id); },
    pendingCount: () => tasks.size,
    advance(ms) {
      const target = time + ms;
      while (true) {
        const next = [...tasks.entries()]
          .filter(([, task]) => task.dueAt <= target)
          .sort((a, b) => a[1].dueAt - b[1].dueAt || a[0] - b[0])[0];
        if (!next) break;
        tasks.delete(next[0]);
        time = next[1].dueAt;
        next[1].callback();
      }
      time = target;
    },
  };
}

function createManager(options = {}) {
  const clock = createFakeClock();
  const manager = new RoomManager({
    codeGenerator: () => 'C2TEST',
    now: clock.now,
    setTimeoutFn: clock.setTimeoutFn,
    clearTimeoutFn: clock.clearTimeoutFn,
    resultDurationMs: 100,
    countdownDurationMs: 100,
    buildDurationMs: 2_000,
    reviewIntroMs: 100,
    reviewDurationMs: 500,
    reconnectGraceMs: options.reconnectGraceMs ?? RECONNECT_GRACE_MS,
    random: () => 0,
  });
  manager.testClock = clock;
  return manager;
}

function startBuild(manager, ids) {
  const themes = manager.getPublicGameState('C2TEST').options;
  ids.forEach((id) => assert.equal(manager.voteTheme('C2TEST', id, themes[0].id).ok, true));
  manager.testClock.advance(200);
  assert.equal(manager.getPublicGameState('C2TEST').phase, 'building');
}

function placeOneBlock(manager, socketId, offset = 0) {
  const player = manager.rooms.get('C2TEST').players.get(socketId);
  const plot = PLOT_DEFINITIONS.find((item) => item.id === player.plotId);
  return manager.placeBlock('C2TEST', socketId, {
    x: plot.minX + 2 + offset,
    y: 0,
    z: plot.minZ + 2,
    blockType: 'grass',
  });
}

test('desconexão preserva jogador, terreno e construção durante a janela de reconexão', () => {
  const manager = createManager();
  const created = manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('C2TEST', 'socket-b', 'Ana');
  startBuild(manager, ['socket-a', 'socket-b']);
  assert.equal(placeOneBlock(manager, 'socket-a').ok, true);

  const departure = manager.disconnectPlayer('socket-a');
  assert.equal(departure.connected, false);
  const room = manager.rooms.get('C2TEST');
  assert.equal(room.players.get('socket-a').connected, false);
  assert.equal(room.blocks.size, 1);
  assert.equal(manager.getPublicState('C2TEST').players[0].connected, false);
  assert.equal(manager.getBuildState('C2TEST', 'socket-b').state.blocks.length, 0, 'a construção de outro jogador permanece privada durante a fase de build');
  assert.ok(created.resumeToken);
});

test('reconexão recupera a mesma identidade, terreno, posição, blocos e histórico de desfazer', () => {
  const manager = createManager();
  const created = manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('C2TEST', 'socket-b', 'Ana');
  startBuild(manager, ['socket-a', 'socket-b']);
  const placed = placeOneBlock(manager, 'socket-a');
  assert.equal(placed.ok, true);
  manager.updatePlayerPosition('C2TEST', 'socket-a', { x: -45.5, y: 2.2, z: -27.1, yaw: 0.75 });
  manager.disconnectPlayer('socket-a');

  const resumed = manager.resumePlayer('C2TEST', 'socket-a-new', created.resumeToken);
  assert.equal(resumed.ok, true);
  assert.equal(resumed.previousSocketId, 'socket-a');
  assert.ok(resumed.resumeToken);
  assert.notEqual(resumed.resumeToken, created.resumeToken);
  assert.equal(manager.resumePlayer('C2TEST', 'socket-a-third', created.resumeToken).ok, false);
  const player = manager.rooms.get('C2TEST').players.get('socket-a-new');
  assert.equal(player.plotId, 'P1');
  assert.equal(player.connected, true);
  assert.equal(player.position.x, -45.5);
  assert.equal(manager.rooms.get('C2TEST').blocks.values().next().value.ownerId, 'socket-a-new');

  const snapshot = manager.getBuildState('C2TEST', 'socket-a-new').state;
  assert.equal(snapshot.blocks.length, 1);
  assert.ok(snapshot.players.some((item) => item.id === 'socket-a-new'));
  const undone = manager.undoBuildAction('C2TEST', 'socket-a-new');
  assert.equal(undone.ok, true);
  assert.equal(manager.rooms.get('C2TEST').blocks.size, 0);
});

test('token expirado bloqueia reconexão, mas mantém a construção até a próxima rodada', () => {
  const manager = createManager({ reconnectGraceMs: 500 });
  const created = manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('C2TEST', 'socket-b', 'Ana');
  manager.joinRoom('C2TEST', 'socket-c', 'Bia');
  startBuild(manager, ['socket-a', 'socket-b', 'socket-c']);
  assert.equal(placeOneBlock(manager, 'socket-a').ok, true);
  manager.disconnectPlayer('socket-a');
  manager.testClock.advance(500);

  assert.equal(manager.rooms.get('C2TEST').players.get('socket-a').reconnectExpired, true);
  assert.equal(manager.rooms.get('C2TEST').blocks.size, 1);
  assert.equal(manager.resumePlayer('C2TEST', 'socket-a-new', created.resumeToken).ok, false);

  manager.rooms.get('C2TEST').game.phase = 'results';
  const next = manager.startThemeVote('C2TEST', 'socket-b');
  assert.equal(next.ok, true);
  assert.equal(manager.rooms.get('C2TEST').players.has('socket-a'), false);
  assert.equal(manager.rooms.get('C2TEST').blocks.size, 0);
});


test('remove sala fantasma quando todos desconectam e os prazos de reconexão terminam', () => {
  const manager = createManager({ reconnectGraceMs: 500 });
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('C2TEST', 'socket-b', 'Ana');
  const room = manager.rooms.get('C2TEST');

  let staleGameTimerRan = false;
  room.game.resultTimer = manager.setTimeoutFn(() => { staleGameTimerRan = true; }, 5_000);

  manager.disconnectPlayer('socket-a');
  manager.testClock.advance(250);
  manager.disconnectPlayer('socket-b');

  const waiting = manager.getPublicRoomDirectory()[0];
  assert.equal(waiting.connectedPlayerCount, 0);
  assert.equal(waiting.joinable, false);
  assert.equal(waiting.statusLabel, 'Aguardando reconexão');
  assert.equal(manager.countRooms(), 1, 'a sala deve respeitar o prazo de reconexão de cada jogador');

  manager.testClock.advance(250);
  assert.equal(manager.countRooms(), 1, 'o primeiro prazo expirado não deve apagar a sala enquanto o segundo continua ativo');
  manager.testClock.advance(250);

  assert.equal(manager.countRooms(), 0);
  assert.deepEqual(manager.getPublicRoomDirectory(), []);
  assert.equal(manager.testClock.pendingCount(), 0, 'timers de jogo e reconexão devem ser cancelados ao apagar a sala');
  manager.testClock.advance(10_000);
  assert.equal(staleGameTimerRan, false, 'nenhum timer da sala removida pode executar depois');
});

test('se o último jogador conectado sair depois que os demais expiraram, a sala é removida', () => {
  const manager = createManager({ reconnectGraceMs: 500 });
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('C2TEST', 'socket-b', 'Ana');

  manager.disconnectPlayer('socket-a');
  manager.testClock.advance(500);
  assert.equal(manager.countRooms(), 1);
  assert.equal(manager.rooms.get('C2TEST').players.get('socket-a').reconnectExpired, true);

  const departure = manager.removePlayer('socket-b');
  assert.equal(departure.deleted, true);
  assert.equal(manager.countRooms(), 0);
  assert.deepEqual(manager.getPublicRoomDirectory(), []);
});

test('expiração de um jogador não apaga sala enquanto outro permanece conectado', () => {
  const manager = createManager({ reconnectGraceMs: 500 });
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('C2TEST', 'socket-b', 'Ana');

  manager.disconnectPlayer('socket-a');
  manager.testClock.advance(500);

  assert.equal(manager.countRooms(), 1);
  assert.equal(manager.rooms.get('C2TEST').players.get('socket-a').reconnectExpired, true);
  assert.equal(manager.rooms.get('C2TEST').players.get('socket-b').connected, true);
  assert.equal(manager.getPublicRoomDirectory()[0].connectedPlayerCount, 1);
});

test('movimentação sincronizada valida arena, fase, valores e limita frequência', () => {
  const manager = createManager();
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('C2TEST', 'socket-b', 'Ana');
  startBuild(manager, ['socket-a', 'socket-b']);

  const first = manager.updatePlayerPosition('C2TEST', 'socket-a', { x: -46, y: 1.7, z: -27, yaw: 0.3 });
  assert.equal(first.ok, true);
  assert.equal(first.player.position.x, -46);
  assert.equal(manager.updatePlayerPosition('C2TEST', 'socket-a', { x: -45.5, y: 1.7, z: -27, yaw: 0.4 }).skipped, true);

  manager.testClock.advance(50);
  const second = manager.updatePlayerPosition('C2TEST', 'socket-a', { x: -45.5, y: 2, z: -27, yaw: 0.5 });
  assert.equal(second.ok, true);
  assert.equal(manager.getBuildState('C2TEST', 'socket-b').state.players.find((p) => p.id === 'socket-a').position.x, -45.5);

  manager.testClock.advance(50);
  assert.equal(manager.updatePlayerPosition('C2TEST', 'socket-a', { x: 999, y: 2, z: -27, yaw: 0 }).ok, false);
  manager.testClock.advance(50);
  assert.equal(manager.updatePlayerPosition('C2TEST', 'socket-a', { x: -45.5, y: 41, z: -27, yaw: 0 }).ok, false);
  manager.testClock.advance(50);
  assert.equal(manager.updatePlayerPosition('C2TEST', 'socket-a', { x: -10, y: 2, z: -27, yaw: 0 }).ok, false);
  manager.testClock.advance(50);
  assert.equal(manager.updatePlayerPosition('C2TEST', 'socket-a', { x: Number.NaN, y: 2, z: -18, yaw: 0 }).ok, false);
});

test('jogador desconectado deixa de votar, mas sua construção permanece na apresentação', () => {
  const manager = createManager();
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('C2TEST', 'socket-b', 'Ana');
  manager.joinRoom('C2TEST', 'socket-c', 'Bia');
  startBuild(manager, ['socket-a', 'socket-b', 'socket-c']);
  ['socket-a', 'socket-b', 'socket-c'].forEach((id, index) => assert.equal(placeOneBlock(manager, id, index).ok, true));

  manager.testClock.advance(2_000);
  assert.equal(manager.getPublicGameState('C2TEST').phase, 'build-ended');
  manager.testClock.advance(100);
  assert.equal(manager.getPublicGameState('C2TEST').phase, 'reviewing');

  const room = manager.rooms.get('C2TEST');
  const currentCandidate = room.game.reviewOrder[room.game.reviewIndex];
  const disconnectedVoter = ['socket-a', 'socket-b', 'socket-c'].find((id) => id !== currentCandidate);
  const blockCountBefore = room.blocks.size;
  manager.disconnectPlayer(disconnectedVoter);

  assert.equal(room.players.get(disconnectedVoter).connected, false);
  assert.equal(room.blocks.size, blockCountBefore);
  assert.ok(room.game.reviewOrder.includes(disconnectedVoter));
  assert.equal(manager.getPublicGameState('C2TEST').review.requiredVotes, 1);
});


test('desconexão do anfitrião transfere a liderança para um jogador conectado', () => {
  const manager = createManager();
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('C2TEST', 'socket-b', 'Ana');

  manager.disconnectPlayer('socket-a');
  const room = manager.rooms.get('C2TEST');

  assert.equal(room.hostId, 'socket-b');
  assert.equal(manager.getPublicState('C2TEST', 'socket-b').players.find((player) => player.id === 'socket-b').isHost, true);
  assert.equal(manager.getPublicGameState('C2TEST').playerCount, 1);
  assert.equal(manager.getPublicState('C2TEST').players.length, 2);
});

test('reconexão do autor atual durante revisão preserva ordem e anonimato', () => {
  const manager = createManager();
  const created = manager.createRoom('socket-a', 'Davi');
  const joinedB = manager.joinRoom('C2TEST', 'socket-b', 'Ana');
  const joinedC = manager.joinRoom('C2TEST', 'socket-c', 'Bia');
  const tokens = {
    'socket-a': created.resumeToken,
    'socket-b': joinedB.resumeToken,
    'socket-c': joinedC.resumeToken,
  };

  startBuild(manager, ['socket-a', 'socket-b', 'socket-c']);
  ['socket-a', 'socket-b', 'socket-c'].forEach((id, index) => assert.equal(placeOneBlock(manager, id, index).ok, true));
  manager.testClock.advance(2_000);
  manager.testClock.advance(100);

  const room = manager.rooms.get('C2TEST');
  assert.equal(room.game.phase, 'reviewing');
  const currentAuthorId = room.game.reviewOrder[room.game.reviewIndex];
  const resumedId = `${currentAuthorId}-reconnected`;
  const disconnected = manager.disconnectPlayer(currentAuthorId);
  assert.equal(disconnected.connected, false);

  const resumed = manager.resumePlayer('C2TEST', resumedId, tokens[currentAuthorId]);
  assert.equal(resumed.ok, true);
  assert.equal(room.game.reviewOrder[room.game.reviewIndex], resumedId);
  assert.equal(room.players.get(resumedId).connected, true);

  const snapshot = manager.getBuildState('C2TEST', resumedId).state;
  assert.equal(snapshot.players.length, 1, 'cada cliente recebe apenas a própria posição durante a avaliação');
  assert.equal(snapshot.players[0].id, resumedId);
  assert.equal('plotId' in snapshot.players[0], false);
  assert.equal(manager.getPublicGameState('C2TEST', resumedId).review.playerName, room.players.get(resumedId).name, 'o nome é apresentado somente no cartão inferior da obra');
  assert.ok(snapshot.blocks.every((block) => block.ownerId === null && block.ownerName === ''));
  assert.equal(snapshot.blocks.length, 3);
  assert.equal(manager.getPublicState('C2TEST', resumedId).players.every((player) => !('plotId' in player)), true);
});

test('estado público não expõe token de reconexão e marca conexão de cada jogador', () => {
  const manager = createManager();
  const created = manager.createRoom('socket-a', 'Davi');
  const publicState = manager.getPublicState('C2TEST');
  assert.equal(publicState.players[0].connected, true);
  assert.equal(Object.hasOwn(publicState.players[0], 'resumeToken'), false);
  assert.equal(Object.hasOwn(publicState.players[0], 'resumeTokenHash'), false);
  assert.equal(created.resumeToken.length, 64);
});

test('estado de voo acompanha a posição e é restaurado em snapshots para os outros jogadores', () => {
  const manager = createManager();
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('C2TEST', 'socket-b', 'Ana');
  startBuild(manager, ['socket-a', 'socket-b']);

  const initial = manager.rooms.get('C2TEST').players.get('socket-a');
  assert.equal(initial.position.flightMode, false);

  manager.testClock.advance(50);
  const flying = manager.updatePlayerPosition('C2TEST', 'socket-a', {
    x: initial.position.x,
    y: initial.position.y + 0.2,
    z: initial.position.z,
    yaw: 0.1,
    flightMode: true,
  });
  assert.equal(flying.ok, true);
  assert.equal(flying.player.position.flightMode, true);

  const snapshot = manager.getBuildState('C2TEST', 'socket-b').state;
  assert.equal(snapshot.players.find((player) => player.id === 'socket-a').position.flightMode, true);

  manager.testClock.advance(50);
  const walking = manager.updatePlayerPosition('C2TEST', 'socket-a', {
    x: initial.position.x,
    y: initial.position.y,
    z: initial.position.z,
    yaw: 0.1,
    flightMode: false,
  });
  assert.equal(walking.ok, true);
  assert.equal(walking.player.position.flightMode, false);
});
