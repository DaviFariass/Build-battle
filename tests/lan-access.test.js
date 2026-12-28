'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
const networkHelper = fs.readFileSync(path.join(root, 'src/server/network-addresses.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'public/app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'public/styles.css'), 'utf8');
const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
const { getLocalNetworkAddresses } = require('../src/server/network-addresses');

test('servidor aceita conexões vindas das interfaces de rede', () => {
  assert.match(server, /const HOST = '0\.0\.0\.0'/);
  assert.match(server, /httpServer\.listen\(port, HOST/);
  assert.match(server, /Neste computador: http:\/\/127\.0\.0\.1:/);
});

test('API de rede publica somente endereços IPv4 privados para compartilhamento', () => {
  assert.match(server, /app\.get\('\/api\/network'/);
  assert.match(server, /getLocalNetworkAddresses\(port\)/);
  assert.match(networkHelper, /family !== 'IPv4' && family !== 4/);
  assert.match(networkHelper, /first === 10/);
  assert.match(networkHelper, /first === 172 && second >= 16 && second <= 31/);
  assert.match(networkHelper, /first === 192 && second === 168/);
  assert.match(networkHelper, /entry\.internal/);
});

test('interface mostra endereços e botão de cópia na tela inicial e no lobby', () => {
  assert.equal((html.match(/data-lan-address-list/g) || []).length, 2);
  assert.equal((html.match(/data-lan-copy/g) || []).length, 2);
  assert.match(html, /lan-access-home-title/);
  assert.match(html, /lan-access-lobby-title/);
  assert.match(html, /room-directory-list/);
  assert.doesNotMatch(html, /id="join-room-form"/);
  assert.match(app, /fetch\('\/api\/network'/);
  assert.match(app, /navigator\.clipboard\?\.writeText/);
  assert.match(app, /rooms:directory/);
  assert.match(app, /joinListedRoom/);
  assert.match(app, /navigator\.clipboard\.writeText\(url\)/);
  assert.match(app, /copyLanAddress/);
  assert.match(css, /\.lan-access-panel/);
});

test('documentação orienta a mesma rede e não recomenda abertura pública do roteador', () => {
  assert.match(readme, /mesma rede Wi-Fi/);
  assert.match(readme, /perfil \*\*Privado\*\*/);
  assert.match(readme, /Não habilite acesso em redes públicas/);
  assert.match(readme, /não configure encaminhamento de porta/);
});


test('APIs identificam explicitamente o acesso pela rede local', () => {
  assert.equal((server.match(/lanAccess: true/g) || []).length, 2);
  assert.doesNotMatch(server, /localOnly:\s*true/);
});

test('detecção de endereços filtra interfaces internas, IPs públicos e IPv6', () => {
  const addresses = getLocalNetworkAddresses(3000, {
    'Ethernet 2': [
      { address: '192.168.20.15', family: 'IPv4', internal: false },
      { address: '2001:db8::2', family: 'IPv6', internal: false },
      { address: '8.8.8.8', family: 'IPv4', internal: false },
      { address: '127.0.0.1', family: 'IPv4', internal: true },
    ],
    'Wi-Fi': [
      { address: '10.0.0.22', family: 'IPv4', internal: false },
      { address: '172.31.4.9', family: 4, internal: false },
      { address: '172.32.4.9', family: 'IPv4', internal: false },
      { address: '169.254.4.9', family: 'IPv4', internal: false },
    ],
  });

  assert.deepEqual(addresses, [
    { name: 'Wi-Fi', address: '10.0.0.22', url: 'http://10.0.0.22:3000/' },
    { name: 'Wi-Fi', address: '172.31.4.9', url: 'http://172.31.4.9:3000/' },
    { name: 'Ethernet 2', address: '192.168.20.15', url: 'http://192.168.20.15:3000/' },
  ]);
});
