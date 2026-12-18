'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  RoomManager,
  PLOT_SIZE,
  PLOT_DEFINITIONS,
  MAX_BLOCKS_PER_PLAYER,
  MAX_BUILD_HEIGHT,
  ARENA_BOUNDS,
  HUB_BOUNDS,
  VOTE_LEVELS,
  BLOCK_CATALOG,
  MAX_UNDO_HISTORY,
} = require('../src/server/room-manager');

function createFakeClock(startAt = 1_800_000_000_000) {
  let currentTime = startAt;
  let nextId = 1;
  const tasks = new Map();

  return {
    now: () => currentTime,
    setTimeoutFn(callback, delay) {
      const id = nextId++;
      tasks.set(id, { callback, dueAt: currentTime + Math.max(0, Number(delay) || 0) });
      return id;
    },
    clearTimeoutFn(id) {
      tasks.delete(id);
    },
    advance(milliseconds) {
      const target = currentTime + milliseconds;
      while (true) {
        let nextTask = null;
        for (const [id, task] of tasks.entries()) {
          if (task.dueAt <= target && (!nextTask || task.dueAt < nextTask.task.dueAt || (task.dueAt === nextTask.task.dueAt && id < nextTask.id))) {
            nextTask = { id, task };
          }
        }
        if (!nextTask) break;
        tasks.delete(nextTask.id);
        currentTime = nextTask.task.dueAt;
        nextTask.task.callback();
      }
      currentTime = target;
    },
    pendingCount: () => tasks.size,
  };
}

function managerWithCodes(codes, options = {}) {
  let index = 0;
  const clock = options.clock ?? createFakeClock();
  const manager = new RoomManager({
    ...options,
    now: clock.now,
    setTimeoutFn: clock.setTimeoutFn,
    clearTimeoutFn: clock.clearTimeoutFn,
    codeGenerator: () => codes[index++],
  });
  manager.testClock = clock;
  return manager;
}

function startBuildForPlayers(manager, code, socketIds) {
  const options = manager.getPublicGameState(code).options;
  for (const socketId of socketIds) {
    const result = manager.voteTheme(code, socketId, options[0].id);
    assert.equal(result.ok, true);
  }
  manager.testClock.advance(manager.resultDurationMs + manager.countdownDurationMs);
  assert.equal(manager.getPublicGameState(code).phase, 'building');
}

function buildForPlayers(manager, code, socketIds) {
  const players = manager.getPublicState(code).players;
  socketIds.forEach((socketId, index) => {
    const player = players.find((item) => item.id === socketId);
    const plot = PLOT_DEFINITIONS.find((item) => item.id === player.plotId);
    const result = manager.placeBlock(code, socketId, {
      x: plot.minX + 2 + index,
      y: 0,
      z: plot.minZ + 2,
      blockType: 'grass',
    });
    assert.equal(result.ok, true, `falha ao preparar construção de ${socketId}: ${result.error}`);
  });
}

test('Fase A define oito terrenos 27 × 27 em grade 4 × 2 com hub central', () => {
  assert.equal(PLOT_SIZE, 27);
  assert.equal(PLOT_DEFINITIONS.length, 8);
  assert.equal(PLOT_DEFINITIONS.filter((plot) => plot.row === 'north').length, 4);
  assert.equal(PLOT_DEFINITIONS.filter((plot) => plot.row === 'south').length, 4);

  for (const plot of PLOT_DEFINITIONS) {
    assert.equal(plot.maxX - plot.minX, 27);
    assert.equal(plot.maxZ - plot.minZ, 27);
  }

  assert.deepEqual(ARENA_BOUNDS, { minX: -62, maxX: 62, minZ: -50, maxZ: 50 });
  assert.deepEqual(HUB_BOUNDS, { minX: -18, maxX: 18, minZ: -18, maxZ: 18 });

  const plotById = Object.fromEntries(PLOT_DEFINITIONS.map((plot) => [plot.id, plot]));
  assert.ok(plotById.P1.maxX < plotById.P2.minX);
  assert.ok(plotById.P2.maxX < plotById.P3.minX);
  assert.ok(plotById.P3.maxX < plotById.P4.minX);
  assert.ok(plotById.P4.maxX <= ARENA_BOUNDS.maxX);
  assert.ok(plotById.P1.minX >= ARENA_BOUNDS.minX);
  assert.ok(plotById.P1.maxZ < HUB_BOUNDS.minZ);
  assert.ok(plotById.P5.minZ > HUB_BOUNDS.maxZ);
});

test('Fase A publica limite de 2.000 blocos, altura 32 e dimensões da arena', () => {
  const manager = managerWithCodes(['ABC234']);
  manager.createRoom('socket-a', 'Davi');

  const result = manager.getBuildState('ABC234', 'socket-a');
  assert.equal(MAX_BLOCKS_PER_PLAYER, 2_000);
  assert.equal(MAX_BUILD_HEIGHT, 32);
  assert.equal(result.state.maxBlocksPerPlayer, 2_000);
  assert.equal(result.state.maxBuildHeight, 32);
  assert.deepEqual(result.state.arena, {
    bounds: ARENA_BOUNDS,
    hub: HUB_BOUNDS,
    plotSize: 27,
  });
});

test('cria uma sala com o criador como anfitrião', () => {
  const manager = managerWithCodes(['ABC234']);
  const result = manager.createRoom('socket-a', 'Davi');

  assert.equal(result.ok, true);
  assert.equal(result.room.code, 'ABC234');
  assert.deepEqual(manager.getPublicState('ABC234').players, [
    {
      id: 'socket-a',
      name: 'Davi',
      isHost: true,
      connected: true,
      plotId: 'P1',
      plotLabel: 'Terreno 1',
      position: { x: -46.5, y: 1.7, z: -19.1, yaw: 0, flightMode: false },
    },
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

test('atribui um terreno exclusivo para cada jogador', () => {
  const manager = managerWithCodes(['ABC234']);
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  manager.joinRoom('ABC234', 'socket-c', 'Caio');

  const players = manager.getPublicState('ABC234').players;
  assert.deepEqual(players.map((player) => player.plotId), ['P1', 'P2', 'P3']);
  assert.equal(new Set(players.map((player) => player.plotId)).size, 3);
});

test('retorna os oito terrenos e identifica o terreno do jogador', () => {
  const manager = managerWithCodes(['ABC234']);
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');

  const result = manager.getBuildState('ABC234', 'socket-b');
  assert.equal(result.ok, true);
  assert.equal(result.state.ownPlotId, 'P2');
  assert.equal(result.state.plots.length, 8);
  assert.equal(result.state.plots[0].ownerName, 'Davi');
  assert.equal(result.state.plots[1].ownerName, 'Ana');
  assert.deepEqual(result.state.blocks, []);
});

test('aceita construção dentro do próprio terreno e rejeita terreno de outro jogador', () => {
  const manager = managerWithCodes(['ABC234']);
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  startBuildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b']);

  const accepted = manager.placeBlock('ABC234', 'socket-a', { x: -59, y: 0, z: -47, blockType: 'grass' });
  assert.equal(accepted.ok, true);
  assert.equal(accepted.block.ownerId, 'socket-a');

  const rejected = manager.placeBlock('ABC234', 'socket-a', { x: -29, y: 0, z: -47, blockType: 'stone' });
  assert.equal(rejected.ok, false);
  assert.match(rejected.error, /próprio terreno/i);
});

test('valida as bordas exclusivas do terreno de 27 × 27 no servidor', () => {
  const manager = managerWithCodes(['ABC234']);
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  startBuildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b']);

  assert.equal(manager.placeBlock('ABC234', 'socket-a', {
    x: -60, y: 0, z: -48, blockType: 'grass',
  }).ok, true);
  assert.equal(manager.placeBlock('ABC234', 'socket-a', {
    x: -33, y: 0, z: -48, blockType: 'grass',
  }).ok, false);
  assert.equal(manager.placeBlock('ABC234', 'socket-a', {
    x: -60, y: 0, z: -21, blockType: 'grass',
  }).ok, false);
});

test('valida tipo, altura, coordenadas e ocupação dos blocos', () => {
  const manager = managerWithCodes(['ABC234']);
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  startBuildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b']);

  assert.equal(manager.placeBlock('ABC234', 'socket-a', { x: -59, y: 0, z: -47, blockType: 'lava' }).ok, false);
  assert.equal(manager.placeBlock('ABC234', 'socket-a', { x: -59, y: 32, z: -47, blockType: 'grass' }).ok, false);
  assert.equal(manager.placeBlock('ABC234', 'socket-a', { x: -59.5, y: 0, z: -47, blockType: 'grass' }).ok, false);
  assert.equal(manager.placeBlock('ABC234', 'socket-a', { x: -58, y: 31, z: -47, blockType: 'grass' }).ok, true);
  assert.equal(manager.placeBlock('ABC234', 'socket-a', { x: -59, y: 0, z: -47, blockType: 'grass' }).ok, true);
  const duplicate = manager.placeBlock('ABC234', 'socket-a', { x: -59, y: 0, z: -47, blockType: 'dirt' });
  assert.equal(duplicate.ok, false);
  assert.match(duplicate.error, /ocupado/i);
});

test('impede remover blocos de outro jogador e permite ao dono remover os seus', () => {
  const manager = managerWithCodes(['ABC234']);
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  startBuildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b']);
  manager.placeBlock('ABC234', 'socket-a', { x: -59, y: 0, z: -47, blockType: 'grass' });

  const denied = manager.removeBlock('ABC234', 'socket-b', { x: -59, y: 0, z: -47 });
  assert.equal(denied.ok, false);
  assert.match(denied.error, /próprio terreno/i);

  const allowed = manager.removeBlock('ABC234', 'socket-a', { x: -59, y: 0, z: -47 });
  assert.equal(allowed.ok, true);
  assert.equal(manager.getBuildState('ABC234', 'socket-a').state.blocks.length, 0);
});

test('ao sair, libera o terreno e remove as construções daquele jogador', () => {
  const manager = managerWithCodes(['ABC234']);
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  startBuildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b']);
  manager.placeBlock('ABC234', 'socket-a', { x: -59, y: 0, z: -47, blockType: 'grass' });

  const departure = manager.removePlayer('socket-a');
  assert.equal(departure.departedPlotId, 'P1');
  assert.equal(departure.removedBlocks.length, 1);
  assert.equal(manager.getPublicState('ABC234').hostId, 'socket-b');

  manager.testClock.advance(manager.buildDurationMs);
  manager.joinRoom('ABC234', 'socket-c', 'Caio');
  const plots = manager.getPublicPlots('ABC234');
  assert.equal(plots[0].ownerId, 'socket-c');
  assert.equal(manager.getBuildState('ABC234', 'socket-c').state.blocks.length, 0);
});

test('distribui os oito terrenos sem duplicar a propriedade', () => {
  const manager = managerWithCodes(['ABC234']);
  manager.createRoom('socket-1', 'Jogador1');
  for (let index = 2; index <= 8; index += 1) {
    const result = manager.joinRoom('ABC234', `socket-${index}`, `Jogador${index}`);
    assert.equal(result.ok, true);
  }

  const plotIds = manager.getPublicState('ABC234').players.map((player) => player.plotId);
  assert.deepEqual(plotIds, ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8']);
  assert.equal(new Set(plotIds).size, 8);
});

test('respeita o limite individual de blocos', () => {
  const manager = managerWithCodes(['ABC234'], { maxBlocksPerPlayer: 1 });
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  startBuildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b']);

  assert.equal(manager.placeBlock('ABC234', 'socket-a', { x: -59, y: 0, z: -47, blockType: 'grass' }).ok, true);
  const second = manager.placeBlock('ABC234', 'socket-a', { x: -58, y: 0, z: -47, blockType: 'grass' });
  assert.equal(second.ok, false);
  assert.match(second.error, /limite de 1 blocos/i);
});


test('a votação começa automaticamente ao criar a sala com três temas distintos', () => {
  const manager = managerWithCodes(['ABC234']);
  manager.createRoom('socket-a', 'Davi');

  const game = manager.getPublicState('ABC234').game;
  assert.equal(game.phase, 'theme-voting');
  assert.equal(game.options.length, 3);
  assert.equal(new Set(game.options.map((theme) => theme.id)).size, 3);
  assert.equal(game.votedCount, 0);
});

test('cada jogador pode votar uma vez e o placar é atualizado', () => {
  const manager = managerWithCodes(['ABC234']);
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  const [firstTheme, secondTheme] = manager.getPublicState('ABC234').game.options;

  const firstVote = manager.voteTheme('ABC234', 'socket-a', firstTheme.id);
  assert.equal(firstVote.ok, true);
  assert.equal(firstVote.game.votedCount, 1);
  assert.equal(firstVote.game.phase, 'theme-voting');
  assert.equal(firstVote.game.options.find((theme) => theme.id === firstTheme.id).votes, 1);

  const duplicate = manager.voteTheme('ABC234', 'socket-a', secondTheme.id);
  assert.equal(duplicate.ok, false);
  assert.match(duplicate.error, /já registrou/i);
});

test('votação é finalizada quando todos votam e define o tema mais votado', () => {
  const manager = managerWithCodes(['ABC234']);
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  const options = manager.getPublicState('ABC234').game.options;

  manager.voteTheme('ABC234', 'socket-a', options[0].id);
  const completed = manager.voteTheme('ABC234', 'socket-b', options[0].id);

  assert.equal(completed.ok, true);
  assert.equal(completed.game.phase, 'theme-selected');
  assert.equal(completed.game.selectedTheme.id, options[0].id);
  assert.equal(completed.game.selectedTheme.votes, 2);
  assert.equal(completed.game.votedCount, 2);
});

test('empate é resolvido aleatoriamente entre as opções empatadas', () => {
  const manager = managerWithCodes(['ABC234'], { random: () => 0 });
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  manager.joinRoom('ABC234', 'socket-c', 'Caio');
  const options = manager.getPublicState('ABC234').game.options;

  manager.voteTheme('ABC234', 'socket-a', options[0].id);
  manager.voteTheme('ABC234', 'socket-b', options[1].id);
  const completed = manager.voteTheme('ABC234', 'socket-c', options[2].id);

  assert.equal(completed.game.phase, 'theme-selected');
  assert.equal(completed.game.selectedTheme.tied, true);
  assert.equal(completed.game.selectedTheme.id, options[0].id);
});

test('tema escolhido permanece igual para todos os clientes da sala', () => {
  const manager = managerWithCodes(['ABC234']);
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  const options = manager.getPublicState('ABC234').game.options;

  manager.voteTheme('ABC234', 'socket-a', options[1].id);
  manager.voteTheme('ABC234', 'socket-b', options[1].id);

  const stateForRoom = manager.getPublicState('ABC234');
  assert.equal(stateForRoom.game.selectedTheme.id, options[1].id);
  assert.equal(stateForRoom.game.phase, 'theme-selected');
});

test('se um jogador sair durante a votação, o progresso dos restantes é recalculado', () => {
  const manager = managerWithCodes(['ABC234']);
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  manager.joinRoom('ABC234', 'socket-c', 'Caio');
  const options = manager.getPublicState('ABC234').game.options;

  manager.voteTheme('ABC234', 'socket-a', options[0].id);
  manager.removePlayer('socket-c');
  const afterDeparture = manager.getPublicGameState('ABC234');
  assert.equal(afterDeparture.phase, 'theme-voting');
  assert.equal(afterDeparture.votedCount, 1);
  assert.equal(afterDeparture.playerCount, 2);

  const completed = manager.voteTheme('ABC234', 'socket-b', options[1].id);
  assert.equal(completed.game.phase, 'theme-selected');
  assert.equal(completed.game.votedCount, 2);
  assert.equal(completed.game.playerCount, 2);
});

test('quem vota sozinho aguarda outro jogador sem encerrar a votação', () => {
  const manager = managerWithCodes(['ABC234']);
  manager.createRoom('socket-a', 'Davi');
  const options = manager.getPublicState('ABC234').game.options;

  const firstVote = manager.voteTheme('ABC234', 'socket-a', options[0].id);
  assert.equal(firstVote.ok, true);
  assert.equal(firstVote.game.phase, 'theme-voting');
  assert.equal(firstVote.game.votedCount, 1);
  assert.equal(firstVote.game.playerCount, 1);

  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  const afterJoin = manager.getPublicGameState('ABC234');
  assert.equal(afterJoin.phase, 'theme-voting');
  assert.equal(afterJoin.votedCount, 1);
  assert.equal(afterJoin.playerCount, 2);

  const completed = manager.voteTheme('ABC234', 'socket-b', options[1].id);
  assert.equal(completed.game.phase, 'theme-selected');
  assert.equal(completed.game.votedCount, 2);
  assert.equal(completed.game.playerCount, 2);
});

test('se um jogador sair e restar apenas um, o voto fica aguardando novo participante', () => {
  const manager = managerWithCodes(['ABC234']);
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  const options = manager.getPublicState('ABC234').game.options;
  manager.voteTheme('ABC234', 'socket-a', options[0].id);
  manager.removePlayer('socket-b');

  const game = manager.getPublicGameState('ABC234');
  assert.equal(game.phase, 'theme-voting');
  assert.equal(game.options.length, 3);
  assert.equal(game.votedCount, 1);
  assert.equal(game.playerCount, 1);
});

test('rejeita voto para tema que não foi apresentado', () => {
  const manager = managerWithCodes(['ABC234']);
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  const result = manager.voteTheme('ABC234', 'socket-a', 'tema-inventado');

  assert.equal(result.ok, false);
  assert.match(result.error, /tema inválido/i);
});


test('o anfitrião pode iniciar nova votação depois que a anterior termina', () => {
  const manager = managerWithCodes(['ABC234']);
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');

  const firstVote = manager.getPublicState('ABC234').game;
  manager.voteTheme('ABC234', 'socket-a', firstVote.options[0].id);
  manager.voteTheme('ABC234', 'socket-b', firstVote.options[0].id);
  manager.testClock.advance(manager.resultDurationMs + manager.countdownDurationMs + manager.buildDurationMs);

  const nextVote = manager.startThemeVote('ABC234', 'socket-a');
  assert.equal(nextVote.ok, true);
  assert.equal(nextVote.game.phase, 'theme-voting');
  assert.notEqual(nextVote.game.voteId, firstVote.voteId);
  assert.equal(nextVote.game.votedCount, 0);
});


test('a rodada passa pelo resultado, contagem regressiva, construção e encerramento', () => {
  const manager = managerWithCodes(['ABC234'], {
    resultDurationMs: 2_000,
    countdownDurationMs: 3_000,
    buildDurationMs: 300_000,
  });
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  const options = manager.getPublicGameState('ABC234').options;

  manager.voteTheme('ABC234', 'socket-a', options[0].id);
  const completedVote = manager.voteTheme('ABC234', 'socket-b', options[0].id);
  assert.equal(completedVote.game.phase, 'theme-selected');
  assert.equal(completedVote.game.resultEndsAt, manager.testClock.now() + 2_000);

  manager.testClock.advance(2_000);
  let game = manager.getPublicGameState('ABC234');
  assert.equal(game.phase, 'build-countdown');
  assert.equal(game.countdownEndsAt, manager.testClock.now() + 3_000);

  manager.testClock.advance(3_000);
  game = manager.getPublicGameState('ABC234');
  assert.equal(game.phase, 'building');
  assert.equal(game.buildStartedAt, manager.testClock.now());
  assert.equal(game.buildEndsAt - game.buildStartedAt, 300_000);

  manager.testClock.advance(300_000);
  game = manager.getPublicGameState('ABC234');
  assert.equal(game.phase, 'build-ended');
  assert.equal(game.buildEndsAt, manager.testClock.now());
});

test('bloqueia colocar e remover blocos antes do início da construção', () => {
  const manager = managerWithCodes(['ABC234']);
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');

  const beforeStart = manager.placeBlock('ABC234', 'socket-a', { x: -59, y: 0, z: -47, blockType: 'grass' });
  assert.equal(beforeStart.ok, false);
  assert.match(beforeStart.error, /ainda não começou/i);

  startBuildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b']);
  assert.equal(manager.placeBlock('ABC234', 'socket-a', { x: -59, y: 0, z: -47, blockType: 'grass' }).ok, true);
});

test('bloqueia novas construções e remoções quando os cinco minutos terminam', () => {
  const manager = managerWithCodes(['ABC234'], { buildDurationMs: 10_000 });
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  startBuildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b']);

  const cell = { x: -59, y: 0, z: -47 };
  assert.equal(manager.placeBlock('ABC234', 'socket-a', { ...cell, blockType: 'grass' }).ok, true);
  manager.testClock.advance(10_000);
  assert.equal(manager.getPublicGameState('ABC234').phase, 'build-ended');

  const deniedPlace = manager.placeBlock('ABC234', 'socket-a', { x: -58, y: 0, z: -47, blockType: 'grass' });
  const deniedRemove = manager.removeBlock('ABC234', 'socket-a', cell);
  assert.equal(deniedPlace.ok, false);
  assert.match(deniedPlace.error, /tempo de construção acabou/i);
  assert.equal(deniedRemove.ok, false);
  assert.match(deniedRemove.error, /tempo de construção acabou/i);
});

test('não permite entrar em uma sala depois que a votação foi concluída', () => {
  const manager = managerWithCodes(['ABC234']);
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  const options = manager.getPublicGameState('ABC234').options;
  manager.voteTheme('ABC234', 'socket-a', options[0].id);
  manager.voteTheme('ABC234', 'socket-b', options[0].id);

  const denied = manager.joinRoom('ABC234', 'socket-c', 'Caio');
  assert.equal(denied.ok, false);
  assert.match(denied.error, /rodada já começou/i);
});

test('notifica o servidor quando as fases mudam pelo cronômetro', () => {
  const changes = [];
  const manager = managerWithCodes(['ABC234'], {
    resultDurationMs: 1,
    countdownDurationMs: 1,
    buildDurationMs: 1,
    onGameStateChange: (code) => changes.push({ code, phase: manager.getPublicGameState(code)?.phase }),
  });
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  const options = manager.getPublicGameState('ABC234').options;
  manager.voteTheme('ABC234', 'socket-a', options[0].id);
  manager.voteTheme('ABC234', 'socket-b', options[0].id);
  manager.testClock.advance(3);

  assert.deepEqual(changes.map((item) => item.phase), ['build-countdown', 'building', 'build-ended']);
  assert.ok(changes.every((item) => item.code === 'ABC234'));
});


test('rejeita uma colocação recebida no servidor exatamente depois do prazo, mesmo se o timer atrasar', () => {
  const manager = managerWithCodes(['ABC234'], { buildDurationMs: 100 });
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  startBuildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b']);
  manager.testClock.advance(100);

  const lateBlock = manager.placeBlock('ABC234', 'socket-a', { x: -59, y: 0, z: -47, blockType: 'grass' });
  assert.equal(lateBlock.ok, false);
  assert.equal(manager.getPublicGameState('ABC234').phase, 'build-ended');
});

test('permite novos jogadores entrarem depois que a rodada termina', () => {
  const manager = managerWithCodes(['ABC234']);
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  startBuildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b']);
  manager.testClock.advance(manager.buildDurationMs);

  const result = manager.joinRoom('ABC234', 'socket-c', 'Caio');
  assert.equal(result.ok, true);
  assert.equal(manager.getPublicState('ABC234').playerCount, 3);
});

test('após o encerramento da construção, a apresentação começa automaticamente', () => {
  const manager = managerWithCodes(['ABC234'], { reviewIntroMs: 2_000, reviewDurationMs: 10_000 });
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  startBuildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b']);
  buildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b']);

  manager.testClock.advance(manager.buildDurationMs);
  assert.equal(manager.getPublicGameState('ABC234').phase, 'build-ended');
  manager.testClock.advance(2_000);

  const game = manager.getPublicGameState('ABC234');
  assert.equal(game.phase, 'reviewing');
  assert.equal(game.review.index, 1);
  assert.equal(game.review.total, 2);
  assert.equal(game.review.requiredVotes, 1);
  assert.equal('ownerName' in game.review, false);
});

test('não permite votar na própria construção e avança após o voto dos outros', () => {
  const manager = managerWithCodes(['ABC234'], { reviewIntroMs: 1, reviewDurationMs: 10_000 });
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  startBuildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b']);
  buildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b']);
  manager.testClock.advance(manager.buildDurationMs + 1);

  let game = manager.getPublicGameState('ABC234');
  const target = game.review.plotId;
  const targetOwner = manager.getPublicState('ABC234').players.find((player) => player.plotId === target);
  const ownerVote = manager.voteOnBuild('ABC234', targetOwner.id, 18);
  assert.equal(ownerVote.ok, false);
  assert.match(ownerVote.error, /própria construção/i);

  const otherPlayer = manager.getPublicState('ABC234').players.find((player) => player.plotId !== target);
  const accepted = manager.voteOnBuild('ABC234', otherPlayer.id, 14);
  assert.equal(accepted.ok, true);
  game = manager.getPublicGameState('ABC234');
  assert.equal(game.phase, 'reviewing');
  assert.equal(game.review.index, 2);
});

test('rejeita notas inválidas e votos duplicados na mesma construção', () => {
  const manager = managerWithCodes(['ABC234'], { reviewIntroMs: 1, reviewDurationMs: 10_000 });
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  manager.joinRoom('ABC234', 'socket-c', 'Caio');
  startBuildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b', 'socket-c']);
  buildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b', 'socket-c']);
  manager.testClock.advance(manager.buildDurationMs + 1);

  const review = manager.getPublicGameState('ABC234').review;
  const owner = manager.getPublicState('ABC234').players.find((player) => player.plotId === review.plotId);
  const voter = manager.getPublicState('ABC234').players.find((player) => player.id !== owner.id);
  assert.equal(manager.voteOnBuild('ABC234', voter.id, 0).ok, false);
  assert.equal(manager.voteOnBuild('ABC234', voter.id, 6).ok, false);
  assert.equal(manager.voteOnBuild('ABC234', voter.id, 18).ok, true);
  const duplicate = manager.voteOnBuild('ABC234', voter.id, 14);
  assert.equal(duplicate.ok, false);
  assert.match(duplicate.error, /já avaliou/i);
});

test('calcula a classificação final e revela os nomes somente nos resultados', () => {
  const manager = managerWithCodes(['ABC234'], { reviewIntroMs: 1, reviewDurationMs: 10_000, random: () => 0.99 });
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  manager.joinRoom('ABC234', 'socket-c', 'Caio');
  startBuildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b', 'socket-c']);
  buildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b', 'socket-c']);
  manager.testClock.advance(manager.buildDurationMs + 1);

  while (manager.getPublicGameState('ABC234').phase === 'reviewing') {
    const game = manager.getPublicGameState('ABC234');
    const candidate = manager.getPublicState('ABC234').players.find((player) => player.plotId === game.review.plotId);
    for (const voter of manager.getPublicState('ABC234').players.filter((player) => player.id !== candidate.id)) {
      const score = candidate.id === 'socket-a' ? 18 : candidate.id === 'socket-b' ? 10 : 1;
      const result = manager.voteOnBuild('ABC234', voter.id, score);
      assert.equal(result.ok, true);
    }
  }

  const finalGame = manager.getPublicGameState('ABC234');
  assert.equal(finalGame.phase, 'results');
  assert.equal(finalGame.results.length, 3);
  assert.equal(finalGame.results[0].playerName, 'Davi');
  assert.equal(finalGame.results[0].averageScore, 18);
  assert.equal(finalGame.results[1].playerName, 'Ana');
  assert.equal(finalGame.results[2].playerName, 'Caio');
  assert.equal(finalGame.review, null);
});

test('o tempo da avaliação avança automaticamente para a próxima construção', () => {
  const manager = managerWithCodes(['ABC234'], { reviewIntroMs: 1, reviewDurationMs: 2_000 });
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  startBuildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b']);
  buildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b']);
  manager.testClock.advance(manager.buildDurationMs + 1);

  const first = manager.getPublicGameState('ABC234').review;
  manager.testClock.advance(2_000);
  const second = manager.getPublicGameState('ABC234').review;
  assert.equal(second.index, 2);
  assert.notEqual(second.plotId, first.plotId);
});

test('nova rodada limpa as construções anteriores e reinicia a votação', () => {
  const manager = managerWithCodes(['ABC234'], { reviewIntroMs: 1, reviewDurationMs: 10_000 });
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  startBuildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b']);
  manager.placeBlock('ABC234', 'socket-a', { x: -59, y: 0, z: -47, blockType: 'grass' });
  manager.testClock.advance(manager.buildDurationMs + 1);

  while (manager.getPublicGameState('ABC234').phase === 'reviewing') {
    const game = manager.getPublicGameState('ABC234');
    const candidate = manager.getPublicState('ABC234').players.find((player) => player.plotId === game.review.plotId);
    const voter = manager.getPublicState('ABC234').players.find((player) => player.id !== candidate.id);
    manager.voteOnBuild('ABC234', voter.id, 14);
  }

  assert.equal(manager.getPublicGameState('ABC234').phase, 'results');
  const next = manager.startThemeVote('ABC234', 'socket-a');
  assert.equal(next.ok, true);
  assert.equal(next.game.phase, 'theme-voting');
  assert.equal(next.removedBlocks.length, 1);
  assert.equal(manager.getBuildState('ABC234', 'socket-a').state.blocks.length, 0);
});

test('jogador que entrou depois da construção não pode avaliar a rodada anterior', () => {
  const manager = managerWithCodes(['ABC234'], { reviewIntroMs: 1, reviewDurationMs: 10_000 });
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  startBuildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b']);
  buildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b']);
  manager.testClock.advance(manager.buildDurationMs);
  manager.joinRoom('ABC234', 'socket-c', 'Caio');
  manager.testClock.advance(1);

  const game = manager.getPublicGameState('ABC234');
  assert.equal(game.phase, 'reviewing');
  assert.equal(game.review.participantPlotIds.length, 2);
  assert.equal(game.review.participantPlotIds.includes('P3'), false);
  const result = manager.voteOnBuild('ABC234', 'socket-c', 5);
  assert.equal(result.ok, false);
  assert.match(result.error, /não participou/i);
});

test('ao sair um participante anterior ao candidato atual, a apresentação não pula o próximo terreno', () => {
  const manager = managerWithCodes(['ABC234'], { reviewIntroMs: 1, reviewDurationMs: 10_000, random: () => 0.99 });
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  manager.joinRoom('ABC234', 'socket-c', 'Caio');
  manager.joinRoom('ABC234', 'socket-d', 'Bia');
  startBuildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b', 'socket-c', 'socket-d']);
  buildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b', 'socket-c', 'socket-d']);
  manager.testClock.advance(manager.buildDurationMs + 1);

  let game = manager.getPublicGameState('ABC234');
  const firstCandidate = manager.getPublicState('ABC234').players.find((player) => player.plotId === game.review.plotId);
  const firstVoters = manager.getPublicState('ABC234').players.filter((player) => player.id !== firstCandidate.id);
  firstVoters.forEach((player) => manager.voteOnBuild('ABC234', player.id, 14));

  game = manager.getPublicGameState('ABC234');
  assert.equal(game.review.index, 2);
  const secondCandidate = manager.getPublicState('ABC234').players.find((player) => player.plotId === game.review.plotId);
  manager.removePlayer(firstCandidate.id);

  const after = manager.getPublicGameState('ABC234');
  assert.equal(after.phase, 'reviewing');
  assert.equal(after.review.index, 1);
  assert.equal(after.review.plotId, secondCandidate.plotId);
});


test('Fase B1 publica exatamente os sete níveis clássicos e seus pesos', () => {
  assert.deepEqual(VOTE_LEVELS.map(({ label, value }) => [label, value]), [
    ['Super Poop', 1],
    ['Poop', 2],
    ['Meh', 4],
    ['OK', 7],
    ['Good', 10],
    ['Epic', 14],
    ['Legendary', 18],
  ]);

  const manager = managerWithCodes(['ABC234']);
  manager.createRoom('socket-a', 'Davi');
  assert.deepEqual(manager.getPublicGameState('ABC234').voteLevels, VOTE_LEVELS);
});

test('aceita cada um dos sete níveis de votação durante a apresentação', () => {
  for (const level of VOTE_LEVELS) {
    const manager = managerWithCodes(['ABC234'], { reviewIntroMs: 1, reviewDurationMs: 10_000 });
    manager.createRoom('socket-a', 'Davi');
    manager.joinRoom('ABC234', 'socket-b', 'Ana');
    startBuildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b']);
    buildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b']);
    manager.testClock.advance(manager.buildDurationMs + 1);

    const review = manager.getPublicGameState('ABC234').review;
    const players = manager.getPublicState('ABC234').players;
    const candidate = players.find((player) => player.plotId === review.plotId);
    const voter = players.find((player) => player.id !== candidate.id);
    const result = manager.voteOnBuild('ABC234', voter.id, level.value);

    assert.equal(result.ok, true, `${level.label} deveria ser aceito`);
  }
});

test('rejeita notas fora da escala clássica de sete níveis', () => {
  const manager = managerWithCodes(['ABC234'], { reviewIntroMs: 1, reviewDurationMs: 10_000 });
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  startBuildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b']);
  buildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b']);
  manager.testClock.advance(manager.buildDurationMs + 1);

  const review = manager.getPublicGameState('ABC234').review;
  const players = manager.getPublicState('ABC234').players;
  const candidate = players.find((player) => player.plotId === review.plotId);
  const voter = players.find((player) => player.id !== candidate.id);

  for (const invalidScore of [0, 3, 5, 6, 8, 9, 11, 12, 13, 15, 16, 17, 19, 100]) {
    assert.equal(manager.voteOnBuild('ABC234', voter.id, invalidScore).ok, false, `nota ${invalidScore} não deveria ser aceita`);
  }
  assert.equal(manager.voteOnBuild('ABC234', voter.id, 18).ok, true);
});

test('oculta a identidade dos autores durante a revisão para cada cliente', () => {
  const manager = managerWithCodes(['ABC234'], { reviewIntroMs: 1, reviewDurationMs: 10_000 });
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  startBuildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b']);
  buildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b']);
  manager.testClock.advance(manager.buildDurationMs + 1);

  const stateA = manager.getPublicState('ABC234', 'socket-a');
  const stateB = manager.getPublicState('ABC234', 'socket-b');
  assert.ok(stateA.players.every((player) => !Object.hasOwn(player, 'plotId') && !Object.hasOwn(player, 'plotLabel')));
  assert.ok(stateB.players.every((player) => !Object.hasOwn(player, 'plotId') && !Object.hasOwn(player, 'plotLabel')));
  assert.equal(stateA.game.review.isOwnBuild, stateA.game.review.plotId === 'P1');
  assert.equal(stateB.game.review.isOwnBuild, stateB.game.review.plotId === 'P2');

  const buildStateA = manager.getBuildState('ABC234', 'socket-a').state;
  assert.ok(buildStateA.plots.every((plot) => plot.ownerName === null));
  assert.ok(buildStateA.blocks.every((block) => block.ownerId === null && block.ownerName === ''));
});

test('pula terrenos vazios, mas permite que seus donos avaliem as demais construções', () => {
  const manager = managerWithCodes(['ABC234'], { reviewIntroMs: 1, reviewDurationMs: 10_000, random: () => 0.5 });
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  manager.joinRoom('ABC234', 'socket-c', 'Caio');
  startBuildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b', 'socket-c']);
  buildForPlayers(manager, 'ABC234', ['socket-a', 'socket-c']);
  manager.testClock.advance(manager.buildDurationMs + 1);

  assert.equal(manager.getPublicGameState('ABC234').phase, 'reviewing');
  assert.equal(manager.getPublicGameState('ABC234').review.total, 2);
  const reviewedOwners = [];

  while (manager.getPublicGameState('ABC234').phase === 'reviewing') {
    const review = manager.getPublicGameState('ABC234').review;
    const players = manager.getPublicState('ABC234').players;
    const candidate = players.find((player) => player.plotId === review.plotId);
    assert.notEqual(candidate.id, 'socket-b', 'o jogador sem construção não deve aparecer como candidato');
    reviewedOwners.push(candidate.id);

    const emptyPlotVoter = manager.voteOnBuild('ABC234', 'socket-b', 7);
    assert.equal(emptyPlotVoter.ok, true, 'jogador sem construção pode avaliar os outros');
    const otherBuilder = candidate.id === 'socket-a' ? 'socket-c' : 'socket-a';
    assert.equal(manager.voteOnBuild('ABC234', otherBuilder, 10).ok, true);
  }

  assert.deepEqual(new Set(reviewedOwners), new Set(['socket-a', 'socket-c']));
  const results = manager.getPublicGameState('ABC234').results;
  assert.equal(results.find((item) => item.playerId === 'socket-b').submittedBuild, false);
});

test('vai direto aos resultados quando ninguém apresenta uma construção', () => {
  const manager = managerWithCodes(['ABC234'], { reviewIntroMs: 1 });
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  startBuildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b']);
  manager.testClock.advance(manager.buildDurationMs + 1);

  assert.equal(manager.getPublicGameState('ABC234').phase, 'results');
  assert.ok(manager.getPublicGameState('ABC234').results.every((result) => result.submittedBuild === false));
});

test('desfaz colocação e restaura remoção mantendo o histórico por jogador', () => {
  const manager = managerWithCodes(['ABC234']);
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  startBuildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b']);
  const cell = { x: -58, y: 0, z: -46, blockType: 'red-wool' };

  const placed = manager.placeBlock('ABC234', 'socket-a', cell);
  assert.equal(placed.ok, true);
  assert.equal(placed.undoCount, 1);
  assert.equal(manager.undoBuildAction('ABC234', 'socket-a').action, 'remove');
  assert.equal(manager.getBuildState('ABC234', 'socket-a').state.blocks.length, 0);

  assert.equal(manager.placeBlock('ABC234', 'socket-a', cell).ok, true);
  assert.equal(manager.removeBlock('ABC234', 'socket-a', cell).undoCount, 2);
  const restored = manager.undoBuildAction('ABC234', 'socket-a');
  assert.equal(restored.ok, true);
  assert.equal(restored.action, 'place');
  assert.equal(restored.block.blockType, 'red-wool');
  assert.equal(manager.getBuildState('ABC234', 'socket-a').state.blocks.length, 1);
  assert.equal(manager.undoBuildAction('ABC234', 'socket-a').action, 'remove');
  assert.equal(manager.getBuildState('ABC234', 'socket-a').state.blocks.length, 0);
});

test('desfazer respeita propriedade e fase da partida', () => {
  const manager = managerWithCodes(['ABC234']);
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  startBuildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b']);
  manager.placeBlock('ABC234', 'socket-a', { x: -58, y: 0, z: -46, blockType: 'grass' });

  assert.equal(manager.undoBuildAction('ABC234', 'socket-b').ok, false);
  manager.testClock.advance(manager.buildDurationMs);
  assert.equal(manager.undoBuildAction('ABC234', 'socket-a').ok, false);
});

test('limita o histórico de desfazer a 30 ações por jogador', () => {
  const manager = managerWithCodes(['ABC234']);
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  startBuildForPlayers(manager, 'ABC234', ['socket-a', 'socket-b']);

  for (let index = 0; index < MAX_UNDO_HISTORY + 5; index += 1) {
    const result = manager.placeBlock('ABC234', 'socket-a', {
      x: -59 + (index % 20), y: 0, z: -47 + Math.floor(index / 20), blockType: 'stone',
    });
    assert.equal(result.ok, true);
  }

  assert.equal(manager.getBuildState('ABC234', 'socket-a').state.undoCount, MAX_UNDO_HISTORY);
});

test('catálogo de blocos tem categorias completas e identificadores exclusivos', () => {
  const ids = BLOCK_CATALOG.map((block) => block.id);
  const categories = new Set(BLOCK_CATALOG.map((block) => block.category));
  assert.equal(ids.length, 39);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual([...categories], ['Naturais', 'Madeira', 'Pedra', 'Construção', 'Decoração', 'Cores']);
  assert.ok(BLOCK_CATALOG.every((block) => block.name && block.id));
});
