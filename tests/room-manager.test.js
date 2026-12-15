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
    { id: 'socket-a', name: 'Davi', isHost: true, plotId: 'P1', plotLabel: 'Terreno 1' },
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

  const accepted = manager.placeBlock('ABC234', 'socket-a', { x: -15, y: 0, z: -13, blockType: 'grass' });
  assert.equal(accepted.ok, true);
  assert.equal(accepted.block.ownerId, 'socket-a');

  const rejected = manager.placeBlock('ABC234', 'socket-a', { x: -7, y: 0, z: -13, blockType: 'stone' });
  assert.equal(rejected.ok, false);
  assert.match(rejected.error, /próprio terreno/i);
});

test('valida tipo, altura, coordenadas e ocupação dos blocos', () => {
  const manager = managerWithCodes(['ABC234']);
  manager.createRoom('socket-a', 'Davi');

  assert.equal(manager.placeBlock('ABC234', 'socket-a', { x: -15, y: 0, z: -13, blockType: 'lava' }).ok, false);
  assert.equal(manager.placeBlock('ABC234', 'socket-a', { x: -15, y: 12, z: -13, blockType: 'grass' }).ok, false);
  assert.equal(manager.placeBlock('ABC234', 'socket-a', { x: -15.5, y: 0, z: -13, blockType: 'grass' }).ok, false);
  assert.equal(manager.placeBlock('ABC234', 'socket-a', { x: -15, y: 0, z: -13, blockType: 'grass' }).ok, true);
  const duplicate = manager.placeBlock('ABC234', 'socket-a', { x: -15, y: 0, z: -13, blockType: 'dirt' });
  assert.equal(duplicate.ok, false);
  assert.match(duplicate.error, /ocupado/i);
});

test('impede remover blocos de outro jogador e permite ao dono remover os seus', () => {
  const manager = managerWithCodes(['ABC234']);
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  manager.placeBlock('ABC234', 'socket-a', { x: -15, y: 0, z: -13, blockType: 'grass' });

  const denied = manager.removeBlock('ABC234', 'socket-b', { x: -15, y: 0, z: -13 });
  assert.equal(denied.ok, false);
  assert.match(denied.error, /próprio terreno/i);

  const allowed = manager.removeBlock('ABC234', 'socket-a', { x: -15, y: 0, z: -13 });
  assert.equal(allowed.ok, true);
  assert.equal(manager.getBuildState('ABC234', 'socket-a').state.blocks.length, 0);
});

test('ao sair, libera o terreno e remove as construções daquele jogador', () => {
  const manager = managerWithCodes(['ABC234']);
  manager.createRoom('socket-a', 'Davi');
  manager.joinRoom('ABC234', 'socket-b', 'Ana');
  manager.placeBlock('ABC234', 'socket-a', { x: -15, y: 0, z: -13, blockType: 'grass' });

  const departure = manager.removePlayer('socket-a');
  assert.equal(departure.departedPlotId, 'P1');
  assert.equal(departure.removedBlocks.length, 1);
  assert.equal(manager.getPublicState('ABC234').hostId, 'socket-b');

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

  assert.equal(manager.placeBlock('ABC234', 'socket-a', { x: -15, y: 0, z: -13, blockType: 'grass' }).ok, true);
  const second = manager.placeBlock('ABC234', 'socket-a', { x: -14, y: 0, z: -13, blockType: 'grass' });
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

  const nextVote = manager.startThemeVote('ABC234', 'socket-a');
  assert.equal(nextVote.ok, true);
  assert.equal(nextVote.game.phase, 'theme-voting');
  assert.notEqual(nextVote.game.voteId, firstVote.voteId);
  assert.equal(nextVote.game.votedCount, 0);
});
