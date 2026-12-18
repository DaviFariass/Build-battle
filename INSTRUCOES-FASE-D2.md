# Fase D2 — Horário e clima por terreno

## Objetivo

Adicionar personalização ambiental isolada por terreno, mantendo a linguagem visual do projeto: blocos e pisos com cores sólidas, sem texturas ou padrões de madeira, grama, pedra ou areia.

## Opções disponíveis

**Horário**
- Dia
- Pôr do sol
- Noite

**Clima**
- Limpo
- Chuva
- Neve

## Comportamento

- O botão `☼` no HUD abre o painel "Ambiente do terreno".
- Cada jogador só pode alterar o ambiente do terreno atribuído à própria sessão.
- O cliente envia apenas `timeOfDayId` e `weatherId`; o servidor determina o `plotId` pelo socket autenticado.
- O servidor valida os identificadores e permite alterações apenas antes ou durante a construção.
- `build:plots` transmite as configurações para os demais jogadores e os snapshots incluem os valores.
- As configurações são preservadas durante a janela de reconexão.
- Ao remover definitivamente o jogador ou expirar a reconexão, o terreno volta para Dia e Limpo.
- O clima é visual e delimitado às coordenadas do terreno: chuva com segmentos de linha e neve com partículas.
- Pôr do sol e Noite usam sobreposição translúcida de cor e luz local. O céu e a iluminação global da arena não mudam.
- Não foram adicionadas dependências npm.

## Arquivos incluídos

- `server.js`
- `src/server/room-manager.js`
- `public/index.html`
- `public/styles.css`
- `public/world.js`
- `tests/plot-environment.test.js`
- `tests/plot-environment-ui.test.js`
- `README.md`

## Instalação

1. Pare o servidor com `Ctrl + C`.
2. Faça backup dos arquivos listados acima.
3. Extraia o ZIP na raiz do projeto `C:\Users\davi.faria\Documents\Build-battle`.
4. Execute `npm test`.
5. Execute `npm run dev` e abra `http://127.0.0.1:3000`.

Não é necessário executar `npm install`.

## Validação manual

1. Abra uma sala com dois jogadores em duas janelas.
2. No jogador 1, abra o botão `☼` e escolha Noite + Chuva.
3. Confirme que somente o terreno 1 recebe os efeitos.
4. No jogador 2, escolha Pôr do sol + Neve.
5. Confirme que o terreno 2 recebe seus efeitos sem substituir os do terreno 1.
6. Alterne entre Limpo, Chuva e Neve; confirme que as partículas permanecem dentro dos limites do terreno correspondente.
7. Altere a cor do piso depois de escolher o clima/horário; as configurações ambientais devem permanecer.
8. Atualize/reconecte a mesma aba dentro dos 60 segundos e confirme que as configurações são restauradas.
9. Durante avaliação/resultados, confirme que os controles ficam indisponíveis.
10. Encerre a sessão definitivamente e confirme que o terreno volta para Dia + Limpo quando for liberado.

## Limitação visual conhecida

A personalização é uma representação ambiental localizada. Chuva e neve são partículas visuais confinadas ao terreno. Pôr do sol e Noite usam uma camada de cor no piso e uma luz local curta; não existe um céu ou sistema físico de iluminação independente para cada terreno. O céu global permanece igual para toda a arena.
