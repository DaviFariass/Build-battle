# Voxel Build Battle — Etapa 5: votação de temas

Esta é uma atualização incremental para a versão da Etapa 4 validada no navegador.

## O que muda

- O anfitrião pode apresentar três temas diferentes para a sala.
- Todos os jogadores da sala recebem as mesmas três opções.
- Cada jogador pode registrar apenas um voto por votação.
- A contagem de votos é atualizada ao vivo para todos.
- Quando todos os jogadores conectados votam, o servidor encerra a votação automaticamente.
- O tema com mais votos vence.
- Em caso de empate, o servidor escolhe aleatoriamente entre as opções empatadas.
- Se alguém sair durante a votação, a contagem de participantes é recalculada; a votação pode ser concluída quando todos os jogadores restantes já tiverem votado.
- O tema escolhido aparece para todos no lobby.
- O anfitrião pode iniciar uma nova votação para testar outra rodada.

## Arquivos atualizados

- `server.js`
- `src/server/room-manager.js`
- `public/app.js`
- `public/index.html`
- `public/styles.css`
- `tests/room-manager.test.js`

Não substitua `world.js`, `package.json`, `package-lock.json`, `README.md` ou `LICENSE`.

## Como aplicar

1. Pare o servidor com `Ctrl + C`.
2. Faça backup dos arquivos que serão substituídos.
3. Extraia este ZIP diretamente na pasta `Build-battle`, mantendo a estrutura de pastas.
4. Execute `npm test`.
5. Execute `npm run dev`.
6. Abra `http://127.0.0.1:3000`.

Não é necessário executar `npm install`: nenhuma dependência foi adicionada.

## Como testar

1. Abra duas sessões do navegador e entre na mesma sala.
2. O anfitrião deve clicar em **Apresentar 3 temas**.
3. Confira se as duas sessões mostram as mesmas três opções.
4. Cada jogador deve escolher um tema diferente ou igual.
5. Confira se os votos aparecem nas duas sessões.
6. Depois do último voto, confira se ambas mostram o mesmo tema vencedor.
7. Para testar o empate, inicie uma nova votação com três jogadores e cada um escolhe uma opção diferente. O desempate deve selecionar uma das três opções empatadas.
8. Confirme que um jogador não consegue registrar um segundo voto na mesma votação.

## Escopo desta etapa

Esta etapa implementa apenas a votação do tema no lobby. O cronômetro, início e bloqueio da construção, transição automática para apresentação e votação das construções serão implementados nas etapas seguintes.

As salas e os votos continuam armazenados somente na memória do servidor local. Fechar o servidor apaga o estado atual das salas.
