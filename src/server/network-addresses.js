'use strict';

const os = require('node:os');

/**
 * Retorna somente endereços IPv4 privados que podem ser compartilhados na LAN.
 * O parâmetro interfaces permite testar o filtro sem depender da rede da máquina.
 */
function getLocalNetworkAddresses(port, interfaces = os.networkInterfaces()) {
  const found = [];
  const seen = new Set();

  for (const [name, entries] of Object.entries(interfaces)) {
    for (const entry of entries ?? []) {
      const family = entry.family;
      if (entry.internal || (family !== 'IPv4' && family !== 4) || !isPrivateIPv4(entry.address)) continue;
      if (seen.has(entry.address)) continue;
      seen.add(entry.address);
      found.push({
        name,
        address: entry.address,
        url: `http://${entry.address}:${port}/`,
      });
    }
  }

  const interfacePriority = (name) => {
    if (/wi[ -]?fi|wireless/i.test(name)) return 0;
    if (/ethernet/i.test(name)) return 1;
    return 2;
  };
  return found.sort((a, b) => interfacePriority(a.name) - interfacePriority(b.name));
}

function isPrivateIPv4(address) {
  const parts = String(address).split('.').map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return false;
  const [first, second] = parts;
  return first === 10
    || (first === 172 && second >= 16 && second <= 31)
    || (first === 192 && second === 168);
}

module.exports = { getLocalNetworkAddresses };
