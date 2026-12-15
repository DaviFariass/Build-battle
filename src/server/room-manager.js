'use strict';

const MAX_PLAYERS_PER_ROOM = 8;
const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_LENGTH = 6;
const MIN_NAME_LENGTH = 2;
const MAX_NAME_LENGTH = 16;
const PLOT_SIZE = 8;
const MAX_BLOCKS_PER_PLAYER = 500;
const MAX_BUILD_HEIGHT = 12;
const ALLOWED_BLOCK_TYPES = new Set([
  'grass', 'dirt', 'stone', 'wood', 'planks', 'brick', 'sand', 'glass',
]);

const THEMES_PER_VOTE = 3;
const THEME_CATALOG = Object.freeze([
  { id: 'treehouse', name: 'Casa na árvore', emoji: '🌳', description: 'Uma casa criativa entre os galhos.' },
  { id: 'castle', name: 'Castelo', emoji: '🏰', description: 'Torres, muralhas e uma grande entrada.' },
  { id: 'robot', name: 'Robô', emoji: '🤖', description: 'Um robô com personalidade e detalhes.' },
  { id: 'spaceship', name: 'Nave espacial', emoji: '🚀', description: 'Uma nave pronta para explorar o espaço.' },
  { id: 'dragon', name: 'Dragão', emoji: '🐉', description: 'Uma criatura fantástica feita de blocos.' },
  { id: 'icecream', name: 'Sorveteria', emoji: '🍦', description: 'Uma loja colorida de sorvetes.' },
  { id: 'aquarium', name: 'Aquário', emoji: '🐠', description: 'Um lugar cheio de vida marinha.' },
  { id: 'lighthouse', name: 'Farol', emoji: '🗼', description: 'Uma torre para orientar embarcações.' },
  { id: 'pirateship', name: 'Navio pirata', emoji: '🏴‍☠️', description: 'Um navio com velas e tesouros.' },
  { id: 'rocket', name: 'Foguete', emoji: '🛰️', description: 'Um foguete pronto para decolar.' },
  { id: 'bakery', name: 'Padaria', emoji: '🥐', description: 'Uma padaria aconchegante e convidativa.' },
  { id: 'volcano', name: 'Vulcão', emoji: '🌋', description: 'Uma montanha com lava e fumaça.' },
  { id: 'park', name: 'Parque', emoji: '🎡', description: 'Um parque divertido com atrações.' },
  { id: 'haunted-house', name: 'Casa mal-assombrada', emoji: '👻', description: 'Uma construção assustadora e misteriosa.' },
  { id: 'farm', name: 'Fazenda', emoji: '🚜', description: 'Uma fazenda com celeiro e animais.' },
  { id: 'museum', name: 'Museu', emoji: '🏛️', description: 'Um museu com arquitetura marcante.' },
  { id: 'bridge', name: 'Ponte', emoji: '🌉', description: 'Uma ponte que conecta dois lugares.' },
  { id: 'campsite', name: 'Acampamento', emoji: '🏕️', description: 'Um acampamento em meio à natureza.' },
  { id: 'restaurant', name: 'Restaurante', emoji: '🍽️', description: 'Um restaurante com fachada criativa.' },
  { id: 'giant-flower', name: 'Flor gigante', emoji: '🌻', description: 'Uma flor enorme com cores vibrantes.' },
]);

// Oito terrenos fixos em torno da praça central. maxX/maxZ são limites exclusivos.
const PLOT_DEFINITIONS = Object.freeze([
  { id: 'P1', label: 'Terreno 1', index: 0, row: 'north', minX: -19, maxX: -11, minZ: -13, maxZ: -5 },
  { id: 'P2', label: 'Terreno 2', index: 1, row: 'north', minX: -9, maxX: -1, minZ: -13, maxZ: -5 },
  { id: 'P3', label: 'Terreno 3', index: 2, row: 'north', minX: 2, maxX: 10, minZ: -13, maxZ: -5 },
  { id: 'P4', label: 'Terreno 4', index: 3, row: 'north', minX: 12, maxX: 20, minZ: -13, maxZ: -5 },
  { id: 'P5', label: 'Terreno 5', index: 4, row: 'south', minX: -19, maxX: -11, minZ: 5, maxZ: 13 },
  { id: 'P6', label: 'Terreno 6', index: 5, row: 'south', minX: -9, maxX: -1, minZ: 5, maxZ: 13 },
  { id: 'P7', label: 'Terreno 7', index: 6, row: 'south', minX: 2, maxX: 10, minZ: 5, maxZ: 13 },
  { id: 'P8', label: 'Terreno 8', index: 7, row: 'south', minX: 12, maxX: 20, minZ: 5, maxZ: 13 },
]);

class RoomManager {
  constructor(options = {}) {
    this.rooms = new Map();
    this.maxPlayers = options.maxPlayers ?? MAX_PLAYERS_PER_ROOM;
    this.maxBlocksPerPlayer = options.maxBlocksPerPlayer ?? MAX_BLOCKS_PER_PLAYER;
    this.codeGenerator = options.codeGenerator ?? (() => createRoomCode());
    this.random = options.random ?? Math.random;
    this.now = options.now ?? Date.now;
    this.setTimeoutFn = options.setTimeoutFn ?? setTimeout;
    this.clearTimeoutFn = options.clearTimeoutFn ?? clearTimeout;
    this.onGameStateChange = options.onGameStateChange ?? (() => {});
    this.resultDurationMs = options.resultDurationMs ?? 3_000;
    this.countdownDurationMs = options.countdownDurationMs ?? 5_000;
    this.buildDurationMs = options.buildDurationMs ?? 5 * 60_000;
  }

  createRoom(socketId, rawName) {
    const name = normalizePlayerName(rawName);
    if (!name) return { ok: false, error: `O nome deve ter entre ${MIN_NAME_LENGTH} e ${MAX_NAME_LENGTH} caracteres.` };

    const code = this.createUniqueCode();
    const now = this.now();
    const room = {
      code,
      hostId: socketId,
      createdAt: now,
      players: new Map(),
      blocks: new Map(),
      game: {
        // A votação aparece assim que a sala é criada. O primeiro jogador pode
        // votar imediatamente, mas o resultado só é definido com pelo menos 2 jogadores.
        phase: 'theme-voting',
        voteRound: 1,
        voteId: `${code}-1`,
        options: this.pickThemeOptions(),
        votes: new Map(),
        selectedTheme: null,
        resultEndsAt: null,
        countdownEndsAt: null,
        buildStartedAt: null,
        buildEndsAt: null,
        resultTimer: null,
        countdownTimer: null,
        buildTimer: null,
      },
    };

    room.players.set(socketId, {
      id: socketId,
      name,
      joinedAt: now,
      plotId: PLOT_DEFINITIONS[0].id,
    });
    this.rooms.set(code, room);
    return { ok: true, room };
  }

  joinRoom(rawCode, socketId, rawName) {
    const code = normalizeRoomCode(rawCode);
    const name = normalizePlayerName(rawName);

    if (!code || code.length !== ROOM_CODE_LENGTH) {
      return { ok: false, error: 'Digite um código de sala válido com 6 caracteres.' };
    }
    if (!name) {
      return { ok: false, error: `O nome deve ter entre ${MIN_NAME_LENGTH} e ${MAX_NAME_LENGTH} caracteres.` };
    }

    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Sala não encontrada. Confira o código e tente novamente.' };
    if (!['theme-voting', 'build-ended'].includes(room.game.phase)) {
      return { ok: false, error: 'A rodada já começou. Aguarde o encerramento para entrar na próxima.' };
    }
    if (room.players.size >= this.maxPlayers) return { ok: false, error: 'Essa sala já está cheia.' };

    const nameAlreadyUsed = [...room.players.values()].some(
      (player) => player.name.toLocaleLowerCase('pt-BR') === name.toLocaleLowerCase('pt-BR'),
    );
    if (nameAlreadyUsed) return { ok: false, error: 'Esse nome já está sendo usado na sala.' };

    const plot = this.findFirstAvailablePlot(room);
    if (!plot) return { ok: false, error: 'Não há terrenos disponíveis nesta sala.' };

    room.players.set(socketId, {
      id: socketId,
      name,
      joinedAt: this.now(),
      plotId: plot.id,
    });
    return { ok: true, room };
  }

  removePlayer(socketId) {
    for (const [code, room] of this.rooms.entries()) {
      const player = room.players.get(socketId);
      if (!player) continue;

      room.players.delete(socketId);
      room.game.votes.delete(socketId);
      const removedBlocks = [];
      for (const [key, block] of room.blocks.entries()) {
        if (block.ownerId === socketId) {
          room.blocks.delete(key);
          removedBlocks.push({ x: block.x, y: block.y, z: block.z, ownerId: socketId });
        }
      }

      let hostChanged = false;
      if (room.players.size === 0) {
        this.clearGameTimers(room);
        this.rooms.delete(code);
        return { code, deleted: true, hostChanged: false, removedBlocks, departedPlotId: player.plotId };
      }

      if (room.hostId === socketId) {
        const nextHost = [...room.players.values()].sort((a, b) => a.joinedAt - b.joinedAt)[0];
        room.hostId = nextHost.id;
        hostChanged = true;
      }

      this.finalizeThemeVoteIfComplete(room);
      return { code, deleted: false, hostChanged, removedBlocks, departedPlotId: player.plotId };
    }

    return null;
  }

  getPublicState(rawCode) {
    const code = normalizeRoomCode(rawCode);
    const room = this.rooms.get(code);
    if (!room) return null;

    const players = [...room.players.values()]
      .sort((a, b) => a.joinedAt - b.joinedAt)
      .map((player) => ({
        id: player.id,
        name: player.name,
        isHost: player.id === room.hostId,
        plotId: player.plotId,
        plotLabel: this.getPlotDefinition(player.plotId)?.label ?? 'Terreno',
      }));

    return {
      code: room.code,
      hostId: room.hostId,
      players,
      playerCount: players.length,
      maxPlayers: this.maxPlayers,
      game: this.getPublicGameState(room.code),
    };
  }

  getPublicGameState(rawCode) {
    const room = this.rooms.get(normalizeRoomCode(rawCode));
    if (!room) return null;

    const voteCounts = new Map();
    for (const themeId of room.game.votes.values()) {
      voteCounts.set(themeId, (voteCounts.get(themeId) ?? 0) + 1);
    }

    return {
      phase: room.game.phase,
      voteRound: room.game.voteRound,
      voteId: room.game.voteId,
      options: room.game.options.map((theme) => ({
        ...theme,
        votes: voteCounts.get(theme.id) ?? 0,
      })),
      votedCount: room.game.votes.size,
      playerCount: room.players.size,
      selectedTheme: room.game.selectedTheme ? { ...room.game.selectedTheme } : null,
      resultEndsAt: room.game.resultEndsAt,
      countdownEndsAt: room.game.countdownEndsAt,
      buildStartedAt: room.game.buildStartedAt,
      buildEndsAt: room.game.buildEndsAt,
      buildDurationMs: this.buildDurationMs,
      serverNow: this.now(),
    };
  }

  startThemeVote(rawCode, socketId) {
    const room = this.rooms.get(normalizeRoomCode(rawCode));
    if (!room) return { ok: false, error: 'Sala não encontrada.' };
    const player = room.players.get(socketId);
    if (!player) return { ok: false, error: 'Você não pertence mais a esta sala.' };
    if (room.hostId !== socketId) return { ok: false, error: 'Somente o anfitrião pode iniciar a votação.' };
    if (room.players.size < 2) return { ok: false, error: 'São necessários pelo menos 2 jogadores para votar em um tema.' };
    if (room.game.phase !== 'build-ended') return { ok: false, error: 'Uma nova rodada só pode começar depois do encerramento da construção.' };

    this.clearGameTimers(room);
    room.game.voteRound += 1;
    room.game.voteId = `${room.code}-${room.game.voteRound}`;
    room.game.options = this.pickThemeOptions();
    room.game.votes = new Map();
    room.game.selectedTheme = null;
    room.game.resultEndsAt = null;
    room.game.countdownEndsAt = null;
    room.game.buildStartedAt = null;
    room.game.buildEndsAt = null;
    room.game.phase = 'theme-voting';

    return { ok: true, game: this.getPublicGameState(room.code) };
  }

  voteTheme(rawCode, socketId, rawThemeId) {
    const room = this.rooms.get(normalizeRoomCode(rawCode));
    if (!room) return { ok: false, error: 'Sala não encontrada.' };
    if (!room.players.has(socketId)) return { ok: false, error: 'Você não pertence mais a esta sala.' };
    if (room.game.phase !== 'theme-voting') return { ok: false, error: 'Não há uma votação de temas aberta.' };
    if (room.game.votes.has(socketId)) return { ok: false, error: 'Você já registrou seu voto nesta votação.' };

    const theme = room.game.options.find((option) => option.id === rawThemeId);
    if (!theme) return { ok: false, error: 'Tema inválido. Escolha uma das três opções apresentadas.' };

    room.game.votes.set(socketId, theme.id);
    this.finalizeThemeVoteIfComplete(room);
    return { ok: true, game: this.getPublicGameState(room.code) };
  }

  pickThemeOptions() {
    const shuffled = [...THEME_CATALOG];
    for (let index = shuffled.length - 1; index > 0; index -= 1) {
      const randomIndex = Math.min(index, Math.max(0, Math.floor(this.random() * (index + 1))));
      [shuffled[index], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[index]];
    }
    return shuffled.slice(0, THEMES_PER_VOTE).map((theme) => ({ ...theme }));
  }

  finalizeThemeVoteIfComplete(room) {
    // Não finalize em uma sala solo: quem votou primeiro aguarda outro jogador.
    if (room.game.phase !== 'theme-voting' || room.players.size < 2) return false;
    if (room.game.votes.size < room.players.size) return false;

    const counts = new Map(room.game.options.map((theme) => [theme.id, 0]));
    for (const themeId of room.game.votes.values()) counts.set(themeId, (counts.get(themeId) ?? 0) + 1);

    const highestVotes = Math.max(...counts.values());
    const tiedThemes = room.game.options.filter((theme) => counts.get(theme.id) === highestVotes);
    const tieIndex = Math.min(tiedThemes.length - 1, Math.max(0, Math.floor(this.random() * tiedThemes.length)));
    const winner = tiedThemes[tieIndex];

    room.game.phase = 'theme-selected';
    room.game.selectedTheme = {
      ...winner,
      votes: highestVotes,
      tied: tiedThemes.length > 1,
    };
    room.game.resultEndsAt = this.now() + this.resultDurationMs;
    room.game.countdownEndsAt = null;
    room.game.buildStartedAt = null;
    room.game.buildEndsAt = null;

    // Mantém o resultado visível por alguns segundos antes da contagem regressiva.
    room.game.resultTimer = this.setTimeoutFn(() => {
      room.game.resultTimer = null;
      if (this.rooms.get(room.code) !== room || room.game.phase !== 'theme-selected') return;
      this.beginBuildCountdown(room);
      this.notifyGameStateChange(room.code);
    }, this.resultDurationMs);

    return true;
  }

  beginBuildCountdown(room) {
    room.game.phase = 'build-countdown';
    room.game.resultEndsAt = null;
    room.game.countdownEndsAt = this.now() + this.countdownDurationMs;
    room.game.countdownTimer = this.setTimeoutFn(() => {
      room.game.countdownTimer = null;
      if (this.rooms.get(room.code) !== room || room.game.phase !== 'build-countdown') return;
      this.beginBuildPhase(room);
      this.notifyGameStateChange(room.code);
    }, this.countdownDurationMs);
  }

  beginBuildPhase(room) {
    room.game.phase = 'building';
    room.game.countdownEndsAt = null;
    room.game.buildStartedAt = this.now();
    room.game.buildEndsAt = room.game.buildStartedAt + this.buildDurationMs;
    room.game.buildTimer = this.setTimeoutFn(() => {
      room.game.buildTimer = null;
      if (this.rooms.get(room.code) !== room || room.game.phase !== 'building') return;
      this.finishBuildPhase(room);
      this.notifyGameStateChange(room.code);
    }, this.buildDurationMs);
  }

  finishBuildPhase(room) {
    if (room.game.buildTimer !== null) this.clearTimeoutFn(room.game.buildTimer);
    room.game.buildTimer = null;
    room.game.phase = 'build-ended';
    room.game.buildEndsAt = this.now();
  }

  finishBuildIfExpired(room) {
    if (room.game.phase !== 'building' || this.now() < room.game.buildEndsAt) return false;
    this.finishBuildPhase(room);
    this.notifyGameStateChange(room.code);
    return true;
  }

  clearGameTimers(room) {
    for (const key of ['resultTimer', 'countdownTimer', 'buildTimer']) {
      if (room.game[key] !== null) this.clearTimeoutFn(room.game[key]);
      room.game[key] = null;
    }
  }

  notifyGameStateChange(roomCode) {
    try {
      this.onGameStateChange(roomCode);
    } catch (error) {
      // A notificação não deve interromper a transição autoritativa da partida.
      console.error('Falha ao notificar atualização da partida:', error);
    }
  }

  getPublicPlots(rawCode) {
    const room = this.rooms.get(normalizeRoomCode(rawCode));
    if (!room) return [];

    return PLOT_DEFINITIONS.map((plot) => {
      const owner = [...room.players.values()].find((player) => player.plotId === plot.id);
      return {
        ...plot,
        ownerId: owner?.id ?? null,
        ownerName: owner?.name ?? null,
      };
    });
  }

  getBuildState(rawCode, socketId) {
    const room = this.rooms.get(normalizeRoomCode(rawCode));
    if (!room) return { ok: false, error: 'Sala não encontrada.' };
    const player = room.players.get(socketId);
    if (!player) return { ok: false, error: 'Você não pertence mais a esta sala.' };

    return {
      ok: true,
      state: {
        roomCode: room.code,
        playerId: socketId,
        ownPlotId: player.plotId,
        plots: this.getPublicPlots(room.code),
        blocks: [...room.blocks.values()].map((block) => ({ ...block })),
        maxBlocksPerPlayer: this.maxBlocksPerPlayer,
        maxBuildHeight: MAX_BUILD_HEIGHT,
        game: this.getPublicGameState(room.code),
      },
    };
  }

  placeBlock(rawCode, socketId, rawBlock) {
    const room = this.rooms.get(normalizeRoomCode(rawCode));
    if (!room) return { ok: false, error: 'Sala não encontrada.' };
    const player = room.players.get(socketId);
    if (!player) return { ok: false, error: 'Você não pertence mais a esta sala.' };
    this.finishBuildIfExpired(room);
    if (room.game.phase !== 'building') {
      return { ok: false, error: room.game.phase === 'build-ended'
        ? 'O tempo de construção acabou. Aguarde a próxima rodada.'
        : 'A construção ainda não começou. Aguarde o início da rodada.' };
    }

    const cell = normalizeCell(rawBlock);
    if (!cell) return { ok: false, error: 'Posição do bloco inválida.' };
    if (!ALLOWED_BLOCK_TYPES.has(rawBlock?.blockType)) return { ok: false, error: 'Tipo de bloco inválido.' };
    if (cell.y < 0 || cell.y >= MAX_BUILD_HEIGHT) return { ok: false, error: `A altura máxima é de ${MAX_BUILD_HEIGHT} blocos.` };

    const plot = this.getPlotDefinition(player.plotId);
    if (!isCellInsidePlot(cell, plot)) return { ok: false, error: 'Você só pode construir dentro do seu próprio terreno.' };

    const key = cellKey(cell);
    if (room.blocks.has(key)) return { ok: false, error: 'Esse espaço já está ocupado.' };

    const ownedBlockCount = [...room.blocks.values()].filter((block) => block.ownerId === socketId).length;
    if (ownedBlockCount >= this.maxBlocksPerPlayer) {
      return { ok: false, error: `Limite de ${this.maxBlocksPerPlayer} blocos no seu terreno atingido.` };
    }

    const block = {
      ...cell,
      blockType: rawBlock.blockType,
      ownerId: socketId,
      ownerName: player.name,
    };
    room.blocks.set(key, block);
    return { ok: true, block: { ...block } };
  }

  removeBlock(rawCode, socketId, rawCell) {
    const room = this.rooms.get(normalizeRoomCode(rawCode));
    if (!room) return { ok: false, error: 'Sala não encontrada.' };
    if (!room.players.has(socketId)) return { ok: false, error: 'Você não pertence mais a esta sala.' };
    this.finishBuildIfExpired(room);
    if (room.game.phase !== 'building') {
      return { ok: false, error: room.game.phase === 'build-ended'
        ? 'O tempo de construção acabou. Aguarde a próxima rodada.'
        : 'A construção ainda não começou. Aguarde o início da rodada.' };
    }

    const cell = normalizeCell(rawCell);
    if (!cell) return { ok: false, error: 'Posição do bloco inválida.' };

    const key = cellKey(cell);
    const block = room.blocks.get(key);
    if (!block) return { ok: false, error: 'Esse bloco não existe mais.' };
    if (block.ownerId !== socketId) return { ok: false, error: 'Você só pode remover blocos do seu próprio terreno.' };

    room.blocks.delete(key);
    return { ok: true, block: { x: block.x, y: block.y, z: block.z, ownerId: block.ownerId } };
  }

  countRooms() {
    return this.rooms.size;
  }

  createUniqueCode() {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      const code = this.codeGenerator();
      if (code && !this.rooms.has(code)) return code;
    }
    throw new Error('Não foi possível gerar um código de sala exclusivo.');
  }

  findFirstAvailablePlot(room) {
    const occupied = new Set([...room.players.values()].map((player) => player.plotId));
    return PLOT_DEFINITIONS.find((plot) => !occupied.has(plot.id)) ?? null;
  }

  getPlotDefinition(plotId) {
    return PLOT_DEFINITIONS.find((plot) => plot.id === plotId) ?? null;
  }
}

function normalizePlayerName(rawName) {
  if (typeof rawName !== 'string') return null;
  const name = rawName.replace(/[\u0000-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim();
  if (name.length < MIN_NAME_LENGTH || name.length > MAX_NAME_LENGTH) return null;
  return name;
}

function normalizeRoomCode(rawCode) {
  if (typeof rawCode !== 'string') return '';
  return rawCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, ROOM_CODE_LENGTH);
}

function normalizeCell(rawCell) {
  if (!rawCell || typeof rawCell !== 'object') return null;
  const values = ['x', 'y', 'z'].map((key) => rawCell[key]);
  if (!values.every((value) => Number.isSafeInteger(value))) return null;
  return { x: rawCell.x, y: rawCell.y, z: rawCell.z };
}

function isCellInsidePlot(cell, plot) {
  return Boolean(plot)
    && cell.x >= plot.minX && cell.x < plot.maxX
    && cell.z >= plot.minZ && cell.z < plot.maxZ;
}

function cellKey(cell) {
  return `${cell.x},${cell.y},${cell.z}`;
}

function createRoomCode() {
  let code = '';
  for (let index = 0; index < ROOM_CODE_LENGTH; index += 1) {
    const randomIndex = Math.floor(Math.random() * ROOM_CODE_ALPHABET.length);
    code += ROOM_CODE_ALPHABET[randomIndex];
  }
  return code;
}

module.exports = {
  RoomManager,
  MAX_PLAYERS_PER_ROOM,
  MAX_BLOCKS_PER_PLAYER,
  MAX_BUILD_HEIGHT,
  PLOT_SIZE,
  PLOT_DEFINITIONS,
  normalizePlayerName,
  normalizeRoomCode,
  isCellInsidePlot,
  THEMES_PER_VOTE,
  THEME_CATALOG,
};
