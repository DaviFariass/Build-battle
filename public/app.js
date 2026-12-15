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
    themePhasePill: document.querySelector('#theme-phase-pill'),
    themeVoteStatus: document.querySelector('#theme-vote-status'),
    themeOptions: document.querySelector('#theme-options'),
    themeResult: document.querySelector('#theme-result'),
    themeActionHint: document.querySelector('#theme-action-hint'),
    worldThemeBanner: document.querySelector('#world-theme-banner'),
    worldThemeName: document.querySelector('#world-theme-name'),
    enterWorldButton: document.querySelector('#enter-world-button'),
    toast: document.querySelector('#toast'),
  };

  const state = {
    socket: null,
    currentRoom: null,
    playerName: '',
    busy: false,
    toastTimer: null,
    themeVoteId: null,
    myThemeVote: null,
    themeVoteBusy: false,
    gameClockTimer: null,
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
      role.textContent = `${player.isHost ? '★ Anfitrião' : '● Conectado'} · ${player.plotLabel || 'Terreno'}`;

      info.append(name, role);
      card.append(avatar, info);
      elements.playersList.append(card);
    });

    renderThemePanel(room);
  }

  function formatClock(milliseconds) {
    const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  function getPhaseDeadline(game) {
    if (!game) return null;
    if (game.phase === 'theme-selected') return game.resultEndsAt;
    if (game.phase === 'build-countdown') return game.countdownEndsAt;
    if (game.phase === 'building') return game.buildEndsAt;
    return null;
  }

  function updateGamePhaseLabels(room = state.currentRoom) {
    const game = room?.game;
    if (!game) return;

    const deadline = getPhaseDeadline(game);
    const remaining = deadline ? Math.max(0, deadline - Date.now()) : 0;

    if (game.phase === 'theme-selected') {
      elements.themePhasePill.textContent = 'TEMA DEFINIDO';
      elements.themeVoteStatus.textContent = `Tema escolhido: ${game.selectedTheme?.name || 'pronto'}. A construção começa em ${formatClock(remaining)}.`;
      elements.themeActionHint.textContent = 'Prepare suas ideias. A contagem regressiva começará automaticamente para todos.';
    } else if (game.phase === 'build-countdown') {
      elements.themePhasePill.textContent = 'PREPARE-SE';
      elements.themeVoteStatus.textContent = `A construção começa em ${formatClock(remaining)}.`;
      elements.themeActionHint.textContent = 'Entre no mundo 3D e fique pronto. Os blocos serão liberados quando a contagem chegar a zero.';
    } else if (game.phase === 'building') {
      elements.themePhasePill.textContent = 'CONSTRUINDO';
      elements.themeVoteStatus.textContent = `Tempo restante: ${formatClock(remaining)} · duração da rodada: 05:00.`;
      elements.themeActionHint.textContent = 'A construção está liberada! O tempo será encerrado automaticamente para todos.';
    } else if (game.phase === 'build-ended') {
      elements.themePhasePill.textContent = 'TEMPO ENCERRADO';
      elements.themeVoteStatus.textContent = 'O tempo de construção terminou para todos os jogadores.';
      elements.themeActionHint.textContent = 'Construção bloqueada. A próxima etapa do jogo será a apresentação e votação das criações.';
    }
  }

  function renderThemePanel(room) {
    const game = room?.game;
    if (!game) return;

    if (state.themeVoteId !== game.voteId) {
      state.themeVoteId = game.voteId;
      state.myThemeVote = null;
    }

    const phase = game.phase || 'lobby';
    const selectedTheme = game.selectedTheme;
    elements.worldThemeBanner.classList.toggle('hidden', !selectedTheme);
    elements.worldThemeName.textContent = selectedTheme ? `${selectedTheme.emoji} ${selectedTheme.name}` : '';
    elements.themeOptions.replaceChildren();
    elements.themeResult.replaceChildren();
    elements.themeOptions.classList.toggle('hidden', phase !== 'theme-voting');
    elements.themeResult.classList.toggle('hidden', phase === 'lobby' || phase === 'theme-voting');

    if (phase === 'lobby') {
      elements.themePhasePill.textContent = 'PREPARANDO';
      elements.themeVoteStatus.textContent = 'A votação será aberta assim que a sala receber as opções.';
      elements.themeActionHint.textContent = 'Aguarde a atualização da sala.';
      window.dispatchEvent(new CustomEvent('voxel:game-state', { detail: game }));
      return;
    }

    if (phase === 'theme-voting') {
      game.options.forEach((option) => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'theme-option';
        card.disabled = Boolean(state.myThemeVote) || state.themeVoteBusy;
        if (state.myThemeVote === option.id) card.classList.add('is-my-vote');
        card.setAttribute('aria-pressed', String(state.myThemeVote === option.id));

        const icon = document.createElement('span');
        icon.className = 'theme-option-icon';
        icon.textContent = option.emoji;
        icon.setAttribute('aria-hidden', 'true');

        const name = document.createElement('strong');
        name.className = 'theme-option-name';
        name.textContent = option.name;

        const description = document.createElement('span');
        description.className = 'theme-option-description';
        description.textContent = option.description;

        const footer = document.createElement('span');
        footer.className = 'theme-option-footer';
        footer.textContent = `${option.votes} ${option.votes === 1 ? 'voto' : 'votos'}`;
        if (state.myThemeVote === option.id) footer.textContent += ' · SEU VOTO';

        card.append(icon, name, description, footer);
        card.addEventListener('click', () => castThemeVote(option.id));
        elements.themeOptions.append(card);
      });

      elements.themePhasePill.textContent = 'ESCOLHA SEU TEMA';
      elements.themeVoteStatus.textContent = `Votos registrados: ${game.votedCount}/${game.playerCount}`;
      if (state.myThemeVote && room.playerCount < 2) {
        elements.themeActionHint.textContent = 'Seu voto foi registrado. Estamos aguardando pelo menos mais um jogador entrar na sala.';
      } else if (state.myThemeVote) {
        elements.themeActionHint.textContent = `Seu voto foi registrado. Aguarde os outros jogadores (${game.votedCount}/${game.playerCount}). O tema será definido automaticamente quando todos votarem.`;
      } else if (room.playerCount < 2) {
        elements.themeActionHint.textContent = 'Você já pode escolher. Depois do voto, aguarde outro jogador entrar; o resultado precisa de pelo menos 2 participantes.';
      } else {
        elements.themeActionHint.textContent = 'Escolha uma opção. Depois de votar, você aguardará os demais jogadores. A votação termina automaticamente quando todos votarem.';
      }
      window.dispatchEvent(new CustomEvent('voxel:game-state', { detail: game }));
      return;
    }

    const winner = game.selectedTheme;
    if (winner) {
      const kicker = document.createElement('span');
      kicker.className = 'theme-result-kicker';
      kicker.textContent = winner.tied ? 'EMPATE · DESEMPATE ALEATÓRIO' : 'TEMA ESCOLHIDO';
      const title = document.createElement('strong');
      title.className = 'theme-result-title';
      title.textContent = `${winner.emoji} ${winner.name}`;
      const detail = document.createElement('span');
      detail.className = 'theme-result-detail';
      detail.textContent = winner.tied
        ? `O sorteio resolveu o empate entre as opções mais votadas. ${winner.votes} voto(s) para cada opção empatada.`
        : `${winner.description} · ${winner.votes} ${winner.votes === 1 ? 'voto' : 'votos'}.`;
      elements.themeResult.append(kicker, title, detail);
    }

    updateGamePhaseLabels(room);
    window.dispatchEvent(new CustomEvent('voxel:game-state', { detail: game }));
  }

  async function castThemeVote(themeId) {
    if (state.myThemeVote) return;
    state.themeVoteBusy = true;
    renderThemePanel(state.currentRoom);
    try {
      const response = await send('theme:vote', { themeId });
      state.myThemeVote = themeId;
      if (state.currentRoom && response.game) state.currentRoom.game = response.game;
      renderThemePanel(state.currentRoom);
      showToast('Voto registrado!');
    } catch (error) {
      setFeedback(elements.lobbyFeedback, error.message);
    } finally {
      state.themeVoteBusy = false;
      renderThemePanel(state.currentRoom);
    }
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

  // O módulo 3D consulta o mesmo socket e a sala ativa para solicitar o estado dos terrenos.
  window.voxelBuildBattle = {
    get socket() { return state.socket; },
    get currentRoom() { return state.currentRoom; },
  };

  connect();
  updateActionAvailability();
  state.gameClockTimer = window.setInterval(() => {
    if (state.currentRoom?.game) updateGamePhaseLabels(state.currentRoom);
  }, 250);
})();
