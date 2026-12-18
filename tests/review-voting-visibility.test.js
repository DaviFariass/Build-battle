'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const css = fs.readFileSync(path.join(root, 'public/styles.css'), 'utf8');
const html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'public/app.js'), 'utf8');
const world = fs.readFileSync(path.join(root, 'public/world.js'), 'utf8');

test('painel de votação no mundo fica sobre o canvas e recebe cliques', () => {
  assert.match(css, /\.review-panel-world\s*\{[^}]*position:\s*absolute/s);
  assert.match(css, /\.review-panel-world\s*\{[^}]*z-index:\s*20/s);
  assert.match(css, /\.review-panel-world\s*\{[^}]*pointer-events:\s*auto/s);
});

test('dica central e hotbar não encobrem a apresentação', () => {
  assert.match(css, /\.world-frame\.is-reviewing\s+\.world-start-hint[^}]*display:\s*none/s);
  assert.match(css, /\.world-frame\.is-reviewing\s+\.world-hotbar[^}]*display:\s*none/s);
});

test('avaliação mostra os sete botões para participantes que não são donos da construção', () => {
  assert.match(app, /if\s*\(!isRoundParticipant\)[\s\S]*?else if\s*\(isOwnBuild\)[\s\S]*?else if\s*\(alreadyVoted\)[\s\S]*?ratings\.forEach/);
  assert.match(app, /button\.addEventListener\('click',\s*\(\)\s*=>\s*castBuildVote\(score\)\)/);
  assert.match(app, /reviewPanelWorld/);
});

test('resultado sem votos informa que não houve avaliação nem vencedor', () => {
  assert.match(app, /const hasEvaluations = results\.some\(\(result\) => Number\(result\.votesReceived\) > 0\)/);
  assert.match(app, /Rodada sem avaliações\./);
  assert.match(app, /Nenhuma avaliação foi recebida nesta rodada/);
});

test('tela de resultado pode ser aberta diretamente a partir do mundo 3D', () => {
  assert.match(html, /id="world-results-overlay"/);
  assert.match(world, /worldResultsOverlay\?\.classList\.toggle\('hidden',\s*phase !== 'results'\)/);
  assert.match(world, /worldResultsLobbyButton\?\.addEventListener\('click'/);
});
