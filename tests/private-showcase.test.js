'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { RoomManager, PLOT_DEFINITIONS } = require('../src/server/room-manager');

function makeManager() {
  let now = 1_900_000_000_000;
  let nextId = 1;
  const timers = new Map();
  const manager = new RoomManager({
    codeGenerator: () => 'ROOM42',
    now: () => now,
    setTimeoutFn(callback, delay) {
      const id = nextId++;
      timers.set(id, { callback, dueAt: now + Math.max(0, Number(delay) || 0) });
      return id;
    },
    clearTimeoutFn(id) { timers.delete(id); },
    countdownDurationMs: 100,
    resultDurationMs: 100,
    buildDurationMs: 1_000,
    reviewIntroMs: 100,
    reviewDurationMs: 500,
    random: () => 0,
  });
  manager.advance = (milliseconds) => {
    const target = now + milliseconds;
    while (true) {
      const next = [...timers.entries()]
        .filter(([, item]) => item.dueAt <= target)
        .sort((a, b) => a[1].dueAt - b[1].dueAt || a[0] - b[0])[0];
      if (!next) break;
      timers.delete(next[0]);
      now = next[1].dueAt;
      next[1].callback();
    }
    now = target;
  };
  return manager;
}

function joinTwoAndStart(manager) {
  const first = manager.createRoom('player-a', 'Luna');
  manager.joinRoom('ROOM42', 'player-b', 'Nico');
  const options = manager.getPublicGameState('ROOM42').options;
  assert.equal(manager.voteTheme('ROOM42', 'player-a', options[0].id).ok, true);
  assert.equal(manager.voteTheme('ROOM42', 'player-b', options[0].id).ok, true);
  manager.advance(200);
  assert.equal(manager.getPublicGameState('ROOM42').phase, 'building');
  return first;
}

function placeOne(manager, playerId, blockType = 'grass') {
  const room = manager.rooms.get('ROOM42');
  const player = room.players.get(playerId);
  const plot = PLOT_DEFINITIONS.find((item) => item.id === player.plotId);
  return manager.placeBlock('ROOM42', playerId, {
    x: plot.minX + 2,
    y: 0,
    z: plot.minZ + 2,
    blockType,
  });
}

test('jogadores começam dentro de cabines diferentes e não podem sair durante a construção', () => {
  const manager = makeManager();
  joinTwoAndStart(manager);
  const room = manager.rooms.get('ROOM42');
  for (const player of room.players.values()) {
    const plot = PLOT_DEFINITIONS.find((item) => item.id === player.plotId);
    assert.ok(player.position.x > plot.minX && player.position.x < plot.maxX);
    assert.ok(player.position.z > plot.minZ && player.position.z < plot.maxZ);
    assert.equal(manager.updatePlayerPosition('ROOM42', player.id, {
      x: plot.maxX + 1,
      y: 1.7,
      z: player.position.z,
      yaw: 0,
    }).ok, false);
  }
});

test('cada jogador recebe apenas seus próprios blocos antes do fim do cronômetro', () => {
  const manager = makeManager();
  joinTwoAndStart(manager);
  assert.equal(placeOne(manager, 'player-a').ok, true);
  assert.equal(placeOne(manager, 'player-b', 'brick').ok, true);

  const snapshotA = manager.getBuildState('ROOM42', 'player-a').state;
  const snapshotB = manager.getBuildState('ROOM42', 'player-b').state;
  assert.equal(snapshotA.blocks.length, 1);
  assert.equal(snapshotA.blocks[0].ownerId, 'player-a');
  assert.equal(snapshotB.blocks.length, 1);
  assert.equal(snapshotB.blocks[0].ownerId, 'player-b');
});

test('a avaliação revela todas as obras, mostra o nome no estado público e mantém privada a identidade do proprietário', () => {
  const manager = makeManager();
  joinTwoAndStart(manager);
  placeOne(manager, 'player-a');
  placeOne(manager, 'player-b', 'brick');
  manager.advance(1_100);
  assert.equal(manager.getPublicGameState('ROOM42').phase, 'reviewing');

  const review = manager.getPublicGameState('ROOM42', 'player-a').review;
  assert.ok(['Luna', 'Nico'].includes(review.playerName));
  const snapshot = manager.getBuildState('ROOM42', 'player-a').state;
  assert.equal(snapshot.blocks.length, 2);
  assert.ok(snapshot.blocks.every((block) => block.ownerId === null && block.ownerName === ''));
  assert.equal(snapshot.players.length, 1);
  assert.equal(snapshot.players[0].id, 'player-a');
  assert.equal('plotId' in snapshot.players[0], false);
  assert.equal(manager.getPublicState('ROOM42', 'player-a').players.every((player) => !('plotId' in player) && !('position' in player)), true);
});

test('o resultado posiciona os participantes ao redor da obra campeã e revela somente essa obra no mundo', () => {
  const manager = makeManager();
  joinTwoAndStart(manager);
  placeOne(manager, 'player-a');
  placeOne(manager, 'player-b', 'brick');
  manager.advance(1_100);

  while (manager.getPublicGameState('ROOM42').phase === 'reviewing') {
    const room = manager.rooms.get('ROOM42');
    const authorId = room.game.reviewOrder[room.game.reviewIndex];
    const voterId = ['player-a', 'player-b'].find((id) => id !== authorId);
    assert.equal(manager.voteOnBuild('ROOM42', voterId, 18).ok, true);
  }
  assert.equal(manager.getPublicGameState('ROOM42').phase, 'results');

  const results = manager.getPublicGameState('ROOM42').results;
  const winner = results.find((item) => item.submittedBuild && item.votesReceived > 0);
  assert.ok(winner);
  const winnerPlot = PLOT_DEFINITIONS.find((item) => item.id === winner.plotId);
  for (const viewerId of ['player-a', 'player-b']) {
    const snapshot = manager.getBuildState('ROOM42', viewerId).state;
    assert.equal(snapshot.blocks.length, 1);
    assert.equal(snapshot.blocks[0].ownerId, winner.playerId);
    assert.equal(snapshot.players.length, 2);
    for (const participant of snapshot.players) {
      assert.ok(participant.position.x > winnerPlot.minX && participant.position.x < winnerPlot.maxX);
      assert.ok(participant.position.z > winnerPlot.minZ && participant.position.z < winnerPlot.maxZ);
    }
  }
});

test('o mundo tem cabines fechadas, faixa inferior de votação, HUD lateral e fogos na obra vencedora', () => {
  const root = path.join(__dirname, '..');
  const world = fs.readFileSync(path.join(root, 'public', 'world.js'), 'utf8');
  const app = fs.readFileSync(path.join(root, 'public', 'app.js'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'public', 'styles.css'), 'utf8');
  const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
  assert.match(world, /function addBuildBooth\(plot\)/);
  assert.match(world, /const shouldKeepBoothClosed/);
  assert.match(server, /currentShowcaseKey/);
  assert.match(world, /function createWinnerFireworks\(plot\)/);
  assert.match(world, /updateWinnerFireworks\(delta, now\)/);
  assert.match(app, /OBRA DE \$\{review\.playerName/);
  assert.match(app, /nome do construtor e as sete opções de nota aparecem na faixa inferior/);
  assert.match(world, /voxel:review-vote-hotkey/);
  assert.match(css, /\.review-panel-world\s*\{[\s\S]*grid-template-areas:/);
  assert.match(css, /\.world-build-hud\s*\{[\s\S]*grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(css, /\.world-results-overlay\s*\{[\s\S]*grid-template-areas:/);
});
