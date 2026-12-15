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
  const roomManager = new RoomManager();

  app.disable('x-powered-by');
  app.use(express.static(path.join(__dirname, 'public')));

  // Serve Three.js from node_modules so the game has no runtime CDN dependency.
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
    });

    socket.on('room:leave', (_payload, acknowledge) => {
      const oldCode = socket.data.roomCode;
      if (!oldCode) return reply(acknowledge, { ok: true });

      socket.leave(oldCode);
      socket.data.roomCode = null;
      roomManager.removePlayer(socket.id);
      reply(acknowledge, { ok: true });
      emitRoomState(oldCode);
    });

    socket.on('disconnect', () => {
      const oldCode = socket.data.roomCode;
      if (!oldCode) return;
      socket.data.roomCode = null;
      roomManager.removePlayer(socket.id);
      emitRoomState(oldCode);
    });
  });

  function emitRoomState(code) {
    const state = roomManager.getPublicState(code);
    if (state) io.to(code).emit('room:state', state);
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
