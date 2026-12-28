import * as THREE from '/vendor/three.module.js';
import { BLOCK_CHUNK_HEIGHT, BLOCK_CHUNK_SIZE, getBlockBucketKey, getBlockChunkCoordinates } from './block-chunk-utils.js';
import { getAvatarAnimationPose, isDoubleTap, SPACE_DOUBLE_TAP_WINDOW_MS } from './avatar-motion.mjs';

(() => {
  const lobbyView = document.querySelector('#lobby-view');
  const worldView = document.querySelector('#world-view');
  const enterButton = document.querySelector('#enter-world-button');
  const exitButton = document.querySelector('#exit-world-button');
  const canvasHost = document.querySelector('#world-canvas-host');
  const worldFrame = document.querySelector('#world-frame');
  const statusLabel = document.querySelector('#world-status');
  const startHint = document.querySelector('#world-start-hint');
  const worldResultsOverlay = document.querySelector('#world-results-overlay');
  const worldResultsLobbyButton = document.querySelector('#world-results-lobby-button');
  const hotbar = document.querySelector('#world-hotbar');
  const blockNameLabel = document.querySelector('#selected-block-name');
  const blockCountLabel = document.querySelector('#world-block-count');
  const blockCountFill = document.querySelector('#world-block-count-fill');
  const inventoryToggle = document.querySelector('#inventory-toggle');
  const inventoryPanel = document.querySelector('#block-inventory-panel');
  const inventoryClose = document.querySelector('#inventory-close');
  const inventoryCategories = document.querySelector('#inventory-categories');
  const inventoryItems = document.querySelector('#inventory-items');
  const plotColorToggle = document.querySelector('#plot-color-toggle');
  const plotColorPanel = document.querySelector('#plot-color-panel');
  const plotColorClose = document.querySelector('#plot-color-close');
  const plotColorOptions = document.querySelector('#plot-color-options');
  const plotEnvironmentToggle = document.querySelector('#plot-environment-toggle');
  const plotEnvironmentPanel = document.querySelector('#plot-environment-panel');
  const plotEnvironmentClose = document.querySelector('#plot-environment-close');
  const plotTimeOptions = document.querySelector('#plot-time-options');
  const plotWeatherOptions = document.querySelector('#plot-weather-options');
  const plotBackdropOptions = document.querySelector('#plot-backdrop-options');
  const undoButton = document.querySelector('#undo-build-button');
  const movementModeLabel = document.querySelector('#world-movement-mode');
  const worldPhaseLabel = document.querySelector('#world-phase-label');
  const worldHudThemeName = document.querySelector('#world-hud-theme-name');
  const worldTimeLeft = document.querySelector('#world-time-left');
  const worldTimerTop = document.querySelector('#world-timer-top');
  const worldTimerPhase = document.querySelector('#world-timer-phase');
  const worldTimerProgressFill = document.querySelector('#world-timer-progress-fill');
  const worldTimerProgressTrack = document.querySelector('#world-timer-progress-track');
  const worldPlayerCount = document.querySelector('#world-player-count');
  const buildFeedback = document.querySelector('#build-feedback');
  const plotNameLabel = document.querySelector('#world-plot-name');
  const worldResultsWinner = document.querySelector('#world-results-winner');
  const worldResultsDetail = document.querySelector('#world-results-detail');
  const lobbyFeedback = document.querySelector('#lobby-feedback');

  if (!lobbyView || !worldView || !enterButton || !exitButton || !canvasHost) return;

  let activeWorld = null;

  enterButton.addEventListener('click', async () => {
    const socket = window.voxelBuildBattle?.socket;
    if (!socket?.connected) {
      if (lobbyFeedback) lobbyFeedback.textContent = 'Conecte-se novamente à sala antes de abrir os terrenos.';
      return;
    }

    window.voxelWorldWindow?.openFullscreen();
    enterButton.disabled = true;
    const originalLabel = enterButton.textContent;
    enterButton.textContent = 'Carregando terrenos...';
    try {
      const response = await new Promise((resolve, reject) => {
        socket.timeout(7000).emit('build:request-state', {}, (timeoutError, result) => {
          if (timeoutError) return reject(new Error('O servidor demorou para carregar os terrenos.'));
          if (!result?.ok) return reject(new Error(result?.error || 'Não foi possível carregar seu terreno.'));
          resolve(result);
        });
      });
      lobbyView.classList.add('hidden');
      worldView.classList.remove('hidden');
      window.voxelSettings?.animate(worldView);
      activeWorld = createWorld(response.state);
    } catch (error) {
      window.voxelWorldWindow?.returnToPage();
      if (lobbyFeedback) lobbyFeedback.textContent = error.message;
    } finally {
      enterButton.disabled = false;
      enterButton.textContent = originalLabel;
    }
  });

  window.addEventListener('voxel:phase-transition', (event) => {
    if (event.detail?.phase === 'reviewing' && worldView.classList.contains('hidden') && !enterButton.disabled) {
      enterButton.click();
    }
  });

  worldResultsLobbyButton?.addEventListener('click', () => exitButton?.click());

  exitButton.addEventListener('click', () => {
    window.voxelWorldWindow?.returnToPage();
    activeWorld?.dispose();
    activeWorld = null;
    worldView.classList.add('hidden');
    lobbyView.classList.remove('hidden');
    window.voxelSettings?.animate(lobbyView);
  });

  function createWorld(buildState) {
    const socket = window.voxelBuildBattle?.socket;
    const ownPlot = buildState?.plots?.find((plot) => plot.id === buildState.ownPlotId);
    const plotList = Array.isArray(buildState?.plots) ? buildState.plots : [];
    const inferredBounds = plotList.length ? {
      minX: Math.min(...plotList.map((plot) => plot.minX)) - 2,
      maxX: Math.max(...plotList.map((plot) => plot.maxX)) + 2,
      minZ: Math.min(...plotList.map((plot) => plot.minZ)) - 2,
      maxZ: Math.max(...plotList.map((plot) => plot.maxZ)) + 2,
    } : { minX: -62, maxX: 62, minZ: -50, maxZ: 50 };
    const arenaBounds = buildState?.arena?.bounds || inferredBounds;
    const settingsCore = window.VoxelSettingsCore;
    let visualSettings = window.voxelSettings?.getSettings?.() || {
      soundsEnabled: true, volume: 65, particlesEnabled: true, graphicsQuality: 'high', reducedMotion: false,
    };
    const initialGraphicsProfile = settingsCore?.getGraphicsProfile(visualSettings.graphicsQuality)
      || { pixelRatioCap: 1.75, shadows: true, shadowMapSize: 2048 };
    const hubBounds = buildState?.arena?.hub || { minX: -18, maxX: 18, minZ: -18, maxZ: 18 };
    if (!socket?.connected || !ownPlot) {
      if (lobbyFeedback) lobbyFeedback.textContent = 'Não foi possível identificar seu terreno nesta sala.';
      worldView.classList.add('hidden');
      lobbyView.classList.remove('hidden');
      return { dispose() {} };
    }
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch (error) {
      statusLabel.textContent = 'WebGL indisponível neste navegador';
      startHint.innerHTML = '<strong>Não foi possível abrir o mundo 3D</strong><span>Verifique se a aceleração de hardware está habilitada no navegador.</span>';
      console.error('Falha ao inicializar o Three.js:', error);
      return { dispose() {} };
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, initialGraphicsProfile.pixelRatioCap));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = initialGraphicsProfile.shadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.setAttribute('aria-label', 'Mundo 3D em blocos. Clique para capturar o mouse.');
    canvasHost.replaceChildren(renderer.domElement);

    const scene = new THREE.Scene();
    const skyColor = new THREE.Color(0xbfe6ff);
    scene.background = skyColor;
    scene.fog = new THREE.Fog(0xcbe9fb, 132, 228);

    // Céu azul claro de dia, com horizonte limpo e topo um pouco mais azul.
    // As cores evitam o tom acinzentado/esverdeado que escurecia a arena.
    const skyGeometry = new THREE.SphereGeometry(188, 36, 24);
    const skyPositions = skyGeometry.attributes.position;
    const skyVertexColors = new Float32Array(skyPositions.count * 3);
    const skyHorizon = new THREE.Color(0xf1faff);
    const skyMid = new THREE.Color(0xc4e9ff);
    const skyZenith = new THREE.Color(0x78bdf0);
    const skyVertexColor = new THREE.Color();
    for (let index = 0; index < skyPositions.count; index += 1) {
      const elevation = THREE.MathUtils.clamp(skyPositions.getY(index) / 188, 0, 1);
      if (elevation < 0.24) skyVertexColor.lerpColors(skyHorizon, skyMid, elevation / 0.24);
      else skyVertexColor.lerpColors(skyMid, skyZenith, (elevation - 0.24) / 0.76);
      skyVertexColor.toArray(skyVertexColors, index * 3);
    }
    skyGeometry.setAttribute('color', new THREE.BufferAttribute(skyVertexColors, 3));
    const skyDome = new THREE.Mesh(skyGeometry, new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    }));
    skyDome.renderOrder = -10;
    scene.add(skyDome);
    const skySceneObjects = [skyDome];

    const camera = new THREE.PerspectiveCamera(73, 1, 0.1, 210);
    const ownPlotCenterX = (ownPlot.minX + ownPlot.maxX) / 2;
    const isNorthPlot = ownPlot.row === 'north';
    const ownPlotCenterZ = (ownPlot.minZ + ownPlot.maxZ) / 2;
    const spawnZ = isNorthPlot ? ownPlotCenterZ + 7 : ownPlotCenterZ - 7;
    const ownPlayerSnapshot = buildState.players?.find((player) => player.id === socket.id);
    const initialFlightMode = ownPlayerSnapshot?.position?.flightMode === true;
    const initialYaw = Number.isFinite(ownPlayerSnapshot?.position?.yaw)
      ? ownPlayerSnapshot.position.yaw
      : (isNorthPlot ? 0 : Math.PI);
    camera.position.set(
      Number.isFinite(ownPlayerSnapshot?.position?.x) ? ownPlayerSnapshot.position.x : ownPlotCenterX,
      Number.isFinite(ownPlayerSnapshot?.position?.y) ? ownPlayerSnapshot.position.y : 1.7,
      Number.isFinite(ownPlayerSnapshot?.position?.z) ? ownPlayerSnapshot.position.z : spawnZ,
    );
    camera.rotation.order = 'YXZ';

    const hemisphere = new THREE.HemisphereLight(0xf2faff, 0x8a9a76, 2.25);
    scene.add(hemisphere);
    const ambientFill = new THREE.AmbientLight(0xffffff, 0.48);
    scene.add(ambientFill);

    const sun = new THREE.DirectionalLight(0xffedcf, 2.25);
    sun.position.set(-55, 82, 36);
    sun.intensity = 2.45;
    sun.castShadow = true;
    sun.shadow.mapSize.set(initialGraphicsProfile.shadowMapSize, initialGraphicsProfile.shadowMapSize);
    sun.shadow.camera.left = -72;
    sun.shadow.camera.right = 72;
    sun.shadow.camera.top = 60;
    sun.shadow.camera.bottom = -60;
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 190;
    sun.shadow.bias = -0.00015;
    scene.add(sun);

    const shared = {
      grass: new THREE.MeshStandardMaterial({ color: 0x75ad4e, roughness: 1 }),
      dirt: new THREE.MeshStandardMaterial({ color: 0x8a6040, roughness: 1 }),
      path: new THREE.MeshStandardMaterial({ color: 0xaaa58b, roughness: 1 }),
      pathDark: new THREE.MeshStandardMaterial({ color: 0x777d73, roughness: 1 }),
      trunk: new THREE.MeshStandardMaterial({ color: 0x815330, roughness: 1 }),
      leaves: new THREE.MeshStandardMaterial({ color: 0x4f8e43, roughness: 1 }),
      leavesLight: new THREE.MeshStandardMaterial({ color: 0x70a94d, roughness: 1 }),
      stone: new THREE.MeshStandardMaterial({ color: 0x929c9b, roughness: 1 }),
      cloud: new THREE.MeshStandardMaterial({ color: 0xf4fbf6, roughness: 1 }),
      flowerYellow: new THREE.MeshStandardMaterial({ color: 0xf4d36e, roughness: 1 }),
      flowerBlue: new THREE.MeshStandardMaterial({ color: 0x85c4d8, roughness: 1 }),
      hubStone: new THREE.MeshStandardMaterial({ color: 0x7c8984, roughness: 0.96 }),
      hubAccent: new THREE.MeshStandardMaterial({ color: 0xc2a56a, roughness: 0.82 }),
      hubWater: new THREE.MeshStandardMaterial({ color: 0x63b9cb, roughness: 0.2, metalness: 0.08 }),
      lampGlow: new THREE.MeshStandardMaterial({ color: 0xffe3a0, emissive: 0xe7a947, emissiveIntensity: 0.65, roughness: 0.38 }),
    };
    const cubeGeometry = new THREE.BoxGeometry(1, 1, 1);
    const sceneObjects = [...skySceneObjects];
    const plotVisualObjects = [];
    const plotWeatherSystems = [];
    const weatherParticleObjects = [];
    let reviewBackdropGroup = null;
    let reviewMovementBounds = null;

    function addCube(x, y, z, material, scale = [1, 1, 1], castShadow = true) {
      const mesh = new THREE.Mesh(cubeGeometry, material);
      mesh.position.set(x, y, z);
      mesh.scale.set(scale[0], scale[1], scale[2]);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      scene.add(mesh);
      sceneObjects.push(mesh);
      return mesh;
    }

    function addInstancedLayer(material, positions, geometry = cubeGeometry) {
      const batch = new THREE.InstancedMesh(geometry, material, positions.length);
      const dummy = new THREE.Object3D();
      positions.forEach(([x, y, z], index) => {
        dummy.position.set(x, y, z);
        dummy.updateMatrix();
        batch.setMatrixAt(index, dummy.matrix);
      });
      batch.instanceMatrix.needsUpdate = true;
      batch.receiveShadow = true;
      scene.add(batch);
      sceneObjects.push(batch);
      return batch;
    }

    const plotFloorPalette = [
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
    ];
    const plotFloorPaletteById = new Map(plotFloorPalette.map((color) => [color.id, color]));
    const fallbackPlotFloorColors = [0x75ad4e, 0x78bfa0, 0x5bbdc1, 0xd8bd55, 0x5798d1, 0xd98b4b, 0xd58eaf, 0x9674bd];

    function clearPlotVisuals() {
      const disposedMaterials = new Set();
      plotVisualObjects.forEach(({ object, geometry, material, texture, disposeTree }) => {
        if (object) scene.remove(object);
        if (disposeTree && object) {
          object.traverse((child) => {
            child.geometry?.dispose?.();
            const childMaterials = Array.isArray(child.material) ? child.material : [child.material];
            childMaterials.filter(Boolean).forEach((item) => {
              if (disposedMaterials.has(item)) return;
              disposedMaterials.add(item);
              item.map?.dispose?.();
              item.dispose?.();
            });
          });
        }
        geometry?.dispose?.();
        material?.map?.dispose?.();
        if (material && !disposedMaterials.has(material)) { disposedMaterials.add(material); material?.dispose?.(); }
        if (texture && texture !== material?.map) texture.dispose?.();
      });
      plotVisualObjects.length = 0;
      plotWeatherSystems.length = 0;
      weatherParticleObjects.length = 0;
    }

    function applyWorldVisualSettings(nextSettings = visualSettings, changedKeys = null) {
      const previous = visualSettings;
      visualSettings = settingsCore?.normalizeSettings(nextSettings) || { ...visualSettings, ...nextSettings };
      const qualityChanged = !changedKeys || changedKeys.includes('graphicsQuality')
        || previous.graphicsQuality !== visualSettings.graphicsQuality;
      const particlesChanged = !changedKeys || changedKeys.includes('particlesEnabled')
        || previous.particlesEnabled !== visualSettings.particlesEnabled;
      if (qualityChanged) {
        const profile = settingsCore?.getGraphicsProfile(visualSettings.graphicsQuality)
          || { pixelRatioCap: 1.75, shadows: true, shadowMapSize: 2048 };
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, profile.pixelRatioCap));
        renderer.shadowMap.enabled = profile.shadows;
        sun.castShadow = profile.shadows;
        sun.shadow.mapSize.set(profile.shadowMapSize, profile.shadowMapSize);
        sun.shadow.needsUpdate = true;
      }
      if (particlesChanged) {
        weatherParticleObjects.forEach((particles) => {
          particles.visible = visualSettings.particlesEnabled;
        });
      }
    }

    function onVisualSettingsChanged(event) {
      if (event?.detail) applyWorldVisualSettings(event.detail, event.detail.changedKeys || null);
    }

    function clearReviewBackdrop() {
      if (!reviewBackdropGroup) return;
      scene.remove(reviewBackdropGroup);
      reviewBackdropGroup.traverse((object) => {
        object.geometry?.dispose?.();
        if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
        else object.material?.dispose?.();
      });
      reviewBackdropGroup = null;
    }

    function addReviewBackdrop(plot) {
      clearReviewBackdrop();
      const backdropId = ['none', 'mountains', 'forest', 'city', 'studio'].includes(plot?.presentationBackdropId)
        ? plot.presentationBackdropId
        : 'none';
      if (backdropId === 'none' || !plot) return;

      const group = new THREE.Group();
      const centerX = (plot.minX + plot.maxX) / 2;
      const north = plot.row === 'north';
      const farZ = north ? plot.minZ - 9 : plot.maxZ + 9;
      const width = (plot.maxX - plot.minX) + 12;

      const addBox = (x, y, z, sx, sy, sz, color, options = {}) => {
        const geometry = new THREE.BoxGeometry(sx, sy, sz);
        const material = new THREE.MeshStandardMaterial({
          color,
          roughness: options.roughness ?? 1,
          metalness: options.metalness ?? 0,
          emissive: options.emissive ?? 0x000000,
          emissiveIntensity: options.emissiveIntensity ?? 0,
        });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(x, y, z);
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        group.add(mesh);
        return mesh;
      };

      if (backdropId === 'studio') {
        addBox(centerX, 9, farZ, width, 18, 0.5, 0x48525c);
        addBox(centerX, 0.18, farZ + (north ? 0.32 : -0.32), width, 0.36, 1.1, 0x687681);
        [-1, 1].forEach((side) => addBox(centerX + side * (width / 2 - 0.5), 8, farZ + (north ? 0.38 : -0.38), 0.5, 16, 0.55, 0x7c8993));
      } else if (backdropId === 'mountains') {
        const colors = [0x657d79, 0x7e9284, 0x526b70, 0x9aa18c, 0x6b7a83];
        for (let i = 0; i < 7; i += 1) {
          const radius = 5.5 + (i % 3) * 1.5;
          const height = 9 + ((i * 7) % 6);
          const geometry = new THREE.ConeGeometry(radius, height, 5);
          const material = new THREE.MeshStandardMaterial({ color: colors[i % colors.length], flatShading: true, roughness: 1 });
          const mountain = new THREE.Mesh(geometry, material);
          mountain.position.set(centerX - width * 0.48 + i * width * 0.16, height / 2 - 1.2, farZ + (i % 2 ? -1.2 : 1.2));
          group.add(mountain);
        }
      } else if (backdropId === 'forest') {
        for (let i = 0; i < 8; i += 1) {
          const x = centerX - width * 0.46 + i * width * 0.132;
          const z = farZ + (i % 2 ? -1.1 : 1.1);
          const height = 3.8 + (i % 3) * 0.65;
          addBox(x, height * 0.35, z, 0.55, height * 0.7, 0.55, 0x76543a);
          for (let layer = 0; layer < 3; layer += 1) {
            const geometry = new THREE.ConeGeometry(1.45 - layer * 0.22, 2.7 - layer * 0.3, 5);
            const material = new THREE.MeshStandardMaterial({ color: layer === 2 ? 0x78a866 : 0x416d4c, flatShading: true, roughness: 1 });
            const leaves = new THREE.Mesh(geometry, material);
            leaves.position.set(x, height * 0.62 + layer * 1.15, z);
            group.add(leaves);
          }
        }
      } else if (backdropId === 'city') {
        const heights = [6, 10, 7, 13, 8, 11, 6, 9];
        const colors = [0x53616b, 0x65727a, 0x46545f, 0x78818a];
        for (let i = 0; i < heights.length; i += 1) {
          const x = centerX - width * 0.46 + i * width * 0.13;
          const height = heights[i];
          const z = farZ + (i % 2 ? -0.8 : 0.8);
          addBox(x, height / 2, z, 3.2, height, 2.4, colors[i % colors.length]);
          for (let floor = 1; floor < Math.floor(height / 2); floor += 1) {
            [-0.8, 0.8].forEach((offset) => addBox(x + offset, floor * 2, z + (north ? 1.22 : -1.22), 0.35, 0.48, 0.06, 0xe6c979, { emissive: 0xb68a34, emissiveIntensity: 0.18 }));
          }
        }
      }

      scene.add(group);
      reviewBackdropGroup = group;
    }

    const plotTimeVisuals = {
      day: null,
      sunset: { overlay: 0xf29a55, opacity: 0.14, light: 0xffad70, intensity: 0.75 },
      night: { overlay: 0x101b4a, opacity: 0.32, light: 0x8ba9ff, intensity: 0.38 },
    };

    function addPlotEnvironmentVisuals(plot, centerX, centerZ, width, depth) {
      const timeId = ['day', 'sunset', 'night'].includes(plot.timeOfDayId) ? plot.timeOfDayId : 'day';
      const weatherId = ['clear', 'rain', 'snow'].includes(plot.weatherId) ? plot.weatherId : 'clear';
      const timeVisual = plotTimeVisuals[timeId];

      if (timeVisual) {
        // A camada de cor fica estritamente dentro do terreno. Não altera o céu
        // global nem interfere na iluminação ou no piso dos outros jogadores.
        const overlayGeometry = new THREE.PlaneGeometry(Math.max(1, width - 0.4), Math.max(1, depth - 0.4));
        const overlayMaterial = new THREE.MeshBasicMaterial({
          color: timeVisual.overlay,
          transparent: true,
          opacity: timeVisual.opacity,
          depthWrite: false,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        });
        const overlay = new THREE.Mesh(overlayGeometry, overlayMaterial);
        overlay.rotation.x = -Math.PI / 2;
        overlay.position.set(centerX, 0.052, centerZ);
        overlay.renderOrder = 2;
        scene.add(overlay);
        plotVisualObjects.push({ object: overlay, geometry: overlayGeometry, material: overlayMaterial });

        // Luz local de alcance curto para acentuar a atmosfera sem mudar o
        // ambiente global da arena nem iluminar excessivamente terrenos vizinhos.
        const localLight = new THREE.PointLight(timeVisual.light, timeVisual.intensity, 18, 2);
        localLight.position.set(centerX, 5.5, centerZ);
        scene.add(localLight);
        plotVisualObjects.push({ object: localLight });
      }

      if (weatherId === 'clear') return;
      const isRain = weatherId === 'rain';
      const count = isRain ? 92 : 78;
      const maxY = 28;
      const positions = new Float32Array(count * 3 * (isRain ? 2 : 1));
      const speeds = new Float32Array(count);
      const phases = new Float32Array(count);
      const randomWithin = (min, max) => min + Math.random() * (max - min);

      for (let index = 0; index < count; index += 1) {
        const x = randomWithin(plot.minX + 0.5, plot.maxX - 0.5);
        const y = randomWithin(1, maxY);
        const z = randomWithin(plot.minZ + 0.5, plot.maxZ - 0.5);
        const offset = index * 3 * (isRain ? 2 : 1);
        positions[offset] = x;
        positions[offset + 1] = y;
        positions[offset + 2] = z;
        if (isRain) {
          positions[offset + 3] = x + 0.025;
          positions[offset + 4] = y - 0.55;
          positions[offset + 5] = z + 0.025;
        }
        speeds[index] = isRain ? randomWithin(12, 17) : randomWithin(2.0, 3.8);
        phases[index] = randomWithin(0, Math.PI * 2);
      }

      const weatherGeometry = new THREE.BufferGeometry();
      weatherGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const weatherMaterial = isRain
        ? new THREE.LineBasicMaterial({ color: 0xb8d8ef, transparent: true, opacity: 0.62, depthWrite: false })
        : new THREE.PointsMaterial({ color: 0xf7fbff, size: 0.17, transparent: true, opacity: 0.88, depthWrite: false, sizeAttenuation: true });
      const particles = isRain
        ? new THREE.LineSegments(weatherGeometry, weatherMaterial)
        : new THREE.Points(weatherGeometry, weatherMaterial);
      particles.visible = visualSettings.particlesEnabled;
      particles.userData.isWeatherParticle = true;
      weatherParticleObjects.push(particles);
      particles.frustumCulled = false;
      particles.renderOrder = 3;
      scene.add(particles);
      plotVisualObjects.push({ object: particles, geometry: weatherGeometry, material: weatherMaterial });
      plotWeatherSystems.push({
        weatherId,
        count,
        positions,
        geometry: weatherGeometry,
        speeds,
        phases,
        minX: plot.minX + 0.5,
        maxX: plot.maxX - 0.5,
        minZ: plot.minZ + 0.5,
        maxZ: plot.maxZ - 0.5,
        maxY,
      });
    }

    function updatePlotWeather(delta, elapsedSeconds) {
      if (!visualSettings.particlesEnabled) return;
      for (const system of plotWeatherSystems) {
        const isRain = system.weatherId === 'rain';
        const stride = isRain ? 6 : 3;
        for (let index = 0; index < system.count; index += 1) {
          const offset = index * stride;
          let x = system.positions[offset];
          let y = system.positions[offset + 1] - system.speeds[index] * delta;
          let z = system.positions[offset + 2];

          if (!isRain) {
            x += Math.sin(elapsedSeconds * 1.25 + system.phases[index]) * delta * 0.42;
            z += Math.cos(elapsedSeconds * 0.9 + system.phases[index]) * delta * 0.24;
          }

          if (y < 0.25 || x < system.minX || x > system.maxX || z < system.minZ || z > system.maxZ) {
            x = system.minX + Math.random() * (system.maxX - system.minX);
            y = system.maxY - Math.random() * 3;
            z = system.minZ + Math.random() * (system.maxZ - system.minZ);
          }

          system.positions[offset] = x;
          system.positions[offset + 1] = y;
          system.positions[offset + 2] = z;
          if (isRain) {
            system.positions[offset + 3] = x + 0.025;
            system.positions[offset + 4] = y - 0.55;
            system.positions[offset + 5] = z + 0.025;
          }
        }
        system.geometry.attributes.position.needsUpdate = true;
      }
    }

    function addBuildBooth(plot) {
      const width = plot.maxX - plot.minX;
      const depth = plot.maxZ - plot.minZ;
      const centerX = (plot.minX + plot.maxX) / 2;
      const centerZ = (plot.minZ + plot.maxZ) / 2;
      const wallHeight = (buildState.maxBuildHeight || 32) + 4;
      const wallThickness = 0.8;
      const group = new THREE.Group();
      group.name = `cabine-privada-${plot.id}`;

      // Textura procedural de madeira clara em pixel-art: não usa imagens
      // externas e é descartada junto com os materiais da cabine.
      const woodCanvas = document.createElement('canvas');
      woodCanvas.width = 128;
      woodCanvas.height = 128;
      const woodContext = woodCanvas.getContext('2d');
      if (woodContext) {
        const plankColors = ['#c9955e', '#bd8953', '#d2a16b', '#c18c56', '#d0a06a', '#b9824b', '#c9955e', '#d5a875'];
        plankColors.forEach((color, row) => {
          const y = row * 16;
          woodContext.fillStyle = color;
          woodContext.fillRect(0, y, 128, 16);
          woodContext.fillStyle = 'rgba(255,239,198,.18)';
          woodContext.fillRect(0, y + 1, 128, 2);
          woodContext.fillStyle = 'rgba(77,43,22,.34)';
          woodContext.fillRect(0, y + 14, 128, 2);
          for (let grain = 0; grain < 5; grain += 1) {
            const gx = (grain * 29 + row * 13) % 116;
            woodContext.fillStyle = grain % 2 ? 'rgba(92,55,30,.2)' : 'rgba(255,228,174,.22)';
            woodContext.fillRect(gx, y + 5 + (grain % 3) * 2, 8 + (grain % 4) * 5, 1);
          }
          if (row === 1 || row === 5) {
            woodContext.fillStyle = 'rgba(82,48,28,.34)';
            woodContext.fillRect(28 + row * 3, y + 6, 8, 3);
            woodContext.fillStyle = 'rgba(244,204,145,.42)';
            woodContext.fillRect(30 + row * 3, y + 7, 4, 1);
          }
        });
        for (let seam = 0; seam < 4; seam += 1) {
          woodContext.fillStyle = 'rgba(82,49,27,.42)';
          woodContext.fillRect(seam * 32, 0, 1, 128);
          woodContext.fillStyle = 'rgba(255,231,184,.22)';
          woodContext.fillRect(seam * 32 + 1, 0, 1, 128);
        }
      }
      const woodTexture = new THREE.CanvasTexture(woodCanvas);
      woodTexture.colorSpace = THREE.SRGBColorSpace;
      woodTexture.wrapS = THREE.RepeatWrapping;
      woodTexture.wrapT = THREE.RepeatWrapping;
      woodTexture.repeat.set(2, 3);
      woodTexture.magFilter = THREE.NearestFilter;
      woodTexture.minFilter = THREE.NearestMipmapNearestFilter;
      woodTexture.generateMipmaps = true;

      const outer = new THREE.MeshStandardMaterial({ map: woodTexture, color: 0xd7aa75, roughness: 0.94 });
      const inner = new THREE.MeshStandardMaterial({ map: woodTexture, color: 0xf0d4a9, roughness: 0.92, emissive: 0x4a2b14, emissiveIntensity: 0.045 });
      const darkWood = new THREE.MeshStandardMaterial({ color: 0x71472b, roughness: 0.9 });
      const trim = new THREE.MeshStandardMaterial({ color: 0xa96f3d, roughness: 0.82 });
      const gold = new THREE.MeshStandardMaterial({ color: 0xe0b865, roughness: 0.58, metalness: 0.12 });
      const stone = new THREE.MeshStandardMaterial({ color: 0xa6aaa2, roughness: 1 });
      const roof = new THREE.MeshStandardMaterial({ map: woodTexture, color: 0xd6ae78, roughness: 0.96 });
      const skyGlass = new THREE.MeshStandardMaterial({
        color: 0xc4eaff,
        emissive: 0x8bcfff,
        emissiveIntensity: 0.28,
        transparent: true,
        opacity: 0.62,
        roughness: 0.22,
        metalness: 0.08,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const lanternFrame = new THREE.MeshStandardMaterial({ color: 0x775033, roughness: 0.76 });
      const lanternGlow = new THREE.MeshStandardMaterial({
        color: 0xffefbd,
        emissive: 0xffc65c,
        emissiveIntensity: 1.25,
        roughness: 0.35,
      });

      const addPanel = (x, y, z, sx, sy, sz, material, castShadow = true) => {
        const geometry = new THREE.BoxGeometry(sx, sy, sz);
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(x, y, z);
        mesh.castShadow = castShadow;
        mesh.receiveShadow = true;
        group.add(mesh);
        return mesh;
      };
      const addPanelBatch = (panels, material, castShadow = true) => {
        if (!panels.length) return null;
        const geometry = new THREE.BoxGeometry(1, 1, 1);
        const instances = new THREE.InstancedMesh(geometry, material, panels.length);
        const dummy = new THREE.Object3D();
        panels.forEach(({ x, y, z, sx, sy, sz }, index) => {
          dummy.position.set(x, y, z);
          dummy.scale.set(sx, sy, sz);
          dummy.updateMatrix();
          instances.setMatrixAt(index, dummy.matrix);
        });
        instances.instanceMatrix.needsUpdate = true;
        instances.castShadow = castShadow;
        instances.receiveShadow = true;
        group.add(instances);
        return instances;
      };

      const frontZ = plot.minZ + wallThickness / 2;
      const backZ = plot.maxZ - wallThickness / 2;
      const leftX = plot.minX + wallThickness / 2;
      const rightX = plot.maxX - wallThickness / 2;

      // Estrutura principal em madeira clara, com a base em pedra clara.
      // As paredes e o teto fecham a cabine sem expor a construção dos vizinhos.
      addPanel(centerX, wallHeight / 2, frontZ, width, wallHeight, wallThickness, outer);
      addPanel(centerX, wallHeight / 2, backZ, width, wallHeight, wallThickness, outer);
      addPanel(leftX, wallHeight / 2, centerZ, wallThickness, wallHeight, depth, outer);
      addPanel(rightX, wallHeight / 2, centerZ, wallThickness, wallHeight, depth, outer);
      addPanel(centerX, 0.75, frontZ, width + 0.08, 1.5, wallThickness + 0.04, stone, false);
      addPanel(centerX, 0.75, backZ, width + 0.08, 1.5, wallThickness + 0.04, stone, false);
      addPanel(leftX, 0.75, centerZ, wallThickness + 0.04, 1.5, depth + 0.08, stone, false);
      addPanel(rightX, 0.75, centerZ, wallThickness + 0.04, 1.5, depth + 0.08, stone, false);

      // Revestimento interno com painéis verticais e frisos de madeira.
      const panelInset = wallThickness / 2 + 0.035;
      addPanel(centerX, wallHeight / 2 + 0.65, plot.minZ + panelInset, width - 0.22, wallHeight - 2.3, 0.075, inner, false);
      addPanel(centerX, wallHeight / 2 + 0.65, plot.maxZ - panelInset, width - 0.22, wallHeight - 2.3, 0.075, inner, false);
      addPanel(plot.minX + panelInset, wallHeight / 2 + 0.65, centerZ, 0.075, wallHeight - 2.3, depth - 0.22, inner, false);
      addPanel(plot.maxX - panelInset, wallHeight / 2 + 0.65, centerZ, 0.075, wallHeight - 2.3, depth - 0.22, inner, false);

      // Vigas verticais em intervalos regulares, como uma construção medieval
      // de madeira trabalhada, com painéis emoldurados entre elas.
      const beamWidth = 0.34;
      const beamDepth = 0.34;
      const beamY = wallHeight / 2;
      const beamHeight = wallHeight - 0.25;
      const beamInset = wallThickness / 2 + 0.2;
      const beamStep = 6.7;
      const beamPanels = [];
      for (let x = plot.minX + 1.4; x <= plot.maxX - 1.4; x += beamStep) {
        beamPanels.push({ x, y: beamY, z: plot.minZ + beamInset, sx: beamWidth, sy: beamHeight, sz: beamDepth });
        beamPanels.push({ x, y: beamY, z: plot.maxZ - beamInset, sx: beamWidth, sy: beamHeight, sz: beamDepth });
      }
      for (let z = plot.minZ + 1.4; z <= plot.maxZ - 1.4; z += beamStep) {
        beamPanels.push({ x: plot.minX + beamInset, y: beamY, z, sx: beamDepth, sy: beamHeight, sz: beamWidth });
        beamPanels.push({ x: plot.maxX - beamInset, y: beamY, z, sx: beamDepth, sy: beamHeight, sz: beamWidth });
      }
      addPanelBatch(beamPanels, darkWood);

      const trimPanels = [];
      const goldPanels = [];
      [2.05, 4.25, wallHeight - 1.05].forEach((height, index) => {
        const target = index === 1 ? goldPanels : trimPanels;
        const thickness = index === 1 ? 0.14 : 0.2;
        target.push(
          { x: centerX, y: height, z: plot.minZ + beamInset, sx: width - 0.55, sy: thickness, sz: 0.42 },
          { x: centerX, y: height, z: plot.maxZ - beamInset, sx: width - 0.55, sy: thickness, sz: 0.42 },
          { x: plot.minX + beamInset, y: height, z: centerZ, sx: 0.42, sy: thickness, sz: depth - 0.55 },
          { x: plot.maxX - beamInset, y: height, z: centerZ, sx: 0.42, sy: thickness, sz: depth - 0.55 },
        );
      });

      // Molduras retangulares: agrupadas em InstancedMesh para manter o
      // acabamento detalhado sem criar centenas de objetos individuais.
      const panelHeights = [7.4, 17.7, 28];
      panelHeights.forEach((height, index) => {
        const target = index % 2 ? goldPanels : trimPanels;
        [frontZ + 0.28, backZ - 0.28].forEach((z) => {
          target.push(
            { x: centerX, y: height, z, sx: 2.8, sy: 0.12, sz: 0.12 },
            { x: centerX, y: height + 2.4, z, sx: 2.8, sy: 0.12, sz: 0.12 },
            { x: centerX - 1.34, y: height + 1.2, z, sx: 0.12, sy: 2.4, sz: 0.12 },
            { x: centerX + 1.34, y: height + 1.2, z, sx: 0.12, sy: 2.4, sz: 0.12 },
          );
        });
        [leftX + 0.28, rightX - 0.28].forEach((x) => {
          target.push(
            { x, y: height, z: centerZ, sx: 0.12, sy: 0.12, sz: 2.8 },
            { x, y: height + 2.4, z: centerZ, sx: 0.12, sy: 0.12, sz: 2.8 },
            { x, y: height + 1.2, z: centerZ - 1.34, sx: 0.12, sy: 2.4, sz: 0.12 },
            { x, y: height + 1.2, z: centerZ + 1.34, sx: 0.12, sy: 2.4, sz: 0.12 },
          );
        });
      });
      addPanelBatch(trimPanels, trim, false);
      addPanelBatch(goldPanels, gold, false);

      // Lanternas em blocos com núcleo luminoso, também instanciadas.
      const lanternPositions = [
        [centerX - 7.2, 5.2, frontZ + 0.38], [centerX + 7.2, 5.2, frontZ + 0.38],
        [centerX - 7.2, 5.2, backZ - 0.38], [centerX + 7.2, 5.2, backZ - 0.38],
      ];
      const lanternFrames = [];
      const lanternGlows = [];
      const lanternCaps = [];
      lanternPositions.forEach(([x, y, z]) => {
        lanternFrames.push({ x, y, z, sx: 0.68, sy: 0.92, sz: 0.55 });
        lanternGlows.push({ x, y, z: z + (z < centerZ ? 0.29 : -0.29), sx: 0.38, sy: 0.58, sz: 0.08 });
        lanternCaps.push(
          { x, y: y + 0.56, z, sx: 0.9, sy: 0.12, sz: 0.72 },
          { x, y: y - 0.56, z, sx: 0.9, sy: 0.12, sz: 0.72 },
        );
      });
      addPanelBatch(lanternFrames, lanternFrame, false);
      addPanelBatch(lanternGlows, lanternGlow, false);
      addPanelBatch(lanternCaps, gold, false);

      // Teto claro em madeira com claraboia central azulada: continua fechado
      // para os vizinhos, mas deixa a cabine iluminada pela luz do céu.
      const roofY = wallHeight + 0.28;
      const roofBand = 3.5;
      addPanel(centerX, roofY, centerZ - depth / 2 + roofBand / 2, width + 0.5, 0.58, roofBand, roof);
      addPanel(centerX, roofY, centerZ + depth / 2 - roofBand / 2, width + 0.5, 0.58, roofBand, roof);
      addPanel(centerX - width / 2 + roofBand / 2, roofY, centerZ, roofBand, 0.58, depth - roofBand * 2, roof);
      addPanel(centerX + width / 2 - roofBand / 2, roofY, centerZ, roofBand, 0.58, depth - roofBand * 2, roof);
      addPanel(centerX, wallHeight + 0.02, centerZ, width - roofBand * 2, 0.1, depth - roofBand * 2, skyGlass, false);
      addPanel(centerX, wallHeight - 0.25, centerZ, width - 5, 0.22, 0.34, gold, false);
      addPanel(centerX, wallHeight - 0.25, centerZ, 0.34, 0.22, depth - 5, gold, false);

      // Apenas a cabine atualmente visível recebe a luz dinâmica; as demais
      // usam o brilho das lanternas, evitando multiplicar fontes na arena.
      if (plot.id === buildState.ownPlotId || plot.id === gameState?.review?.plotId) {
        const interiorLight = new THREE.PointLight(0xffedcf, 34, 54, 2);
        interiorLight.position.set(centerX, wallHeight * 0.52, centerZ);
        interiorLight.castShadow = false;
        group.add(interiorLight);
      }

      scene.add(group);
      plotVisualObjects.push({ object: group, disposeTree: true });
    }

    function addPlotVisuals(plots) {
      clearPlotVisuals();
      plots.forEach((plot) => {
        const width = plot.maxX - plot.minX;
        const depth = plot.maxZ - plot.minZ;
        const centerX = (plot.minX + plot.maxX) / 2;
        const centerZ = (plot.minZ + plot.maxZ) / 2;
        const isReviewing = gameState?.phase === 'reviewing';
        const isShowcasing = isReviewing || gameState?.phase === 'results';
        const isReviewTarget = isReviewing && gameState?.review?.plotId === plot.id;
        const isMine = !isShowcasing && plot.id === buildState.ownPlotId;
        const isOccupied = Boolean(plot.ownerId);
        const floorGeometry = new THREE.PlaneGeometry(width, depth);
        const floorColor = typeof plot.floorColor === 'string'
          ? plot.floorColor
          : fallbackPlotFloorColors[plot.index] ?? 0x75ad4e;
        const floorMaterial = new THREE.MeshStandardMaterial({
          // Piso liso e de cor sólida: sem textura de madeira, grama, pedra ou areia.
          color: floorColor,
          roughness: 1,
          transparent: false,
          opacity: 1,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        });
        const floor = new THREE.Mesh(floorGeometry, floorMaterial);
        floor.rotation.x = -Math.PI / 2;
        floor.position.set(centerX, 0.035, centerZ);
        floor.receiveShadow = true;
        scene.add(floor);
        plotVisualObjects.push({ object: floor, geometry: floorGeometry, material: floorMaterial });
        addPlotEnvironmentVisuals(plot, centerX, centerZ, width, depth);
        const shouldKeepBoothClosed = ['theme-voting', 'theme-selected', 'build-countdown', 'building', 'build-ended'].includes(gameState?.phase)
          || (gameState?.phase === 'reviewing' && !isReviewTarget);
        if (shouldKeepBoothClosed) addBuildBooth(plot);

        const borderColor = isReviewing
          ? (isReviewTarget ? 0xffd166 : 0x74847c)
          : (isMine ? 0xc6f28e : (isOccupied ? 0xe0bd79 : 0x7f9692));
        const borderMaterial = new THREE.MeshStandardMaterial({ color: borderColor, roughness: 0.92 });
        const borderThickness = 0.24;
        const borderHeight = 0.24;
        const borderParts = [
          { x: centerX, z: plot.minZ + borderThickness / 2, sx: width, sz: borderThickness },
          { x: centerX, z: plot.maxZ - borderThickness / 2, sx: width, sz: borderThickness },
          { x: plot.minX + borderThickness / 2, z: centerZ, sx: borderThickness, sz: depth },
          { x: plot.maxX - borderThickness / 2, z: centerZ, sx: borderThickness, sz: depth },
        ];
        borderParts.forEach((part) => {
          const geometry = new THREE.BoxGeometry(part.sx, borderHeight, part.sz);
          const mesh = new THREE.Mesh(geometry, borderMaterial);
          mesh.position.set(part.x, borderHeight / 2, part.z);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          scene.add(mesh);
          plotVisualObjects.push({ object: mesh, geometry });
        });
        // O material das quatro bordas é compartilhado e descartado uma única vez.
        plotVisualObjects.push({ object: null, material: borderMaterial });

        if (!isShowcasing) {
        const labelCanvas = document.createElement('canvas');
        labelCanvas.width = 512;
        labelCanvas.height = 128;
        const context = labelCanvas.getContext('2d');
        if (context) {
          context.fillStyle = isMine ? 'rgba(24, 48, 30, 0.94)' : 'rgba(20, 34, 29, 0.9)';
          context.fillRect(0, 0, labelCanvas.width, labelCanvas.height);
          context.strokeStyle = isMine ? '#c6f28e' : (isOccupied ? '#e0bd79' : '#91aaa3');
          context.lineWidth = 8;
          context.strokeRect(4, 4, labelCanvas.width - 8, labelCanvas.height - 8);
          context.fillStyle = '#f4f7ed';
          context.textAlign = 'center';
          context.textBaseline = 'middle';
          context.font = 'bold 34px Arial';
          const firstLine = isReviewing
            ? (isReviewTarget ? 'EM AVALIAÇÃO' : 'CONSTRUÇÃO')
            : (isMine ? 'SEU TERRENO' : (plot.ownerName || 'TERRENO LIVRE'));
          context.fillText(firstLine.slice(0, 20), 256, 47);
          context.fillStyle = '#c7d7c0';
          context.font = 'bold 22px Arial';
          context.fillText(isReviewing ? 'OBRA EM VISITAÇÃO' : plot.label.toUpperCase(), 256, 91);
        }
        const texture = new THREE.CanvasTexture(labelCanvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        const labelMaterial = new THREE.MeshBasicMaterial({ map: texture, transparent: true, side: THREE.DoubleSide, depthWrite: false });
        const labelGeometry = new THREE.PlaneGeometry(6.8, 1.25);
        const label = new THREE.Mesh(labelGeometry, labelMaterial);
        label.position.set(centerX, 2.45, plot.row === 'north' ? plot.maxZ + 0.18 : plot.minZ - 0.18);
        if (plot.row === 'south') label.rotation.y = Math.PI;
        scene.add(label);
        plotVisualObjects.push({ object: label, geometry: labelGeometry, material: labelMaterial, texture });
        }
      });
    }

    // Piso amplo da arena. Os blocos do chão são instanciados em duas camadas
    // para manter o visual voxel sem criar milhares de Mesh individuais.
    const arenaWidth = arenaBounds.maxX - arenaBounds.minX;
    const arenaDepth = arenaBounds.maxZ - arenaBounds.minZ;
    const arenaCenterX = (arenaBounds.minX + arenaBounds.maxX) / 2;
    const arenaCenterZ = (arenaBounds.minZ + arenaBounds.maxZ) / 2;
    const grassPositions = [];
    const dirtPositions = [];
    for (let x = arenaBounds.minX; x < arenaBounds.maxX; x += 1) {
      for (let z = arenaBounds.minZ; z < arenaBounds.maxZ; z += 1) {
        grassPositions.push([x + 0.5, -0.5, z + 0.5]);
        dirtPositions.push([x + 0.5, -1.5, z + 0.5]);
      }
    }
    addInstancedLayer(shared.grass, grassPositions);
    addInstancedLayer(shared.dirt, dirtPositions);

    // Hub central de 36 × 36 blocos, entre as duas fileiras de terrenos.
    const hubWidth = hubBounds.maxX - hubBounds.minX;
    const hubDepth = hubBounds.maxZ - hubBounds.minZ;
    const hubCenterX = (hubBounds.minX + hubBounds.maxX) / 2;
    const hubCenterZ = (hubBounds.minZ + hubBounds.maxZ) / 2;
    const hubFloorGeometry = new THREE.PlaneGeometry(hubWidth, hubDepth);
    const hubFloor = new THREE.Mesh(hubFloorGeometry, shared.hubStone);
    hubFloor.rotation.x = -Math.PI / 2;
    hubFloor.position.set(hubCenterX, 0.024, hubCenterZ);
    hubFloor.receiveShadow = true;
    scene.add(hubFloor);
    sceneObjects.push(hubFloor);

    // Caminhos largos ligam as oito parcelas ao hub central.
    const pathPositions = [];
    const pathDarkPositions = [];
    const horizontalPathRows = [-21, -20, -19, 18, 19, 20];
    for (let x = arenaBounds.minX; x < arenaBounds.maxX; x += 1) {
      for (const z of horizontalPathRows) {
        (x % 8 === 0 ? pathDarkPositions : pathPositions).push([x + 0.5, 0.045, z + 0.5]);
      }
    }
    // Eixo central decorativo atravessa a praça e liga as duas entradas.
    for (let z = hubBounds.minZ; z < hubBounds.maxZ; z += 1) {
      for (const x of [-1, 0]) {
        ((z + 100) % 8 === 0 ? pathDarkPositions : pathPositions).push([x + 0.5, 0.052, z + 0.5]);
      }
    }
    const pathTileGeometry = new THREE.BoxGeometry(1, 0.12, 1);
    addInstancedLayer(shared.path, pathPositions, pathTileGeometry);
    addInstancedLayer(shared.pathDark, pathDarkPositions, pathTileGeometry);

    // Moldura visual do hub.
    const hubBorderParts = [
      { x: hubCenterX, z: hubBounds.minZ, sx: hubWidth, sz: 0.28 },
      { x: hubCenterX, z: hubBounds.maxZ, sx: hubWidth, sz: 0.28 },
      { x: hubBounds.minX, z: hubCenterZ, sx: 0.28, sz: hubDepth },
      { x: hubBounds.maxX, z: hubCenterZ, sx: 0.28, sz: hubDepth },
    ];
    hubBorderParts.forEach((part) => {
      addCube(part.x, 0.13, part.z, shared.hubAccent, [part.sx, 0.26, part.sz]);
    });

    // Marco central da arena: base em pedra, espelho d'água e marco luminoso.
    addCube(hubCenterX, 0.18, hubCenterZ, shared.pathDark, [8, 0.36, 8]);
    addCube(hubCenterX, 0.42, hubCenterZ, shared.hubAccent, [6.8, 0.16, 6.8]);
    addCube(hubCenterX, 0.55, hubCenterZ, shared.hubWater, [5.2, 0.12, 5.2], false);
    addCube(hubCenterX, 1.25, hubCenterZ, shared.hubAccent, [1.2, 1.35, 1.2]);
    addCube(hubCenterX, 2.05, hubCenterZ, shared.lampGlow, [1.55, 0.28, 1.55], false);
    const fountainRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.4, 0.12, 6, 48),
      new THREE.MeshStandardMaterial({ color: 0xd5bd83, metalness: 0.45, roughness: 0.38, emissive: 0x5a4824, emissiveIntensity: 0.12 }),
    );
    fountainRing.rotation.x = Math.PI / 2;
    fountainRing.position.set(hubCenterX, 0.48, hubCenterZ);
    fountainRing.castShadow = true;
    scene.add(fountainRing);
    sceneObjects.push(fountainRing);
    const hubCrystals = [];
    const crystalMaterial = new THREE.MeshStandardMaterial({ color: 0x9fe8dc, emissive: 0x3bbaaa, emissiveIntensity: 0.75, roughness: 0.28, metalness: 0.12 });
    for (const [dx, dz] of [[-2.35, -2.35], [2.35, -2.35], [-2.35, 2.35], [2.35, 2.35]]) {
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), crystalMaterial);
      crystal.position.set(hubCenterX + dx, 1.45, hubCenterZ + dz);
      crystal.castShadow = true;
      scene.add(crystal);
      hubCrystals.push(crystal);
      sceneObjects.push(crystal);
    }

    // Luminárias baixas ao longo dos corredores principais.
    function addLamp(x, z) {
      addCube(x, 1.15, z, shared.stone, [0.28, 2.3, 0.28]);
      addCube(x, 2.42, z, shared.lampGlow, [0.82, 0.62, 0.82], false);
    }
    [-54, -27, 27, 54].forEach((x) => {
      addLamp(x, -19.5);
      addLamp(x, 19.5);
    });

    // Árvores decorativas nos quatro cantos do hub, fora das áreas de construção.
    function addTree(x, z, size = 1) {
      addCube(x, 1.35 * size, z, shared.trunk, [0.62 * size, 2.7 * size, 0.62 * size]);
      const canopy = [
        [0, 2.55, 0, 1.5], [0, 3.45, 0, 1.25],
        [-0.82, 2.9, 0, 0.9], [0.82, 2.9, 0, 0.9],
        [0, 2.9, -0.82, 0.9], [0, 2.9, 0.82, 0.9],
        [-0.48, 3.82, -0.42, 0.8], [0.48, 3.82, 0.42, 0.8],
      ];
      canopy.forEach(([dx, y, dz, width], index) => {
        addCube(x + dx * size, y * size, z + dz * size, index % 3 === 0 ? shared.leavesLight : shared.leaves,
          [width * size, width * size, width * size]);
      });
    }
    [
      [-14, -14, 0.72], [14, -14, 0.72],
      [-14, 14, 0.72], [14, 14, 0.72],
    ].forEach(([x, z, size]) => addTree(x, z, size));

    // Canteiros voxel e bancos deixam a praça central mais acolhedora sem
    // ocupar os terrenos de construção nem alterar as regras de colisão.
    function addPlanter(x, z) {
      addCube(x, 0.22, z, shared.hubAccent, [3.2, 0.42, 2.1]);
      addCube(x, 0.43, z, shared.dirt, [2.85, 0.12, 1.75], false);
      for (let index = 0; index < 5; index += 1) {
        const offsetX = (index - 2) * 0.48;
        addCube(x + offsetX, 0.78 + (index % 2) * 0.12, z + (index % 2 ? 0.18 : -0.16),
          index % 2 ? shared.leavesLight : shared.leaves, [0.62, 0.72, 0.62], false);
        if (index % 2 === 0) addCube(x + offsetX, 1.2, z - 0.16, shared.flowerYellow, [0.2, 0.2, 0.2], false);
      }
    }
    function addBench(x, z, rotation = 0) {
      const bench = new THREE.Group();
      const seat = new THREE.Mesh(cubeGeometry, shared.hubAccent);
      seat.position.set(0, 0.55, 0);
      seat.scale.set(2.4, 0.18, 0.62);
      seat.castShadow = true;
      seat.receiveShadow = true;
      bench.add(seat);
      for (const side of [-0.82, 0.82]) {
        const leg = new THREE.Mesh(cubeGeometry, shared.trunk);
        leg.position.set(side, 0.27, 0);
        leg.scale.set(0.2, 0.55, 0.48);
        bench.add(leg);
        const back = new THREE.Mesh(cubeGeometry, shared.trunk);
        back.position.set(side, 0.9, -0.23);
        back.scale.set(0.2, 0.85, 0.16);
        bench.add(back);
      }
      bench.position.set(x, 0, z);
      bench.rotation.y = rotation;
      scene.add(bench);
      sceneObjects.push(bench, seat);
      bench.traverse((part) => {
        if (part !== bench && part !== seat) sceneObjects.push(part);
      });
    }
    addPlanter(-11.2, -3.5);
    addPlanter(11.2, 3.5);
    addBench(-9.5, 7.4, 0);
    addBench(9.5, -7.4, Math.PI);

    // Flores discretas nos cantos livres da praça.
    [
      [-8, -8, shared.flowerYellow], [8, -8, shared.flowerBlue],
      [-8, 8, shared.flowerBlue], [8, 8, shared.flowerYellow],
    ].forEach(([x, z, material]) => {
      addCube(x, 0.18, z, shared.leavesLight, [0.16, 0.36, 0.16]);
      addCube(x, 0.42, z, material, [0.28, 0.22, 0.28]);
    });

    // Nuvens cúbicas no céu.
    function addCloud(x, y, z, scale) {
      addCube(x, y, z, shared.cloud, [2.8 * scale, 0.65 * scale, 1.4 * scale], false);
      addCube(x - 1.1 * scale, y - 0.08 * scale, z + 0.1 * scale, shared.cloud,
        [1.7 * scale, 0.58 * scale, 1.35 * scale], false);
      addCube(x + 1.15 * scale, y + 0.04 * scale, z - 0.12 * scale, shared.cloud,
        [1.9 * scale, 0.72 * scale, 1.3 * scale], false);
    }
    addCloud(-43, 18, -40, 1.35);
    addCloud(42, 21, -38, 1.5);
    addCloud(46, 17, 36, 1.2);
    addCloud(-44, 19, 35, 1.3);

    // Sol estilizado.
    const sunMesh = new THREE.Mesh(
      new THREE.SphereGeometry(2.1, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xffe8a6 })
    );
    sunMesh.position.set(-54, 48, -66);
    scene.add(sunMesh);
    sceneObjects.push(sunMesh);
    const sunHalo = new THREE.Mesh(
      new THREE.SphereGeometry(3.4, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xffd98c, transparent: true, opacity: 0.16, depthWrite: false }),
    );
    sunHalo.position.copy(sunMesh.position);
    scene.add(sunHalo);
    sceneObjects.push(sunHalo);

    // Silhuetas de montanhas baixas no horizonte dão profundidade à arena.
    // Ficam fora dos limites dos terrenos e usam malha low-poly compartilhada.
    const ridgeGeometry = new THREE.ConeGeometry(1, 1, 5, 1);
    const ridgeColors = [0x78928c, 0x68847d, 0x8da39a, 0x5f7b78];
    const ridgeMaterials = ridgeColors.map((color) => new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true }));
    const ridgePositions = [
      ...[-70, -48, -24, 2, 28, 52, 74].map((x, index) => [x, -59 + (index % 2) * 3, 11 + (index % 3) * 3]),
      ...[-70, -45, -18, 12, 39, 68].map((x, index) => [x, 58 - (index % 2) * 3, 12 + (index % 3) * 2]),
      ...[-35, -8, 20, 45].flatMap((z, index) => [[-72, z, 13 + (index % 2) * 3], [72, z + 4, 12 + (index % 3) * 2]]),
    ];
    ridgePositions.forEach(([x, z, height], index) => {
      const ridge = new THREE.Mesh(ridgeGeometry, ridgeMaterials[index % ridgeMaterials.length]);
      const width = 8 + (index % 4) * 2.2;
      ridge.scale.set(width, height, width * 0.82);
      ridge.position.set(x, height / 2 - 1.1, z);
      ridge.rotation.y = (index % 5) * 0.24;
      ridge.castShadow = false;
      ridge.receiveShadow = false;
      scene.add(ridge);
      sceneObjects.push(ridge);
    });
    ridgeMaterials.forEach((material) => sceneObjects.push({ material }));

    // Superfície de referência para o Raycaster. O servidor continua limitando
    // cada jogador ao próprio plot de 27 × 27.
    const buildSurfaceGeometry = new THREE.PlaneGeometry(arenaWidth, arenaDepth);
    const buildSurfaceMaterial = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      colorWrite: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const buildSurface = new THREE.Mesh(buildSurfaceGeometry, buildSurfaceMaterial);
    buildSurface.rotation.x = -Math.PI / 2;
    buildSurface.position.set(arenaCenterX, 0.006, arenaCenterZ);
    scene.add(buildSurface);
    sceneObjects.push(buildSurface);
    let gameState = buildState.game || window.voxelBuildBattle?.currentRoom?.game || null;
    addPlotVisuals(buildState.plots);
    if (plotNameLabel) plotNameLabel.textContent = ownPlot.label;

    // Avatares voxel dos demais participantes. A revisão mostra a obra e o nome
    // do autor na faixa inferior, mas não revela a associação entre blocos e dono.
    const remoteAvatars = new Map();
    const avatarPalette = [0x4f8fc7, 0x9b6bc2, 0xd18b4c, 0x4c9b78, 0xc45d64, 0xb3a34c, 0x6586b5, 0x9a8068];

    function removeRemoteAvatar(playerId) {
      const avatar = remoteAvatars.get(playerId);
      if (!avatar) return;
      scene.remove(avatar.group);
      avatar.materials.forEach((material) => material.dispose());
      avatar.labelMaterial?.map?.dispose?.();
      avatar.labelMaterial?.dispose?.();
      remoteAvatars.delete(playerId);
    }

    function createRemoteAvatar(player) {
      const group = new THREE.Group();
      const colorIndex = Math.max(0, (Number.parseInt(String(player.plotId || 'P1').slice(1), 10) || 1) - 1) % avatarPalette.length;
      const materials = [
        new THREE.MeshStandardMaterial({ color: avatarPalette[colorIndex], roughness: 0.86 }),
        new THREE.MeshStandardMaterial({ color: 0xe1b58f, roughness: 0.9 }),
        new THREE.MeshStandardMaterial({ color: 0x34414b, roughness: 1 }),
        new THREE.MeshStandardMaterial({ color: 0xf1e7cb, roughness: 1 }),
      ];

      const addPart = (x, y, z, sx, sy, sz, material) => {
        const mesh = new THREE.Mesh(cubeGeometry, material);
        mesh.position.set(x, y, z);
        mesh.scale.set(sx, sy, sz);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
      };

      addPart(0, 0.98, 0, 0.56, 0.78, 0.32, materials[0]); // torso
      addPart(0, 1.58, 0, 0.43, 0.43, 0.43, materials[1]); // head

      // Braços e pernas usam pivôs nos ombros/quadris. Assim a animação
      // gira os membros como um personagem de jogo, em vez de fazê-los planar.
      const createLimbPivot = (x, y, width, height, depth, material) => {
        const pivot = new THREE.Group();
        pivot.position.set(x, y, 0);
        const limb = new THREE.Mesh(cubeGeometry, material);
        limb.position.y = -height / 2;
        limb.scale.set(width, height, depth);
        limb.castShadow = true;
        limb.receiveShadow = true;
        pivot.add(limb);
        group.add(pivot);
        return pivot;
      };
      const leftArm = createLimbPivot(-0.39, 1.34, 0.19, 0.72, 0.24, materials[0]);
      const rightArm = createLimbPivot(0.39, 1.34, 0.19, 0.72, 0.24, materials[0]);
      const leftLeg = createLimbPivot(-0.16, 0.72, 0.22, 0.68, 0.27, materials[2]);
      const rightLeg = createLimbPivot(0.16, 0.72, 0.22, 0.68, 0.27, materials[2]);
      // A câmera olha para -Z quando yaw = 0; portanto, a face frontal do avatar
      // também é -Z. Os olhos ficam na frente da cabeça, não na nuca.
      addPart(-0.105, 1.62, -0.218, 0.055, 0.07, 0.025, materials[3]); // olho esquerdo
      addPart(0.105, 1.62, -0.218, 0.055, 0.07, 0.025, materials[3]); // olho direito

      let labelMaterial = null;
      const labelCanvas = document.createElement('canvas');
      labelCanvas.width = 320;
      labelCanvas.height = 80;
      const context = labelCanvas.getContext('2d');
      if (context) {
        context.fillStyle = 'rgba(13, 22, 18, 0.82)';
        context.fillRect(8, 8, 304, 64);
        context.strokeStyle = 'rgba(220, 238, 218, 0.75)';
        context.lineWidth = 3;
        context.strokeRect(8, 8, 304, 64);
        context.fillStyle = '#f3f5ec';
        context.font = 'bold 30px Arial';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText(String(player.name || 'Jogador').slice(0, 16), 160, 42, 280);
        const texture = new THREE.CanvasTexture(labelCanvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        labelMaterial = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
        const label = new THREE.Sprite(labelMaterial);
        label.position.set(0, 2.35, 0);
        label.scale.set(2.2, 0.55, 1);
        group.add(label);
      }

      scene.add(group);
      const position = player.position || {};
      const target = new THREE.Vector3(
        Number.isFinite(position.x) ? position.x : 0,
        (Number.isFinite(position.y) ? position.y : 1.7) - 1.7,
        Number.isFinite(position.z) ? position.z : 0,
      );
      const avatar = {
        group,
        materials,
        labelMaterial,
        targetPosition: target,
        targetYaw: Number.isFinite(position.yaw) ? position.yaw : 0,
        name: player.name || 'Jogador',
        flightMode: position.flightMode === true,
        previousFramePosition: target.clone(),
        walkPhase: 0,
        leftArm,
        rightArm,
        leftLeg,
        rightLeg,
      };
      group.position.copy(target);
      group.rotation.y = avatar.targetYaw;
      remoteAvatars.set(player.id, avatar);
      return avatar;
    }

    function upsertRemoteAvatar(player) {
      if (!player?.id || player.id === socket.id || player.connected === false || !player.position) return;
      let avatar = remoteAvatars.get(player.id);
      if (!avatar) avatar = createRemoteAvatar(player);
      avatar.targetPosition.set(player.position.x, player.position.y - 1.7, player.position.z);
      avatar.targetYaw = Number.isFinite(player.position.yaw) ? player.position.yaw : avatar.targetYaw;
      avatar.flightMode = player.position.flightMode === true;
    }

    function applyPlayersSnapshot(players) {
      const visible = ['build-countdown', 'building', 'reviewing', 'results'].includes(gameState?.phase);
      const incoming = visible && Array.isArray(players) ? players : [];
      const seen = new Set();
      incoming.forEach((player) => {
        if (!player?.id || player.id === socket.id || player.connected === false) return;
        const position = player.position;
        if (!position || ![position.x, position.y, position.z, position.yaw].every(Number.isFinite)) return;
        seen.add(player.id);
        upsertRemoteAvatar(player);
      });
      for (const playerId of remoteAvatars.keys()) {
        if (!seen.has(playerId)) removeRemoteAvatar(playerId);
      }
    }

    function updateRemoteAvatars(delta) {
      const blend = 1 - Math.exp(-delta * 12);
      const safeDelta = Math.max(delta, 0.001);
      for (const avatar of remoteAvatars.values()) {
        avatar.group.position.lerp(avatar.targetPosition, blend);
        avatar.group.rotation.y += shortestAngleDelta(avatar.group.rotation.y, avatar.targetYaw) * blend;

        // A velocidade é calculada a partir do movimento interpolado, para que
        // as pernas não acompanhem os pacotes de rede aos trancos.
        const dx = avatar.group.position.x - avatar.previousFramePosition.x;
        const dy = avatar.group.position.y - avatar.previousFramePosition.y;
        const dz = avatar.group.position.z - avatar.previousFramePosition.z;
        const horizontalSpeed = Math.hypot(dx, dz) / safeDelta;
        const verticalSpeed = dy / safeDelta;
        avatar.previousFramePosition.copy(avatar.group.position);

        if (horizontalSpeed > 0.38) {
          const running = horizontalSpeed > 6.15;
          avatar.walkPhase += delta * (running ? 12.5 : 8.6);
        } else {
          avatar.walkPhase += delta * 1.6;
        }
        const pose = getAvatarAnimationPose({
          horizontalSpeed,
          verticalSpeed,
          flightMode: avatar.flightMode,
          phase: avatar.walkPhase,
        });
        avatar.leftArm.rotation.x += (pose.leftArmX - avatar.leftArm.rotation.x) * Math.min(1, delta * 15);
        avatar.rightArm.rotation.x += (pose.rightArmX - avatar.rightArm.rotation.x) * Math.min(1, delta * 15);
        avatar.leftLeg.rotation.x += (pose.leftLegX - avatar.leftLeg.rotation.x) * Math.min(1, delta * 15);
        avatar.rightLeg.rotation.x += (pose.rightLegX - avatar.rightLeg.rotation.x) * Math.min(1, delta * 15);
      }
    }

    // Texturas pixel-art procedurais em 16×16. O mapa é em tons de cinza,
    // então preserva a cor definida pelo catálogo e diferencia cada material.
    function createVoxelBlockTexture(block) {
      if (typeof document === 'undefined' || block.transparent) return null;
      const canvas = document.createElement('canvas');
      canvas.width = 16;
      canvas.height = 16;
      const context = canvas.getContext('2d');
      if (!context) return null;
      context.imageSmoothingEnabled = false;

      let seed = 2166136261;
      for (const character of block.id) seed = Math.imul(seed ^ character.charCodeAt(0), 16777619) >>> 0;
      const random = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      const tone = (value) => {
        const safe = Math.max(0, Math.min(255, Math.round(value)));
        return `rgb(${safe},${safe},${safe})`;
      };
      const pixel = (x, y, value, width = 1, height = 1) => {
        context.fillStyle = tone(value);
        context.fillRect(x, y, width, height);
      };

      context.fillStyle = '#d7d7d7';
      context.fillRect(0, 0, 16, 16);
      for (let y = 0; y < 16; y += 1) {
        for (let x = 0; x < 16; x += 1) pixel(x, y, 207 + random() * 36);
      }

      if (['wood', 'birch-wood', 'dark-wood', 'stripped-wood'].includes(block.id)) {
        for (let x = 1; x < 16; x += 4) {
          pixel(x, 0, 153 + random() * 22, 1, 16);
          pixel(x + 1, 0, 231 + random() * 15, 1, 16);
        }
        for (let index = 0; index < 5; index += 1) {
          const x = Math.floor(random() * 14) + 1;
          const y = Math.floor(random() * 14) + 1;
          pixel(x, y, 145, 2, 1);
          pixel(x + 1, y + 1, 226, 1, 2);
        }
        if (block.id === 'birch-wood') {
          for (let index = 0; index < 8; index += 1) pixel(Math.floor(random() * 16), Math.floor(random() * 16), 120, 1, 2);
        }
      } else if (['planks', 'dark-planks'].includes(block.id)) {
        for (let y = 0; y < 16; y += 4) {
          pixel(0, y, 145, 16, 1);
          pixel(0, y + 1, 232, 16, 1);
          const seam = (Math.floor(y / 4) % 2) * 5 + 4;
          pixel(seam, y + 1, 150, 1, 3);
        }
      } else if (['brick', 'stone-brick'].includes(block.id)) {
        context.fillStyle = '#858585';
        context.fillRect(0, 0, 16, 16);
        for (let row = 0; row < 4; row += 1) {
          const offset = row % 2 ? 4 : 0;
          for (let x = -4; x < 16; x += 8) {
            const px = x + offset;
            pixel(px, row * 4 + 1, 221 + random() * 16, 7, 2);
            pixel(px, row * 4 + 3, 174 + random() * 18, 7, 1);
          }
        }
      } else if (block.id === 'cobblestone') {
        context.fillStyle = '#777777';
        context.fillRect(0, 0, 16, 16);
        for (let row = 0; row < 4; row += 1) {
          for (let column = 0; column < 4; column += 1) {
            const x = column * 4 + (row % 2 ? 1 : 0);
            const y = row * 4;
            pixel(x, y, 190 + random() * 35, 3, 3);
            pixel(x, y, 150 + random() * 20, 3, 1);
          }
        }
      } else if (block.id === 'sand') {
        for (let index = 0; index < 48; index += 1) pixel(Math.floor(random() * 16), Math.floor(random() * 16), 150 + random() * 70);
      } else if (['grass', 'leaves', 'moss'].includes(block.id)) {
        for (let index = 0; index < 58; index += 1) {
          const shade = block.id === 'grass' ? 174 + random() * 72 : 145 + random() * 88;
          pixel(Math.floor(random() * 16), Math.floor(random() * 16), shade, 1 + (random() > 0.82 ? 1 : 0), 1 + (random() > 0.86 ? 1 : 0));
        }
      } else if (['snow', 'white-concrete'].includes(block.id)) {
        for (let index = 0; index < 22; index += 1) pixel(Math.floor(random() * 16), Math.floor(random() * 16), 175 + random() * 55, 1, 1);
      } else if (block.id === 'bookshelf') {
        for (let y = 0; y < 16; y += 5) {
          pixel(0, y, 125, 16, 1);
          for (let x = 1; x < 15; x += 3) pixel(x, y + 1, 165 + random() * 62, 2, 3);
        }
      } else if (block.id === 'hay-bale') {
        for (let y = 2; y < 16; y += 4) pixel(0, y, 150, 16, 1);
        for (let index = 0; index < 26; index += 1) pixel(Math.floor(random() * 16), Math.floor(random() * 16), 235, 1, 1);
      } else if (block.id === 'roof-tile') {
        for (let y = 0; y < 16; y += 4) {
          pixel(0, y, 145, 16, 1);
          for (let x = y % 8 ? 2 : 0; x < 16; x += 4) pixel(x, y + 1, 235, 3, 1);
        }
      } else if (block.id === 'glowstone') {
        for (let index = 0; index < 18; index += 1) {
          const x = Math.floor(random() * 16);
          const y = Math.floor(random() * 16);
          pixel(x, y, 245, 1 + (random() > 0.65 ? 1 : 0), 1 + (random() > 0.7 ? 1 : 0));
        }
      } else if (block.id === 'gold') {
        for (let y = 1; y < 16; y += 5) pixel(0, y, 238, 16, 1);
      }

      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.magFilter = THREE.NearestFilter;
      texture.minFilter = THREE.NearestFilter;
      texture.generateMipmaps = false;
      texture.anisotropy = 1;
      texture.needsUpdate = true;
      return texture;
    }

    const blockTypes = [
      { id: 'grass', name: 'Grama', category: 'Naturais', color: '#75ad4e' },
      { id: 'dirt', name: 'Terra', category: 'Naturais', color: '#8a6040' },
      { id: 'sand', name: 'Areia', category: 'Naturais', color: '#d9c28a' },
      { id: 'leaves', name: 'Folhas', category: 'Naturais', color: '#4f8e43' },
      { id: 'snow', name: 'Neve', category: 'Naturais', color: '#f0f4f2' },
      { id: 'water', name: 'Água', category: 'Naturais', color: '#4a9fd3', transparent: true, opacity: 0.58 },
      { id: 'clay', name: 'Argila', category: 'Naturais', color: '#b87564' },
      { id: 'moss', name: 'Musgo', category: 'Naturais', color: '#617c45' },
      { id: 'wood', name: 'Tronco', category: 'Madeira', color: '#815330' },
      { id: 'planks', name: 'Tábuas', category: 'Madeira', color: '#b58a55' },
      { id: 'birch-wood', name: 'Bétula', category: 'Madeira', color: '#d6c18d' },
      { id: 'dark-wood', name: 'Madeira escura', category: 'Madeira', color: '#4a332a' },
      { id: 'stripped-wood', name: 'Tronco descascado', category: 'Madeira', color: '#b68a5c' },
      { id: 'dark-planks', name: 'Tábuas escuras', category: 'Madeira', color: '#6f4d3c' },
      { id: 'stone', name: 'Pedra', category: 'Pedra', color: '#929c9b' },
      { id: 'cobblestone', name: 'Pedregulho', category: 'Pedra', color: '#707a7e' },
      { id: 'polished-stone', name: 'Pedra polida', category: 'Pedra', color: '#b1b8bb' },
      { id: 'stone-brick', name: 'Tijolos de pedra', category: 'Pedra', color: '#899294' },
      { id: 'mossy-stone', name: 'Pedra musgosa', category: 'Pedra', color: '#647c63' },
      { id: 'slate', name: 'Ardósia', category: 'Pedra', color: '#454c56' },
      { id: 'brick', name: 'Tijolos', category: 'Construção', color: '#a85f4d' },
      { id: 'glass', name: 'Vidro', category: 'Construção', color: '#9bdae4', transparent: true, opacity: 0.48 },
      { id: 'concrete', name: 'Concreto', category: 'Construção', color: '#a4a9ad' },
      { id: 'white-concrete', name: 'Concreto branco', category: 'Construção', color: '#e8e9e0' },
      { id: 'sandstone', name: 'Arenito', category: 'Construção', color: '#ceb68c' },
      { id: 'roof-tile', name: 'Telha', category: 'Construção', color: '#7c4142' },
      { id: 'glowstone', name: 'Pedra luminosa', category: 'Decoração', color: '#f3d36d', emissive: '#8a6428' },
      { id: 'bookshelf', name: 'Estante', category: 'Decoração', color: '#8a5b35' },
      { id: 'hay-bale', name: 'Fardo de feno', category: 'Decoração', color: '#d3b44b' },
      { id: 'gold', name: 'Ouro', category: 'Decoração', color: '#e9c65e', metalness: 0.28 },
      { id: 'red-wool', name: 'Lã vermelha', category: 'Cores', color: '#bd3f43' },
      { id: 'orange-wool', name: 'Lã laranja', category: 'Cores', color: '#e18a37' },
      { id: 'yellow-wool', name: 'Lã amarela', category: 'Cores', color: '#e7d14a' },
      { id: 'green-wool', name: 'Lã verde', category: 'Cores', color: '#4d9a57' },
      { id: 'blue-wool', name: 'Lã azul', category: 'Cores', color: '#477fc4' },
      { id: 'purple-wool', name: 'Lã roxa', category: 'Cores', color: '#8759b7' },
      { id: 'pink-wool', name: 'Lã rosa', category: 'Cores', color: '#e58cb6' },
      { id: 'white-wool', name: 'Lã branca', category: 'Cores', color: '#f2f0e8' },
      { id: 'black-wool', name: 'Lã preta', category: 'Cores', color: '#30343a' },
    ].map((block) => {
      const hex = Number.parseInt(block.color.slice(1), 16);
      const texture = createVoxelBlockTexture(block);
      return {
        ...block,
        texture,
        material: new THREE.MeshStandardMaterial({
          color: hex,
          map: texture || null,
          roughness: block.metalness ? 0.42 : 1,
          metalness: block.metalness || 0,
          transparent: Boolean(block.transparent),
          opacity: block.opacity ?? 1,
          emissive: block.emissive ? Number.parseInt(block.emissive.slice(1), 16) : 0x000000,
          emissiveIntensity: block.emissive ? 0.5 : 0,
        }),
      };
    });
    const blockTypesById = new Map(blockTypes.map((block) => [block.id, block]));
    const blockCategories = ['Naturais', 'Madeira', 'Pedra', 'Construção', 'Decoração', 'Cores'];
    const hotbarSlots = ['grass', 'dirt', 'stone', 'wood', 'planks', 'brick', 'sand', 'glass', 'leaves'];
    let activeInventoryCategory = 'Naturais';
    let selectedHotbarSlot = 0;
    // Dados lógicos por célula. A renderização é agrupada em InstancedMesh por chunk/material.
    const placedBlocks = new Map();
    const blockBatches = new Map();
    const blockBatchMeshes = [];
    const blockCountsByOwner = new Map();
    const maxPlacedBlocks = buildState.maxBlocksPerPlayer || 2_000;
    let gameClockInterval = null;
    const maxBuildHeight = buildState.maxBuildHeight || 32;
    const raycaster = new THREE.Raycaster();
    raycaster.far = 8;
    const screenCenter = new THREE.Vector2(0, 0);
    const previewGeometry = new THREE.BoxGeometry(1.015, 1.015, 1.015);
    const previewMaterial = new THREE.MeshBasicMaterial({
      color: 0x75ad4e,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const placementPreview = new THREE.Mesh(previewGeometry, previewMaterial);
    placementPreview.visible = false;
    placementPreview.renderOrder = 5;
    scene.add(placementPreview);

    const previewOutlineGeometry = new THREE.EdgesGeometry(previewGeometry);
    const previewOutlineMaterial = new THREE.LineBasicMaterial({ color: 0xf4ffe9, transparent: true, opacity: 0.95 });
    const previewOutline = new THREE.LineSegments(previewOutlineGeometry, previewOutlineMaterial);
    previewOutline.visible = false;
    previewOutline.renderOrder = 6;
    scene.add(previewOutline);

    let lastRenderedGamePhase = null;

    function formatGameClock(milliseconds) {
      const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000));
      const minutes = Math.floor(totalSeconds / 60);
      const seconds = totalSeconds % 60;
      return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    }

    function isBuildPhaseActive() {
      return gameState?.phase === 'building';
    }

    function updateGameHud() {
      const phase = gameState?.phase || 'theme-voting';
      const now = Date.now();
      if (phase !== 'building' && inventoryPanel && !inventoryPanel.classList.contains('hidden')) {
        setInventoryOpen(false);
      }
      if (!['theme-voting', 'theme-selected', 'build-countdown', 'building'].includes(phase)
        && plotColorPanel && !plotColorPanel.classList.contains('hidden')) {
        setPlotColorPanelOpen(false);
      }
      const labels = {
        'theme-voting': 'VOTANDO TEMA',
        'theme-selected': 'TEMA DEFINIDO',
        'build-countdown': 'PREPARE-SE',
        building: 'CONSTRUINDO',
        'build-ended': 'TEMPO ENCERRADO',
        reviewing: 'VISITAÇÃO',
        results: 'VENCEDOR',
      };
      if (worldPhaseLabel) worldPhaseLabel.textContent = labels[phase] || 'AGUARDANDO';
      if (worldHudThemeName) {
        worldHudThemeName.textContent = gameState?.selectedTheme?.name
          || (phase === 'theme-voting' ? 'Escolhendo tema' : 'Tema da rodada');
      }
      if (worldPlayerCount) {
        const current = Number.isFinite(gameState?.playerCount) ? gameState.playerCount : (buildState.players?.length || 0);
        const total = Number.isFinite(gameState?.totalPlayerCount) ? gameState.totalPlayerCount : 8;
        worldPlayerCount.textContent = `${current}/${total}`;
      }
      const ownPlot = buildState.plots.find((plot) => plot.id === buildState.ownPlotId);
      if (ownPlot && plotNameLabel) plotNameLabel.textContent = ownPlot.label;
      if (phase === 'results') {
        const winner = gameState.results?.find((entry) => entry.submittedBuild && entry.votesReceived > 0);
        if (worldResultsWinner) worldResultsWinner.textContent = winner ? `🏆 ${winner.playerName}` : 'Rodada sem vencedor';
        if (worldResultsDetail) {
          worldResultsDetail.textContent = winner
            ? `Construção campeã · ${winner.votesReceived} voto(s) · média ${winner.averageScore}/18. A obra está aberta para visitação; caminhe ao redor dela e comemore com os outros jogadores.`
            : 'Nenhuma construção recebeu avaliações suficientes para definir um vencedor nesta rodada.';
        }
      }

      let deadline = null;
      let progressStart = null;
      let progressEnd = null;
      let timerCaption = phase === 'theme-voting' ? 'VOTAÇÃO DE TEMA' : 'TEMPO DE CONSTRUÇÃO';
      if (phase === 'theme-selected') {
        deadline = gameState.resultEndsAt;
        progressEnd = deadline;
        progressStart = Number(deadline) - 3_000;
        timerCaption = 'A CONSTRUÇÃO COMEÇA EM';
      } else if (phase === 'build-countdown') {
        deadline = gameState.countdownEndsAt;
        progressEnd = deadline;
        progressStart = Number(deadline) - 5_000;
        timerCaption = 'PREPARAÇÃO';
      } else if (phase === 'building') {
        deadline = gameState.buildEndsAt;
        progressStart = gameState.buildStartedAt;
        progressEnd = deadline;
        timerCaption = 'TEMPO DE CONSTRUÇÃO';
      } else if (phase === 'build-ended') {
        timerCaption = 'TEMPO ENCERRADO';
      } else if (phase === 'reviewing') {
        deadline = gameState.review?.endsAt;
        progressStart = gameState.review?.startedAt;
        progressEnd = gameState.review?.endsAt;
        timerCaption = `VISITAÇÃO ${gameState.review?.index || ''}/${gameState.review?.total || ''}`;
      }

      if (worldTimeLeft) {
        worldTimeLeft.textContent = deadline
          ? formatGameClock(deadline - now)
          : (phase === 'build-ended' || phase === 'results' ? '00:00' : '--:--');
      }
      if (worldTimerPhase) worldTimerPhase.textContent = timerCaption;
      if (worldTimerTop) {
        worldTimerTop.classList.toggle('is-idle', !deadline);
        worldTimerTop.classList.toggle('is-final-seconds', Boolean(deadline && deadline - now <= 30_000));
      }
      if (worldTimerProgressFill && worldTimerProgressTrack) {
        const hasProgressRange = progressStart !== null && progressEnd !== null
          && Number.isFinite(Number(progressStart)) && Number.isFinite(Number(progressEnd));
        const duration = hasProgressRange ? Math.max(1, Number(progressEnd) - Number(progressStart)) : 1;
        const progress = hasProgressRange
          ? Math.max(0, Math.min(100, ((now - Number(progressStart)) / duration) * 100))
          : 0;
        worldTimerProgressFill.style.width = `${progress}%`;
        worldTimerProgressTrack.setAttribute('aria-valuenow', String(Math.round(progress)));
      }

      worldFrame.classList.toggle('is-build-locked', !isBuildPhaseActive());
      worldFrame.classList.toggle('is-build-active', isBuildPhaseActive());
      worldFrame.classList.toggle('is-build-ended', phase === 'build-ended' || phase === 'reviewing' || phase === 'results');
      worldFrame.classList.toggle('is-reviewing', phase === 'reviewing');
      worldFrame.classList.toggle('is-results', phase === 'results');
      worldResultsOverlay?.classList.toggle('hidden', phase !== 'results');
      updateUndoButton(buildState.undoCount || 0);

      if (phase !== lastRenderedGamePhase) {
        lastRenderedGamePhase = phase;
        const phaseTarget = phase === 'reviewing'
          ? document.querySelector('#review-panel-world')
          : phase === 'results'
            ? worldResultsOverlay
            : document.querySelector('#world-theme-banner');
        if (phaseTarget && !phaseTarget.classList.contains('hidden')) window.voxelSettings?.animate(phaseTarget);
        if (phase === 'building') {
          if (buildFeedback) buildFeedback.textContent = 'Construção liberada! Você tem 5 minutos.';
          if (statusLabel) statusLabel.textContent = 'Construção liberada · 5 minutos para construir.';
        } else if (phase === 'build-ended') {
          if (buildFeedback) buildFeedback.textContent = 'Tempo encerrado! A colocação e remoção de blocos foram bloqueadas.';
          if (statusLabel) statusLabel.textContent = 'Tempo encerrado · preparando apresentação.';
        } else if (phase === 'reviewing') {
          if (buildFeedback) buildFeedback.textContent = 'Visite a construção destacada e avalie pelo painel inferior.';
          if (statusLabel) statusLabel.textContent = 'Visitação das construções · nome e votação na faixa inferior.';
        } else if (phase === 'results') {
          if (buildFeedback) buildFeedback.textContent = 'Avaliações encerradas. A obra vencedora está aberta para visitação.';
          if (statusLabel) statusLabel.textContent = 'Resultado da rodada · explore a construção campeã.';
        } else if (phase === 'build-countdown') {
          if (buildFeedback) buildFeedback.textContent = `Prepare-se! A construção começa em ${worldTimeLeft?.textContent || '00:05'}.`;
          if (statusLabel) statusLabel.textContent = 'Prepare-se para construir.';
        } else if (phase === 'theme-selected') {
          if (buildFeedback) buildFeedback.textContent = 'Tema escolhido. A construção começará em instantes.';
          if (statusLabel) statusLabel.textContent = 'Tema escolhido · aguardando início da construção.';
        } else {
          if (buildFeedback) buildFeedback.textContent = 'Aguardando o início da rodada.';
          if (statusLabel) statusLabel.textContent = 'Aguardando o início da partida.';
        }
      }

      if (!isBuildPhaseActive() && placementPreview) {
        placementPreview.visible = false;
        previewOutline.visible = false;
      }
    }

    function onGameStateUpdated(event) {
      if (!event?.detail) return;
      const previousPhase = gameState?.phase;
      gameState = event.detail;
      updateGameHud();
      renderPlotEnvironmentOptions();
      const snapshotPlayers = ['reviewing', 'results'].includes(gameState.phase)
        ? buildState.players
        : (window.voxelBuildBattle?.currentRoom?.players || buildState.players || []);
      applyPlayersSnapshot(snapshotPlayers);
      if (gameState.phase === 'reviewing' && gameState.review) {
        const reviewKey = `${gameState.review.id}:${gameState.review.index}`;
        if (reviewKey !== lastFocusedReviewKey) focusReviewPlot(gameState.review);
      } else if (gameState.phase === 'results') {
        addPlotVisuals(buildState.plots);
      } else if (previousPhase === 'reviewing' || previousPhase === 'results') {
        lastFocusedReviewKey = null;
        reviewMovementBounds = null;
        clearReviewBackdrop();
        clearWinnerFireworks();
        addPlotVisuals(buildState.plots);
      }
    }

    // O ponto da câmera representa os olhos do jogador. A colisão usa uma
    // caixa simples (AABB) para aproximar o corpo sem adicionar física externa.
    const playerEyeHeight = 1.7;
    const playerBodyHeight = 1.8;
    const playerRadius = 0.28;
    const maxBuildFlightHeight = maxBuildHeight + 1.25;
    const maxShowcaseFlightHeight = maxBuildHeight + 8;
    const collisionEpsilon = 0.001;
    const gravity = 22;
    const jumpImpulse = 7.2;

    function cellKey(cell) { return `${cell.x},${cell.y},${cell.z}`; }

    function playerIntersectsCell(cell, position = camera.position) {
      const playerMinX = position.x - playerRadius;
      const playerMaxX = position.x + playerRadius;
      const playerMinY = position.y - playerEyeHeight;
      const playerMaxY = position.y + (playerBodyHeight - playerEyeHeight);
      const playerMinZ = position.z - playerRadius;
      const playerMaxZ = position.z + playerRadius;

      return playerMaxX > cell.x + collisionEpsilon
        && playerMinX < cell.x + 1 - collisionEpsilon
        && playerMaxY > cell.y + collisionEpsilon
        && playerMinY < cell.y + 1 - collisionEpsilon
        && playerMaxZ > cell.z + collisionEpsilon
        && playerMinZ < cell.z + 1 - collisionEpsilon;
    }

    function collidesWithPlacedBlocks(position) {
      // Consulta somente as células próximas ao corpo do jogador, em vez de
      // percorrer até 16.000 blocos a cada atualização de movimento.
      const minX = Math.floor(position.x - playerRadius);
      const maxX = Math.floor(position.x + playerRadius);
      const minY = Math.max(0, Math.floor(position.y - playerEyeHeight));
      const maxY = Math.min(maxBuildHeight - 1, Math.floor(position.y + playerBodyHeight - playerEyeHeight));
      const minZ = Math.floor(position.z - playerRadius);
      const maxZ = Math.floor(position.z + playerRadius);

      for (let x = minX; x <= maxX; x += 1) {
        for (let y = minY; y <= maxY; y += 1) {
          for (let z = minZ; z <= maxZ; z += 1) {
            const block = placedBlocks.get(`${x},${y},${z}`);
            if (block && playerIntersectsCell(block.cell, position)) return true;
          }
        }
      }
      return false;
    }

    function getLandingHeight(fromCameraY, toCameraY) {
      const fromFeet = fromCameraY - playerEyeHeight;
      const toFeet = toCameraY - playerEyeHeight;
      let landingHeight = null;

      if (fromFeet >= -collisionEpsilon && toFeet <= collisionEpsilon) {
        landingHeight = 0;
      }

      const minX = Math.floor(camera.position.x - playerRadius);
      const maxX = Math.floor(camera.position.x + playerRadius);
      const minZ = Math.floor(camera.position.z - playerRadius);
      const maxZ = Math.floor(camera.position.z + playerRadius);
      const minY = Math.max(0, Math.floor(toFeet - 1 - collisionEpsilon));
      const maxY = Math.min(maxBuildHeight - 1, Math.ceil(fromFeet + 0.08 - 1));

      // Aterrissagem também consulta apenas as células sob o jogador e dentro
      // do intervalo vertical percorrido neste frame.
      for (let x = minX; x <= maxX; x += 1) {
        for (let z = minZ; z <= maxZ; z += 1) {
          for (let y = minY; y <= maxY; y += 1) {
            const block = placedBlocks.get(`${x},${y},${z}`);
            if (!block) continue;
            const cell = block.cell;
            const blockTop = cell.y + 1;
            const crossedTop = fromFeet >= blockTop - 0.08 && toFeet <= blockTop + collisionEpsilon;
            if (crossedTop && (landingHeight === null || blockTop > landingHeight)) {
              landingHeight = blockTop;
            }
          }
        }
      }
      return landingHeight;
    }

    function getActiveMovementPlot() {
      if (['build-countdown', 'building'].includes(gameState?.phase)) return ownPlot;
      if (gameState?.phase === 'reviewing') {
        return buildState.plots.find((plot) => plot.id === gameState.review?.plotId) || null;
      }
      if (gameState?.phase === 'results') {
        const winner = gameState.results?.find((entry) => entry.submittedBuild && entry.votesReceived > 0);
        return buildState.plots.find((plot) => plot.id === winner?.plotId) || ownPlot;
      }
      return null;
    }

    function movePlayerHorizontally(axis, amount) {
      if (!amount) return true;
      const nextPosition = camera.position.clone();
      nextPosition[axis] += amount;
      const activePlot = getActiveMovementPlot();
      const margin = 0.65;
      if (activePlot) {
        nextPosition.x = THREE.MathUtils.clamp(nextPosition.x, activePlot.minX + margin, activePlot.maxX - margin);
        nextPosition.z = THREE.MathUtils.clamp(nextPosition.z, activePlot.minZ + margin, activePlot.maxZ - margin);
      } else {
        nextPosition.x = THREE.MathUtils.clamp(nextPosition.x, arenaBounds.minX + 1, arenaBounds.maxX - 1);
        nextPosition.z = THREE.MathUtils.clamp(nextPosition.z, arenaBounds.minZ + 1, arenaBounds.maxZ - 1);
      }
      if (collidesWithPlacedBlocks(nextPosition)) return false;
      camera.position[axis] = nextPosition[axis];
      return true;
    }

    function movePlayerVertically(amount, snapToLanding = false) {
      if (!amount) return { moved: true, grounded: false };
      const nextY = camera.position.y + amount;

      if (amount < 0 && snapToLanding) {
        const landingHeight = getLandingHeight(camera.position.y, nextY);
        if (landingHeight !== null) {
          camera.position.y = landingHeight + playerEyeHeight;
          return { moved: false, grounded: true };
        }
      }

      if (nextY < playerEyeHeight) {
        camera.position.y = playerEyeHeight;
        return { moved: false, grounded: true };
      }
      const flightCeiling = ['build-countdown', 'building'].includes(gameState?.phase)
        ? maxBuildFlightHeight
        : maxShowcaseFlightHeight;
      if (nextY > flightCeiling) {
        camera.position.y = flightCeiling;
        return { moved: false, grounded: false };
      }

      const nextPosition = camera.position.clone();
      nextPosition.y = nextY;
      if (collidesWithPlacedBlocks(nextPosition)) return { moved: false, grounded: false };

      camera.position.y = nextY;
      return { moved: true, grounded: false };
    }

    function hasGroundSupport() {
      if (camera.position.y <= playerEyeHeight + 0.025) return true;
      const justBelow = camera.position.clone();
      justBelow.y -= 0.06;
      return collidesWithPlacedBlocks(justBelow);
    }

    function clearAllSynchronizedBlocks() {
      blockBatches.forEach((bucket) => {
        if (bucket.mesh) {
          scene.remove(bucket.mesh);
          bucket.mesh.dispose?.();
        }
      });
      blockBatches.clear();
      blockBatchMeshes.length = 0;
      placedBlocks.clear();
      blockCountsByOwner.clear();
      updateBlockCount();
    }

    function updateOwnerBlockCount(ownerId, delta) {
      if (!ownerId) return;
      const next = Math.max(0, (blockCountsByOwner.get(ownerId) || 0) + delta);
      if (next === 0) blockCountsByOwner.delete(ownerId);
      else blockCountsByOwner.set(ownerId, next);
    }

    function getOwnBlockCount() {
      return blockCountsByOwner.get(socket.id) || 0;
    }

    function updateBlockCount() {
      const ownBlockCount = getOwnBlockCount();
      const ratio = Math.max(0, Math.min(1, ownBlockCount / maxPlacedBlocks));
      if (blockCountLabel) blockCountLabel.textContent = `${ownBlockCount.toLocaleString('pt-BR')}/${maxPlacedBlocks.toLocaleString('pt-BR')}`;
      if (blockCountFill) {
        blockCountFill.style.width = `${ratio * 100}%`;
        blockCountFill.parentElement?.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
        blockCountFill.parentElement?.classList.toggle('is-near-limit', ratio >= 0.9 && ratio < 1);
        blockCountFill.parentElement?.classList.toggle('is-at-limit', ratio >= 1);
      }
    }

    function updateUndoButton(count = buildState.undoCount || 0) {
      if (!undoButton) return;
      undoButton.disabled = count <= 0 || !isBuildPhaseActive();
      undoButton.title = count > 0 ? `Desfazer última ação (${count} no histórico)` : 'Nenhuma ação para desfazer';
      const countLabel = undoButton.querySelector('[data-undo-count]');
      if (countLabel) countLabel.textContent = String(count);
    }

    function isCellInsideOwnPlot(cell) {
      return cell.x >= ownPlot.minX && cell.x < ownPlot.maxX
        && cell.z >= ownPlot.minZ && cell.z < ownPlot.maxZ;
    }

    function getChunkBounds(cell, plot) {
      const chunk = getBlockChunkCoordinates(cell, plot);
      const minX = (plot?.minX ?? 0) + chunk.x * BLOCK_CHUNK_SIZE;
      const minY = chunk.y * BLOCK_CHUNK_HEIGHT;
      const minZ = (plot?.minZ ?? 0) + chunk.z * BLOCK_CHUNK_SIZE;
      return new THREE.Box3(
        new THREE.Vector3(minX, minY, minZ),
        new THREE.Vector3(minX + BLOCK_CHUNK_SIZE, minY + BLOCK_CHUNK_HEIGHT, minZ + BLOCK_CHUNK_SIZE),
      );
    }

    function createBlockBatch(blockType, capacity, bounds, records) {
      const mesh = new THREE.InstancedMesh(cubeGeometry, blockType.material, capacity);
      mesh.name = `block-chunk:${blockType.id}`;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = true;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.userData.instanceRecords = records;
      // Limites estáveis do chunk: não é preciso recalcular a esfera a cada bloco.
      mesh.boundingBox = bounds.clone();
      mesh.boundingSphere = new THREE.Sphere();
      bounds.getBoundingSphere(mesh.boundingSphere);
      return mesh;
    }

    function ensureBlockBatchCapacity(bucket, requiredCount, blockType) {
      if (bucket.capacity >= requiredCount) return;
      const nextCapacity = Math.max(8, bucket.capacity === 0 ? 8 : bucket.capacity * 2);
      const nextMesh = createBlockBatch(blockType, nextCapacity, bucket.bounds, bucket.records);
      const dummyMatrix = new THREE.Matrix4();
      if (bucket.mesh) {
        for (let index = 0; index < bucket.records.length; index += 1) {
          bucket.mesh.getMatrixAt(index, dummyMatrix);
          nextMesh.setMatrixAt(index, dummyMatrix);
        }
        const oldMesh = bucket.mesh;
        scene.remove(oldMesh);
        const oldIndex = blockBatchMeshes.indexOf(oldMesh);
        if (oldIndex >= 0) blockBatchMeshes.splice(oldIndex, 1, nextMesh);
        oldMesh.dispose?.();
      } else {
        blockBatchMeshes.push(nextMesh);
      }
      nextMesh.count = bucket.records.length;
      nextMesh.instanceMatrix.needsUpdate = true;
      bucket.mesh = nextMesh;
      bucket.capacity = nextCapacity;
      scene.add(nextMesh);
    }

    function addSynchronizedBlock(blockData, options = {}) {
      if (!blockData || !Number.isSafeInteger(blockData.x) || !Number.isSafeInteger(blockData.y)
        || !Number.isSafeInteger(blockData.z) || placedBlocks.has(cellKey(blockData))) return;
      const blockType = blockTypesById.get(blockData.blockType);
      if (!blockType) return;
      const cell = { x: blockData.x, y: blockData.y, z: blockData.z };
      const plotForCell = buildState.plots.find((plot) => cell.x >= plot.minX && cell.x < plot.maxX
        && cell.z >= plot.minZ && cell.z < plot.maxZ) || null;
      const record = {
        cell,
        ownerId: blockData.ownerId || null,
        ownerName: blockData.ownerName || '',
        blockType: blockData.blockType,
        plotId: plotForCell?.id || null,
        instanceIndex: -1,
      };
      const key = cellKey(cell);
      const bucketKey = getBlockBucketKey(cell, record.blockType, plotForCell);
      record.bucketKey = bucketKey;
      let bucket = blockBatches.get(bucketKey);
      if (!bucket) {
        bucket = {
          mesh: null,
          capacity: 0,
          records: [],
          bounds: getChunkBounds(cell, plotForCell),
        };
        blockBatches.set(bucketKey, bucket);
      }
      ensureBlockBatchCapacity(bucket, bucket.records.length + 1, blockType);
      record.instanceIndex = bucket.records.length;
      bucket.records.push(record);
      const dummy = new THREE.Object3D();
      dummy.position.set(cell.x + 0.5, cell.y + 0.5, cell.z + 0.5);
      dummy.updateMatrix();
      bucket.mesh.setMatrixAt(record.instanceIndex, dummy.matrix);
      bucket.mesh.count = bucket.records.length;
      bucket.mesh.instanceMatrix.needsUpdate = true;
      placedBlocks.set(key, record);
      updateOwnerBlockCount(record.ownerId, 1);
      if (!options.deferHud) updateBlockCount();
    }

    function removeSynchronizedBlock(blockData) {
      if (!blockData) return;
      const key = cellKey(blockData);
      const record = placedBlocks.get(key);
      if (!record) return;
      const bucket = blockBatches.get(record.bucketKey);
      if (bucket?.mesh) {
        const removeIndex = record.instanceIndex;
        const lastIndex = bucket.records.length - 1;
        if (removeIndex >= 0 && removeIndex <= lastIndex) {
          if (removeIndex !== lastIndex) {
            const lastRecord = bucket.records[lastIndex];
            const lastMatrix = new THREE.Matrix4();
            bucket.mesh.getMatrixAt(lastIndex, lastMatrix);
            bucket.mesh.setMatrixAt(removeIndex, lastMatrix);
            bucket.records[removeIndex] = lastRecord;
            lastRecord.instanceIndex = removeIndex;
          }
          bucket.records.pop();
          bucket.mesh.count = bucket.records.length;
          bucket.mesh.instanceMatrix.needsUpdate = true;
        }
        if (bucket.records.length === 0) {
          scene.remove(bucket.mesh);
          const meshIndex = blockBatchMeshes.indexOf(bucket.mesh);
          if (meshIndex >= 0) blockBatchMeshes.splice(meshIndex, 1);
          bucket.mesh.dispose?.();
          blockBatches.delete(record.bucketKey);
        }
      }
      placedBlocks.delete(key);
      updateOwnerBlockCount(record.ownerId, -1);
      updateBlockCount();
    }

    function resolveInstancedBlockHit(hit) {
      if (!hit?.object?.isInstancedMesh || !Number.isInteger(hit.instanceId)) return null;
      return hit.object.userData.instanceRecords?.[hit.instanceId] || null;
    }

    function emitBuildAction(eventName, payload, successMessage) {
      socket.timeout(5000).emit(eventName, payload, (timeoutError, response) => {
        if (timeoutError) {
          if (buildFeedback) buildFeedback.textContent = 'O servidor não respondeu. Verifique sua conexão.';
          return;
        }
        if (!response?.ok) {
          if (buildFeedback) buildFeedback.textContent = response?.error || 'A ação não foi aceita pelo servidor.';
          return;
        }
        if (Number.isInteger(response.undoCount)) {
          buildState.undoCount = response.undoCount;
          updateUndoButton(response.undoCount);
        }
        if (buildFeedback) buildFeedback.textContent = successMessage;
        window.voxelSettings?.play(eventName === 'build:place' ? 'block-place' : 'block-break');
      });
    }

    function onSynchronizedBlockPlaced(blockData) {
      addSynchronizedBlock(blockData);
      if (blockData?.ownerId !== socket.id && buildFeedback) {
        buildFeedback.textContent = `${blockData.ownerName || 'Outro jogador'} construiu no próprio terreno.`;
      }
    }

    function onSynchronizedBlockRemoved(blockData) {
      removeSynchronizedBlock(blockData);
    }

    function onPlotsUpdated(plots) {
      if (!Array.isArray(plots)) return;
      buildState.plots = plots;
      addPlotVisuals(plots);
      if (gameState?.phase === 'reviewing' && gameState.review) {
        const reviewPlot = plots.find((plot) => plot.id === gameState.review.plotId);
        if (reviewPlot) addReviewBackdrop(reviewPlot);
      }
      renderPlotColorOptions();
      renderPlotEnvironmentOptions();
      const refreshedOwnPlot = plots.find((plot) => plot.id === buildState.ownPlotId);
      if (refreshedOwnPlot && plotNameLabel) plotNameLabel.textContent = refreshedOwnPlot.label;
    }

    function onPlayersState(event) {
      applyPlayersSnapshot(event?.detail || []);
    }

    function onRemotePlayerMove(player) {
      if (['building', 'build-countdown', 'reviewing', 'results'].includes(gameState?.phase)) upsertRemoteAvatar(player);
    }

    function onBuildSnapshot(snapshot) {
      if (!snapshot || snapshot.roomCode !== buildState.roomCode) return;
      buildState.game = snapshot.game || buildState.game;
      buildState.blocks = Array.isArray(snapshot.blocks) ? snapshot.blocks : [];
      buildState.plots = Array.isArray(snapshot.plots) ? snapshot.plots : buildState.plots;
      buildState.players = Array.isArray(snapshot.players) ? snapshot.players : [];
      buildState.undoCount = Number.isInteger(snapshot.undoCount) ? snapshot.undoCount : 0;
      gameState = buildState.game;

      clearAllSynchronizedBlocks();
      buildState.blocks.forEach((block) => addSynchronizedBlock(block, { deferHud: true }));
      updateBlockCount();
      updateUndoButton(buildState.undoCount);
      addPlotVisuals(buildState.plots);
      renderPlotColorOptions();
      renderPlotEnvironmentOptions();
      const ownPlayer = buildState.players.find((player) => player.id === socket.id);
      if (ownPlayer?.position && gameState?.phase !== 'reviewing') {
        camera.position.set(ownPlayer.position.x, ownPlayer.position.y, ownPlayer.position.z);
        yaw = ownPlayer.position.yaw;
        camera.rotation.set(pitch, yaw, 0, 'YXZ');
      }
      applyPlayersSnapshot(buildState.players);
      updateGameHud();
      if (gameState?.phase === 'reviewing' && gameState.review) focusReviewPlot(gameState.review);
      else if (gameState?.phase === 'results') focusWinnerPlot();
      if (buildFeedback) buildFeedback.textContent = 'Estado da sala restaurado após reconexão.';
    }

    function onBuildReset() {
      clearAllSynchronizedBlocks();
      buildState.undoCount = 0;
      updateUndoButton(0);
      placementPreview.visible = false;
      previewOutline.visible = false;
    }

    function getSelectedBlock() {
      return blockTypesById.get(hotbarSlots[selectedHotbarSlot]) || blockTypes[0];
    }

    // Ícone isométrico em três faces: mantém a leitura de cubo voxel no
    // inventário e na hotbar, em vez de mostrar apenas um quadrado colorido.
    function createBlockCubeIcon(block, sizeClass) {
      const icon = document.createElement('span');
      icon.className = `block-cube-icon ${sizeClass}`;
      icon.dataset.blockType = block.id;
      icon.style.setProperty('--block-color', block.color);
      icon.setAttribute('aria-hidden', 'true');

      for (const face of ['top', 'left', 'right']) {
        const side = document.createElement('span');
        side.className = `block-cube-face block-cube-${face}`;
        icon.append(side);
      }
      return icon;
    }

    function renderHotbar() {
      if (!hotbar) return;
      hotbar.replaceChildren();
      hotbarSlots.forEach((blockId, index) => {
        const block = blockTypesById.get(blockId);
        if (!block) return;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `hotbar-slot${index === selectedHotbarSlot ? ' is-selected' : ''}`;
        button.dataset.hotbarSlot = String(index);
        button.setAttribute('aria-pressed', String(index === selectedHotbarSlot));
        button.setAttribute('aria-label', `Selecionar ${block.name} no espaço ${index + 1}`);
        const key = document.createElement('kbd');
        key.textContent = String(index + 1);
        const icon = createBlockCubeIcon(block, 'block-cube-hotbar');
        button.title = `${block.name} · espaço ${index + 1}`;
        button.append(key, icon);
        button.addEventListener('click', () => selectHotbarSlot(index));
        hotbar.append(button);
      });
    }

    function renderInventory() {
      if (!inventoryCategories || !inventoryItems) return;
      inventoryCategories.replaceChildren();
      blockCategories.forEach((category) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `inventory-category${category === activeInventoryCategory ? ' is-active' : ''}`;
        button.setAttribute('role', 'tab');
        button.setAttribute('aria-selected', String(category === activeInventoryCategory));
        button.textContent = category;
        button.addEventListener('click', () => {
          activeInventoryCategory = category;
          renderInventory();
        });
        inventoryCategories.append(button);
      });

      inventoryItems.replaceChildren();
      blockTypes.filter((block) => block.category === activeInventoryCategory).forEach((block) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'inventory-block-item';
        button.setAttribute('aria-label', `Atribuir ${block.name} ao espaço ${selectedHotbarSlot + 1} da hotbar`);
        button.title = `${block.name} · substituir espaço ${selectedHotbarSlot + 1} da hotbar`;
        const icon = createBlockCubeIcon(block, 'block-cube-inventory');
        const name = document.createElement('span');
        name.textContent = block.name;
        const assign = document.createElement('small');
        assign.textContent = 'Usar';
        button.append(icon, name, assign);
        button.addEventListener('click', () => {
          hotbarSlots[selectedHotbarSlot] = block.id;
          renderHotbar();
          selectHotbarSlot(selectedHotbarSlot);
          setInventoryOpen(false);
          if (buildFeedback) buildFeedback.textContent = `${block.name} atribuído ao espaço ${selectedHotbarSlot + 1}.`;
        });
        inventoryItems.append(button);
      });
    }

    function selectHotbarSlot(index) {
      selectedHotbarSlot = (index + hotbarSlots.length) % hotbarSlots.length;
      const selected = getSelectedBlock();
      if (blockNameLabel) blockNameLabel.textContent = selected.name;
      if (hotbar) {
        hotbar.querySelectorAll('[data-hotbar-slot]').forEach((button) => {
          const active = Number(button.dataset.hotbarSlot) === selectedHotbarSlot;
          button.classList.toggle('is-selected', active);
          button.setAttribute('aria-pressed', String(active));
        });
      }
      if (previewMaterial) previewMaterial.color.set(selected.color);
      if (buildFeedback) buildFeedback.textContent = `Selecionado: ${selected.name}`;
      if (inventoryPanel && !inventoryPanel.classList.contains('hidden')) renderInventory();
    }

    function isPlotColorCustomizationAllowed() {
      return ['theme-voting', 'theme-selected', 'build-countdown', 'building'].includes(gameState?.phase);
    }

    function renderPlotColorOptions() {
      if (!plotColorOptions) return;
      plotColorOptions.replaceChildren();
      const ownPlot = buildState.plots.find((plot) => plot.id === buildState.ownPlotId);
      const selectedId = ownPlot?.floorColorId || plotFloorPalette[0].id;

      plotFloorPalette.forEach((color) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `plot-color-option${color.id === selectedId ? ' is-selected' : ''}`;
        button.dataset.floorColorId = color.id;
        button.disabled = !isPlotColorCustomizationAllowed();
        button.setAttribute('aria-pressed', String(color.id === selectedId));
        button.setAttribute('aria-label', `Piso ${color.name}`);
        button.title = `Piso ${color.name}`;

        const swatch = document.createElement('span');
        swatch.className = 'plot-color-swatch';
        swatch.style.setProperty('--plot-color', color.hex);
        swatch.setAttribute('aria-hidden', 'true');

        const label = document.createElement('span');
        label.textContent = color.name;
        button.append(swatch, label);
        button.addEventListener('click', () => updateOwnPlotFloorColor(color.id));
        plotColorOptions.append(button);
      });
    }

    function setPlotColorPanelOpen(open) {
      if (!plotColorPanel) return;
      if (open && !isPlotColorCustomizationAllowed()) {
        if (buildFeedback) buildFeedback.textContent = 'A cor do terreno só pode ser alterada antes ou durante a construção.';
        return;
      }
      if (open) {
        setInventoryOpen(false);
        plotEnvironmentPanel?.classList.add('hidden');
        plotEnvironmentToggle?.setAttribute('aria-expanded', 'false');
      }
      plotColorPanel.classList.toggle('hidden', !open);
      worldFrame.classList.toggle('is-plot-color-open', open);
      plotColorToggle?.setAttribute('aria-expanded', String(open));
      if (open && document.pointerLockElement === renderer.domElement) document.exitPointerLock();
      if (open) renderPlotColorOptions();
    }

    async function updateOwnPlotFloorColor(colorId) {
      if (!socket?.connected || !isPlotColorCustomizationAllowed()) return;
      const color = plotFloorPaletteById.get(colorId);
      if (!color) return;
      if (plotColorOptions) {
        plotColorOptions.querySelectorAll('button').forEach((button) => { button.disabled = true; });
      }
      socket.timeout(6000).emit('plot:floor-color', { colorId }, (timeoutError, result) => {
        if (plotColorOptions) plotColorOptions.querySelectorAll('button').forEach((button) => { button.disabled = false; });
        if (timeoutError || !result?.ok) {
          if (buildFeedback) buildFeedback.textContent = timeoutError
            ? 'O servidor demorou para atualizar a cor do terreno.'
            : (result?.error || 'Não foi possível alterar a cor do terreno.');
          return;
        }
        if (buildFeedback) buildFeedback.textContent = `Piso alterado para ${color.name}.`;
      });
    }

    function togglePlotColorPanel() {
      setPlotColorPanelOpen(plotColorPanel?.classList.contains('hidden') ?? true);
    }

    function closePlotColorPanel() {
      setPlotColorPanelOpen(false);
    }

    const plotTimeOptionsCatalog = [
      { id: 'day', name: 'Dia', icon: '☀️' },
      { id: 'sunset', name: 'Pôr do sol', icon: '🌇' },
      { id: 'night', name: 'Noite', icon: '🌙' },
    ];
    const plotWeatherOptionsCatalog = [
      { id: 'clear', name: 'Limpo', icon: '☀️' },
      { id: 'rain', name: 'Chuva', icon: '🌧️' },
      { id: 'snow', name: 'Neve', icon: '❄️' },
    ];
    const plotBackdropOptionsCatalog = [
      { id: 'none', name: 'Original', icon: '◻️' },
      { id: 'mountains', name: 'Montanhas', icon: '🏔️' },
      { id: 'forest', name: 'Floresta', icon: '🌲' },
      { id: 'city', name: 'Cidade', icon: '🌆' },
      { id: 'studio', name: 'Estúdio', icon: '🎬' },
    ];

    function renderEnvironmentChoiceGroup(container, options, selectedId, field) {
      if (!container) return;
      container.replaceChildren();
      options.forEach((option) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `environment-choice-button${option.id === selectedId ? ' is-selected' : ''}`;
        button.disabled = !isPlotColorCustomizationAllowed();
        button.setAttribute('aria-pressed', String(option.id === selectedId));
        button.setAttribute('aria-label', option.name);
        button.title = option.name;
        const icon = document.createElement('span');
        icon.className = 'environment-choice-icon';
        icon.textContent = option.icon;
        const label = document.createElement('span');
        label.textContent = option.name;
        button.append(icon, label);
        button.addEventListener('click', () => field === 'presentationBackdropId'
          ? updateOwnPlotBackdrop(option.id)
          : updateOwnPlotEnvironment({ [field]: option.id }));
        container.append(button);
      });
    }

    function renderPlotEnvironmentOptions() {
      const ownPlot = buildState.plots.find((plot) => plot.id === buildState.ownPlotId);
      renderEnvironmentChoiceGroup(plotTimeOptions, plotTimeOptionsCatalog, ownPlot?.timeOfDayId || 'day', 'timeOfDayId');
      renderEnvironmentChoiceGroup(plotWeatherOptions, plotWeatherOptionsCatalog, ownPlot?.weatherId || 'clear', 'weatherId');
      renderEnvironmentChoiceGroup(plotBackdropOptions, plotBackdropOptionsCatalog, ownPlot?.presentationBackdropId || 'none', 'presentationBackdropId');
    }

    function setPlotEnvironmentPanelOpen(open) {
      if (!plotEnvironmentPanel) return;
      if (open && !isPlotColorCustomizationAllowed()) {
        if (buildFeedback) buildFeedback.textContent = 'O ambiente só pode ser alterado antes ou durante a construção.';
        return;
      }
      if (open) {
        setInventoryOpen(false);
        plotColorPanel?.classList.add('hidden');
        plotColorToggle?.setAttribute('aria-expanded', 'false');
      }
      plotEnvironmentPanel.classList.toggle('hidden', !open);
      plotEnvironmentToggle?.setAttribute('aria-expanded', String(open));
      if (open && document.pointerLockElement === renderer.domElement) document.exitPointerLock();
      if (open) renderPlotEnvironmentOptions();
    }

    async function updateOwnPlotEnvironment(changes = {}) {
      if (!socket?.connected || !isPlotColorCustomizationAllowed()) return;
      const ownPlot = buildState.plots.find((plot) => plot.id === buildState.ownPlotId);
      const timeOfDayId = changes.timeOfDayId || ownPlot?.timeOfDayId || 'day';
      const weatherId = changes.weatherId || ownPlot?.weatherId || 'clear';
      const controls = [...(plotTimeOptions?.querySelectorAll('button') || []), ...(plotWeatherOptions?.querySelectorAll('button') || [])];
      controls.forEach((button) => { button.disabled = true; });
      socket.timeout(6000).emit('plot:environment', { timeOfDayId, weatherId }, (timeoutError, result) => {
        controls.forEach((button) => { button.disabled = false; });
        if (timeoutError || !result?.ok) {
          if (buildFeedback) buildFeedback.textContent = timeoutError
            ? 'O servidor demorou para atualizar o ambiente.'
            : (result?.error || 'Não foi possível alterar o ambiente do terreno.');
          return;
        }
        if (buildFeedback) buildFeedback.textContent = `Ambiente atualizado: ${result.timeOfDayName} · ${result.weatherName}.`;
      });
    }

    async function updateOwnPlotBackdrop(backdropId) {
      if (!socket?.connected || !isPlotColorCustomizationAllowed()) return;
      const controls = [...(plotBackdropOptions?.querySelectorAll('button') || [])];
      controls.forEach((button) => { button.disabled = true; });
      socket.timeout(6000).emit('plot:presentation-backdrop', { backdropId }, (timeoutError, result) => {
        controls.forEach((button) => { button.disabled = false; });
        if (timeoutError || !result?.ok) {
          if (buildFeedback) buildFeedback.textContent = timeoutError
            ? 'O servidor demorou para atualizar o fundo.'
            : (result?.error || 'Não foi possível alterar o fundo da apresentação.');
          return;
        }
        if (buildFeedback) buildFeedback.textContent = `Fundo da apresentação: ${result.presentationBackdropName}.`;
      });
    }

    function togglePlotEnvironmentPanel() {
      setPlotEnvironmentPanelOpen(plotEnvironmentPanel?.classList.contains('hidden') ?? true);
    }

    function closePlotEnvironmentPanel() {
      setPlotEnvironmentPanelOpen(false);
    }

    function setInventoryOpen(open) {
      if (!inventoryPanel) return;
      if (open && !isBuildPhaseActive()) return;
      if (open) {
        setPlotColorPanelOpen(false);
        setPlotEnvironmentPanelOpen(false);
      }
      inventoryPanel.classList.toggle('hidden', !open);
      worldFrame.classList.toggle('is-inventory-open', open);
      inventoryToggle?.setAttribute('aria-expanded', String(open));
      if (open && document.pointerLockElement === renderer.domElement) document.exitPointerLock();
      if (open) renderInventory();
    }

    function toggleInventory() {
      setInventoryOpen(inventoryPanel?.classList.contains('hidden') ?? true);
    }

    function getBuildTarget() {
      raycaster.setFromCamera(screenCenter, camera);
      const targets = [buildSurface, ...blockBatchMeshes];
      const hits = raycaster.intersectObjects(targets, false);
      if (!hits.length) return null;

      const hit = hits[0];
      let cell;
      if (hit.object === buildSurface) {
        cell = { x: Math.floor(hit.point.x), y: 0, z: Math.floor(hit.point.z) };
      } else {
        const baseRecord = resolveInstancedBlockHit(hit);
        if (!hit.face || !baseRecord?.cell) return null;
        const normalMatrix = new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld);
        const normal = hit.face.normal.clone().applyMatrix3(normalMatrix).round();
        const base = baseRecord.cell;
        cell = { x: base.x + normal.x, y: base.y + normal.y, z: base.z + normal.z };
      }

      if (!isCellInsideOwnPlot(cell)) return null;
      if (cell.y < 0 || cell.y >= maxBuildHeight) return null;
      return { cell, hit };
    }

    function canPlaceCell(cell) {
      if (!isBuildPhaseActive()) return false;
      if (!isCellInsideOwnPlot(cell)) return false;
      const ownBlockCount = getOwnBlockCount();
      if (placedBlocks.has(cellKey(cell)) || ownBlockCount >= maxPlacedBlocks) return false;
      // Não permite criar um bloco atravessando o corpo do jogador.
      if (playerIntersectsCell(cell, camera.position)) return false;
      return true;
    }

    function updatePlacementPreview() {
      if (!isBuildPhaseActive() || document.pointerLockElement !== renderer.domElement) {
        placementPreview.visible = false;
        previewOutline.visible = false;
        return;
      }
      const target = getBuildTarget();
      if (!target || !canPlaceCell(target.cell)) {
        placementPreview.visible = false;
        previewOutline.visible = false;
        return;
      }
      const selected = getSelectedBlock();
      previewMaterial.color.set(selected.color);
      placementPreview.position.set(target.cell.x + 0.5, target.cell.y + 0.5, target.cell.z + 0.5);
      previewOutline.position.copy(placementPreview.position);
      placementPreview.visible = true;
      previewOutline.visible = true;
    }

    function placeSelectedBlock() {
      if (!isBuildPhaseActive()) {
        if (buildFeedback) buildFeedback.textContent = gameState?.phase === 'build-ended'
          ? 'O tempo acabou. A construção está encerrada.'
          : 'Aguarde o início da construção para colocar blocos.';
        return;
      }
      const target = getBuildTarget();
      if (!target) {
        if (buildFeedback) buildFeedback.textContent = 'Aponte para uma área livre do seu próprio terreno.';
        return;
      }
      const { cell } = target;
      if (!canPlaceCell(cell)) {
        const ownBlockCount = getOwnBlockCount();
        if (buildFeedback) buildFeedback.textContent = ownBlockCount >= maxPlacedBlocks
          ? `Limite de ${maxPlacedBlocks} blocos no seu terreno atingido.`
          : 'Esse espaço não está disponível.';
        return;
      }

      const block = getSelectedBlock();
      emitBuildAction('build:place', { ...cell, blockType: block.id }, `${block.name} colocado e sincronizado.`);
    }

    function removeTargetedBlock() {
      if (!isBuildPhaseActive()) {
        if (buildFeedback) buildFeedback.textContent = gameState?.phase === 'build-ended'
          ? 'O tempo acabou. A construção está encerrada.'
          : 'Aguarde o início da construção para remover blocos.';
        return;
      }
      raycaster.setFromCamera(screenCenter, camera);
      const hits = raycaster.intersectObjects(blockBatchMeshes, false);
      if (!hits.length) {
        if (buildFeedback) buildFeedback.textContent = 'Aponte para um bloco que você colocou.';
        return;
      }
      const record = resolveInstancedBlockHit(hits[0]);
      const cell = record?.cell;
      if (!cell) return;
      if (record.ownerId !== socket.id) {
        if (buildFeedback) buildFeedback.textContent = 'Você só pode remover blocos do seu próprio terreno.';
        return;
      }
      emitBuildAction('build:remove', cell, 'Remoção sincronizada com a sala.');
    }

    renderHotbar();
    renderInventory();
    selectHotbarSlot(0);
    updateUndoButton(buildState.undoCount || 0);
    buildState.blocks.forEach((block) => addSynchronizedBlock(block, { deferHud: true }));
    updateBlockCount();

    function undoBuildAction() {
      if (!isBuildPhaseActive()) {
        if (buildFeedback) buildFeedback.textContent = 'Desfazer só fica disponível durante a construção.';
        return;
      }
      if ((buildState.undoCount || 0) <= 0) {
        if (buildFeedback) buildFeedback.textContent = 'Não há ações para desfazer.';
        return;
      }
      if (undoButton) undoButton.disabled = true;
      socket.timeout(5000).emit('build:undo', {}, (timeoutError, response) => {
        if (timeoutError || !response?.ok) {
          updateUndoButton(buildState.undoCount || 0);
          if (buildFeedback) buildFeedback.textContent = timeoutError
            ? 'O servidor não respondeu ao desfazer.'
            : (response?.error || 'Não foi possível desfazer a ação.');
          return;
        }
        buildState.undoCount = response.undoCount;
        updateUndoButton(response.undoCount);
        window.voxelSettings?.play('undo');
        if (buildFeedback) buildFeedback.textContent = response.action === 'remove'
          ? 'Último bloco colocado removido.'
          : 'Último bloco removido restaurado.';
      });
    }

    function closeInventory() { setInventoryOpen(false); }
    inventoryToggle?.addEventListener('click', toggleInventory);
    inventoryClose?.addEventListener('click', closeInventory);
    plotColorToggle?.addEventListener('click', togglePlotColorPanel);
    plotColorClose?.addEventListener('click', closePlotColorPanel);
    plotEnvironmentToggle?.addEventListener('click', togglePlotEnvironmentPanel);
    plotEnvironmentClose?.addEventListener('click', closePlotEnvironmentPanel);
    undoButton?.addEventListener('click', undoBuildAction);

    socket.on('build:block-placed', onSynchronizedBlockPlaced);
    socket.on('build:block-removed', onSynchronizedBlockRemoved);
    socket.on('build:plots', onPlotsUpdated);
    socket.on('build:reset', onBuildReset);
    socket.on('build:snapshot', onBuildSnapshot);
    socket.on('player:move', onRemotePlayerMove);
    window.addEventListener('voxel:players-state', onPlayersState);
    window.addEventListener('voxel:game-state', onGameStateUpdated);
    applyPlayersSnapshot(buildState.players || []);
    renderPlotColorOptions();
    renderPlotEnvironmentOptions();
    updateGameHud();
    gameClockInterval = window.setInterval(updateGameHud, 250);

    const keys = new Set();
    let yaw = initialYaw;
    let pitch = -0.035;
    let showcaseDragLook = false;
    let lastShowcasePointer = { x: 0, y: 0 };
    let lastMovementBroadcastAt = 0;
    let lastMovementBroadcast = null;
    let lastFocusedReviewKey = null;
    let reviewCameraTransition = null;
    camera.rotation.set(pitch, yaw, 0, 'YXZ');

    function shortestAngleDelta(from, to) {
      return Math.atan2(Math.sin(to - from), Math.cos(to - from));
    }

    function broadcastPlayerPosition(now) {
      if (!socket.connected || !['build-countdown', 'building', 'reviewing', 'results'].includes(gameState?.phase)) return;
      if (now - lastMovementBroadcastAt < 55) return;
      const current = {
        x: camera.position.x,
        y: camera.position.y,
        z: camera.position.z,
        yaw,
        flightMode,
      };
      const previous = lastMovementBroadcast;
      const positionChanged = !previous
        || (current.x - previous.x) ** 2 + (current.y - previous.y) ** 2 + (current.z - previous.z) ** 2 > 0.0009
        || Math.abs(shortestAngleDelta(previous.yaw, current.yaw)) > 0.008
        || current.flightMode !== previous.flightMode;
      if (!positionChanged) return;
      socket.volatile.emit('player:move', current);
      lastMovementBroadcastAt = now;
      lastMovementBroadcast = current;
    }

    function focusReviewPlot(review) {
      const plot = buildState.plots.find((item) => item.id === review?.plotId);
      if (!plot) return;
      if (document.pointerLockElement === renderer.domElement) document.exitPointerLock();
      const centerX = (plot.minX + plot.maxX) / 2;
      const centerZ = (plot.minZ + plot.maxZ) / 2;
      const north = plot.row === 'north';
      reviewMovementBounds = {
        minX: plot.minX + 0.65,
        maxX: plot.maxX - 0.65,
        minZ: plot.minZ + 0.65,
        maxZ: plot.maxZ - 0.65,
      };
      const ownPlayer = buildState.players.find((player) => player.id === socket.id);
      const targetPosition = ownPlayer?.position
        ? new THREE.Vector3(ownPlayer.position.x, ownPlayer.position.y, ownPlayer.position.z)
        : new THREE.Vector3(centerX, 2.9, north ? plot.maxZ - 3.2 : plot.minZ + 3.2);
      const targetYaw = ownPlayer?.position?.yaw ?? (north ? 0 : Math.PI);
      reviewCameraTransition = {
        position: targetPosition,
        yaw: targetYaw,
        pitch: -0.12,
      };
      lastFocusedReviewKey = `${review.id}:${review.index}`;
      addPlotVisuals(buildState.plots);
      addReviewBackdrop(plot);
      clearWinnerFireworks();
      if (statusLabel) statusLabel.textContent = `OBRA DE ${review.playerName || 'JOGADOR'} · WASD para circular · 1–7 para votar · ESC libera o cursor.`;
    }

    function getWinnerEntry() {
      return gameState?.results?.find((entry) => entry.submittedBuild && entry.votesReceived > 0) || null;
    }

    function focusWinnerPlot() {
      if (document.pointerLockElement === renderer.domElement) document.exitPointerLock();
      const winner = getWinnerEntry();
      const plot = buildState.plots.find((item) => item.id === winner?.plotId);
      if (!plot) {
        reviewMovementBounds = null;
        clearWinnerFireworks();
        clearReviewBackdrop();
        addPlotVisuals(buildState.plots);
        return;
      }
      reviewMovementBounds = {
        minX: plot.minX + 0.65,
        maxX: plot.maxX - 0.65,
        minZ: plot.minZ + 0.65,
        maxZ: plot.maxZ - 0.65,
      };
      const ownPlayer = buildState.players.find((player) => player.id === socket.id);
      if (ownPlayer?.position) {
        camera.position.set(ownPlayer.position.x, ownPlayer.position.y, ownPlayer.position.z);
        yaw = ownPlayer.position.yaw;
        pitch = -0.12;
      } else {
        camera.position.set((plot.minX + plot.maxX) / 2, 2.7, plot.maxZ - 3);
        yaw = plot.row === 'north' ? 0 : Math.PI;
      }
      camera.rotation.set(pitch, yaw, 0, 'YXZ');
      reviewCameraTransition = null;
      addPlotVisuals(buildState.plots);
      addReviewBackdrop(plot);
      createWinnerFireworks(plot);
      if (statusLabel) statusLabel.textContent = `🏆 ${winner.playerName} · obra campeã aberta para visitação · WASD para circular.`;
    }

    let winnerFireworks = [];
    let fireworksRoundKey = null;
    let nextFireworkAt = 0;

    function clearWinnerFireworks() {
      winnerFireworks.forEach((system) => {
        scene.remove(system.points);
        system.geometry.dispose();
        system.material.dispose();
      });
      winnerFireworks = [];
      fireworksRoundKey = null;
      nextFireworkAt = 0;
    }

    function spawnFireworkBurst(origin) {
      const count = 38;
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      const velocities = [];
      const color = new THREE.Color();
      for (let index = 0; index < count; index += 1) {
        positions[index * 3] = origin.x;
        positions[index * 3 + 1] = origin.y;
        positions[index * 3 + 2] = origin.z;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = 3.1 + Math.random() * 4.8;
        velocities.push(new THREE.Vector3(
          Math.sin(phi) * Math.cos(theta) * speed,
          Math.abs(Math.cos(phi)) * speed + 1.6,
          Math.sin(phi) * Math.sin(theta) * speed,
        ));
        color.setHSL(Math.random(), 0.86, 0.62);
        color.toArray(colors, index * 3);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      const material = new THREE.PointsMaterial({ size: 0.72, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 1, depthWrite: false });
      const points = new THREE.Points(geometry, material);
      points.frustumCulled = false;
      scene.add(points);
      winnerFireworks.push({ points, geometry, material, origin: origin.clone(), velocities, age: 0, duration: 2.45 });
    }

    function createWinnerFireworks(plot) {
      const winner = getWinnerEntry();
      const roundKey = `${gameState?.reviewId || gameState?.voteRound || 'round'}:${winner?.playerId || 'none'}`;
      if (!winner || fireworksRoundKey === roundKey) return;
      clearWinnerFireworks();
      fireworksRoundKey = roundKey;
      const topBlock = [...placedBlocks.values()].reduce((highest, record) => Math.max(highest, record.cell.y + 1), 0);
      const topY = Math.max(3.2, topBlock + 3.1);
      const centerX = (plot.minX + plot.maxX) / 2;
      const centerZ = (plot.minZ + plot.maxZ) / 2;
      const offsets = [[-4.5, -3.5], [4.2, -2.8], [0, 4.4]];
      offsets.forEach(([offsetX, offsetZ], index) => {
        spawnFireworkBurst(new THREE.Vector3(centerX + offsetX, topY + index * 1.15, centerZ + offsetZ));
      });
      nextFireworkAt = performance.now() + 1150;
    }

    function updateWinnerFireworks(delta, now) {
      if (gameState?.phase !== 'results' || !getWinnerEntry()) return;
      if (winnerFireworks.length < 4 && now >= nextFireworkAt) {
        const winner = getWinnerEntry();
        const plot = buildState.plots.find((item) => item.id === winner?.plotId);
        if (plot) {
          const topBlock = [...placedBlocks.values()].reduce((highest, record) => Math.max(highest, record.cell.y + 1), 0);
          const centerX = (plot.minX + plot.maxX) / 2;
          const centerZ = (plot.minZ + plot.maxZ) / 2;
          spawnFireworkBurst(new THREE.Vector3(centerX + (Math.random() - 0.5) * 9, Math.max(4, topBlock + 3 + Math.random() * 3), centerZ + (Math.random() - 0.5) * 9));
        }
        nextFireworkAt = now + 1250;
      }
      winnerFireworks = winnerFireworks.filter((system) => {
        system.age += delta;
        const age = system.age;
        const position = system.geometry.attributes.position;
        system.velocities.forEach((velocity, index) => {
          const offset = index * 3;
          position.array[offset] = system.origin.x + velocity.x * age;
          position.array[offset + 1] = system.origin.y + velocity.y * age - 3.8 * age * age;
          position.array[offset + 2] = system.origin.z + velocity.z * age;
        });
        position.needsUpdate = true;
        system.material.opacity = Math.max(0, 1 - age / system.duration);
        if (age >= system.duration) {
          scene.remove(system.points);
          system.geometry.dispose();
          system.material.dispose();
          return false;
        }
        return true;
      });
    }

    if (gameState?.phase === 'reviewing' && gameState.review) focusReviewPlot(gameState.review);

    let animationFrame = 0;
    let lastTime = performance.now();
    let disposed = false;
    let flightMode = initialFlightMode;
    let verticalVelocity = 0;
    let grounded = !initialFlightMode;
    let lastSpaceTapAt = 0;

    function toggleFlightMode() {
      flightMode = !flightMode;
      verticalVelocity = 0;
      if (!flightMode) grounded = hasGroundSupport();
      else grounded = false;
      lastSpaceTapAt = 0;
      updateMovementMode();
    }

    function updateMovementMode() {
      if (movementModeLabel) movementModeLabel.textContent = flightMode ? 'VOANDO' : 'A PÉ';
      worldFrame.classList.toggle('is-flying', flightMode);
      if (gameState?.phase === 'reviewing') {
        if (buildFeedback) buildFeedback.textContent = 'Avaliação: construção bloqueada para edição.';
        if (document.pointerLockElement === renderer.domElement && statusLabel) {
          statusLabel.textContent = 'INSPEÇÃO · mova-se com WASD · ESC libera o cursor para votar';
        }
        return;
      }
      if (buildFeedback) {
        buildFeedback.textContent = flightMode
          ? 'Modo voo ativado · Espaço sobe · Ctrl desce · F desativa.'
          : 'Modo caminhada · Espaço pula · F ativa o voo.';
      }
      if (document.pointerLockElement === renderer.domElement) {
        statusLabel.textContent = flightMode
          ? 'VOO · WASD mover · Espaço subir · Ctrl descer · F sair'
          : 'A PÉ · WASD mover · Espaço pular · F voar · ESC cursor';
      }
    }

    function onKeyDown(event) {
      const key = event.key.toLowerCase();
      const target = event.target;
      const typing = target instanceof HTMLElement
        && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable);
      if (typing) return;

      if (key === 'escape' && inventoryPanel && !inventoryPanel.classList.contains('hidden')) {
        event.preventDefault();
        setInventoryOpen(false);
        return;
      }
      if (key === 'escape' && plotColorPanel && !plotColorPanel.classList.contains('hidden')) {
        event.preventDefault();
        setPlotColorPanelOpen(false);
        return;
      }
      if (key === 'escape' && plotEnvironmentPanel && !plotEnvironmentPanel.classList.contains('hidden')) {
        event.preventDefault();
        setPlotEnvironmentPanelOpen(false);
        return;
      }
      if (gameState?.phase === 'reviewing' && /^[1-7]$/.test(key)) {
        const voteScores = [1, 2, 4, 7, 10, 14, 18];
        window.dispatchEvent(new CustomEvent('voxel:review-vote-hotkey', { detail: { score: voteScores[Number(key) - 1] } }));
        return;
      }
      if (gameState?.phase === 'reviewing' && ((event.ctrlKey || event.metaKey) && key === 'z')) return;
      if ((event.ctrlKey || event.metaKey) && key === 'z') {
        event.preventDefault();
        undoBuildAction();
        return;
      }
      if (gameState?.phase !== 'reviewing' && key === 'e' && !event.repeat) {
        event.preventDefault();
        toggleInventory();
        return;
      }
      if (gameState?.phase !== 'reviewing' && /^[1-9]$/.test(key)) {
        event.preventDefault();
        selectHotbarSlot(Number(key) - 1);
        return;
      }
      const isSpaceKey = key === ' ' || event.code === 'Space';
      if (isSpaceKey && document.pointerLockElement === renderer.domElement && !event.repeat) {
        const now = performance.now();
        if (isDoubleTap(lastSpaceTapAt, now, SPACE_DOUBLE_TAP_WINDOW_MS)) {
          event.preventDefault();
          toggleFlightMode();
        } else {
          lastSpaceTapAt = now;
        }
      }
      if (key === 'f' && document.pointerLockElement === renderer.domElement && !event.repeat) {
        event.preventDefault();
        toggleFlightMode();
        return;
      }
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift', ' ', 'control'].includes(key)) {
        event.preventDefault();
        keys.add(key);
      }
    }
    function onKeyUp(event) { keys.delete(event.key.toLowerCase()); }
    function clearKeys() { keys.clear(); lastSpaceTapAt = 0; }
    function onMouseMove(event) {
      let movementX = 0;
      let movementY = 0;
      if (document.pointerLockElement === renderer.domElement) {
        movementX = event.movementX;
        movementY = event.movementY;
      } else if (showcaseDragLook && ['reviewing', 'results'].includes(gameState?.phase)) {
        movementX = event.clientX - lastShowcasePointer.x;
        movementY = event.clientY - lastShowcasePointer.y;
        lastShowcasePointer = { x: event.clientX, y: event.clientY };
      } else return;
      yaw -= movementX * 0.0022;
      pitch -= movementY * 0.0022;
      pitch = THREE.MathUtils.clamp(pitch, -1.35, 1.35);
      camera.rotation.set(pitch, yaw, 0, 'YXZ');
    }
    function onCanvasPointerDown(event) {
      if (!['reviewing', 'results'].includes(gameState?.phase) || event.button !== 0) return;
      showcaseDragLook = true;
      lastShowcasePointer = { x: event.clientX, y: event.clientY };
    }
    function onShowcasePointerUp() { showcaseDragLook = false; }
    function onPointerLockChange() {
      const locked = document.pointerLockElement === renderer.domElement;
      worldFrame.classList.toggle('is-locked', locked);
      if (locked) updateMovementMode();
      else {
        statusLabel.textContent = gameState?.phase === 'reviewing'
          ? 'VISITAÇÃO · WASD para andar · arraste o mouse para olhar · 1–7 para votar.'
          : gameState?.phase === 'results'
            ? 'VISITAÇÃO DA OBRA CAMPEÃ · WASD para andar · arraste o mouse para olhar.'
            : 'Clique no cenário para continuar';
        clearKeys();
      }
    }
    function onPointerLockError() {
      statusLabel.textContent = 'Não foi possível capturar o mouse';
    }
    function onCanvasClick() {
      if (['reviewing', 'results'].includes(gameState?.phase)) return;
      if (inventoryPanel && !inventoryPanel.classList.contains('hidden')) return;
      if (document.pointerLockElement !== renderer.domElement) {
        try {
          const result = renderer.domElement.requestPointerLock();
          if (result && typeof result.catch === 'function') result.catch(onPointerLockError);
        } catch {
          onPointerLockError();
        }
      }
    }
    function onCanvasMouseDown(event) {
      if (gameState?.phase !== 'building') return;
      if (document.pointerLockElement !== renderer.domElement) return;
      if (event.button === 0) {
        event.preventDefault();
        placeSelectedBlock();
      } else if (event.button === 2) {
        event.preventDefault();
        removeTargetedBlock();
      }
    }
    function onCanvasContextMenu(event) { event.preventDefault(); }
    function onCanvasWheel(event) {
      if (gameState?.phase !== 'building') return;
      if (document.pointerLockElement !== renderer.domElement) return;
      event.preventDefault();
      selectHotbarSlot(selectedHotbarSlot + (event.deltaY > 0 ? 1 : -1));
    }
    function onResize() { resizeRenderer(); }

    renderer.domElement.addEventListener('click', onCanvasClick);
    renderer.domElement.addEventListener('pointerdown', onCanvasPointerDown);
    document.addEventListener('pointerup', onShowcasePointerUp);
    renderer.domElement.addEventListener('mousedown', onCanvasMouseDown);
    renderer.domElement.addEventListener('contextmenu', onCanvasContextMenu);
    renderer.domElement.addEventListener('wheel', onCanvasWheel, { passive: false });
    document.addEventListener('pointerlockchange', onPointerLockChange);
    document.addEventListener('pointerlockerror', onPointerLockError);
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearKeys);
    window.addEventListener('resize', onResize);
    window.addEventListener('voxel:settings-changed', onVisualSettingsChanged);
    applyWorldVisualSettings(visualSettings);

    function resizeRenderer() {
      const width = Math.max(1, canvasHost.clientWidth);
      const height = Math.max(1, canvasHost.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }
    const worldResizeObserver = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => resizeRenderer())
      : null;
    worldResizeObserver?.observe(canvasHost);
    resizeRenderer();

    let lastHudRefreshAt = 0;
    function animate(now) {
      if (disposed) return;
      animationFrame = requestAnimationFrame(animate);
      const delta = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      if (now - lastHudRefreshAt >= 200) {
        updateGameHud();
        lastHudRefreshAt = now;
      }

      if (reviewCameraTransition) {
        const blend = 1 - Math.exp(-delta * 5.5);
        camera.position.lerp(reviewCameraTransition.position, blend);
        yaw += shortestAngleDelta(yaw, reviewCameraTransition.yaw) * blend;
        pitch += (reviewCameraTransition.pitch - pitch) * blend;
        camera.rotation.set(pitch, yaw, 0, 'YXZ');
        const settled = camera.position.distanceTo(reviewCameraTransition.position) < 0.025
          && Math.abs(shortestAngleDelta(yaw, reviewCameraTransition.yaw)) < 0.001
          && Math.abs(pitch - reviewCameraTransition.pitch) < 0.001;
        if (settled) {
          camera.position.copy(reviewCameraTransition.position);
          yaw = reviewCameraTransition.yaw;
          pitch = reviewCameraTransition.pitch;
          camera.rotation.set(pitch, yaw, 0, 'YXZ');
          reviewCameraTransition = null;
        }
      }

      const inspectWithoutLock = ['reviewing', 'results'].includes(gameState?.phase);
      if ((document.pointerLockElement === renderer.domElement || inspectWithoutLock) && !reviewCameraTransition) {
        const forwardInput = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0);
        const sideInput = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
        const speed = keys.has('shift') ? 8 : 5.2;

        if (forwardInput || sideInput) {
          const length = Math.hypot(forwardInput, sideInput) || 1;
          // Mantém os vetores corrigidos e alinhados à câmera (rotação YXZ).
          const forwardX = -Math.sin(yaw);
          const forwardZ = -Math.cos(yaw);
          const rightX = Math.cos(yaw);
          const rightZ = -Math.sin(yaw);
          const moveX = ((forwardX * forwardInput + rightX * sideInput) / length) * speed * delta;
          const moveZ = ((forwardZ * forwardInput + rightZ * sideInput) / length) * speed * delta;
          // Colisão por eixo permite deslizar ao longo das paredes dos blocos.
          movePlayerHorizontally('x', moveX);
          movePlayerHorizontally('z', moveZ);
          if (['reviewing', 'results'].includes(gameState?.phase) && reviewMovementBounds) {
            camera.position.x = THREE.MathUtils.clamp(camera.position.x, reviewMovementBounds.minX, reviewMovementBounds.maxX);
            camera.position.z = THREE.MathUtils.clamp(camera.position.z, reviewMovementBounds.minZ, reviewMovementBounds.maxZ);
          }
        }

        if (flightMode) {
          const verticalInput = (keys.has(' ') ? 1 : 0) - (keys.has('control') ? 1 : 0);
          if (verticalInput) movePlayerVertically(verticalInput * speed * delta);
        } else {
          // Fora do voo, a gravidade mantém o jogador apoiado no chão ou sobre blocos.
          if (grounded && !hasGroundSupport()) grounded = false;
          if (keys.has(' ') && grounded) {
            verticalVelocity = jumpImpulse;
            grounded = false;
          }
          if (!grounded) {
            verticalVelocity -= gravity * delta;
            const verticalResult = movePlayerVertically(verticalVelocity * delta, true);
            if (verticalResult.grounded) {
              grounded = true;
              verticalVelocity = 0;
            } else if (!verticalResult.moved) {
              verticalVelocity = 0;
              grounded = hasGroundSupport();
            }
          }
        }
      }

      broadcastPlayerPosition(now);
      updateRemoteAvatars(delta);
      updatePlotWeather(delta, now / 1000);
      updateWinnerFireworks(delta, now);
      hubCrystals.forEach((crystal, index) => {
        crystal.rotation.y += delta * (0.7 + index * 0.08);
        crystal.position.y = 1.45 + Math.sin(now / 850 + index * 1.4) * 0.12;
      });
      sunHalo.scale.setScalar(1 + Math.sin(now / 1700) * 0.045);
      updatePlacementPreview();
      if (!worldView.classList.contains('is-minimized')) renderer.render(scene, camera);
    }
    animationFrame = requestAnimationFrame(animate);
    statusLabel.textContent = 'WASD mover · F alterna voo · Espaço pula/sobe · Ctrl desce no voo';
    updateMovementMode();
    startHint.classList.remove('hidden');

    return {
      dispose() {
        if (disposed) return;
        disposed = true;
        cancelAnimationFrame(animationFrame);
        if (gameClockInterval !== null) window.clearInterval(gameClockInterval);
        window.removeEventListener('voxel:game-state', onGameStateUpdated);
        if (document.pointerLockElement === renderer.domElement) document.exitPointerLock();
        renderer.domElement.removeEventListener('click', onCanvasClick);
        renderer.domElement.removeEventListener('pointerdown', onCanvasPointerDown);
        document.removeEventListener('pointerup', onShowcasePointerUp);
        renderer.domElement.removeEventListener('mousedown', onCanvasMouseDown);
        renderer.domElement.removeEventListener('contextmenu', onCanvasContextMenu);
        renderer.domElement.removeEventListener('wheel', onCanvasWheel);
        document.removeEventListener('pointerlockchange', onPointerLockChange);
        document.removeEventListener('pointerlockerror', onPointerLockError);
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('keydown', onKeyDown);
        inventoryToggle?.removeEventListener('click', toggleInventory);
        inventoryClose?.removeEventListener('click', closeInventory);
        plotEnvironmentToggle?.removeEventListener('click', togglePlotEnvironmentPanel);
        plotEnvironmentClose?.removeEventListener('click', closePlotEnvironmentPanel);
        plotColorToggle?.removeEventListener('click', togglePlotColorPanel);
        plotColorClose?.removeEventListener('click', closePlotColorPanel);
        undoButton?.removeEventListener('click', undoBuildAction);
        document.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('blur', clearKeys);
        window.removeEventListener('resize', onResize);
        worldResizeObserver?.disconnect();
        window.removeEventListener('voxel:settings-changed', onVisualSettingsChanged);
        socket.off('build:block-placed', onSynchronizedBlockPlaced);
        socket.off('build:block-removed', onSynchronizedBlockRemoved);
        socket.off('build:plots', onPlotsUpdated);
        socket.off('build:reset', onBuildReset);
        socket.off('build:snapshot', onBuildSnapshot);
        socket.off('player:move', onRemotePlayerMove);
        window.removeEventListener('voxel:players-state', onPlayersState);
        clearPlotVisuals();
        clearReviewBackdrop();
        clearWinnerFireworks();
        for (const playerId of [...remoteAvatars.keys()]) removeRemoteAvatar(playerId);
        const disposedMaterials = new Set();
        sceneObjects.forEach((object) => {
          object.geometry?.dispose?.();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.filter(Boolean).forEach((material) => {
            if (disposedMaterials.has(material)) return;
            disposedMaterials.add(material);
            material.map?.dispose?.();
            material.dispose?.();
          });
        });
        Object.values(shared).forEach((material) => {
          if (!disposedMaterials.has(material)) { disposedMaterials.add(material); material.map?.dispose?.(); material.dispose(); }
        });
        blockTypes.forEach((block) => {
          block.texture?.dispose?.();
          if (!disposedMaterials.has(block.material)) { disposedMaterials.add(block.material); block.material.dispose(); }
        });
        clearAllSynchronizedBlocks();
        previewGeometry.dispose();
        previewMaterial.dispose();
        previewOutlineGeometry.dispose();
        previewOutlineMaterial.dispose();
        buildSurfaceMaterial.dispose();
        cubeGeometry.dispose();
        renderer.dispose();
        renderer.domElement.remove();
        worldFrame.classList.remove('is-locked', 'is-flying');
      },
    };
  }
})();
