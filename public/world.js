import * as THREE from '/vendor/three.module.js';

(() => {
  const lobbyView = document.querySelector('#lobby-view');
  const worldView = document.querySelector('#world-view');
  const enterButton = document.querySelector('#enter-world-button');
  const exitButton = document.querySelector('#exit-world-button');
  const canvasHost = document.querySelector('#world-canvas-host');
  const worldFrame = document.querySelector('#world-frame');
  const statusLabel = document.querySelector('#world-status');
  const startHint = document.querySelector('#world-start-hint');
  const hotbar = document.querySelector('#world-hotbar');
  const blockNameLabel = document.querySelector('#selected-block-name');
  const blockCountLabel = document.querySelector('#world-block-count');
  const movementModeLabel = document.querySelector('#world-movement-mode');
  const buildFeedback = document.querySelector('#build-feedback');

  if (!lobbyView || !worldView || !enterButton || !exitButton || !canvasHost) return;

  let activeWorld = null;

  enterButton.addEventListener('click', () => {
    lobbyView.classList.add('hidden');
    worldView.classList.remove('hidden');
    activeWorld = createWorld();
  });

  exitButton.addEventListener('click', () => {
    activeWorld?.dispose();
    activeWorld = null;
    worldView.classList.add('hidden');
    lobbyView.classList.remove('hidden');
  });

  function createWorld() {
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch (error) {
      statusLabel.textContent = 'WebGL indisponível neste navegador';
      startHint.innerHTML = '<strong>Não foi possível abrir o mundo 3D</strong><span>Verifique se a aceleração de hardware está habilitada no navegador.</span>';
      console.error('Falha ao inicializar o Three.js:', error);
      return { dispose() {} };
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.setAttribute('aria-label', 'Mundo 3D em blocos. Clique para capturar o mouse.');
    canvasHost.replaceChildren(renderer.domElement);

    const scene = new THREE.Scene();
    const skyColor = new THREE.Color(0x9bcbd5);
    scene.background = skyColor;
    scene.fog = new THREE.Fog(skyColor, 29, 61);

    const camera = new THREE.PerspectiveCamera(73, 1, 0.1, 100);
    camera.position.set(0, 1.7, 10);
    camera.rotation.order = 'YXZ';

    const hemisphere = new THREE.HemisphereLight(0xe6f7ff, 0x6c8053, 2.05);
    scene.add(hemisphere);

    const sun = new THREE.DirectionalLight(0xfff1d5, 2.35);
    sun.position.set(-13, 22, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -24;
    sun.shadow.camera.right = 24;
    sun.shadow.camera.top = 24;
    sun.shadow.camera.bottom = -24;
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 65;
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
    };
    const cubeGeometry = new THREE.BoxGeometry(1, 1, 1);
    const sceneObjects = [];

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

    // Camada de grama e terra: blocos instanciados para manter boa performance.
    const grassPositions = [];
    const dirtPositions = [];
    for (let x = -16; x < 16; x += 1) {
      for (let z = -16; z < 16; z += 1) {
        grassPositions.push([x + 0.5, -0.5, z + 0.5]);
        dirtPositions.push([x + 0.5, -1.5, z + 0.5]);
      }
    }
    addInstancedLayer(shared.grass, grassPositions);
    addInstancedLayer(shared.dirt, dirtPositions);

    // Caminho de pedra que leva o jogador até a praça central.
    const pathPositions = [];
    const pathDarkPositions = [];
    for (let z = -8; z <= 11; z += 1) {
      for (let x = -1; x <= 1; x += 1) {
        (z % 4 === 0 ? pathDarkPositions : pathPositions).push([x + 0.5, 0.035, z + 0.5]);
      }
    }
    addInstancedLayer(shared.path, pathPositions, new THREE.BoxGeometry(1, 0.12, 1));
    addInstancedLayer(shared.pathDark, pathDarkPositions, new THREE.BoxGeometry(1, 0.12, 1));

    // Árvores voxel distribuídas nas laterais do terreno.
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
      [-12, -11, 1], [-8, -14, 0.85], [11, -13, 1.05], [14, -7, 0.9],
      [-14, 1, 0.9], [13, 3, 1.05], [-12, 12, 1.05], [11, 13, 0.9],
    ].forEach(([x, z, size]) => addTree(x, z, size));

    // Pedras decorativas nas bordas, sem bloquear a área central.
    [
      [-7, 0, -12, 1.25], [7, 0, -13, 1.45], [-14, 0, -5, 1],
      [14, 0, 8, 1.2], [-8, 0, 13, 0.9], [6, 0, 14, 1.1],
    ].forEach(([x, y, z, size]) => {
      addCube(x, y + 0.35 * size, z, shared.stone, [0.95 * size, 0.7 * size, 0.85 * size]);
    });

    // Pequenos tufos de flores para dar escala ao terreno.
    const flowerSpots = [
      [-5, 5, shared.flowerYellow], [5, 7, shared.flowerBlue],
      [-9, -3, shared.flowerBlue], [8, -5, shared.flowerYellow],
      [-6, 11, shared.flowerYellow], [7, 11, shared.flowerBlue],
    ];
    flowerSpots.forEach(([x, z, material]) => {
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
    addCloud(-10, 12, -18, 1.1);
    addCloud(9, 14, -22, 1.25);
    addCloud(15, 11, 1, 0.8);
    addCloud(-15, 13, 5, 0.9);

    // Sol estilizado.
    const sunMesh = new THREE.Mesh(
      new THREE.SphereGeometry(2.1, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xffe8a6 })
    );
    sunMesh.position.set(-22, 24, -34);
    scene.add(sunMesh);
    sceneObjects.push(sunMesh);

    // Área de construção: terreno inteiro (32 x 32 blocos), limitada à ilha.
    // O material não desenha pixels; a superfície existe para detectar o chão com Raycaster.
    const buildSurfaceGeometry = new THREE.PlaneGeometry(32, 32);
    const buildSurfaceMaterial = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      colorWrite: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const buildSurface = new THREE.Mesh(buildSurfaceGeometry, buildSurfaceMaterial);
    buildSurface.rotation.x = -Math.PI / 2;
    buildSurface.position.y = 0.006;
    scene.add(buildSurface);
    sceneObjects.push(buildSurface);

    const blockTypes = [
      { id: 'grass', name: 'Grama', color: '#75ad4e', material: new THREE.MeshStandardMaterial({ color: 0x75ad4e, roughness: 1 }) },
      { id: 'dirt', name: 'Terra', color: '#8a6040', material: new THREE.MeshStandardMaterial({ color: 0x8a6040, roughness: 1 }) },
      { id: 'stone', name: 'Pedra', color: '#929c9b', material: new THREE.MeshStandardMaterial({ color: 0x929c9b, roughness: 1 }) },
      { id: 'wood', name: 'Madeira', color: '#815330', material: new THREE.MeshStandardMaterial({ color: 0x815330, roughness: 1 }) },
      { id: 'planks', name: 'Tábuas', color: '#b58a55', material: new THREE.MeshStandardMaterial({ color: 0xb58a55, roughness: 1 }) },
      { id: 'brick', name: 'Tijolos', color: '#a85f4d', material: new THREE.MeshStandardMaterial({ color: 0xa85f4d, roughness: 1 }) },
      { id: 'sand', name: 'Areia', color: '#d9c28a', material: new THREE.MeshStandardMaterial({ color: 0xd9c28a, roughness: 1 }) },
      { id: 'glass', name: 'Vidro', color: '#9bdae4', material: new THREE.MeshStandardMaterial({ color: 0x9bdae4, roughness: 0.18, metalness: 0, transparent: true, opacity: 0.48 }) },
    ];
    const placedBlocks = new Map();
    const maxPlacedBlocks = 500;
    const maxBuildHeight = 12;
    const raycaster = new THREE.Raycaster();
    raycaster.far = 8;
    const screenCenter = new THREE.Vector2(0, 0);
    const previewGeometry = new THREE.BoxGeometry(1.025, 1.025, 1.025);
    const previewMaterial = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      wireframe: true,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const placementPreview = new THREE.Mesh(previewGeometry, previewMaterial);
    placementPreview.visible = false;
    placementPreview.renderOrder = 5;
    scene.add(placementPreview);

    let selectedBlockIndex = 0;

    // O ponto da câmera representa os olhos do jogador. A colisão usa uma
    // caixa simples (AABB) para aproximar o corpo sem adicionar física externa.
    const playerEyeHeight = 1.7;
    const playerBodyHeight = 1.8;
    const playerRadius = 0.28;
    const maxFlightHeight = 24;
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
      for (const mesh of placedBlocks.values()) {
        const cell = mesh.userData.grid;
        if (cell && playerIntersectsCell(cell, position)) return true;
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

      for (const mesh of placedBlocks.values()) {
        const cell = mesh.userData.grid;
        if (!cell) continue;

        const overlapsX = camera.position.x + playerRadius > cell.x + collisionEpsilon
          && camera.position.x - playerRadius < cell.x + 1 - collisionEpsilon;
        const overlapsZ = camera.position.z + playerRadius > cell.z + collisionEpsilon
          && camera.position.z - playerRadius < cell.z + 1 - collisionEpsilon;
        if (!overlapsX || !overlapsZ) continue;

        const blockTop = cell.y + 1;
        const crossedTop = fromFeet >= blockTop - 0.08 && toFeet <= blockTop + collisionEpsilon;
        if (crossedTop && (landingHeight === null || blockTop > landingHeight)) {
          landingHeight = blockTop;
        }
      }
      return landingHeight;
    }

    function movePlayerHorizontally(axis, amount) {
      if (!amount) return true;
      const nextPosition = camera.position.clone();
      nextPosition[axis] += amount;
      nextPosition.x = THREE.MathUtils.clamp(nextPosition.x, -15, 15);
      nextPosition.z = THREE.MathUtils.clamp(nextPosition.z, -15, 15);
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
      if (nextY > maxFlightHeight) {
        camera.position.y = maxFlightHeight;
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

    function updateBlockCount() {
      if (blockCountLabel) blockCountLabel.textContent = `${placedBlocks.size}/${maxPlacedBlocks}`;
    }
    function selectBlock(index) {
      selectedBlockIndex = (index + blockTypes.length) % blockTypes.length;
      const selected = blockTypes[selectedBlockIndex];
      if (blockNameLabel) blockNameLabel.textContent = selected.name;
      if (hotbar) {
        hotbar.querySelectorAll('[data-block-index]').forEach((button) => {
          const active = Number(button.dataset.blockIndex) === selectedBlockIndex;
          button.classList.toggle('is-selected', active);
          button.setAttribute('aria-pressed', String(active));
        });
      }
      previewMaterial.color.set(selected.color);
      if (buildFeedback) buildFeedback.textContent = `Selecionado: ${selected.name}`;
    }

    function getBuildTarget() {
      raycaster.setFromCamera(screenCenter, camera);
      const targets = [buildSurface, ...placedBlocks.values()];
      const hits = raycaster.intersectObjects(targets, false);
      if (!hits.length) return null;

      const hit = hits[0];
      let cell;
      if (hit.object === buildSurface) {
        cell = { x: Math.floor(hit.point.x), y: 0, z: Math.floor(hit.point.z) };
      } else {
        if (!hit.face || !hit.object.userData.grid) return null;
        const normalMatrix = new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld);
        const normal = hit.face.normal.clone().applyMatrix3(normalMatrix).round();
        const base = hit.object.userData.grid;
        cell = { x: base.x + normal.x, y: base.y + normal.y, z: base.z + normal.z };
      }

      if (cell.x < -16 || cell.x >= 16 || cell.z < -16 || cell.z >= 16) return null;
      if (cell.y < 0 || cell.y >= maxBuildHeight) return null;
      return { cell, hit };
    }

    function canPlaceCell(cell) {
      if (placedBlocks.has(cellKey(cell)) || placedBlocks.size >= maxPlacedBlocks) return false;
      // Não permite criar um bloco atravessando o corpo do jogador.
      if (playerIntersectsCell(cell, camera.position)) return false;
      return true;
    }

    function updatePlacementPreview() {
      if (document.pointerLockElement !== renderer.domElement) {
        placementPreview.visible = false;
        return;
      }
      const target = getBuildTarget();
      if (!target || !canPlaceCell(target.cell)) {
        placementPreview.visible = false;
        return;
      }
      placementPreview.position.set(target.cell.x + 0.5, target.cell.y + 0.5, target.cell.z + 0.5);
      placementPreview.visible = true;
    }

    function placeSelectedBlock() {
      const target = getBuildTarget();
      if (!target) {
        if (buildFeedback) buildFeedback.textContent = 'Aponte para o chão ou para outro bloco.';
        return;
      }
      const { cell } = target;
      if (!canPlaceCell(cell)) {
        if (buildFeedback) buildFeedback.textContent = placedBlocks.size >= maxPlacedBlocks
          ? `Limite de ${maxPlacedBlocks} blocos atingido.`
          : 'Esse espaço não está disponível.';
        return;
      }

      const block = blockTypes[selectedBlockIndex];
      const mesh = new THREE.Mesh(cubeGeometry, block.material);
      mesh.position.set(cell.x + 0.5, cell.y + 0.5, cell.z + 0.5);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.grid = cell;
      scene.add(mesh);
      placedBlocks.set(cellKey(cell), mesh);
      updateBlockCount();
      if (buildFeedback) buildFeedback.textContent = `${block.name} colocado.`;
    }

    function removeTargetedBlock() {
      raycaster.setFromCamera(screenCenter, camera);
      const hits = raycaster.intersectObjects([...placedBlocks.values()], false);
      if (!hits.length) {
        if (buildFeedback) buildFeedback.textContent = 'Aponte para um bloco que você colocou.';
        return;
      }
      const mesh = hits[0].object;
      const cell = mesh.userData.grid;
      if (!cell) return;
      scene.remove(mesh);
      placedBlocks.delete(cellKey(cell));
      updateBlockCount();
      if (buildFeedback) buildFeedback.textContent = 'Bloco removido.';
    }

    if (hotbar) {
      hotbar.querySelectorAll('[data-block-index]').forEach((button) => {
        button.addEventListener('click', () => selectBlock(Number(button.dataset.blockIndex)));
      });
    }
    selectBlock(0);
    updateBlockCount();

    const keys = new Set();
    let yaw = 0;
    let pitch = -0.035;
    let animationFrame = 0;
    let lastTime = performance.now();
    let disposed = false;
    let flightMode = false;
    let verticalVelocity = 0;
    let grounded = true;

    function updateMovementMode() {
      if (movementModeLabel) movementModeLabel.textContent = flightMode ? 'VOANDO' : 'A PÉ';
      worldFrame.classList.toggle('is-flying', flightMode);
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
      if (/^[1-8]$/.test(key)) {
        event.preventDefault();
        selectBlock(Number(key) - 1);
        return;
      }
      if (key === 'f' && document.pointerLockElement === renderer.domElement && !event.repeat) {
        event.preventDefault();
        flightMode = !flightMode;
        verticalVelocity = 0;
        if (!flightMode) grounded = hasGroundSupport();
        else grounded = false;
        updateMovementMode();
        return;
      }
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift', ' ', 'control'].includes(key)) {
        event.preventDefault();
        keys.add(key);
      }
    }
    function onKeyUp(event) { keys.delete(event.key.toLowerCase()); }
    function clearKeys() { keys.clear(); }
    function onMouseMove(event) {
      if (document.pointerLockElement !== renderer.domElement) return;
      yaw -= event.movementX * 0.0022;
      pitch -= event.movementY * 0.0022;
      pitch = THREE.MathUtils.clamp(pitch, -1.35, 1.35);
      camera.rotation.set(pitch, yaw, 0, 'YXZ');
    }
    function onPointerLockChange() {
      const locked = document.pointerLockElement === renderer.domElement;
      worldFrame.classList.toggle('is-locked', locked);
      if (locked) updateMovementMode();
      else {
        statusLabel.textContent = 'Clique no cenário para continuar';
        clearKeys();
      }
    }
    function onPointerLockError() {
      statusLabel.textContent = 'Não foi possível capturar o mouse';
    }
    function onCanvasClick() {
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
      if (document.pointerLockElement !== renderer.domElement) return;
      event.preventDefault();
      selectBlock(selectedBlockIndex + (event.deltaY > 0 ? 1 : -1));
    }
    function onResize() { resizeRenderer(); }

    renderer.domElement.addEventListener('click', onCanvasClick);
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

    function resizeRenderer() {
      const width = Math.max(1, canvasHost.clientWidth);
      const height = Math.max(1, canvasHost.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }
    resizeRenderer();

    function animate(now) {
      if (disposed) return;
      animationFrame = requestAnimationFrame(animate);
      const delta = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (document.pointerLockElement === renderer.domElement) {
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

      updatePlacementPreview();
      renderer.render(scene, camera);
    }
    animationFrame = requestAnimationFrame(animate);
    statusLabel.textContent = 'WASD mover · F alterna voo · Espaço pula/sobe · Ctrl desce no voo';
    if (movementModeLabel) movementModeLabel.textContent = 'A PÉ';
    startHint.classList.remove('hidden');

    return {
      dispose() {
        if (disposed) return;
        disposed = true;
        cancelAnimationFrame(animationFrame);
        if (document.pointerLockElement === renderer.domElement) document.exitPointerLock();
        renderer.domElement.removeEventListener('click', onCanvasClick);
        renderer.domElement.removeEventListener('mousedown', onCanvasMouseDown);
        renderer.domElement.removeEventListener('contextmenu', onCanvasContextMenu);
        renderer.domElement.removeEventListener('wheel', onCanvasWheel);
        document.removeEventListener('pointerlockchange', onPointerLockChange);
        document.removeEventListener('pointerlockerror', onPointerLockError);
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('keydown', onKeyDown);
        document.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('blur', clearKeys);
        window.removeEventListener('resize', onResize);
        sceneObjects.forEach((object) => {
          object.geometry?.dispose?.();
          if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
          else object.material?.dispose?.();
        });
        Object.values(shared).forEach((material) => material.dispose());
        blockTypes.forEach((block) => block.material.dispose());
        placedBlocks.clear();
        previewGeometry.dispose();
        previewMaterial.dispose();
        buildSurfaceMaterial.dispose();
        cubeGeometry.dispose();
        renderer.dispose();
        renderer.domElement.remove();
        worldFrame.classList.remove('is-locked', 'is-flying');
      },
    };
  }
})();
