'use strict';

const MAX_PLAYERS_PER_ROOM = 8;
const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_LENGTH = 6;
const MIN_NAME_LENGTH = 2;
const MAX_NAME_LENGTH = 16;

class RoomManager {
  constructor(options = {}) {
    this.rooms = new Map();
    this.maxPlayers = options.maxPlayers ?? MAX_PLAYERS_PER_ROOM;
    this.codeGenerator = options.codeGenerator ?? (() => createRoomCode());
  }

  createRoom(socketId, rawName) {
    const name = normalizePlayerName(rawName);
    if (!name) return { ok: false, error: `O nome deve ter entre ${MIN_NAME_LENGTH} e ${MAX_NAME_LENGTH} caracteres.` };

    const code = this.createUniqueCode();
    const now = Date.now();
    const room = {
      code,
      hostId: socketId,
      createdAt: now,
      players: new Map(),
    };

    room.players.set(socketId, { id: socketId, name, joinedAt: now });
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
    if (room.players.size >= this.maxPlayers) return { ok: false, error: 'Essa sala já está cheia.' };

    const nameAlreadyUsed = [...room.players.values()].some(
      (player) => player.name.toLocaleLowerCase('pt-BR') === name.toLocaleLowerCase('pt-BR'),
    );
    if (nameAlreadyUsed) return { ok: false, error: 'Esse nome já está sendo usado na sala.' };

    room.players.set(socketId, { id: socketId, name, joinedAt: Date.now() });
    return { ok: true, room };
  }

  removePlayer(socketId) {
    for (const [code, room] of this.rooms.entries()) {
      if (!room.players.has(socketId)) continue;

      room.players.delete(socketId);
      let hostChanged = false;

      if (room.players.size === 0) {
        this.rooms.delete(code);
        return { code, deleted: true, hostChanged: false };
      }

      if (room.hostId === socketId) {
        const nextHost = [...room.players.values()].sort((a, b) => a.joinedAt - b.joinedAt)[0];
        room.hostId = nextHost.id;
        hostChanged = true;
      }

      return { code, deleted: false, hostChanged };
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
      }));

    return {
      code: room.code,
      hostId: room.hostId,
      players,
      playerCount: players.length,
      maxPlayers: this.maxPlayers,
    };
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
  normalizePlayerName,
  normalizeRoomCode,
};
