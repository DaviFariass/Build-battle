'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { RoomManager, THEME_CATALOG, MAX_CHAT_HISTORY, MAX_CHAT_MESSAGE_LENGTH } = require('../src/server/room-manager');

const root = path.resolve(__dirname, '..');
const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'public/app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'public/styles.css'), 'utf8');

function createManager(options = {}) {
  let now = options.startAt ?? 2_000;
  const manager = new RoomManager({
    codeGenerator: () => 'CHAT01',
    now: () => now,
    setTimeoutFn: () => 1,
    clearTimeoutFn: () => {},
  });
  return { manager, advance: (ms) => { now += ms; } };
}

test('catálogo inclui os 30 temas divertidos sugeridos e mantém identificadores exclusivos', () => {
  const expectedNames = [
    'Cachorro com sono',
    'Gato derrubando o copo da mesa',
    'Pizza com abacaxi (a polêmica)',
    'Bolo que deu errado',
    'Banheiro químico de festival',
    'Sogra irritada',
    'Galinha que atravessou a rua',
    'Pato de borracha gigante',
    'Foguete feito de papelão',
    'Casa de quem nunca arruma o quarto',
    'Monstro do guarda-roupa',
    'Tiozão do churrasco',
    'Churrasqueira que pegou fogo',
    'Vaca voando',
    'Mansão do vizinho que acabou de ganhar na loteria',
    'Carro velho que nunca pega',
    'Cobra de 10 metros',
    'Casa assombrada, mas o fantasma é preguiçoso',
    'Peixe de aquário que quer fugir',
    'Domingo à noite (a tristeza pré-segunda)',
    'Se o seu cachorro fosse presidente',
    'Cama gigante com dono invisível',
    'Pizza que vira nave espacial',
    'Banana com superpoderes',
    'Robô que só sabe fazer café',
    'Dragão com medo de fogo',
    'Camelo de skate',
    'Casa de duende que acordou de ressaca',
    'Árvore que se acha uma torre',
    'O monstro do Lago Ness no aquário',
  ];

  assert.equal(THEME_CATALOG.length, 30);
  assert.deepEqual(THEME_CATALOG.map((theme) => theme.name), expectedNames);
  assert.equal(new Set(THEME_CATALOG.map((theme) => theme.id)).size, 30);
  assert.ok(THEME_CATALOG.every((theme) => theme.emoji && theme.description.length > 12));
});

test('chat envia mensagem para jogador da sala, normaliza espaços e publica histórico', () => {
  const { manager } = createManager();
  assert.equal(manager.createRoom('socket-host', 'Davi').ok, true);

  const result = manager.sendChatMessage('CHAT01', 'socket-host', '  Olá\n pessoal   ');
  assert.equal(result.ok, true);
  assert.equal(result.message.playerName, 'Davi');
  assert.equal(result.message.text, 'Olá pessoal');
  assert.equal(result.message.id, 1);
  assert.deepEqual(manager.getPublicState('CHAT01').chatMessages, [result.message]);
});

test('chat bloqueia mensagem vazia, mensagem acima do limite e jogador fora da sala', () => {
  const { manager } = createManager();
  manager.createRoom('socket-host', 'Davi');

  assert.equal(manager.sendChatMessage('CHAT01', 'socket-host', '   ').ok, false);
  assert.equal(manager.sendChatMessage('CHAT01', 'socket-host', 'x'.repeat(MAX_CHAT_MESSAGE_LENGTH + 1)).ok, false);
  assert.equal(manager.sendChatMessage('CHAT01', 'socket-unknown', 'Oi').ok, false);
  assert.equal(manager.sendChatMessage('OUTRO1', 'socket-host', 'Oi').ok, false);
});

test('chat aplica intervalo antispam e limite de mensagens por janela', () => {
  const { manager, advance } = createManager();
  manager.createRoom('socket-host', 'Davi');

  assert.equal(manager.sendChatMessage('CHAT01', 'socket-host', 'Primeira').ok, true);
  assert.match(manager.sendChatMessage('CHAT01', 'socket-host', 'Rápida demais').error, /Aguarde/);

  for (let index = 0; index < 7; index += 1) {
    advance(650);
    assert.equal(manager.sendChatMessage('CHAT01', 'socket-host', `Mensagem ${index + 2}`).ok, true);
  }
  advance(650);
  assert.match(manager.sendChatMessage('CHAT01', 'socket-host', 'Limite excedido').error, /muitas mensagens/);
});

test('chat conserva somente as últimas 60 mensagens e impede envio de jogador desconectado', () => {
  const { manager, advance } = createManager();
  manager.createRoom('socket-host', 'Davi');
  for (let index = 0; index < MAX_CHAT_HISTORY + 2; index += 1) {
    advance(10_001);
    assert.equal(manager.sendChatMessage('CHAT01', 'socket-host', `Mensagem ${index + 1}`).ok, true);
  }
  const history = manager.getPublicState('CHAT01').chatMessages;
  assert.equal(history.length, MAX_CHAT_HISTORY);
  assert.equal(history[0].text, 'Mensagem 3');

  manager.disconnectPlayer('socket-host');
  assert.equal(manager.sendChatMessage('CHAT01', 'socket-host', 'Não deve enviar').ok, false);
});

test('servidor valida o remetente pela sala da conexão e transmite mensagens ao grupo', () => {
  assert.match(server, /socket\.on\('chat:send'/);
  assert.match(server, /roomManager\.sendChatMessage\(roomCode, socket\.id, payload\?\.text\)/);
  assert.match(server, /io\.to\(roomCode\)\.emit\('chat:message', result\.message\)/);
});

test('chat aparece no lobby e pode ser aberto sobre o mundo 3D', () => {
  assert.match(html, /id="chat-panel-lobby"/);
  assert.match(html, /id="chat-panel-world"/);
  assert.match(html, /id="world-chat-toggle"/);
  assert.equal((html.match(/data-chat-form/g) || []).length, 2);
  assert.match(app, /send\('chat:send', \{ text \}\)/);
  assert.match(app, /state\.socket\.on\('chat:message'/);
  assert.match(app, /body\.textContent = message\.text/);
  assert.match(css, /\.room-chat-panel\s*\{/);
  assert.match(css, /\.room-chat-world\s*\{/);
});
