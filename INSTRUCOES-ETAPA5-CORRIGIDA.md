# Correção da Etapa 5 — votação automática no lobby

## O que mudou

- As três opções de tema aparecem no topo do lobby assim que o jogador cria ou entra na sala.
- Não existe mais botão para o anfitrião apresentar os temas.
- Cada jogador registra um voto único.
- Depois de votar, o jogador vê a confirmação e aguarda os demais.
- O tema só é definido quando todos os jogadores conectados votarem e houver pelo menos dois participantes.
- Se o primeiro jogador votar sozinho, a votação permanece aberta até outra pessoa entrar e votar.
- Se alguém sair, o total de participantes e os votos restantes são recalculados sem descartar o voto de quem ficou.
- O tema vencedor e o resultado aparecem para todos na sala.

## Fluxo esperado no navegador

1. O jogador cria uma sala ou entra pelo código.
2. A votação já aparece no topo do lobby, com três opções.
3. O jogador pode votar mesmo que seja o primeiro da sala.
4. Depois de votar, as opções ficam desabilitadas para aquele jogador e a mensagem informa que deve aguardar.
5. Com apenas um jogador, o voto fica pendente até outra pessoa entrar.
6. Quando houver pelo menos dois jogadores e todos os jogadores conectados tiverem votado, o servidor define o vencedor e atualiza todos os navegadores.

A escolha não depende mais de um botão do anfitrião.

## Aplicar

Pare o servidor com `Ctrl+C` e extraia este ZIP na raiz de `Build-battle`, substituindo os arquivos correspondentes. Não há dependências novas; não execute `npm install`.

Depois execute `npm test` e `npm run dev`.
