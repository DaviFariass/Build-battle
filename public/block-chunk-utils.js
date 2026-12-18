/**
 * Particionamento espacial dos blocos construídos.
 * Cada terreno é dividido em chunks de 9x9 células no plano (3x3 por plot)
 * e 16 células na vertical. Isso permite instancing por chunk/material e
 * frustum culling sem misturar áreas de jogadores diferentes.
 */
export const BLOCK_CHUNK_SIZE = 9;
export const BLOCK_CHUNK_HEIGHT = 16;

export function getBlockChunkCoordinates(cell, plot = null) {
  if (!cell || !Number.isFinite(cell.x) || !Number.isFinite(cell.y) || !Number.isFinite(cell.z)) {
    throw new TypeError('A célula precisa conter coordenadas x, y e z numéricas.');
  }
  const originX = Number.isFinite(plot?.minX) ? plot.minX : 0;
  const originZ = Number.isFinite(plot?.minZ) ? plot.minZ : 0;
  return {
    plotId: typeof plot?.id === 'string' ? plot.id : 'world',
    x: Math.floor((cell.x - originX) / BLOCK_CHUNK_SIZE),
    y: Math.floor(cell.y / BLOCK_CHUNK_HEIGHT),
    z: Math.floor((cell.z - originZ) / BLOCK_CHUNK_SIZE),
  };
}

export function getBlockChunkKey(cell, plot = null) {
  const chunk = getBlockChunkCoordinates(cell, plot);
  return `${chunk.plotId}:${chunk.x},${chunk.y},${chunk.z}`;
}

export function getBlockBucketKey(cell, blockType, plot = null) {
  if (typeof blockType !== 'string' || blockType.length === 0) {
    throw new TypeError('O tipo de bloco precisa ser informado.');
  }
  return `${getBlockChunkKey(cell, plot)}|${blockType}`;
}

export function groupBlockRecordsIntoChunks(records) {
  const groups = new Map();
  for (const record of records || []) {
    const key = getBlockBucketKey(record, record.blockType, record.plot || null);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(record);
  }
  return groups;
}
