'use strict';

const path = require('node:path');
const http = require('node:http');
const express = require('express');
const { Server } = require('socket.io');
const { RoomManager, MAX_PLAYERS_PER_ROOM } = require('./src/server/room-manager');
const { getLocalNetworkAddresses } = require('./src/server/network-addresses');

const HOST = '0.0.0.0';
const DEFAULT_PORT = 3000;

function createBuildBattleServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const io = new Server(httpServer, { serveClient: true });
  const roomManager = new RoomManager({ onGameStateChange: emitRoomState });
  const lastEmittedPhaseByRoom = new Map();

  app.disable('x-powered-by');
  app.use(express.static(path.join(__dirname, 'public')));
  app.use('/vendor', express.static(path.join(__dirname, 'node_modules', 'three', 'build')));

  app.get('/api/health', (_request, response) => {
    response.json({
      ok: true,
      game: 'Voxel Build Battle',
      lanAccess: true,
      activeRooms: roomManager.countRooms(),
    });
  });

  app.get('/api/network', (_request, response) => {
    const addressInfo = httpServer.address();
    const port = typeof addressInfo === 'object' && addressInfo ? addressInfo.port : DEFAULT_PORT;
    response.setHeader('Cache-Control', 'no-store');
    response.json({
      ok: true,
      lanAccess: true,
      listeningHost: HOST,
      port,
      addresses: getLocalNetworkAddresses(port),
    });
  });

  io.on('connection', (socket) => {
    socket.emit('server:ready', { message: 'Conectado ao servidor local.' });
    socket.emit('rooms:directory', roomManager.getPublicRoomDirectory());

    socket.on('rooms:list', (_payload, acknowledge) => {
      reply(acknowledge, { ok: true, rooms: roomManager.getPublicRoomDirectory() });
    });

    socket.on('room:create', (payload, acknowledge) => {
      if (socket.data.roomCode) {
        return reply(acknowledge, { ok: false, error: 'Você já está em uma sala.' });
      }

      const result = roomManager.createRoom(socket.id, payload?.name);
      if (!result.ok) return reply(acknowledge, result);

      socket.data.roomCode = result.room.code;
      socket.join(result.room.code);
      reply(acknowledge, { ok: true, room: roomManager.getPublicState(result.room.code, socket.id), resumeToken: result.resumeToken });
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
      reply(acknowledge, { ok: true, room: roomManager.getPublicState(result.room.code, socket.id), resumeToken: result.resumeToken });
      emitRoomState(result.room.code);
      emitBuildPlots(result.room.code);
    });

    socket.on('room:resume', (payload, acknowledge) => {
      if (socket.data.roomCode) {
        return reply(acknowledge, { ok: false, error: 'Este navegador já está conectado a uma sala.' });
      }

      const result = roomManager.resumePlayer(payload?.code, socket.id, payload?.resumeToken);
      if (!result.ok) return reply(acknowledge, result);

      socket.data.roomCode = result.code;
      socket.join(result.code);
      const room = roomManager.getPublicState(result.code, socket.id);
      const buildState = roomManager.getBuildState(result.code, socket.id);
      reply(acknowledge, { ok: true, room, resumed: true, resumeToken: result.resumeToken });
      if (buildState.ok) socket.emit('build:snapshot', buildState.state);
      emitRoomState(result.code);
      emitBuildPlots(result.code);

      // Um token válido permite assumir a sessão anterior após a migração do estado.
      if (result.previousSocketId && result.previousSocketId !== socket.id) {
        const previousSocket = io.sockets.sockets.get(result.previousSocketId);
        if (previousSocket) {
          previousSocket.data.roomCode = null;
          previousSocket.disconnect(true);
        }
      }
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
      } else {
        emitRoomDirectory();
      }
    });

    socket.on('chat:send', (payload, acknowledge) => {
      const roomCode = socket.data.roomCode;
      if (!roomCode) return reply(acknowledge, { ok: false, error: 'Entre em uma sala antes de enviar mensagens.' });

      const result = roomManager.sendChatMessage(roomCode, socket.id, payload?.text);
      if (!result.ok) return reply(acknowledge, result);

      io.to(roomCode).emit('chat:message', result.message);
      reply(acknowledge, { ok: true, message: result.message });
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

    socket.on('plot:floor-color', (payload, acknowledge) => {
      const roomCode = socket.data.roomCode;
      if (!roomCode) return reply(acknowledge, { ok: false, error: 'Entre em uma sala antes de personalizar seu terreno.' });

      const result = roomManager.updatePlotFloorColor(roomCode, socket.id, payload?.colorId);
      if (!result.ok) return reply(acknowledge, result);

      reply(acknowledge, result);
      emitBuildPlots(roomCode);
    });

    socket.on('plot:presentation-backdrop', (payload, acknowledge) => {
      const roomCode = socket.data.roomCode;
      if (!roomCode) return reply(acknowledge, { ok: false, error: 'Entre em uma sala antes de escolher o fundo da apresentação.' });

      const result = roomManager.updatePlotPresentationBackdrop(
        roomCode,
        socket.id,
        payload?.backdropId,
      );
      if (!result.ok) return reply(acknowledge, result);

      reply(acknowledge, result);
      emitBuildPlots(roomCode);
    });

    socket.on('plot:environment', (payload, acknowledge) => {
      const roomCode = socket.data.roomCode;
      if (!roomCode) return reply(acknowledge, { ok: false, error: 'Entre em uma sala antes de personalizar seu terreno.' });

      const result = roomManager.updatePlotEnvironment(
        roomCode,
        socket.id,
        payload?.timeOfDayId,
        payload?.weatherId,
      );
      if (!result.ok) return reply(acknowledge, result);

      reply(acknowledge, result);
      emitBuildPlots(roomCode);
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

      // A construção é privada: cada cliente recebe somente o próprio bloco.
      socket.emit('build:block-placed', result.block);
      reply(acknowledge, { ok: true, block: result.block, undoCount: result.undoCount });
    });

    socket.on('build:remove', (payload, acknowledge) => {
      const roomCode = socket.data.roomCode;
      if (!roomCode) return reply(acknowledge, { ok: false, error: 'Entre em uma sala antes de remover blocos.' });

      const result = roomManager.removeBlock(roomCode, socket.id, payload);
      if (!result.ok) return reply(acknowledge, result);

      socket.emit('build:block-removed', result.block);
      reply(acknowledge, { ok: true, block: result.block, undoCount: result.undoCount });
    });

    socket.on('build:undo', (_payload, acknowledge) => {
      const roomCode = socket.data.roomCode;
      if (!roomCode) return reply(acknowledge, { ok: false, error: 'Entre em uma sala antes de desfazer uma ação.' });

      const result = roomManager.undoBuildAction(roomCode, socket.id);
      if (!result.ok) return reply(acknowledge, result);

      if (result.action === 'remove') socket.emit('build:block-removed', result.block);
      else socket.emit('build:block-placed', result.block);
      reply(acknowledge, { ok: true, undoCount: result.undoCount, action: result.action });
    });

    socket.on('player:move', (payload) => {
      const roomCode = socket.data.roomCode;
      if (!roomCode) return;
      const result = roomManager.updatePlayerPosition(roomCode, socket.id, payload);
      if (result?.ok && !result.skipped) socket.to(roomCode).volatile.emit('player:move', result.player);
    });

    socket.on('disconnect', () => {
      const oldCode = socket.data.roomCode;
      if (!oldCode) return;
      socket.data.roomCode = null;
      roomManager.disconnectPlayer(socket.id);
      emitRoomState(oldCode);
      emitBuildPlots(oldCode);
    });
  });

  function emitRoomState(code) {
    const publicState = roomManager.getPublicState(code);
    if (!publicState) {
      lastEmittedPhaseByRoom.delete(code);
      emitRoomDirectory();
      return;
    }
    const currentPhase = publicState.game?.phase;
    const currentShowcaseKey = currentPhase === 'reviewing'
      ? `review:${publicState.game.review?.id || publicState.game.reviewId}:${publicState.game.review?.index || 0}`
      : currentPhase === 'results'
        ? `results:${publicState.game.reviewId || publicState.game.voteRound}`
        : currentPhase;
    const previousShowcaseKey = lastEmittedPhaseByRoom.get(code);
    const showcaseChanged = currentShowcaseKey !== previousShowcaseKey
      && ['reviewing', 'results'].includes(currentPhase);
    lastEmittedPhaseByRoom.set(code, currentShowcaseKey);

    for (const socketId of roomManager.getRoomPlayerIds(code)) {
      const state = roomManager.getPublicState(code, socketId);
      if (state) io.to(socketId).emit('room:state', state);
      if (showcaseChanged) {
        const buildState = roomManager.getBuildState(code, socketId);
        if (buildState.ok) io.to(socketId).emit('build:snapshot', buildState.state);
      }
    }
    emitRoomDirectory();
  }

  function emitRoomDirectory() {
    io.emit('rooms:directory', roomManager.getPublicRoomDirectory());
  }

  function emitBuildPlots(code) {
    for (const socketId of roomManager.getRoomPlayerIds(code)) {
      const plots = roomManager.getPublicPlots(code, socketId);
      if (plots.length) io.to(socketId).emit('build:plots', plots);
    }
  }

  function emitRemovedBlocks(code, blocks) {
    const state = roomManager.getPublicState(code);
    // Durante a construção os blocos são privados por jogador. Só sincroniza
    // remoções globais quando as obras já foram reveladas na apresentação.
    if (!['reviewing', 'results'].includes(state?.game?.phase)) return;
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
    console.log(`  Neste computador: http://127.0.0.1:${port}`);
    const addresses = getLocalNetworkAddresses(port);
    if (addresses.length) {
      console.log('  Acesso pela rede local:');
      addresses.forEach(({ name, url }) => console.log(`    ${name}: ${url}`));
    } else {
      console.log('  Nenhum endereço IPv4 privado foi detectado.');
    }
    console.log(`  Verificação: http://127.0.0.1:${port}/api/health`);
    console.log('  Para convidados: use um dos endereços da rede local e escolha uma sala na lista.\n');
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


module.exports = {
  createBuildBattleServer,
  getLocalNetworkAddresses,
  HOST,
  DEFAULT_PORT,
  MAX_PLAYERS_PER_ROOM,
};
