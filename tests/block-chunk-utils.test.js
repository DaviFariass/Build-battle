'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const modulePath = path.join(__dirname, '..', 'public', 'block-chunk-utils.js');
const moduleSource = fs.readFileSync(modulePath, 'utf8');
const moduleUrl = `data:text/javascript;base64,${Buffer.from(moduleSource).toString('base64')}`;

let chunkUtils;
test('carrega utilitários de chunk do navegador para testes', async () => {
  chunkUtils = await import(moduleUrl);
  assert.equal(chunkUtils.BLOCK_CHUNK_SIZE, 9);
  assert.equal(chunkUtils.BLOCK_CHUNK_HEIGHT, 16);
});

test('calcula chunks horizontais e verticais', () => {
  const result = chunkUtils.getBlockChunkCoordinates({ x: 18, y: 16, z: 27 });
  assert.deepEqual(result, { plotId: 'world', x: 2, y: 1, z: 3 });
});

test('usa floor corretamente para coordenadas negativas', () => {
  const result = chunkUtils.getBlockChunkCoordinates({ x: -1, y: 0, z: -10 });
  assert.deepEqual(result, { plotId: 'world', x: -1, y: 0, z: -2 });
});

test('blocos no mesmo chunk e material compartilham bucket', () => {
  const plot = { id: 'P1', minX: -60, minZ: -48 };
  const first = chunkUtils.getBlockBucketKey({ x: -60, y: 2, z: -48 }, 'stone', plot);
  const second = chunkUtils.getBlockBucketKey({ x: -52, y: 15, z: -40 }, 'stone', plot);
  assert.equal(first, second);
});

test('plots diferentes nunca compartilham o mesmo chunk', () => {
  const cell = { x: 4, y: 1, z: 5 };
  const firstPlot = chunkUtils.getBlockBucketKey(cell, 'stone', { id: 'P1', minX: 0, minZ: 0 });
  const secondPlot = chunkUtils.getBlockBucketKey(cell, 'stone', { id: 'P2', minX: 0, minZ: 0 });
  assert.notEqual(firstPlot, secondPlot);
});

test('limites de chunk são alinhados à origem de cada plot', () => {
  const plot = { id: 'P1', minX: -60, minZ: -48 };
  const first = chunkUtils.getBlockChunkCoordinates({ x: -60, y: 0, z: -48 }, plot);
  const adjacent = chunkUtils.getBlockChunkCoordinates({ x: -51, y: 0, z: -39 }, plot);
  assert.deepEqual(first, { plotId: 'P1', x: 0, y: 0, z: 0 });
  assert.deepEqual(adjacent, { plotId: 'P1', x: 1, y: 0, z: 1 });
});

test('materiais diferentes geram buckets diferentes', () => {
  const stone = chunkUtils.getBlockBucketKey({ x: 1, y: 2, z: 3 }, 'stone');
  const glass = chunkUtils.getBlockBucketKey({ x: 1, y: 2, z: 3 }, 'glass');
  assert.notEqual(stone, glass);
});

test('agrupa registros por chunk e tipo de bloco', () => {
  const records = [
    { x: 0, y: 0, z: 0, blockType: 'stone' },
    { x: 1, y: 0, z: 1, blockType: 'stone' },
    { x: 1, y: 0, z: 1, blockType: 'glass' },
    { x: 10, y: 0, z: 0, blockType: 'stone' },
  ];
  const groups = chunkUtils.groupBlockRecordsIntoChunks(records);
  assert.equal(groups.size, 3);
  assert.equal([...groups.values()].reduce((total, group) => total + group.length, 0), records.length);
});

test('rejeita coordenadas ou tipos inválidos', () => {
  assert.throws(() => chunkUtils.getBlockChunkKey({ x: 1, y: NaN, z: 3 }), TypeError);
  assert.throws(() => chunkUtils.getBlockBucketKey({ x: 1, y: 2, z: 3 }, ''), TypeError);
});

test('renderização de blocos usa InstancedMesh com frustum culling', () => {
  const worldSource = fs.readFileSync(path.join(__dirname, '..', 'public', 'world.js'), 'utf8');
  assert.match(worldSource, /new THREE\.InstancedMesh\(/);
  assert.match(worldSource, /mesh\.frustumCulled = true/);
  assert.match(worldSource, /mesh\.boundingSphere = new THREE\.Sphere\(\)/);
  assert.match(worldSource, /bounds\.getBoundingSphere\(mesh\.boundingSphere\)/);
  assert.match(worldSource, /raycaster\.intersectObjects\(blockBatchMeshes, false\)/);
});

test('colisões consultam células próximas em vez de percorrer todos os blocos', () => {
  const worldSource = fs.readFileSync(path.join(__dirname, '..', 'public', 'world.js'), 'utf8');
  const collisionFunction = worldSource.match(/function collidesWithPlacedBlocks\(position\) \{[\s\S]*?\n    \}/)?.[0] || '';
  assert.match(collisionFunction, /placedBlocks\.get\(/);
  assert.doesNotMatch(collisionFunction, /placedBlocks\.values\(\)/);
});

test('blocos colocados são armazenados como registros, não como Mesh individual', () => {
  const worldSource = fs.readFileSync(path.join(__dirname, '..', 'public', 'world.js'), 'utf8');
  const addFunction = worldSource.match(/function addSynchronizedBlock\(blockData, options = \{\}\) \{[\s\S]*?\n    \}/)?.[0] || '';
  assert.match(addFunction, /blockBatches\.get\(/);
  assert.doesNotMatch(addFunction, /new THREE\.Mesh\(/);
});
