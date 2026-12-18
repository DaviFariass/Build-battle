# Fase C2 — Avatares e robustez do multiplayer

## O que esta atualização altera

- `server.js` — adiciona o evento `room:resume`, restauração do snapshot e relay de movimento.
- `src/server/room-manager.js` — controla presença, janela de reconexão, migração de identidade, posição e limites de movimento.
- `public/app.js` — guarda a sessão temporária na aba, tenta retomar a sala ao reconectar e sinaliza jogadores offline.
- `public/world.js` — cria avatares voxel remotos, recebe posição e aplica interpolação suave; reidrata o mundo com snapshot após reconexão.
- `public/styles.css` — estilo de jogador desconectado no lobby.
- `tests/multiplayer-presence.test.js` — testes de presença, reconexão, movimento, transferência do anfitrião e anonimato.
- `README.md` — documenta a Fase C2.

## Regras implementadas

1. Avatares dos outros jogadores aparecem durante `build-countdown` e `building`. O jogador local não vê uma cópia do próprio avatar.
2. Os avatares usam aparência voxel e acompanham posição e rotação com interpolação no cliente.
3. O cliente envia movimento com eventos voláteis para evitar acúmulo de pacotes antigos.
4. O servidor aceita movimento somente de jogador conectado, na fase permitida, dentro da arena e da faixa vertical, com frequência e deslocamento limitados.
5. A desconexão preserva jogador, terreno, blocos e histórico de Undo por 60 segundos.
6. A liderança passa para outro jogador conectado se o anfitrião cair.
7. A sessão da mesma aba tenta reconectar automaticamente usando token aleatório; o servidor guarda apenas o hash e gira o token após a retomada.
8. O snapshot restaura blocos, terrenos, posição, fase e contagem de Undo.
9. A identidade e as posições continuam ocultas durante a avaliação anônima.
10. Depois de 60 segundos sem retorno, a sessão não pode ser retomada; os blocos permanecem até a limpeza da próxima rodada.

## Instalação

1. Pare o servidor com `Ctrl + C`.
2. Faça backup dos arquivos que serão substituídos.
3. Extraia o ZIP na raiz de `C:\Users\davi.faria\Documents\Build-battle`, mantendo a estrutura de pastas.
4. Execute `npm test`.
5. Execute `npm run dev` e abra `http://127.0.0.1:3000`.

Não há dependências novas; não é necessário executar `npm install`.

## Testes manuais recomendados

### Avatares e movimento

1. Abra duas sessões diferentes do navegador no mesmo computador.
2. Entre na mesma sala com nomes diferentes.
3. Inicie a partida, vote no mesmo tema e entre no mundo 3D nas duas sessões.
4. Confirme que cada sessão vê um avatar voxel representando o outro jogador.
5. Caminhe, gire a câmera, corra e voe em uma sessão; confirme que o avatar remoto acompanha a posição e a orientação suavemente na outra.
6. Confirme que o próprio jogador não vê uma cópia duplicada de si mesmo.

### Desconexão e reconexão

1. Durante a construção, coloque alguns blocos na sessão do Jogador 2.
2. Atualize a página dessa mesma aba (F5), sem clicar em “Sair da sala”.
3. A sessão deve tentar reconectar automaticamente, voltar ao lobby e manter nome, terreno e anfitrião quando aplicável.
4. Entre novamente no mundo 3D; confirme que os blocos, posição e histórico de Undo foram restaurados.
5. Antes de reconectar, confira na outra sessão que o jogador aparece como desconectado e que seus blocos permanecem.
6. Faça um teste de desconexão superior a 60 segundos somente depois de validar o retorno rápido; a sessão expirada não deve ser retomada com o token antigo.

### Fases e anonimato

1. Confirme que avatares desaparecem quando a sala entra em `reviewing`.
2. Confirme que nomes, posições e IDs de autores não aparecem no snapshot público de avaliação.
3. Confirme que as construções continuam disponíveis após uma desconexão.

## Resultado automatizado

A suíte completa foi executada com `npm test`: **71 testes aprovados, 0 falhas**. Os testes cobrem regras de servidor e estrutura do renderer. Eles não substituem o teste visual com duas janelas de navegador.

## Observações e limites

- O prazo de reconexão é de 60 segundos.
- O token temporário usa `sessionStorage` da mesma aba. Fechar a aba ou abrir uma nova não garante restauração da sessão original.
- A sala é mantida em memória. Reiniciar o servidor encerra as salas e perde o estado atual.
- O multiplayer continua local; a sincronização foi testada por regras automatizadas, mas precisa ser conferida visualmente em duas janelas.
- A apresentação/avaliação não foi redesenhada nesta fase. A pendência da placa que obstrui a construção permanece para uma etapa futura.
- Não foram feitas alterações de dependências, commits ou pushes.
