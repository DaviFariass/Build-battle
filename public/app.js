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
    reviewPanelLobby: document.querySelector('#review-panel-lobby'),
    reviewPanelWorld: document.querySelector('#review-panel-world'),
    resultsPanel: document.querySelector('#results-panel'),
    resultsPodium: document.querySelector('#results-podium'),
    resultsRanking: document.querySelector('#results-ranking'),
    resultsTitle: document.querySelector('#results-title'),
    resultsSubtitle: document.querySelector('#results-subtitle'),
    resultsNextRoundHint: document.querySelector('#results-next-round-hint'),
    nextRoundButton: document.querySelector('#next-round-button'),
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
    reviewId: null,
    myReviewVotes: new Set(),
    reviewVoteBusy: false,
    startingNextRound: false,
    resumeInProgress: false,
    lastResumeAttemptSocketId: null,
    resumeToken: null,
    lastObservedPhase: null,
    lastCountdownSecond: null,
  };

  const ROOM_SESSION_KEY = 'voxel-build-battle-room-session';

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
      enterLobby(response.room, response.resumeToken);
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
      enterLobby(response.room, response.resumeToken);
    } catch (error) {
      setFeedback(elements.homeFeedback, error.message);
    } finally {
      setBusy(false);
    }
  }

  function enterLobby(room, resumeToken = null) {
    state.currentRoom = room;
    state.playerName = room.players?.find((player) => player.id === state.socket?.id)?.name || state.playerName;
    if (resumeToken) state.resumeToken = resumeToken;
    persistRoomSession(room, state.resumeToken);
    elements.homeView.classList.add('hidden');
    elements.lobbyView.classList.remove('hidden');
    setFeedback(elements.lobbyFeedback, '');
    renderRoom(room);
    window.voxelSettings?.animate(elements.lobbyView);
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
      if (player.connected === false) {
        role.classList.add('player-offline');
        role.textContent = '◌ Desconectado · aguardando retorno';
      } else {
        role.textContent = room.game?.phase === 'reviewing'
          ? (player.isHost ? '★ Anfitrião · Participante' : '● Participante')
          : `${player.isHost ? '★ Anfitrião' : '● Conectado'} · ${player.plotLabel || 'Terreno'}`;
      }

      info.append(name, role);
      card.append(avatar, info);
      elements.playersList.append(card);
    });

    renderThemePanel(room);
    window.dispatchEvent(new CustomEvent('voxel:players-state', { detail: room.players || [] }));
  }

  function formatClock(milliseconds) {
    const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  function handlePhaseFeedback(game) {
    if (!game?.phase) return;
    const phase = game.phase;
    const previousPhase = state.lastObservedPhase;
    if (phase !== previousPhase) {
      state.lastObservedPhase = phase;
      state.lastCountdownSecond = null;
      document.body.dataset.gamePhase = phase;

      if (previousPhase !== null) {
        const soundByPhase = {
          'theme-selected': 'theme',
          'build-countdown': 'countdown-start',
          building: 'build-start',
          'build-ended': 'finish',
          reviewing: 'review',
          results: game.results?.some((result) => Number(result.votesReceived) > 0) ? 'victory' : 'finish',
        };
        const sound = soundByPhase[phase];
        if (sound) window.voxelSettings?.play(sound);
      }

      const targetByPhase = {
        'theme-voting': '.theme-panel',
        'theme-selected': '.theme-result',
        'build-countdown': '#world-theme-banner, .theme-result',
        building: '#world-theme-banner',
        'build-ended': '#review-panel-lobby',
        reviewing: '#review-panel-lobby, #review-panel-world',
        results: '#results-panel, #world-results-overlay',
      };
      const targets = targetByPhase[phase]
        ? document.querySelectorAll(targetByPhase[phase])
        : [];
      targets.forEach((element) => {
        if (!element.classList.contains('hidden')) window.voxelSettings?.animate(element);
      });
      window.dispatchEvent(new CustomEvent('voxel:phase-transition', {
        detail: { phase, previousPhase },
      }));
    }

    if (phase === 'build-countdown' && Number.isFinite(game.countdownEndsAt)) {
      const remainingSecond = Math.ceil((game.countdownEndsAt - Date.now()) / 1000);
      if (remainingSecond >= 1 && remainingSecond <= 5 && remainingSecond !== state.lastCountdownSecond) {
        state.lastCountdownSecond = remainingSecond;
        window.voxelSettings?.play('countdown-tick');
      }
    }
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
    handlePhaseFeedback(game);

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
      elements.themeActionHint.textContent = 'Construção bloqueada. Estamos preparando a apresentação das criações.';
    } else if (game.phase === 'reviewing') {
      elements.themePhasePill.textContent = 'AVALIANDO';
      const review = game.review;
      elements.themeVoteStatus.textContent = review
        ? `Construção ${review.index} de ${review.total} · votos recebidos ${review.votedCount}/${review.requiredVotes}.`
        : 'Apresentando as construções.';
      elements.themeActionHint.textContent = 'Avalie cada construção com uma das sete categorias clássicas, de Super Poop a Legendary. O autor permanece anônimo.';
    } else if (game.phase === 'results') {
      elements.themePhasePill.textContent = 'RESULTADO';
      elements.themeVoteStatus.textContent = 'A votação terminou. O pódio da rodada está pronto.';
      elements.themeActionHint.textContent = 'Confira a classificação e aguarde o anfitrião iniciar uma nova rodada.';
    }
  }

  function renderThemePanel(room) {
    const game = room?.game;
    if (!game) return;

    if (state.themeVoteId !== game.voteId) {
      state.themeVoteId = game.voteId;
      state.myThemeVote = null;
    }
    if (state.reviewId !== game.reviewId) {
      state.reviewId = game.reviewId;
      state.myReviewVotes = new Set();
    }

    const phase = game.phase || 'lobby';
    handlePhaseFeedback(game);
    const selectedTheme = game.selectedTheme;
    elements.worldThemeBanner.classList.toggle('hidden', !selectedTheme);
    elements.worldThemeName.textContent = selectedTheme ? `${selectedTheme.emoji} ${selectedTheme.name}` : '';
    if (game.phase === 'reviewing') elements.enterWorldButton.textContent = 'Ver construção no mundo 3D →';
    else if (game.phase === 'results') elements.enterWorldButton.textContent = 'Revisitar mundo 3D →';
    else elements.enterWorldButton.textContent = 'Construir no mundo 3D →';
    elements.themeOptions.replaceChildren();
    elements.themeResult.replaceChildren();
    elements.themeOptions.classList.toggle('hidden', phase !== 'theme-voting');
    elements.themeResult.classList.toggle('hidden', phase === 'lobby' || phase === 'theme-voting');
    elements.reviewPanelLobby.classList.toggle('hidden', phase !== 'reviewing');
    elements.reviewPanelWorld.classList.toggle('hidden', phase !== 'reviewing');
    elements.resultsPanel.classList.toggle('hidden', phase !== 'results');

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
    renderReviewPanels(room);
    renderResultsPanel(room);
    window.dispatchEvent(new CustomEvent('voxel:game-state', { detail: game }));
  }

  function createReviewPanelContent(container, room, isWorldPanel) {
    const game = room?.game;
    const review = game?.review;
    container.replaceChildren();
    if (!review) return;

    const currentPlayer = room.players.find((player) => player.id === state.socket?.id);
    const isRoundParticipant = typeof review.isParticipant === 'boolean'
      ? review.isParticipant
      : Boolean(currentPlayer && review.participantPlotIds?.includes(currentPlayer.plotId));
    const isOwnBuild = typeof review.isOwnBuild === 'boolean'
      ? review.isOwnBuild
      : currentPlayer?.plotId === review.plotId;
    const alreadyVoted = Boolean(review.hasVoted) || state.myReviewVotes.has(review.plotId);

    const heading = document.createElement('div');
    heading.className = 'review-heading';
    const kicker = document.createElement('p');
    kicker.className = 'eyebrow';
    kicker.textContent = 'APRESENTAÇÃO ANÔNIMA';
    const title = document.createElement('h2');
    title.textContent = `Construção ${review.index} de ${review.total}`;
    const subtitle = document.createElement('p');
    subtitle.className = 'review-subtitle';
    subtitle.textContent = `Observe o terreno destacado no mundo 3D. O nome de quem construiu não será mostrado durante a votação.`;
    heading.append(kicker, title, subtitle);

    const status = document.createElement('div');
    status.className = 'review-status';
    status.textContent = `Votos recebidos: ${review.votedCount}/${review.requiredVotes}`;
    const timer = document.createElement('strong');
    timer.className = 'review-countdown';
    timer.dataset.reviewTimer = 'true';
    timer.textContent = formatClock(review.endsAt - Date.now());
    status.append(timer);

    const progressTrack = document.createElement('div');
    progressTrack.className = 'review-progress-track';
    progressTrack.setAttribute('role', 'progressbar');
    progressTrack.setAttribute('aria-label', 'Tempo de avaliação restante');
    progressTrack.setAttribute('aria-valuemin', '0');
    progressTrack.setAttribute('aria-valuemax', '100');
    const progressFill = document.createElement('span');
    progressFill.className = 'review-progress-fill';
    progressFill.dataset.reviewProgress = 'true';
    progressFill.dataset.startedAt = String(review.startedAt || Date.now());
    progressFill.dataset.endsAt = String(review.endsAt || Date.now());
    progressTrack.append(progressFill);

    const message = document.createElement('p');
    message.className = 'review-message';
    const controls = document.createElement('div');
    controls.className = 'review-rating-controls';

    if (!isRoundParticipant) {
      message.textContent = 'Você entrou depois do início desta rodada e não participa da avaliação. Aguarde o resultado.';
    } else if (isOwnBuild) {
      message.textContent = 'Esta é sua construção. Você não pode votar nela; aguarde os outros participantes.';
    } else if (alreadyVoted) {
      message.textContent = 'Sua nota foi registrada. Aguarde os outros jogadores para avançar à próxima construção.';
    } else {
      message.textContent = 'Qual nota esta construção merece?';
      const fallbackRatings = [
        { value: 1, id: 'super-poop', label: 'Super Poop' },
        { value: 2, id: 'poop', label: 'Poop' },
        { value: 4, id: 'meh', label: 'Meh' },
        { value: 7, id: 'ok', label: 'OK' },
        { value: 10, id: 'good', label: 'Good' },
        { value: 14, id: 'epic', label: 'Epic' },
        { value: 18, id: 'legendary', label: 'Legendary' },
      ];
      const ratings = Array.isArray(game.voteLevels) && game.voteLevels.length === 7
        ? game.voteLevels
        : fallbackRatings;
      const ratingEmojis = {
        'super-poop': '💩', poop: '💩', meh: '😐', ok: '👌', good: '👍', epic: '🔥', legendary: '⭐',
      };
      ratings.forEach(({ value: score, id, label }) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `review-rating-button rating-${id}`;
        button.disabled = state.reviewVoteBusy || !isRoundParticipant || isOwnBuild || alreadyVoted;
        button.setAttribute('aria-label', `Votar ${label}, ${score} pontos`);
        const value = document.createElement('strong');
        value.textContent = ratingEmojis[id] || '★';
        const caption = document.createElement('span');
        caption.textContent = `${label} · ${score} pts`;
        button.append(value, caption);
        button.addEventListener('click', () => castBuildVote(score));
        controls.append(button);
      });
    }

    container.append(heading, status, progressTrack, message, controls);
    container.classList.toggle('review-panel-in-world', isWorldPanel);
  }

  function renderReviewPanels(room) {
    if (room?.game?.phase !== 'reviewing') return;
    createReviewPanelContent(elements.reviewPanelLobby, room, false);
    createReviewPanelContent(elements.reviewPanelWorld, room, true);
  }

  async function castBuildVote(score) {
    const review = state.currentRoom?.game?.review;
    if (!review || state.reviewVoteBusy || state.myReviewVotes.has(review.plotId)) return;
    state.reviewVoteBusy = true;
    renderReviewPanels(state.currentRoom);
    try {
      const response = await send('review:vote', { score });
      state.myReviewVotes.add(review.plotId);
      if (response.game && state.currentRoom) state.currentRoom.game = response.game;
      window.voxelSettings?.play('vote');
      showToast('Avaliação registrada!');
    } catch (error) {
      setFeedback(elements.lobbyFeedback, error.message);
    } finally {
      state.reviewVoteBusy = false;
      if (state.currentRoom) renderRoom(state.currentRoom);
    }
  }

  function renderResultsPanel(room) {
    const game = room?.game;
    if (game?.phase !== 'results') return;
    elements.resultsPodium.replaceChildren();
    elements.resultsRanking?.replaceChildren();

    const results = Array.isArray(game.results) ? game.results : [];
    const hasEvaluations = results.some((result) => Number(result.votesReceived) > 0);
    if (elements.resultsTitle) {
      if (hasEvaluations) {
        const accent = document.createElement('span');
        accent.className = 'text-gradient';
        accent.textContent = 'construtores.';
        elements.resultsTitle.replaceChildren(document.createTextNode('O pódio dos '), accent);
      } else {
        elements.resultsTitle.textContent = 'Rodada sem avaliações.';
      }
    }
    if (elements.resultsSubtitle) {
      elements.resultsSubtitle.textContent = hasEvaluations
        ? 'As avaliações foram contabilizadas. Confira os destaques da rodada!'
        : 'Nenhuma nota foi registrada. Não houve vencedor nesta rodada.';
    }

    if (!hasEvaluations) {
      const empty = document.createElement('div');
      empty.className = 'results-empty-state';
      empty.textContent = 'Nenhuma avaliação foi recebida nesta rodada. Na próxima, confira se os botões de votação aparecem durante cada apresentação.';
      elements.resultsPodium.append(empty);
      elements.resultsRanking?.classList.add('hidden');
    } else {
      elements.resultsRanking?.classList.remove('hidden');
      const medals = ['🥇', '🥈', '🥉'];
      const labels = ['1º LUGAR', '2º LUGAR', '3º LUGAR'];
      results.slice(0, 3).forEach((result, index) => {
        const card = document.createElement('article');
        card.className = `podium-card podium-place-${index + 1}`;
        const medal = document.createElement('span');
        medal.className = 'podium-medal';
        medal.textContent = medals[index];
        const place = document.createElement('span');
        place.className = 'podium-place';
        place.textContent = labels[index];
        const name = document.createElement('strong');
        name.className = 'podium-player-name';
        name.textContent = result.playerName;
        const score = document.createElement('span');
        score.className = 'podium-score';
        score.textContent = `${Number(result.averageScore).toFixed(2)} / 18 pts`;
        const votes = document.createElement('small');
        votes.textContent = result.submittedBuild === false
          ? 'Não apresentou construção'
          : `${result.votesReceived} avaliação(ões) · ${result.totalScore} pontos`;
        card.append(medal, place, name, score, votes);
        elements.resultsPodium.append(card);
      });

      results.forEach((result) => {
        const row = document.createElement('div');
        row.className = 'ranking-row';
        const rank = document.createElement('strong');
        rank.className = 'ranking-position';
        rank.textContent = `${result.rank}º`;
        const player = document.createElement('span');
        player.className = 'ranking-player';
        player.textContent = result.playerName;
        const status = document.createElement('small');
        status.textContent = result.submittedBuild === false ? 'Sem construção' : `${result.votesReceived} votos recebidos`;
        const points = document.createElement('strong');
        points.className = 'ranking-points';
        points.textContent = `${Number(result.averageScore).toFixed(2)} / 18`;
        row.append(rank, player, status, points);
        elements.resultsRanking?.append(row);
      });
    }

    const isHost = room.hostId === state.socket?.id;
    elements.nextRoundButton.classList.toggle('hidden', !isHost);
    elements.nextRoundButton.disabled = state.startingNextRound;
    elements.nextRoundButton.textContent = state.startingNextRound ? 'Iniciando...' : 'Nova rodada →';
    elements.resultsNextRoundHint.textContent = isHost
      ? (hasEvaluations ? 'Quando estiverem prontos, inicie uma nova votação de tema.' : 'Não houve votos. Você pode iniciar uma nova rodada.')
      : 'Aguardando o anfitrião iniciar a próxima rodada.';
  }

  async function startNextRound() {
    if (state.startingNextRound) return;
    state.startingNextRound = true;
    renderResultsPanel(state.currentRoom);
    try {
      const response = await send('theme:start');
      if (state.currentRoom && response.game) state.currentRoom.game = response.game;
      state.myReviewVotes.clear();
      renderRoom(state.currentRoom);
      window.voxelSettings?.play('ui');
      showToast('Nova votação iniciada!');
    } catch (error) {
      setFeedback(elements.lobbyFeedback, error.message);
    } finally {
      state.startingNextRound = false;
      if (state.currentRoom) renderRoom(state.currentRoom);
    }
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
      window.voxelSettings?.play('vote');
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
      clearRoomSession();
      state.currentRoom = null;
      elements.lobbyView.classList.add('hidden');
      elements.homeView.classList.remove('hidden');
      window.voxelSettings?.animate(elements.homeView);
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

  function persistRoomSession(room, resumeToken) {
    if (!room?.code || !resumeToken) return;
    try {
      sessionStorage.setItem(ROOM_SESSION_KEY, JSON.stringify({
        code: room.code,
        resumeToken,
        playerName: state.playerName,
      }));
    } catch { /* O jogo continua utilizável caso o armazenamento da aba esteja bloqueado. */ }
  }

  function readRoomSession() {
    try {
      const raw = sessionStorage.getItem(ROOM_SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (typeof parsed?.code !== 'string' || typeof parsed?.resumeToken !== 'string') return null;
      return parsed;
    } catch {
      return null;
    }
  }

  function clearRoomSession() {
    state.resumeToken = null;
    try { sessionStorage.removeItem(ROOM_SESSION_KEY); } catch { /* opcional */ }
  }

  function restoreRoomSession(socketId) {
    const saved = readRoomSession();
    if (!saved || state.resumeInProgress || state.lastResumeAttemptSocketId === socketId) return;
    state.resumeInProgress = true;
    state.lastResumeAttemptSocketId = socketId;
    state.socket.timeout(8000).emit('room:resume', {
      code: saved.code,
      resumeToken: saved.resumeToken,
    }, (timeoutError, response) => {
      state.resumeInProgress = false;
      if (state.socket?.id !== socketId) return;
      if (timeoutError || !response?.ok || !response.room) {
        clearRoomSession();
        if (!state.currentRoom) {
          setFeedback(elements.homeFeedback,
            response?.error || 'Não foi possível restaurar a sala. Entre novamente pelo código.');
        }
        return;
      }

      state.resumeToken = response.resumeToken || saved.resumeToken;
      state.playerName = saved.playerName || state.playerName;
      if (!state.currentRoom) enterLobby(response.room, state.resumeToken);
      else {
        state.currentRoom = response.room;
        persistRoomSession(response.room, state.resumeToken);
        renderRoom(response.room);
      }
      showToast('Conexão restaurada. Seu terreno e suas construções foram preservados.');
    });
  }

  function connect() {
    if (typeof window.io !== 'function') {
      setConnection('disconnected', 'Biblioteca de conexão indisponível');
      setFeedback(elements.homeFeedback, 'Não foi possível carregar a conexão local. Atualize a página.');
      return;
    }

    state.socket = window.io({ transports: ['websocket', 'polling'] });

    state.socket.on('connect', () => {
      setConnection('connected', 'Servidor local conectado');
      restoreRoomSession(state.socket.id);
    });
    state.socket.on('disconnect', () => {
      setConnection('disconnected', 'Conexão com o servidor perdida');
      if (state.currentRoom) {
        setFeedback(elements.lobbyFeedback, 'Conexão perdida. Tentando restaurar sua presença na sala…', 'success');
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
  elements.nextRoundButton.addEventListener('click', startNextRound);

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
    if (state.currentRoom?.game) {
      updateGamePhaseLabels(state.currentRoom);
      document.querySelectorAll('[data-review-timer]').forEach((node) => {
        const endsAt = state.currentRoom.game.review?.endsAt;
        node.textContent = endsAt ? formatClock(endsAt - Date.now()) : '00:00';
      });
      document.querySelectorAll('[data-review-progress]').forEach((node) => {
        const startedAt = Number(node.dataset.startedAt) || Date.now();
        const endsAt = Number(node.dataset.endsAt) || Date.now();
        const duration = Math.max(1, endsAt - startedAt);
        const progress = Math.max(0, Math.min(100, ((Date.now() - startedAt) / duration) * 100));
        node.style.width = `${progress}%`;
        node.parentElement?.setAttribute('aria-valuenow', String(Math.round(progress)));
      });
    }
  }, 250);
})();
