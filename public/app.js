'use strict';

(() => {
  const elements = {
    connectionPill: document.querySelector('#connection-pill'),
    connectionLabel: document.querySelector('#connection-label'),
    homeView: document.querySelector('#home-view'),
    lobbyView: document.querySelector('#lobby-view'),
    playerName: document.querySelector('#player-name'),
    createButton: document.querySelector('#create-room-button'),
    joinForm: document.querySelector('#join-room-form'),
    joinButton: document.querySelector('#join-room-button'),
    roomCodeInput: document.querySelector('#room-code-input'),
    homeFeedback: document.querySelector('#home-feedback'),
    lobbyFeedback: document.querySelector('#lobby-feedback'),
    roomCodeValue: document.querySelector('#room-code-value'),
    copyCodeButton: document.querySelector('#copy-code-button'),
    playerCount: document.querySelector('#player-count'),
    playersList: document.querySelector('#players-list'),
    leaveRoomButton: document.querySelector('#leave-room-button'),
    toast: document.querySelector('#toast'),
  };

  const state = {
    socket: null,
    currentRoom: null,
    playerName: '',
    busy: false,
    toastTimer: null,
  };

  function setConnection(status, message) {
    elements.connectionPill.classList.toggle('connected', status === 'connected');
    elements.connectionPill.classList.toggle('disconnected', status === 'disconnected');
    elements.connectionLabel.textContent = message;
    updateActionAvailability();
  }

  function updateActionAvailability() {
    const connected = Boolean(state.socket?.connected);
    elements.createButton.disabled = !connected || state.busy;
    elements.joinButton.disabled = !connected || state.busy;
    elements.playerName.disabled = !connected || state.busy;
    elements.roomCodeInput.disabled = !connected || state.busy;
  }

  function setBusy(isBusy) {
    state.busy = isBusy;
    updateActionAvailability();
    elements.createButton.textContent = isBusy ? 'Aguarde...' : 'Criar sala →';
    elements.joinButton.textContent = isBusy ? 'Aguarde...' : 'Entrar →';
  }

  function setFeedback(target, message, kind = 'error') {
    target.textContent = message;
    target.classList.toggle('success', kind === 'success');
  }

  function getPlayerName() {
    const name = elements.playerName.value.replace(/\s+/g, ' ').trim();
    if (name.length < 2 || name.length > 16) {
      throw new Error('Seu apelido precisa ter entre 2 e 16 caracteres.');
    }
    return name;
  }

  function send(eventName, payload = {}) {
    return new Promise((resolve, reject) => {
      if (!state.socket?.connected) {
        reject(new Error('O servidor local não está conectado.'));
        return;
      }

      state.socket.timeout(7000).emit(eventName, payload, (timeoutError, response) => {
        if (timeoutError) {
          reject(new Error('O servidor demorou para responder. Tente novamente.'));
          return;
        }
        if (!response?.ok) {
          reject(new Error(response?.error || 'Não foi possível concluir a ação.'));
          return;
        }
        resolve(response);
      });
    });
  }

  async function createRoom() {
    setFeedback(elements.homeFeedback, '');
    try {
      state.playerName = getPlayerName();
      setBusy(true);
      const response = await send('room:create', { name: state.playerName });
      enterLobby(response.room);
    } catch (error) {
      setFeedback(elements.homeFeedback, error.message);
    } finally {
      setBusy(false);
    }
  }

  async function joinRoom(event) {
    event.preventDefault();
    setFeedback(elements.homeFeedback, '');
    try {
      state.playerName = getPlayerName();
      const code = elements.roomCodeInput.value.trim().toUpperCase();
      if (code.length !== 6) throw new Error('Digite o código de 6 caracteres da sala.');
      setBusy(true);
      const response = await send('room:join', { code, name: state.playerName });
      enterLobby(response.room);
    } catch (error) {
      setFeedback(elements.homeFeedback, error.message);
    } finally {
      setBusy(false);
    }
  }

  function enterLobby(room) {
    state.currentRoom = room;
    elements.homeView.classList.add('hidden');
    elements.lobbyView.classList.remove('hidden');
    setFeedback(elements.lobbyFeedback, '');
    renderRoom(room);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderRoom(room) {
    if (!room) return;
    state.currentRoom = room;
    elements.roomCodeValue.textContent = room.code;
    elements.playerCount.textContent = `${room.playerCount}/${room.maxPlayers}`;
    elements.playersList.replaceChildren();

    room.players.forEach((player) => {
      const card = document.createElement('article');
      card.className = 'player-card';

      const avatar = document.createElement('div');
      avatar.className = 'player-avatar';
      avatar.textContent = getInitials(player.name);
      avatar.setAttribute('aria-hidden', 'true');

      const info = document.createElement('div');
      info.className = 'player-info';

      const name = document.createElement('span');
      name.className = 'player-name';
      name.textContent = player.name;
      if (player.id === state.socket.id) {
        const you = document.createElement('small');
        you.className = 'you-tag';
        you.textContent = 'VOCÊ';
        name.append(' ', you);
      }

      const role = document.createElement('span');
      role.className = player.isHost ? 'player-role player-host' : 'player-role';
      role.textContent = player.isHost ? '★ Anfitrião' : '● Conectado';

      info.append(name, role);
      card.append(avatar, info);
      elements.playersList.append(card);
    });
  }

  async function leaveRoom() {
    elements.leaveRoomButton.disabled = true;
    try {
      await send('room:leave');
      state.currentRoom = null;
      elements.lobbyView.classList.add('hidden');
      elements.homeView.classList.remove('hidden');
      setFeedback(elements.homeFeedback, 'Você saiu da sala.', 'success');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      setFeedback(elements.lobbyFeedback, error.message);
    } finally {
      elements.leaveRoomButton.disabled = false;
    }
  }

  async function copyRoomCode() {
    const code = state.currentRoom?.code;
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      showToast('Código copiado! Envie para seus amigos.');
    } catch {
      showToast(`Código da sala: ${code}`);
    }
  }

  function showToast(message) {
    window.clearTimeout(state.toastTimer);
    elements.toast.textContent = message;
    elements.toast.classList.add('visible');
    state.toastTimer = window.setTimeout(() => elements.toast.classList.remove('visible'), 2600);
  }

  function getInitials(name) {
    return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
  }

  function connect() {
    if (typeof window.io !== 'function') {
      setConnection('disconnected', 'Biblioteca de conexão indisponível');
      setFeedback(elements.homeFeedback, 'Não foi possível carregar a conexão local. Atualize a página.');
      return;
    }

    state.socket = window.io({ transports: ['websocket', 'polling'] });

    state.socket.on('connect', () => setConnection('connected', 'Servidor local conectado'));
    state.socket.on('disconnect', () => {
      setConnection('disconnected', 'Conexão com o servidor perdida');
      if (state.currentRoom) {
        setFeedback(elements.lobbyFeedback, 'A conexão foi perdida. Volte ao início e entre novamente na sala.');
      }
    });
    state.socket.on('connect_error', () => setConnection('disconnected', 'Servidor local indisponível'));
    state.socket.on('room:state', (room) => {
      if (state.currentRoom?.code === room.code) renderRoom(room);
    });
  }

  elements.createButton.addEventListener('click', createRoom);
  elements.joinForm.addEventListener('submit', joinRoom);
  elements.roomCodeInput.addEventListener('input', () => {
    elements.roomCodeInput.value = elements.roomCodeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  });
  elements.leaveRoomButton.addEventListener('click', leaveRoom);
  elements.copyCodeButton.addEventListener('click', copyRoomCode);

  try {
    const savedName = localStorage.getItem('voxel-build-battle-player-name');
    if (savedName) elements.playerName.value = savedName;
  } catch { /* O jogo funciona mesmo quando o armazenamento local está bloqueado. */ }

  elements.playerName.addEventListener('change', () => {
    try { localStorage.setItem('voxel-build-battle-player-name', elements.playerName.value); } catch { /* opcional */ }
  });

  connect();
  updateActionAvailability();
})();
