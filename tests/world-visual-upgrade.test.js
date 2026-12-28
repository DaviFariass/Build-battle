'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const world = fs.readFileSync(path.join(__dirname, '..', 'public', 'world.js'), 'utf8');
const styles = fs.readFileSync(path.join(__dirname, '..', 'public', 'styles.css'), 'utf8');

test('blocos usam texturas pixel-art procedurais de 16x16 sem imagens externas', () => {
  assert.match(world, /function createVoxelBlockTexture\(block\)/);
  assert.match(world, /canvas\.width = 16/);
  assert.match(world, /canvas\.height = 16/);
  assert.match(world, /new THREE\.CanvasTexture\(canvas\)/);
  assert.match(world, /texture\.magFilter = THREE\.NearestFilter/);
  assert.match(world, /texture\.colorSpace = THREE\.SRGBColorSpace/);
  assert.match(world, /map: texture \|\| null/);
});

test('texturas possuem padrões específicos para madeira, alvenaria, pedra e decoração', () => {
  for (const pattern of [
    'birch-wood', 'dark-planks', 'stone-brick', 'cobblestone', 'sand',
    'bookshelf', 'hay-bale', 'roof-tile', 'glowstone', 'leaves',
  ]) assert.ok(world.includes(pattern), `padrão de bloco ausente: ${pattern}`);
});

test('céu possui gradiente low-poly, iluminação de preenchimento e neblina atmosférica', () => {
  assert.match(world, /new THREE\.SphereGeometry\(188, 36, 24\)/);
  assert.match(world, /skyGeometry\.setAttribute\('color'/);
  assert.match(world, /vertexColors: true/);
  assert.match(world, /new THREE\.AmbientLight/);
  assert.match(world, /new THREE\.Fog\(0xcbe9fb, 132, 228\)/);
});

test('hub recebe detalhes de praça e cristais animados sem alterar terrenos', () => {
  assert.match(world, /function addPlanter\(x, z\)/);
  assert.match(world, /function addBench\(x, z, rotation = 0\)/);
  assert.match(world, /new THREE\.TorusGeometry\(4\.4/);
  assert.match(world, /new THREE\.OctahedronGeometry\(0\.48, 0\)/);
  assert.match(world, /hubCrystals\.forEach/);
  assert.match(world, /Silhuetas de montanhas baixas no horizonte/);
});

test('piso do terreno continua liso e com cor sólida, sem receber as novas texturas', () => {
  const floorCreation = world.slice(world.indexOf('const floorMaterial = new THREE.MeshStandardMaterial'), world.indexOf('const floor = new THREE.Mesh', world.indexOf('const floorMaterial = new THREE.MeshStandardMaterial')));
  assert.match(floorCreation, /color: floorColor/);
  assert.match(floorCreation, /roughness: 1/);
  assert.doesNotMatch(floorCreation, /map:/);
});

test('novas texturas e elementos 3D são descartados ao fechar o mundo', () => {
  assert.match(world, /block\.texture\?\.dispose\?\.\(\)/);
  assert.match(world, /disposedMaterials\.has\(material\)/);
  assert.match(world, /ridgeMaterials\.forEach/);
});

test('HUD, hotbar e inventário recebem acabamento visual refinado e acessível', () => {
  assert.match(styles, /\.world-tool-actions > \*/);
  assert.match(styles, /\.hotbar-slot\.is-selected/);
  assert.match(styles, /\.inventory-block-item:hover/);
  assert.match(styles, /prefers-reduced-motion: reduce/);
});
