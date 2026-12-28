'use strict';

const { createHash, randomBytes } = require('node:crypto');

const MAX_PLAYERS_PER_ROOM = 8;
const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_LENGTH = 6;
const MIN_NAME_LENGTH = 2;
const MAX_NAME_LENGTH = 16;
const PLOT_SIZE = 27;
const MAX_BLOCKS_PER_PLAYER = 2_000;
const MAX_BUILD_HEIGHT = 32;
const MAX_UNDO_HISTORY = 30;
const RECONNECT_GRACE_MS = 60_000;
const PLAYER_MOVE_MIN_INTERVAL_MS = 40;
const PLAYER_MAX_MOVEMENT_SPEED = 18;
const PLAYER_MOVEMENT_ALLOWANCE = 1.25;
const PLAYER_MOVEMENT_VALIDATION_WINDOW_MS = 1_000;
const VOTE_LEVELS = Object.freeze([
  { value: 1, id: 'super-poop', label: 'Super Poop' },
  { value: 2, id: 'poop', label: 'Poop' },
  { value: 4, id: 'meh', label: 'Meh' },
  { value: 7, id: 'ok', label: 'OK' },
  { value: 10, id: 'good', label: 'Good' },
  { value: 14, id: 'epic', label: 'Epic' },
  { value: 18, id: 'legendary', label: 'Legendary' },
]);

const ARENA_BOUNDS = Object.freeze({
  minX: -62,
  maxX: 62,
  minZ: -50,
  maxZ: 50,
});

const HUB_BOUNDS = Object.freeze({
  minX: -18,
  maxX: 18,
  minZ: -18,
  maxZ: 18,
});
const BLOCK_CATALOG = Object.freeze([
  { id: 'grass', name: 'Grama', category: 'Naturais' },
  { id: 'dirt', name: 'Terra', category: 'Naturais' },
  { id: 'sand', name: 'Areia', category: 'Naturais' },
  { id: 'leaves', name: 'Folhas', category: 'Naturais' },
  { id: 'snow', name: 'Neve', category: 'Naturais' },
  { id: 'water', name: 'Água', category: 'Naturais' },
  { id: 'clay', name: 'Argila', category: 'Naturais' },
  { id: 'moss', name: 'Musgo', category: 'Naturais' },
  { id: 'wood', name: 'Tronco', category: 'Madeira' },
  { id: 'planks', name: 'Tábuas', category: 'Madeira' },
  { id: 'birch-wood', name: 'Bétula', category: 'Madeira' },
  { id: 'dark-wood', name: 'Madeira escura', category: 'Madeira' },
  { id: 'stripped-wood', name: 'Tronco descascado', category: 'Madeira' },
  { id: 'dark-planks', name: 'Tábuas escuras', category: 'Madeira' },
  { id: 'stone', name: 'Pedra', category: 'Pedra' },
  { id: 'cobblestone', name: 'Pedregulho', category: 'Pedra' },
  { id: 'polished-stone', name: 'Pedra polida', category: 'Pedra' },
  { id: 'stone-brick', name: 'Tijolos de pedra', category: 'Pedra' },
  { id: 'mossy-stone', name: 'Pedra musgosa', category: 'Pedra' },
  { id: 'slate', name: 'Ardósia', category: 'Pedra' },
  { id: 'brick', name: 'Tijolos', category: 'Construção' },
  { id: 'glass', name: 'Vidro', category: 'Construção' },
  { id: 'concrete', name: 'Concreto', category: 'Construção' },
  { id: 'white-concrete', name: 'Concreto branco', category: 'Construção' },
  { id: 'sandstone', name: 'Arenito', category: 'Construção' },
  { id: 'roof-tile', name: 'Telha', category: 'Construção' },
  { id: 'glowstone', name: 'Pedra luminosa', category: 'Decoração' },
  { id: 'bookshelf', name: 'Estante', category: 'Decoração' },
  { id: 'hay-bale', name: 'Fardo de feno', category: 'Decoração' },
  { id: 'gold', name: 'Ouro', category: 'Decoração' },
  { id: 'red-wool', name: 'Lã vermelha', category: 'Cores' },
  { id: 'orange-wool', name: 'Lã laranja', category: 'Cores' },
  { id: 'yellow-wool', name: 'Lã amarela', category: 'Cores' },
  { id: 'green-wool', name: 'Lã verde', category: 'Cores' },
  { id: 'blue-wool', name: 'Lã azul', category: 'Cores' },
  { id: 'purple-wool', name: 'Lã roxa', category: 'Cores' },
  { id: 'pink-wool', name: 'Lã rosa', category: 'Cores' },
  { id: 'white-wool', name: 'Lã branca', category: 'Cores' },
  { id: 'black-wool', name: 'Lã preta', category: 'Cores' },
]);
const ALLOWED_BLOCK_TYPES = new Set(BLOCK_CATALOG.map((block) => block.id));


// Personalização cosmética do piso: somente cores sólidas, sem texturas ou padrões.
const PLOT_FLOOR_PALETTE = Object.freeze([
  { id: 'green', name: 'Verde', hex: '#75ad4e' },
  { id: 'mint', name: 'Menta', hex: '#78bfa0' },
  { id: 'blue', name: 'Azul', hex: '#5798d1' },
  { id: 'cyan', name: 'Ciano', hex: '#5bbdc1' },
  { id: 'yellow', name: 'Amarelo', hex: '#d8bd55' },
  { id: 'orange', name: 'Laranja', hex: '#d98b4b' },
  { id: 'red', name: 'Vermelho', hex: '#c75b5b' },
  { id: 'pink', name: 'Rosa', hex: '#d58eaf' },
  { id: 'purple', name: 'Roxo', hex: '#9674bd' },
  { id: 'white', name: 'Branco', hex: '#d7dedc' },
  { id: 'gray', name: 'Cinza', hex: '#858f96' },
  { id: 'dark', name: 'Grafite', hex: '#454c56' },
]);
const PLOT_FLOOR_COLOR_BY_ID = new Map(PLOT_FLOOR_PALETTE.map((color) => [color.id, color]));
const DEFAULT_PLOT_FLOOR_COLOR_IDS = Object.freeze([
  'green', 'mint', 'cyan', 'yellow', 'blue', 'orange', 'pink', 'purple',
]);

// Personalização ambiental isolada por terreno. Os IDs são validados no servidor.
const PLOT_TIME_OF_DAY_OPTIONS = Object.freeze([
  { id: 'day', name: 'Dia', overlay: null, light: null },
  { id: 'sunset', name: 'Pôr do sol', overlay: '#f29a55', overlayOpacity: 0.13, light: '#ffad70', lightIntensity: 0.85 },
  { id: 'night', name: 'Noite', overlay: '#101b4a', overlayOpacity: 0.32, light: '#8ba9ff', lightIntensity: 0.48 },
]);
const PLOT_TIME_OF_DAY_BY_ID = new Map(PLOT_TIME_OF_DAY_OPTIONS.map((option) => [option.id, option]));
const PLOT_WEATHER_OPTIONS = Object.freeze([
  { id: 'clear', name: 'Limpo' },
  { id: 'rain', name: 'Chuva' },
  { id: 'snow', name: 'Neve' },
]);
const PLOT_WEATHER_BY_ID = new Map(PLOT_WEATHER_OPTIONS.map((option) => [option.id, option]));
const DEFAULT_PLOT_TIME_OF_DAY_ID = 'day';
const DEFAULT_PLOT_WEATHER_ID = 'clear';

// Fundos decorativos exibidos somente durante a apresentação da construção.
const PLOT_PRESENTATION_BACKDROPS = Object.freeze([
  { id: 'none', name: 'Original' },
  { id: 'mountains', name: 'Montanhas' },
  { id: 'forest', name: 'Floresta' },
  { id: 'city', name: 'Cidade' },
  { id: 'studio', name: 'Estúdio' },
]);
const PLOT_PRESENTATION_BACKDROP_BY_ID = new Map(PLOT_PRESENTATION_BACKDROPS.map((item) => [item.id, item]));
const DEFAULT_PLOT_PRESENTATION_BACKDROP_ID = 'none';

const THEMES_PER_VOTE = 3;
const MAX_CHAT_MESSAGE_LENGTH = 220;
const MAX_CHAT_HISTORY = 60;
const CHAT_COOLDOWN_MS = 650;
const CHAT_WINDOW_MS = 10_000;
const CHAT_WINDOW_LIMIT = 8;
const THEME_CATALOG = Object.freeze([
  { id: 'cachorro-com-sono', name: 'Cachorro com sono', emoji: '🐶', description: 'Um cãozinho bocejando, deitado na caminha ou quase dormindo em pé.' },
  { id: 'gato-derrubando-copo', name: 'Gato derrubando o copo da mesa', emoji: '🐱', description: 'Uma mesa, um copo na beirada e um gato prestes a aprontar.' },
  { id: 'pizza-com-abacaxi', name: 'Pizza com abacaxi (a polêmica)', emoji: '🍕', description: 'Uma pizza gigante com fatias de abacaxi e uma placa de opinião.' },
  { id: 'bolo-que-deu-errado', name: 'Bolo que deu errado', emoji: '🎂', description: 'Um bolo torto, cobertura escorrendo e uma cozinha caótica.' },
  { id: 'banheiro-quimico-festival', name: 'Banheiro químico de festival', emoji: '🚻', description: 'Uma cabine de festival com fila, placa e detalhes engraçados.' },
  { id: 'sogra-irritada', name: 'Sogra irritada', emoji: '😤', description: 'Uma personagem brava com braços cruzados e expressão exagerada.' },
  { id: 'galinha-que-atravessou-a-rua', name: 'Galinha que atravessou a rua', emoji: '🐔', description: 'Uma galinha no meio da faixa de pedestres, com carros parados.' },
  { id: 'pato-de-borracha-gigante', name: 'Pato de borracha gigante', emoji: '🦆', description: 'Um pato amarelo enorme com bico laranja e uma piscina pequena.' },
  { id: 'foguete-de-papelao', name: 'Foguete feito de papelão', emoji: '📦', description: 'Um foguete improvisado com caixas, fita e uma janela redonda.' },
  { id: 'quarto-desarrumado', name: 'Casa de quem nunca arruma o quarto', emoji: '🛏️', description: 'Uma cama bagunçada, roupas pelo chão e objetos espalhados.' },
  { id: 'monstro-do-guarda-roupa', name: 'Monstro do guarda-roupa', emoji: '👹', description: 'Um armário aberto com olhos, dentes e braços de monstro.' },
  { id: 'tiozao-do-churrasco', name: 'Tiozão do churrasco', emoji: '🥩', description: 'Um churrasqueiro de óculos e avental ao lado da churrasqueira.' },
  { id: 'churrasqueira-pegou-fogo', name: 'Churrasqueira que pegou fogo', emoji: '🔥', description: 'Uma churrasqueira soltando labaredas, fumaça e comida voando.' },
  { id: 'vaca-voando', name: 'Vaca voando', emoji: '🐄', description: 'Uma vaquinha no céu com nuvens e pequenas asas.' },
  { id: 'mansao-do-vizinho', name: 'Mansão do vizinho que acabou de ganhar na loteria', emoji: '🏰', description: 'Uma mansão exagerada com piscina, portão e muitas colunas.' },
  { id: 'carro-velho-nao-pega', name: 'Carro velho que nunca pega', emoji: '🚗', description: 'Um carrinho enferrujado com capô aberto e fumaça no motor.' },
  { id: 'cobra-de-dez-metros', name: 'Cobra de 10 metros', emoji: '🐍', description: 'Uma cobra comprida enrolada em volta de algumas pedras.' },
  { id: 'casa-assombrada-fantasma-preguicoso', name: 'Casa assombrada, mas o fantasma é preguiçoso', emoji: '👻', description: 'Uma casinha assustadora com um fantasma largado no sofá.' },
  { id: 'peixe-quer-fugir', name: 'Peixe de aquário que quer fugir', emoji: '🐠', description: 'Um aquário com um peixe saltando em direção à liberdade.' },
  { id: 'domingo-a-noite', name: 'Domingo à noite (a tristeza pré-segunda)', emoji: '🌙', description: 'Uma cama, um relógio tarde da noite e um calendário marcando segunda.' },
  { id: 'cachorro-presidente', name: 'Se o seu cachorro fosse presidente', emoji: '🐕', description: 'Um cachorro de faixa presidencial em um pequeno palanque.' },
  { id: 'cama-dono-invisivel', name: 'Cama gigante com dono invisível', emoji: '🛌', description: 'Uma cama enorme com travesseiro afundado e cobertor levantado.' },
  { id: 'pizza-nave-espacial', name: 'Pizza que vira nave espacial', emoji: '🛸', description: 'Uma pizza redonda com motores, asas e luzes de nave.' },
  { id: 'banana-superpoderes', name: 'Banana com superpoderes', emoji: '🍌', description: 'Uma banana heroica com capa, máscara e pose de voo.' },
  { id: 'robo-faz-cafe', name: 'Robô que só sabe fazer café', emoji: '🤖', description: 'Um robô simples segurando uma xícara ao lado de uma cafeteira.' },
  { id: 'dragao-com-medo-de-fogo', name: 'Dragão com medo de fogo', emoji: '🐉', description: 'Um dragão encolhido diante de uma pequena chama.' },
  { id: 'camelo-de-skate', name: 'Camelo de skate', emoji: '🐫', description: 'Um camelo equilibrado em um skate com rodas bem visíveis.' },
  { id: 'casa-duende-ressaca', name: 'Casa de duende que acordou de ressaca', emoji: '🍄', description: 'Uma casinha torta de duende com placas giradas e janela desalinhada.' },
  { id: 'arvore-que-se-acha-torre', name: 'Árvore que se acha uma torre', emoji: '🌳', description: 'Uma árvore alta em formato de torre, com janelas entre os galhos.' },
  { id: 'monstro-lago-ness-aquario', name: 'O monstro do Lago Ness no aquário', emoji: '🦕', description: 'Um aquário de vidro com um monstrinho de pescoço comprido.' },
]);

// Oito terrenos de 27 × 27 em uma grade 4 × 2.
 // Há um corredor de circulação diante de cada fileira e um hub central de 36 × 36.
 // maxX/maxZ são limites exclusivos para validação de células.
const PLOT_COLUMNS = Object.freeze([-60, -30, 3, 33]);
const PLOT_ROWS = Object.freeze([
  { row: 'north', minZ: -48 },
  { row: 'south', minZ: 21 },
]);

const PLOT_DEFINITIONS = Object.freeze(
  PLOT_ROWS.flatMap(({ row, minZ }, rowIndex) =>
    PLOT_COLUMNS.map((minX, columnIndex) => {
      const index = rowIndex * PLOT_COLUMNS.length + columnIndex;
      return Object.freeze({
        id: `P${index + 1}`,
        label: `Terreno ${index + 1}`,
        index,
        row,
        minX,
        maxX: minX + PLOT_SIZE,
        minZ,
        maxZ: minZ + PLOT_SIZE,
      });
    }),
  ),
);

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
    this.reviewIntroMs = options.reviewIntroMs ?? 3_000;
    this.reviewDurationMs = options.reviewDurationMs ?? 30_000;
    this.reconnectGraceMs = options.reconnectGraceMs ?? RECONNECT_GRACE_MS;
    this.playerMoveMinIntervalMs = options.playerMoveMinIntervalMs ?? PLAYER_MOVE_MIN_INTERVAL_MS;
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
      chatMessages: [],
      chatSequence: 0,
      buildHistory: new Map(),
      plotSettings: new Map(PLOT_DEFINITIONS.map((plot) => [
        plot.id,
        {
          floorColorId: DEFAULT_PLOT_FLOOR_COLOR_IDS[plot.index % DEFAULT_PLOT_FLOOR_COLOR_IDS.length],
          timeOfDayId: DEFAULT_PLOT_TIME_OF_DAY_ID,
          weatherId: DEFAULT_PLOT_WEATHER_ID,
          presentationBackdropId: DEFAULT_PLOT_PRESENTATION_BACKDROP_ID,
        },
      ])),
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
        reviewIntroTimer: null,
        reviewTimer: null,
        reviewIntroEndsAt: null,
        reviewId: null,
        roundPlayerIds: [],
        reviewOrder: [],
        reviewIndex: 0,
        ratings: new Map(),
        reviewStartedAt: null,
        reviewEndsAt: null,
        results: [],
      },
    };

    const resumeToken = createResumeToken();
    room.players.set(socketId, {
      id: socketId,
      name,
      joinedAt: now,
      plotId: PLOT_DEFINITIONS[0].id,
      resumeTokenHash: hashResumeToken(resumeToken),
      connected: true,
      disconnectedAt: null,
      reconnectExpiresAt: null,
      reconnectExpired: false,
      reconnectTimer: null,
      lastMovementAt: 0,
      lastChatMessageAt: null,
      chatWindowStartedAt: null,
      chatWindowCount: 0,
      position: { ...getPlotSpawnPosition(PLOT_DEFINITIONS[0]), flightMode: false },
    });
    this.rooms.set(code, room);
    return { ok: true, room, resumeToken };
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
    if (!['theme-voting', 'build-ended', 'results'].includes(room.game.phase)) {
      return { ok: false, error: 'A rodada já começou. Aguarde o encerramento para entrar na próxima.' };
    }
    if (['theme-voting', 'results'].includes(room.game.phase)) {
      const roomDeleted = this.pruneExpiredDisconnectedPlayers(room);
      if (roomDeleted || this.rooms.get(code) !== room) {
        return { ok: false, error: 'Sala não encontrada. Atualize a lista e tente novamente.' };
      }
    }
    if (![...room.players.values()].some((player) => player.connected)) {
      return { ok: false, error: 'Ninguém está conectado a esta sala no momento. Aguarde a reconexão de um participante.' };
    }
    if (room.players.size >= this.maxPlayers) return { ok: false, error: 'Essa sala já está cheia.' };

    const nameAlreadyUsed = [...room.players.values()].some(
      (player) => player.name.toLocaleLowerCase('pt-BR') === name.toLocaleLowerCase('pt-BR'),
    );
    if (nameAlreadyUsed) return { ok: false, error: 'Esse nome já está sendo usado na sala.' };

    const plot = this.findFirstAvailablePlot(room);
    if (!plot) return { ok: false, error: 'Não há terrenos disponíveis nesta sala.' };

    const resumeToken = createResumeToken();
    room.players.set(socketId, {
      id: socketId,
      name,
      joinedAt: this.now(),
      plotId: plot.id,
      resumeTokenHash: hashResumeToken(resumeToken),
      connected: true,
      disconnectedAt: null,
      reconnectExpiresAt: null,
      reconnectExpired: false,
      reconnectTimer: null,
      lastMovementAt: 0,
      lastChatMessageAt: null,
      chatWindowStartedAt: null,
      chatWindowCount: 0,
      position: { ...getPlotSpawnPosition(plot), flightMode: false },
    });
    if (!room.hostId) room.hostId = socketId;
    return { ok: true, room, resumeToken };
  }

  pruneExpiredDisconnectedPlayers(room) {
    for (const [id, player] of room.players.entries()) {
      if (player.connected || !player.reconnectExpired) continue;
      if (player.reconnectTimer !== null) this.clearTimeoutFn(player.reconnectTimer);
      this.resetPlotFloorColor(room, player.plotId);
      room.players.delete(id);
      room.game.votes.delete(id);
      room.buildHistory.delete(id);
      for (const [key, block] of room.blocks.entries()) if (block.ownerId === id) room.blocks.delete(key);
      for (const ratings of room.game.ratings.values()) ratings.delete(id);
      room.game.ratings.delete(id);
      room.game.roundPlayerIds = room.game.roundPlayerIds.filter((playerId) => playerId !== id);
      room.game.reviewOrder = room.game.reviewOrder.filter((playerId) => playerId !== id);
    }
    if (!room.hostId || !room.players.get(room.hostId)?.connected) {
      const nextHost = [...room.players.values()].filter((player) => player.connected)
        .sort((a, b) => a.joinedAt - b.joinedAt)[0];
      room.hostId = nextHost?.id ?? null;
    }

    const deleted = this.deleteRoomIfAbandoned(room);
    if (deleted) this.notifyGameStateChange(room.code);
    return deleted;
  }

  advanceReviewIfReadyAfterPresenceChange(room) {
    if (room.game.phase !== 'reviewing') return;
    const candidateId = room.game.reviewOrder[room.game.reviewIndex];
    if (!candidateId) return;
    const requiredVotes = room.game.roundPlayerIds
      .filter((id) => id !== candidateId && room.players.get(id)?.connected).length;
    const ratings = room.game.ratings.get(candidateId) ?? new Map();
    if (ratings.size >= requiredVotes) {
      this.advanceReviewCandidate(room);
      this.notifyGameStateChange(room.code);
    }
  }

  resumePlayer(rawCode, socketId, rawResumeToken) {
    const code = normalizeRoomCode(rawCode);
    const tokenHash = hashResumeToken(rawResumeToken);
    const room = this.rooms.get(code);
    if (!room || !tokenHash) return { ok: false, error: 'Sessão de reconexão inválida ou expirada.' };

    const entry = [...room.players.entries()].find(([, player]) => player.resumeTokenHash === tokenHash);
    if (!entry) return { ok: false, error: 'Sessão não encontrada. Entre novamente na sala pelo código.' };

    const [previousSocketId, player] = entry;
    if (player.reconnectExpired) return { ok: false, error: 'O prazo de reconexão terminou. Entre novamente após a rodada.' };

    if (player.reconnectTimer !== null) this.clearTimeoutFn(player.reconnectTimer);
    player.reconnectTimer = null;
    player.connected = true;
    player.disconnectedAt = null;
    player.reconnectExpiresAt = null;
    player.lastMovementAt = 0;

    if (previousSocketId !== socketId) {
      room.players.delete(previousSocketId);
      player.id = socketId;
      room.players.set(socketId, player);
      if (room.hostId === previousSocketId) room.hostId = socketId;
      rekeyMapEntry(room.game.votes, previousSocketId, socketId);
      rekeyMapEntry(room.buildHistory, previousSocketId, socketId);
      for (const action of room.buildHistory.get(socketId) ?? []) {
        if (action.block?.ownerId === previousSocketId) action.block.ownerId = socketId;
      }
      room.game.roundPlayerIds = room.game.roundPlayerIds.map((id) => id === previousSocketId ? socketId : id);
      room.game.reviewOrder = room.game.reviewOrder.map((id) => id === previousSocketId ? socketId : id);

      if (room.game.ratings.has(previousSocketId)) {
        const candidateRatings = room.game.ratings.get(previousSocketId);
        room.game.ratings.delete(previousSocketId);
        room.game.ratings.set(socketId, candidateRatings);
      }
      for (const ratings of room.game.ratings.values()) rekeyMapEntry(ratings, previousSocketId, socketId);
      for (const block of room.blocks.values()) {
        if (block.ownerId === previousSocketId) block.ownerId = socketId;
      }
    }

    if (!room.hostId || !room.players.get(room.hostId)?.connected) room.hostId = socketId;

    // Rotaciona o segredo após cada retomada para impedir reutilização indefinida.
    const resumeToken = createResumeToken();
    player.resumeTokenHash = hashResumeToken(resumeToken);
    return {
      ok: true,
      code,
      previousSocketId,
      resumeToken,
      player: { id: socketId, name: player.name, plotId: player.plotId },
    };
  }

  disconnectPlayer(socketId) {
    for (const [code, room] of this.rooms.entries()) {
      const player = room.players.get(socketId);
      if (!player || !player.connected) continue;

      player.connected = false;
      player.disconnectedAt = this.now();
      player.reconnectExpiresAt = player.disconnectedAt + this.reconnectGraceMs;

      if (room.game.votes.has(socketId)) room.game.votes.delete(socketId);
      if (room.hostId === socketId) {
        const nextHost = [...room.players.values()]
          .filter((candidate) => candidate.connected)
          .sort((a, b) => a.joinedAt - b.joinedAt)[0];
        room.hostId = nextHost?.id ?? null;
      }

      if (room.game.phase === 'reviewing') {
        for (const ratings of room.game.ratings.values()) ratings.delete(socketId);
        this.advanceReviewIfReadyAfterPresenceChange(room);
      }

      player.reconnectTimer = this.setTimeoutFn(() => {
        const current = room.players.get(socketId);
        if (this.rooms.get(code) !== room || current !== player || player.connected) return;
        player.reconnectTimer = null;
        player.reconnectExpired = true;
        player.resumeTokenHash = null;
        this.deleteRoomIfAbandoned(room);
        this.notifyGameStateChange(code);
      }, this.reconnectGraceMs);

      this.finalizeThemeVoteIfComplete(room);
      this.notifyGameStateChange(code);
      return { code, playerId: socketId, plotId: player.plotId, connected: false };
    }
    return null;
  }

  sendChatMessage(rawCode, socketId, rawText) {
    const room = this.rooms.get(normalizeRoomCode(rawCode));
    if (!room) return { ok: false, error: 'Sala não encontrada.' };

    const player = room.players.get(socketId);
    if (!player || !player.connected) return { ok: false, error: 'Você precisa estar conectado à sala para enviar mensagens.' };

    const text = String(rawText ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!text) return { ok: false, error: 'Escreva uma mensagem antes de enviar.' };
    if (Array.from(text).length > MAX_CHAT_MESSAGE_LENGTH) {
      return { ok: false, error: `A mensagem pode ter no máximo ${MAX_CHAT_MESSAGE_LENGTH} caracteres.` };
    }

    const now = this.now();
    if (Number.isFinite(player.lastChatMessageAt) && now - player.lastChatMessageAt < CHAT_COOLDOWN_MS) {
      return { ok: false, error: 'Aguarde um instante antes de enviar outra mensagem.' };
    }
    if (!Number.isFinite(player.chatWindowStartedAt) || now - player.chatWindowStartedAt >= CHAT_WINDOW_MS || now < player.chatWindowStartedAt) {
      player.chatWindowStartedAt = now;
      player.chatWindowCount = 0;
    }
    if (player.chatWindowCount >= CHAT_WINDOW_LIMIT) {
      return { ok: false, error: 'Você enviou muitas mensagens. Aguarde alguns segundos.' };
    }

    player.lastChatMessageAt = now;
    player.chatWindowCount += 1;
    const message = {
      id: ++room.chatSequence,
      playerId: socketId,
      playerName: player.name,
      text,
      sentAt: now,
    };
    room.chatMessages.push(message);
    if (room.chatMessages.length > MAX_CHAT_HISTORY) room.chatMessages.splice(0, room.chatMessages.length - MAX_CHAT_HISTORY);
    return { ok: true, message: { ...message } };
  }

  updatePlayerPosition(rawCode, socketId, rawPosition) {
    const room = this.rooms.get(normalizeRoomCode(rawCode));
    if (!room) return { ok: false, error: 'Sala não encontrada.' };
    const player = room.players.get(socketId);
    if (!player || !player.connected) return { ok: false, error: 'Jogador desconectado ou fora da sala.' };
    if (!['build-countdown', 'building', 'reviewing', 'results'].includes(room.game.phase)) {
      return { ok: false, error: 'A movimentação sincronizada não está liberada nesta fase.' };
    }

    const { x, y, z, yaw } = rawPosition ?? {};
    if (![x, y, z, yaw].every(Number.isFinite)) return { ok: false, error: 'Posição inválida.' };
    const privateBuildPhase = ['build-countdown', 'building'].includes(room.game.phase);
    const maximumPlayerHeight = privateBuildPhase ? MAX_BUILD_HEIGHT + 1.3 : MAX_BUILD_HEIGHT + 8;
    if (x < ARENA_BOUNDS.minX + 0.25 || x > ARENA_BOUNDS.maxX - 0.25
      || z < ARENA_BOUNDS.minZ + 0.25 || z > ARENA_BOUNDS.maxZ - 0.25
      || y < 1.2 || y > maximumPlayerHeight) {
      return { ok: false, error: 'Posição fora dos limites da arena.' };
    }

    // Durante a construção, cada jogador fica restrito à própria cabine.
    // Na avaliação, a cabine da obra atual é aberta; no resultado, o espaço
    // liberado passa a ser o terreno do vencedor.
    let movementPlot = null;
    const movementMargin = 0.65;
    if (['build-countdown', 'building'].includes(room.game.phase)) {
      movementPlot = this.getPlotDefinition(player.plotId);
    } else if (room.game.phase === 'reviewing') {
      const candidateId = room.game.reviewOrder[room.game.reviewIndex];
      const candidate = room.players.get(candidateId);
      movementPlot = this.getPlotDefinition(candidate?.plotId);
    } else if (room.game.phase === 'results') {
      const winner = room.game.results.find((entry) => entry.submittedBuild && entry.votesReceived > 0);
      movementPlot = this.getPlotDefinition(winner?.plotId);
    }
    if (movementPlot && (x < movementPlot.minX + movementMargin
      || x > movementPlot.maxX - movementMargin
      || z < movementPlot.minZ + movementMargin
      || z > movementPlot.maxZ - movementMargin)) {
      return { ok: false, error: 'Movimentação fora da área liberada para esta fase.' };
    }

    const now = this.now();
    const elapsedSinceLastMovement = player.lastMovementAt > 0
      ? Math.max(0, Math.min(now - player.lastMovementAt, PLAYER_MOVEMENT_VALIDATION_WINDOW_MS))
      : PLAYER_MOVEMENT_VALIDATION_WINDOW_MS;
    if (now - player.lastMovementAt < this.playerMoveMinIntervalMs) return { ok: true, skipped: true };

    const dx = x - player.position.x;
    const dy = y - player.position.y;
    const dz = z - player.position.z;
    const travelledDistance = Math.hypot(dx, dy, dz);
    const maximumDistance = PLAYER_MOVEMENT_ALLOWANCE
      + PLAYER_MAX_MOVEMENT_SPEED * (elapsedSinceLastMovement / 1000);
    if (travelledDistance > maximumDistance) {
      return { ok: false, error: 'Movimentação inválida: deslocamento acima da velocidade permitida.' };
    }

    player.lastMovementAt = now;
    player.position = { x, y, z, yaw: normalizeAngle(yaw), flightMode: rawPosition.flightMode === true };
    return {
      ok: true,
      player: {
        id: player.id,
        name: player.name,
        ...(room.game.phase === 'reviewing' ? {} : { plotId: player.plotId }),
        position: { ...player.position },
        connected: true,
      },
    };
  }

  removePlayer(socketId) {
    for (const [code, room] of this.rooms.entries()) {
      const player = room.players.get(socketId);
      if (!player) continue;

      if (player.reconnectTimer !== null) this.clearTimeoutFn(player.reconnectTimer);
      player.reconnectTimer = null;

      this.resetPlotFloorColor(room, player.plotId);
      room.players.delete(socketId);
      room.game.votes.delete(socketId);
      room.buildHistory.delete(socketId);
      const removedBlocks = [];
      for (const [key, block] of room.blocks.entries()) {
        if (block.ownerId === socketId) {
          room.blocks.delete(key);
          removedBlocks.push({ x: block.x, y: block.y, z: block.z, ownerId: socketId });
        }
      }

      this.handleReviewPlayerDeparture(room, socketId);

      let hostChanged = false;
      if (this.deleteRoomIfAbandoned(room)) {
        return { code, deleted: true, hostChanged: false, removedBlocks, departedPlotId: player.plotId };
      }

      if (room.hostId === socketId) {
        const nextHost = [...room.players.values()].filter((candidate) => candidate.connected)
          .sort((a, b) => a.joinedAt - b.joinedAt)[0];
        room.hostId = nextHost?.id ?? null;
        hostChanged = true;
      }

      this.finalizeThemeVoteIfComplete(room);
      return { code, deleted: false, hostChanged, removedBlocks, departedPlotId: player.plotId };
    }

    return null;
  }

  getPublicState(rawCode, viewerSocketId = null) {
    const code = normalizeRoomCode(rawCode);
    const room = this.rooms.get(code);
    if (!room) return null;

    const players = [...room.players.values()]
      .sort((a, b) => a.joinedAt - b.joinedAt)
      .map((player) => {
        const base = {
          id: player.id,
          name: player.name,
          isHost: player.id === room.hostId,
          connected: Boolean(player.connected),
        };
        // During the anonymous review, never publish the mapping between a
        // player's identity and their plot. The current viewer receives only
        // a private isOwnBuild flag in the review payload.
        if (room.game.phase !== 'reviewing' || viewerSocketId === null) {
          base.plotId = player.plotId;
          base.plotLabel = this.getPlotDefinition(player.plotId)?.label ?? 'Terreno';
          if (room.game.phase !== 'reviewing') base.position = { ...player.position };
        }
        return base;
      });

    return {
      code: room.code,
      hostId: room.hostId,
      players,
      playerCount: players.length,
      connectedPlayerCount: players.filter((player) => player.connected).length,
      maxPlayers: this.maxPlayers,
      chatMessages: room.chatMessages.map((message) => ({ ...message })),
      game: this.getPublicGameState(room.code, viewerSocketId),
    };
  }

  getPublicGameState(rawCode, viewerSocketId = null) {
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
      playerCount: [...room.players.values()].filter((player) => player.connected).length,
      totalPlayerCount: room.players.size,
      selectedTheme: room.game.selectedTheme ? { ...room.game.selectedTheme } : null,
      resultEndsAt: room.game.resultEndsAt,
      countdownEndsAt: room.game.countdownEndsAt,
      buildStartedAt: room.game.buildStartedAt,
      buildEndsAt: room.game.buildEndsAt,
      buildDurationMs: this.buildDurationMs,
      reviewIntroEndsAt: room.game.reviewIntroEndsAt,
      reviewId: room.game.reviewId,
      review: this.getCurrentReviewPublic(room, viewerSocketId),
      reviewDurationMs: this.reviewDurationMs,
      voteLevels: VOTE_LEVELS.map((level) => ({ ...level })),
      results: room.game.results.map((item) => ({ ...item })),
      serverNow: this.now(),
    };
  }

  getCurrentReviewPublic(room, viewerSocketId = null) {
    if (room.game.phase !== 'reviewing') return null;
    const candidateId = room.game.reviewOrder[room.game.reviewIndex];
    const candidate = room.players.get(candidateId);
    if (!candidate) return null;
    const plot = this.getPlotDefinition(candidate.plotId);
    if (!plot) return null;
    const ratings = room.game.ratings.get(candidateId) ?? new Map();
    return {
      id: room.game.reviewId,
      index: room.game.reviewIndex + 1,
      total: room.game.reviewOrder.length,
      plotId: plot.id,
      playerName: candidate.name,
      plot: { id: plot.id, minX: plot.minX, maxX: plot.maxX, minZ: plot.minZ, maxZ: plot.maxZ, row: plot.row, index: plot.index },
      votedCount: ratings.size,
      requiredVotes: Math.max(0, room.game.roundPlayerIds.filter((id) => id !== candidate.id && room.players.get(id)?.connected).length),
      participantPlotIds: room.game.roundPlayerIds.filter((id) => room.players.get(id)?.connected).map((id) => room.players.get(id).plotId),
      isParticipant: viewerSocketId === null ? undefined : Boolean(room.game.roundPlayerIds.includes(viewerSocketId) && room.players.get(viewerSocketId)?.connected),
      isOwnBuild: viewerSocketId === null ? undefined : viewerSocketId === candidateId,
      hasVoted: viewerSocketId === null ? undefined : ratings.has(viewerSocketId),
      startedAt: room.game.reviewStartedAt,
      endsAt: room.game.reviewEndsAt,
    };
  }

  getRoomPlayerIds(rawCode) {
    const room = this.rooms.get(normalizeRoomCode(rawCode));
    return room ? [...room.players.values()].filter((player) => player.connected).map((player) => player.id) : [];
  }

  startThemeVote(rawCode, socketId) {
    const room = this.rooms.get(normalizeRoomCode(rawCode));
    if (!room) return { ok: false, error: 'Sala não encontrada.' };
    const player = room.players.get(socketId);
    if (!player || !player.connected) return { ok: false, error: 'Você não pertence mais a esta sala.' };
    if (room.hostId !== socketId) return { ok: false, error: 'Somente o anfitrião pode iniciar a votação.' };
    if ([...room.players.values()].filter((candidate) => candidate.connected).length < 2) return { ok: false, error: 'São necessários pelo menos 2 jogadores conectados para votar em um tema.' };
    if (!['build-ended', 'results'].includes(room.game.phase)) return { ok: false, error: 'Uma nova rodada só pode começar depois da apresentação e dos resultados.' };

    // Jogadores que não retornaram até a próxima rodada liberam seus terrenos.
    for (const [id, candidate] of room.players.entries()) {
      if (candidate.connected) continue;
      if (candidate.reconnectTimer !== null) this.clearTimeoutFn(candidate.reconnectTimer);
      room.players.delete(id);
      room.buildHistory.delete(id);
      for (const [key, block] of room.blocks.entries()) if (block.ownerId === id) room.blocks.delete(key);
    }

    const removedBlocks = [...room.blocks.values()].map((block) => ({ x: block.x, y: block.y, z: block.z, ownerId: block.ownerId }));
    room.blocks.clear();
    room.buildHistory.clear();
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
    room.game.reviewIntroEndsAt = null;
    room.game.reviewId = null;
    room.game.roundPlayerIds = [];
    room.game.reviewOrder = [];
    room.game.reviewIndex = 0;
    room.game.ratings = new Map();
    room.game.reviewStartedAt = null;
    room.game.reviewEndsAt = null;
    room.game.results = [];
    room.game.phase = 'theme-voting';

    return { ok: true, game: this.getPublicGameState(room.code), removedBlocks };
  }

  voteTheme(rawCode, socketId, rawThemeId) {
    const room = this.rooms.get(normalizeRoomCode(rawCode));
    if (!room) return { ok: false, error: 'Sala não encontrada.' };
    if (!room.players.get(socketId)?.connected) return { ok: false, error: 'Você não pertence mais a esta sala.' };
    if (room.game.phase !== 'theme-voting') return { ok: false, error: 'Não há uma votação de temas aberta.' };
    if (room.game.votes.has(socketId)) return { ok: false, error: 'Você já registrou seu voto nesta votação.' };

    const theme = room.game.options.find((option) => option.id === rawThemeId);
    if (!theme) return { ok: false, error: 'Tema inválido. Escolha uma das três opções apresentadas.' };

    room.game.votes.set(socketId, theme.id);
    this.finalizeThemeVoteIfComplete(room);
    return { ok: true, game: this.getPublicGameState(room.code, socketId) };
  }

  voteOnBuild(rawCode, socketId, rawScore) {
    const room = this.rooms.get(normalizeRoomCode(rawCode));
    if (!room) return { ok: false, error: 'Sala não encontrada.' };
    if (!room.players.get(socketId)?.connected) return { ok: false, error: 'Você não pertence mais a esta sala.' };
    if (room.game.phase !== 'reviewing') return { ok: false, error: 'A avaliação das construções não está aberta.' };
    if (!room.game.roundPlayerIds.includes(socketId)) return { ok: false, error: 'Você não participou desta rodada e não pode avaliar as construções.' };
    if (!VOTE_LEVELS.some((level) => level.value === rawScore)) {
      return { ok: false, error: 'Escolha uma das sete avaliações disponíveis.' };
    }

    const candidateId = room.game.reviewOrder[room.game.reviewIndex];
    if (!candidateId || !room.players.has(candidateId)) return { ok: false, error: 'Esta apresentação não está mais disponível.' };
    if (candidateId === socketId) return { ok: false, error: 'Você não pode votar na própria construção.' };

    const ratings = room.game.ratings.get(candidateId) ?? new Map();
    if (ratings.has(socketId)) return { ok: false, error: 'Você já avaliou esta construção.' };
    ratings.set(socketId, rawScore);
    room.game.ratings.set(candidateId, ratings);

    const requiredVotes = room.game.roundPlayerIds.filter((id) => id !== candidateId && room.players.get(id)?.connected).length;
    if (ratings.size >= requiredVotes) this.advanceReviewCandidate(room);

    return { ok: true, game: this.getPublicGameState(room.code, socketId) };
  }

  startReviewPhase(room) {
    if (room.game.phase !== 'build-ended') return false;
    room.game.reviewIntroTimer = null;
    room.game.reviewIntroEndsAt = null;

    const roundPlayers = room.game.roundPlayerIds.length ? room.game.roundPlayerIds : [...room.players.keys()];
    // Só entram na apresentação os jogadores que realmente colocaram blocos.
    // Jogadores sem construção continuam podendo avaliar os demais.
    const builders = roundPlayers.filter((id) => room.players.has(id)
      && [...room.blocks.values()].some((block) => block.ownerId === id));
    room.game.reviewOrder = this.shuffle(builders);
    room.game.reviewIndex = 0;
    room.game.ratings = new Map(room.game.reviewOrder.map((id) => [id, new Map()]));
    room.game.reviewId = `${room.code}-${room.game.voteRound}-review`;
    room.game.reviewStartedAt = null;

    if (room.game.reviewOrder.length < 1) {
      this.finishReviewPhase(room);
      return true;
    }

    room.game.phase = 'reviewing';
    this.startCurrentReview(room);
    return true;
  }

  startCurrentReview(room) {
    if (room.game.reviewTimer !== null) this.clearTimeoutFn(room.game.reviewTimer);
    room.game.reviewTimer = null;
    const candidateId = room.game.reviewOrder[room.game.reviewIndex];
    if (!candidateId || !room.players.has(candidateId)) {
      this.advanceReviewCandidate(room);
      return;
    }

    room.game.reviewStartedAt = this.now();
    room.game.reviewEndsAt = room.game.reviewStartedAt + this.reviewDurationMs;
    const candidate = room.players.get(candidateId);
    const candidatePlot = this.getPlotDefinition(candidate?.plotId);
    if (candidatePlot) {
      positionPlayersAroundPlot(room, candidatePlot, room.game.roundPlayerIds);
    }
    const expectedVotes = room.game.roundPlayerIds.filter((id) => id !== candidateId && room.players.has(id)).length;
    const ratings = room.game.ratings.get(candidateId) ?? new Map();
    if (ratings.size >= expectedVotes) {
      this.advanceReviewCandidate(room);
      return;
    }

    const reviewId = room.game.reviewId;
    const reviewIndex = room.game.reviewIndex;
    room.game.reviewTimer = this.setTimeoutFn(() => {
      room.game.reviewTimer = null;
      if (this.rooms.get(room.code) !== room || room.game.phase !== 'reviewing'
        || room.game.reviewId !== reviewId || room.game.reviewIndex !== reviewIndex) return;
      this.advanceReviewCandidate(room);
      this.notifyGameStateChange(room.code);
    }, this.reviewDurationMs);
  }

  advanceReviewCandidate(room) {
    if (room.game.reviewTimer !== null) this.clearTimeoutFn(room.game.reviewTimer);
    room.game.reviewTimer = null;
    room.game.reviewStartedAt = null;
    room.game.reviewEndsAt = null;
    room.game.reviewIndex += 1;
    if (room.game.reviewIndex >= room.game.reviewOrder.length) {
      this.finishReviewPhase(room);
      return;
    }
    this.startCurrentReview(room);
  }

  finishReviewPhase(room) {
    if (room.game.reviewTimer !== null) this.clearTimeoutFn(room.game.reviewTimer);
    room.game.reviewTimer = null;
    room.game.reviewStartedAt = null;
    room.game.reviewEndsAt = null;

    const roundPlayers = room.game.roundPlayerIds.length ? room.game.roundPlayerIds : room.game.reviewOrder;
    const entries = roundPlayers
      .filter((id) => room.players.has(id))
      .map((id) => {
        const player = room.players.get(id);
        const ratings = [...(room.game.ratings.get(id)?.values() ?? [])];
        const totalScore = ratings.reduce((sum, score) => sum + score, 0);
        const averageScore = ratings.length ? totalScore / ratings.length : 0;
        const submittedBuild = [...room.blocks.values()].some((block) => block.ownerId === id);
        return {
          playerId: id,
          playerName: player.name,
          plotId: player.plotId,
          totalScore,
          averageScore,
          votesReceived: ratings.length,
          submittedBuild,
          tieBreak: this.random(),
        };
      })
      .sort((a, b) => b.averageScore - a.averageScore || b.totalScore - a.totalScore || a.tieBreak - b.tieBreak);

    room.game.results = entries.map((entry, index) => ({
      rank: index + 1,
      playerId: entry.playerId,
      playerName: entry.playerName,
      plotId: entry.plotId,
      totalScore: entry.totalScore,
      averageScore: Number(entry.averageScore.toFixed(2)),
      votesReceived: entry.votesReceived,
      submittedBuild: entry.submittedBuild,
    }));
    room.game.phase = 'results';

    // Reúne todos os participantes ao redor da construção vencedora.
    const winner = room.game.results.find((entry) => entry.submittedBuild && entry.votesReceived > 0);
    const winnerPlot = this.getPlotDefinition(winner?.plotId);
    if (winnerPlot) positionPlayersAroundPlot(room, winnerPlot, room.game.roundPlayerIds);
  }

  handleReviewPlayerDeparture(room, socketId) {
    for (const ratings of room.game.ratings.values()) ratings.delete(socketId);
    if (room.game.phase !== 'reviewing') return;

    room.game.roundPlayerIds = room.game.roundPlayerIds.filter((id) => id !== socketId);

    const oldIndex = room.game.reviewIndex;
    const departedIndex = room.game.reviewOrder.indexOf(socketId);
    const wasCurrentCandidate = departedIndex === oldIndex;
    room.game.reviewOrder = room.game.reviewOrder.filter((id) => id !== socketId);

    if (room.game.reviewOrder.length < 1) {
      this.finishReviewPhase(room);
      return;
    }

    if (wasCurrentCandidate) {
      // O próximo participante ocupa o mesmo índice do candidato que saiu.
      room.game.reviewIndex = Math.min(oldIndex, room.game.reviewOrder.length - 1);
      this.startCurrentReview(room);
      return;
    }

    if (departedIndex >= 0 && departedIndex < oldIndex) {
      // A remoção ocorreu antes do candidato atual; ajusta o índice para não pular uma construção.
      room.game.reviewIndex = Math.max(0, oldIndex - 1);
    }

    const candidateId = room.game.reviewOrder[room.game.reviewIndex];
    const ratings = room.game.ratings.get(candidateId) ?? new Map();
    const requiredVotes = room.game.roundPlayerIds.filter((id) => id !== candidateId && room.players.get(id)?.connected).length;
    if (ratings.size >= requiredVotes) {
      this.advanceReviewCandidate(room);
    }
  }

  shuffle(items) {
    const shuffled = [...items];
    for (let index = shuffled.length - 1; index > 0; index -= 1) {
      const randomIndex = Math.min(index, Math.max(0, Math.floor(this.random() * (index + 1))));
      [shuffled[index], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[index]];
    }
    return shuffled;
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
    const connectedPlayers = [...room.players.values()].filter((player) => player.connected);
    if (room.game.phase !== 'theme-voting' || connectedPlayers.length < 2) return false;
    if (room.game.votes.size < connectedPlayers.length) return false;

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
    for (const player of room.players.values()) {
      player.position = { ...getPlotSpawnPosition(this.getPlotDefinition(player.plotId)), flightMode: false };
      player.lastMovementAt = 0;
    }
    room.game.countdownTimer = this.setTimeoutFn(() => {
      room.game.countdownTimer = null;
      if (this.rooms.get(room.code) !== room || room.game.phase !== 'build-countdown') return;
      this.beginBuildPhase(room);
      this.notifyGameStateChange(room.code);
    }, this.countdownDurationMs);
  }

  beginBuildPhase(room) {
    room.game.roundPlayerIds = [...room.players.values()].filter((player) => player.connected).map((player) => player.id);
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
    room.game.reviewIntroEndsAt = this.now() + this.reviewIntroMs;
    room.game.reviewIntroTimer = this.setTimeoutFn(() => {
      room.game.reviewIntroTimer = null;
      if (this.rooms.get(room.code) !== room || room.game.phase !== 'build-ended') return;
      this.startReviewPhase(room);
      this.notifyGameStateChange(room.code);
    }, this.reviewIntroMs);
  }

  finishBuildIfExpired(room) {
    if (room.game.phase !== 'building' || this.now() < room.game.buildEndsAt) return false;
    this.finishBuildPhase(room);
    this.notifyGameStateChange(room.code);
    return true;
  }

  clearGameTimers(room) {
    for (const key of ['resultTimer', 'countdownTimer', 'buildTimer', 'reviewIntroTimer', 'reviewTimer']) {
      if (room.game[key] !== null) this.clearTimeoutFn(room.game[key]);
      room.game[key] = null;
    }
  }

  deleteRoomIfAbandoned(room) {
    if (!room || this.rooms.get(room.code) !== room) return false;
    const players = [...room.players.values()];
    const everyoneExpired = players.every((player) => !player.connected && player.reconnectExpired);
    if (!everyoneExpired) return false;

    this.clearGameTimers(room);
    for (const player of players) {
      if (player.reconnectTimer !== null) this.clearTimeoutFn(player.reconnectTimer);
      player.reconnectTimer = null;
    }
    this.rooms.delete(room.code);
    return true;
  }

  notifyGameStateChange(roomCode) {
    try {
      this.onGameStateChange(roomCode);
    } catch (error) {
      // A notificação não deve interromper a transição autoritativa da partida.
      console.error('Falha ao notificar atualização da partida:', error);
    }
  }

  getPublicPlots(rawCode, viewerSocketId = null) {
    const room = this.rooms.get(normalizeRoomCode(rawCode));
    if (!room) return [];
    const anonymous = room.game.phase === 'reviewing' && viewerSocketId !== null;

    return PLOT_DEFINITIONS.map((plot) => {
      const owner = [...room.players.values()].find((player) => player.plotId === plot.id);
      return {
        ...plot,
        ownerId: anonymous ? (owner?.id === viewerSocketId ? viewerSocketId : null) : (owner?.id ?? null),
        ownerName: anonymous ? null : (owner?.name ?? null),
        isOwnPlot: Boolean(owner && owner.id === viewerSocketId),
        floorColorId: room.plotSettings?.get(plot.id)?.floorColorId
          ?? DEFAULT_PLOT_FLOOR_COLOR_IDS[plot.index % DEFAULT_PLOT_FLOOR_COLOR_IDS.length],
        floorColor: PLOT_FLOOR_COLOR_BY_ID.get(
          room.plotSettings?.get(plot.id)?.floorColorId
            ?? DEFAULT_PLOT_FLOOR_COLOR_IDS[plot.index % DEFAULT_PLOT_FLOOR_COLOR_IDS.length],
        )?.hex ?? '#75ad4e',
        timeOfDayId: room.plotSettings?.get(plot.id)?.timeOfDayId ?? DEFAULT_PLOT_TIME_OF_DAY_ID,
        timeOfDayName: PLOT_TIME_OF_DAY_BY_ID.get(
          room.plotSettings?.get(plot.id)?.timeOfDayId ?? DEFAULT_PLOT_TIME_OF_DAY_ID,
        )?.name ?? 'Dia',
        weatherId: room.plotSettings?.get(plot.id)?.weatherId ?? DEFAULT_PLOT_WEATHER_ID,
        weatherName: PLOT_WEATHER_BY_ID.get(
          room.plotSettings?.get(plot.id)?.weatherId ?? DEFAULT_PLOT_WEATHER_ID,
        )?.name ?? 'Limpo',
        presentationBackdropId: room.plotSettings?.get(plot.id)?.presentationBackdropId
          ?? DEFAULT_PLOT_PRESENTATION_BACKDROP_ID,
        presentationBackdropName: PLOT_PRESENTATION_BACKDROP_BY_ID.get(
          room.plotSettings?.get(plot.id)?.presentationBackdropId ?? DEFAULT_PLOT_PRESENTATION_BACKDROP_ID,
        )?.name ?? 'Original',
      };
    });
  }

  updatePlotFloorColor(rawCode, socketId, rawColorId) {
    const room = this.rooms.get(normalizeRoomCode(rawCode));
    if (!room) return { ok: false, error: 'Sala não encontrada.' };

    const player = room.players.get(socketId);
    if (!player?.connected) return { ok: false, error: 'Você não pertence mais a esta sala.' };

    if (!['theme-voting', 'theme-selected', 'build-countdown', 'building'].includes(room.game.phase)) {
      return { ok: false, error: 'A cor do terreno só pode ser alterada antes ou durante a construção.' };
    }

    const color = PLOT_FLOOR_COLOR_BY_ID.get(
      typeof rawColorId === 'string' ? rawColorId.trim().toLowerCase() : '',
    );
    if (!color) return { ok: false, error: 'Cor de piso inválida.' };

    // O terreno é obtido pela identidade autenticada do socket. O cliente não
    // informa plotId e, portanto, não consegue alterar a cor de outro jogador.
    const currentSettings = room.plotSettings.get(player.plotId) ?? {};
    room.plotSettings.set(player.plotId, { ...currentSettings, floorColorId: color.id });

    return {
      ok: true,
      plotId: player.plotId,
      floorColorId: color.id,
      floorColor: color.hex,
      floorColorName: color.name,
    };
  }

  updatePlotEnvironment(rawCode, socketId, rawTimeOfDayId, rawWeatherId) {
    const room = this.rooms.get(normalizeRoomCode(rawCode));
    if (!room) return { ok: false, error: 'Sala não encontrada.' };

    const player = room.players.get(socketId);
    if (!player?.connected) return { ok: false, error: 'Você não pertence mais a esta sala.' };

    if (!['theme-voting', 'theme-selected', 'build-countdown', 'building'].includes(room.game.phase)) {
      return { ok: false, error: 'O clima e o horário só podem ser alterados antes ou durante a construção.' };
    }

    const timeOfDayId = typeof rawTimeOfDayId === 'string' ? rawTimeOfDayId.trim().toLowerCase() : '';
    const weatherId = typeof rawWeatherId === 'string' ? rawWeatherId.trim().toLowerCase() : '';
    const timeOfDay = PLOT_TIME_OF_DAY_BY_ID.get(timeOfDayId);
    const weather = PLOT_WEATHER_BY_ID.get(weatherId);
    if (!timeOfDay || !weather) return { ok: false, error: 'Horário ou clima inválido.' };

    // A propriedade do terreno é resolvida pela sessão autenticada; o cliente
    // nunca envia plotId e não consegue alterar o ambiente de outro jogador.
    const currentSettings = room.plotSettings.get(player.plotId) ?? {};
    room.plotSettings.set(player.plotId, { ...currentSettings, timeOfDayId, weatherId });

    return {
      ok: true,
      plotId: player.plotId,
      timeOfDayId,
      timeOfDayName: timeOfDay.name,
      weatherId,
      weatherName: weather.name,
    };
  }

  updatePlotPresentationBackdrop(rawCode, socketId, rawBackdropId) {
    const room = this.rooms.get(normalizeRoomCode(rawCode));
    if (!room) return { ok: false, error: 'Sala não encontrada.' };

    const player = room.players.get(socketId);
    if (!player?.connected) return { ok: false, error: 'Você não pertence mais a esta sala.' };

    if (!['theme-voting', 'theme-selected', 'build-countdown', 'building'].includes(room.game.phase)) {
      return { ok: false, error: 'O fundo da apresentação só pode ser escolhido antes ou durante a construção.' };
    }

    const backdropId = typeof rawBackdropId === 'string' ? rawBackdropId.trim().toLowerCase() : '';
    const backdrop = PLOT_PRESENTATION_BACKDROP_BY_ID.get(backdropId);
    if (!backdrop) return { ok: false, error: 'Fundo de apresentação inválido.' };

    // A propriedade é resolvida pela sessão autenticada, nunca pelo cliente.
    const currentSettings = room.plotSettings.get(player.plotId) ?? {};
    room.plotSettings.set(player.plotId, { ...currentSettings, presentationBackdropId: backdrop.id });

    return {
      ok: true,
      plotId: player.plotId,
      presentationBackdropId: backdrop.id,
      presentationBackdropName: backdrop.name,
    };
  }

  getBuildState(rawCode, socketId) {
    const room = this.rooms.get(normalizeRoomCode(rawCode));
    if (!room) return { ok: false, error: 'Sala não encontrada.' };
    const player = room.players.get(socketId);
    if (!player?.connected) return { ok: false, error: 'Você não pertence mais a esta sala.' };

    return {
      ok: true,
      state: {
        roomCode: room.code,
        playerId: socketId,
        ownPlotId: player.plotId,
        players: room.game.phase === 'reviewing'
          ? [{ id: socketId, name: '', connected: true, position: { ...player.position } }]
          : [...room.players.values()]
            .filter((candidate) => candidate.connected)
            .map((candidate) => ({
              id: candidate.id,
              name: candidate.name,
              plotId: candidate.plotId,
              connected: true,
              position: { ...candidate.position },
            })),
        plots: this.getPublicPlots(room.code, socketId),
        // During review, remove author IDs from block snapshots as well as plot metadata.
        blocks: [...room.blocks.values()]
          .filter((block) => {
            if (room.game.phase === 'reviewing') return true;
            if (room.game.phase === 'results') {
              const winner = room.game.results.find((entry) => entry.submittedBuild && entry.votesReceived > 0);
              return Boolean(winner && block.ownerId === winner.playerId);
            }
            return block.ownerId === socketId;
          })
          .map((block) => room.game.phase === 'reviewing'
            ? ({ x: block.x, y: block.y, z: block.z, blockType: block.blockType, ownerId: null, ownerName: '' })
            : ({ ...block })),
        arena: {
          bounds: { ...ARENA_BOUNDS },
          hub: { ...HUB_BOUNDS },
          plotSize: PLOT_SIZE,
        },
        maxBlocksPerPlayer: this.maxBlocksPerPlayer,
        maxBuildHeight: MAX_BUILD_HEIGHT,
        game: this.getPublicGameState(room.code, socketId),
        undoCount: room.buildHistory.get(socketId)?.length ?? 0,
      },
    };
  }

  pushBuildHistory(room, socketId, action) {
    const history = room.buildHistory.get(socketId) ?? [];
    history.push(action);
    if (history.length > MAX_UNDO_HISTORY) history.splice(0, history.length - MAX_UNDO_HISTORY);
    room.buildHistory.set(socketId, history);
    return history.length;
  }

  undoBuildAction(rawCode, socketId) {
    const room = this.rooms.get(normalizeRoomCode(rawCode));
    if (!room) return { ok: false, error: 'Sala não encontrada.' };
    const player = room.players.get(socketId);
    if (!player?.connected) return { ok: false, error: 'Você não pertence mais a esta sala.' };
    this.finishBuildIfExpired(room);
    if (room.game.phase !== 'building') {
      return { ok: false, error: 'Só é possível desfazer ações durante a construção.' };
    }

    const history = room.buildHistory.get(socketId) ?? [];
    const action = history[history.length - 1];
    if (!action) return { ok: false, error: 'Não há ações para desfazer.' };

    const key = cellKey(action.block);
    if (action.type === 'place') {
      const current = room.blocks.get(key);
      if (!current || current.ownerId !== socketId) {
        return { ok: false, error: 'A última construção não está mais disponível para desfazer.' };
      }
      room.blocks.delete(key);
      history.pop();
      room.buildHistory.set(socketId, history);
      return {
        ok: true,
        action: 'remove',
        block: { x: current.x, y: current.y, z: current.z, ownerId: current.ownerId },
        undoCount: history.length,
      };
    }

    if (action.type === 'remove') {
      const block = action.block;
      const plot = this.getPlotDefinition(player.plotId);
      if (room.blocks.has(key)) return { ok: false, error: 'O espaço já está ocupado; não foi possível restaurar o bloco.' };
      if (block.ownerId !== socketId || !isCellInsidePlot(block, plot)
        || block.y < 0 || block.y >= MAX_BUILD_HEIGHT || !ALLOWED_BLOCK_TYPES.has(block.blockType)) {
        return { ok: false, error: 'A ação anterior não pode ser restaurada com segurança.' };
      }
      const count = [...room.blocks.values()].filter((item) => item.ownerId === socketId).length;
      if (count >= this.maxBlocksPerPlayer) return { ok: false, error: 'O limite de blocos impede restaurar esta ação.' };
      room.blocks.set(key, { ...block });
      history.pop();
      room.buildHistory.set(socketId, history);
      return { ok: true, action: 'place', block: { ...block }, undoCount: history.length };
    }

    return { ok: false, error: 'Tipo de ação de histórico inválido.' };
  }

  placeBlock(rawCode, socketId, rawBlock) {
    const room = this.rooms.get(normalizeRoomCode(rawCode));
    if (!room) return { ok: false, error: 'Sala não encontrada.' };
    const player = room.players.get(socketId);
    if (!player?.connected) return { ok: false, error: 'Você não pertence mais a esta sala.' };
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
    const undoCount = this.pushBuildHistory(room, socketId, { type: 'place', block: { ...block } });
    return { ok: true, block: { ...block }, undoCount };
  }

  removeBlock(rawCode, socketId, rawCell) {
    const room = this.rooms.get(normalizeRoomCode(rawCode));
    if (!room) return { ok: false, error: 'Sala não encontrada.' };
    if (!room.players.get(socketId)?.connected) return { ok: false, error: 'Você não pertence mais a esta sala.' };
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
    const undoCount = this.pushBuildHistory(room, socketId, { type: 'remove', block: { ...block } });
    return { ok: true, block: { x: block.x, y: block.y, z: block.z, ownerId: block.ownerId }, undoCount };
  }

  getPublicRoomDirectory() {
    const joinablePhases = new Set(['theme-voting', 'build-ended', 'results']);
    const phaseLabels = {
      'theme-voting': 'Votação de tema',
      'theme-selected': 'Preparando partida',
      'build-countdown': 'Contagem regressiva',
      building: 'Construção em andamento',
      'build-ended': 'Aguardando avaliação',
      reviewing: 'Avaliação em andamento',
      results: 'Resultados da rodada',
    };

    return [...this.rooms.values()]
      .map((room) => {
        const players = [...room.players.values()];
        const connectedPlayers = players.filter((player) => player.connected);
        const host = players.find((player) => player.id === room.hostId);
        const isFull = players.length >= this.maxPlayers;
        const hasConnectedPlayers = connectedPlayers.length > 0;
        const joinable = hasConnectedPlayers && !isFull && joinablePhases.has(room.game.phase);

        return {
          code: room.code,
          hostName: host?.name ?? 'Anfitrião',
          playerCount: players.length,
          connectedPlayerCount: connectedPlayers.length,
          maxPlayers: this.maxPlayers,
          phase: room.game.phase,
          phaseLabel: phaseLabels[room.game.phase] ?? 'Sala aberta',
          themeName: room.game.selectedTheme?.name
            ?? (room.game.phase === 'theme-voting' ? 'Escolhendo tema' : 'Tema não definido'),
          joinable,
          statusLabel: !hasConnectedPlayers
            ? 'Aguardando reconexão'
            : (isFull ? 'Sala cheia' : (joinable ? 'Disponível' : 'Partida em andamento')),
          createdAt: room.createdAt,
        };
      })
      .sort((a, b) => Number(b.joinable) - Number(a.joinable) || b.createdAt - a.createdAt);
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

  resetPlotFloorColor(room, plotId) {
    if (!room?.plotSettings || !plotId) return;
    const plot = this.getPlotDefinition(plotId);
    if (!plot) return;
    room.plotSettings.set(plotId, {
      floorColorId: DEFAULT_PLOT_FLOOR_COLOR_IDS[plot.index % DEFAULT_PLOT_FLOOR_COLOR_IDS.length],
      timeOfDayId: DEFAULT_PLOT_TIME_OF_DAY_ID,
      weatherId: DEFAULT_PLOT_WEATHER_ID,
      presentationBackdropId: DEFAULT_PLOT_PRESENTATION_BACKDROP_ID,
    });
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

function createResumeToken() {
  return randomBytes(32).toString('hex');
}

function positionPlayersAroundPlot(room, plot, playerIds = []) {
  const participants = [...room.players.values()]
    .filter((player) => player.connected && playerIds.includes(player.id))
    .sort((a, b) => a.joinedAt - b.joinedAt);
  const centerX = (plot.minX + plot.maxX) / 2;
  const centerZ = (plot.minZ + plot.maxZ) / 2;
  const radius = 8.4;
  participants.forEach((player, index) => {
    const angle = (Math.PI * 2 * index) / Math.max(1, participants.length) - Math.PI / 2;
    const x = centerX + Math.cos(angle) * radius;
    const z = centerZ + Math.sin(angle) * radius;
    player.position = {
      x,
      y: 1.7,
      z,
      yaw: Math.atan2(x - centerX, z - centerZ),
      flightMode: false,
    };
    player.lastMovementAt = 0;
  });
}

function hashResumeToken(rawToken) {
  if (typeof rawToken !== 'string' || !/^[a-f0-9]{64}$/i.test(rawToken)) return null;
  return createHash('sha256').update(rawToken.toLowerCase()).digest('hex');
}

function rekeyMapEntry(map, oldKey, newKey) {
  if (!(map instanceof Map) || !map.has(oldKey)) return;
  const value = map.get(oldKey);
  map.delete(oldKey);
  map.set(newKey, value);
}

function getPlotSpawnPosition(plot) {
  const centerX = (plot.minX + plot.maxX) / 2;
  const centerZ = (plot.minZ + plot.maxZ) / 2;
  const north = plot.row === 'north';
  return {
    x: centerX,
    y: 1.7,
    z: north ? centerZ + 7 : centerZ - 7,
    yaw: north ? 0 : Math.PI,
  };
}

function normalizeAngle(angle) {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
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
  MAX_UNDO_HISTORY,
  MAX_CHAT_MESSAGE_LENGTH,
  MAX_CHAT_HISTORY,
  RECONNECT_GRACE_MS,
  PLAYER_MOVE_MIN_INTERVAL_MS,
  PLAYER_MAX_MOVEMENT_SPEED,
  PLOT_SIZE,
  PLOT_DEFINITIONS,
  ARENA_BOUNDS,
  HUB_BOUNDS,
  normalizePlayerName,
  normalizeRoomCode,
  isCellInsidePlot,
  THEMES_PER_VOTE,
  THEME_CATALOG,
  VOTE_LEVELS,
  BLOCK_CATALOG,
  PLOT_FLOOR_PALETTE,
  PLOT_TIME_OF_DAY_OPTIONS,
  PLOT_WEATHER_OPTIONS,
  PLOT_PRESENTATION_BACKDROPS,
};
