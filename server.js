'use strict';

const path = require('node:path');
const http = require('node:http');
const express = require('express');
const { Server } = require('socket.io');
const { RoomManager, MAX_PLAYERS_PER_ROOM } = require('./src/server/room-manager');

const HOST = '127.0.0.1';
const DEFAULT_PORT = 3000;

function createBuildBattleServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const io = new Server(httpServer, { serveClient: true });
  const roomManager = new RoomManager({ onGameStateChange: emitRoomState });

  app.disable('x-powered-by');
  app.use(express.static(path.join(__dirname, 'public')));
  app.use('/vendor', express.static(path.join(__dirname, 'node_modules', 'three', 'build')));

  app.get('/api/health', (_request, response) => {
    response.json({
      ok: true,
      game: 'Voxel Build Battle',
      localOnly: true,
      activeRooms: roomManager.countRooms(),
    });
  });

  io.on('connection', (socket) => {
    socket.emit('server:ready', { message: 'Conectado ao servidor local.' });

    socket.on('room:create', (payload, acknowledge) => {
      if (socket.data.roomCode) {
        return reply(acknowledge, { ok: false, error: 'Você já está em uma sala.' });
      }

      const result = roomManager.createRoom(socket.id, payload?.name);
      if (!result.ok) return reply(acknowledge, result);

      socket.data.roomCode = result.room.code;
      socket.join(result.room.code);
      reply(acknowledge, { ok: true, room: roomManager.getPublicState(result.room.code) });
      emitRoomState(result.room.code);
      emitBuildPlots(result.room.code);
    });

    socket.on('room:join', (payload, acknowledge) => {
      if (socket.data.roomCode) {
        return reply(acknowledge, { ok: false, error: 'Você já está em uma sala.' });
      }

      const result = roomManager.joinRoom(payload?.code, socket.id, payload?.name);
      if (!result.ok) return reply(acknowledge, result);

      socket.data.roomCode = result.room.code;
      socket.join(result.room.code);
      reply(acknowledge, { ok: true, room: roomManager.getPublicState(result.room.code) });
      emitRoomState(result.room.code);
      emitBuildPlots(result.room.code);
    });

    socket.on('room:leave', (_payload, acknowledge) => {
      const oldCode = socket.data.roomCode;
      if (!oldCode) return reply(acknowledge, { ok: true });

      socket.leave(oldCode);
      socket.data.roomCode = null;
      const departure = roomManager.removePlayer(socket.id);
      reply(acknowledge, { ok: true });
      if (departure && !departure.deleted) {
        emitRemovedBlocks(oldCode, departure.removedBlocks);
        emitRoomState(oldCode);
        emitBuildPlots(oldCode);
      }
    });

    socket.on('theme:start', (_payload, acknowledge) => {
      const roomCode = socket.data.roomCode;
      if (!roomCode) return reply(acknowledge, { ok: false, error: 'Entre em uma sala antes de iniciar a votação.' });

      const result = roomManager.startThemeVote(roomCode, socket.id);
      if (!result.ok) return reply(acknowledge, result);

      reply(acknowledge, result);
      if (result.removedBlocks?.length) io.to(roomCode).emit('build:reset', { reason: 'new-round' });
      emitRoomState(roomCode);
    });

    socket.on('theme:vote', (payload, acknowledge) => {
      const roomCode = socket.data.roomCode;
      if (!roomCode) return reply(acknowledge, { ok: false, error: 'Entre em uma sala antes de votar.' });

      const result = roomManager.voteTheme(roomCode, socket.id, payload?.themeId);
      if (!result.ok) return reply(acknowledge, result);

      reply(acknowledge, result);
      emitRoomState(roomCode);
    });

    socket.on('review:vote', (payload, acknowledge) => {
      const roomCode = socket.data.roomCode;
      if (!roomCode) return reply(acknowledge, { ok: false, error: 'Entre em uma sala antes de avaliar uma construção.' });

      const result = roomManager.voteOnBuild(roomCode, socket.id, payload?.score);
      if (!result.ok) return reply(acknowledge, result);

      reply(acknowledge, result);
      emitRoomState(roomCode);
    });

    socket.on('build:request-state', (_payload, acknowledge) => {
      const roomCode = socket.data.roomCode;
      if (!roomCode) return reply(acknowledge, { ok: false, error: 'Entre em uma sala antes de abrir seu terreno.' });
      const result = roomManager.getBuildState(roomCode, socket.id);
      reply(acknowledge, result);
    });

    socket.on('build:place', (payload, acknowledge) => {
      const roomCode = socket.data.roomCode;
      if (!roomCode) return reply(acknowledge, { ok: false, error: 'Entre em uma sala antes de construir.' });

      const result = roomManager.placeBlock(roomCode, socket.id, payload);
      if (!result.ok) return reply(acknowledge, result);

      io.to(roomCode).emit('build:block-placed', result.block);
      reply(acknowledge, { ok: true, block: result.block });
    });

    socket.on('build:remove', (payload, acknowledge) => {
      const roomCode = socket.data.roomCode;
      if (!roomCode) return reply(acknowledge, { ok: false, error: 'Entre em uma sala antes de remover blocos.' });

      const result = roomManager.removeBlock(roomCode, socket.id, payload);
      if (!result.ok) return reply(acknowledge, result);

      io.to(roomCode).emit('build:block-removed', result.block);
      reply(acknowledge, { ok: true, block: result.block });
    });

    socket.on('disconnect', () => {
      const oldCode = socket.data.roomCode;
      if (!oldCode) return;
      socket.data.roomCode = null;
      const departure = roomManager.removePlayer(socket.id);
      if (departure && !departure.deleted) {
        emitRemovedBlocks(oldCode, departure.removedBlocks);
        emitRoomState(oldCode);
        emitBuildPlots(oldCode);
      }
    });
  });

  function emitRoomState(code) {
    const state = roomManager.getPublicState(code);
    if (state) io.to(code).emit('room:state', state);
  }

  function emitBuildPlots(code) {
    const plots = roomManager.getPublicPlots(code);
    if (plots.length) io.to(code).emit('build:plots', plots);
  }

  function emitRemovedBlocks(code, blocks) {
    for (const block of blocks ?? []) io.to(code).emit('build:block-removed', block);
  }

  return { app, httpServer, io, roomManager };
}

function reply(acknowledge, result) {
  if (typeof acknowledge === 'function') acknowledge(result);
}

if (require.main === module) {
  const port = Number.parseInt(process.env.PORT || String(DEFAULT_PORT), 10);
  const { httpServer } = createBuildBattleServer();

  httpServer.listen(port, HOST, () => {
    console.log('\n  Voxel Build Battle');
    console.log(`  Jogo local: http://${HOST}:${port}`);
    console.log(`  Verificação: http://${HOST}:${port}/api/health`);
    console.log('  Acesso limitado a este computador (127.0.0.1).\n');
  });

  httpServer.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      console.error(`A porta ${port} já está em uso. Feche o outro servidor ou escolha outra porta.`);
    } else {
      console.error('Não foi possível iniciar o servidor:', error.message);
    }
    process.exitCode = 1;
  });
}

module.exports = { createBuildBattleServer, HOST, DEFAULT_PORT, MAX_PLAYERS_PER_ROOM };
