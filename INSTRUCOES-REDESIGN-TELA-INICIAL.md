# Atualização — Tela inicial ampla e visual voxel

## O que muda

- A página passa a aproveitar uma área maior da janela (até 1680 px), em vez de ficar restrita ao antigo painel central estreito.
- A tela inicial fica organizada em duas colunas: paisagem voxel decorativa e painel para nome/criação/entrada de sala.
- A paisagem tem céu, sol, nuvens, morros, chão e blocos decorativos feitos em CSS. Não baixa imagens, fontes ou recursos externos.
- A paleta deixa de ser quase toda verde: inclui azul de céu, verdes de terreno e detalhes quentes em laranja/amarelo.
- O painel de partida ganha bordas e sombras em camadas, lembrando a interface de jogos de construção em blocos.
- Foi adicionado o botão **Tela cheia** no cabeçalho. Clique para expandir; use Esc ou o próprio botão para sair.
- O layout se adapta a telas menores, empilhando a paisagem e o painel de partida.

## Arquivos

- `public/index.html`
- `public/styles.css`
- `public/display-controls.js` (novo)
- `tests/landing-redesign.test.js` (novo)
- `README.md`

## Aplicação

Pare o servidor com `Ctrl + C`, extraia o ZIP sobre a pasta do projeto, execute `npm test` e depois `npm run dev`.
Não há dependências novas; não é necessário executar `npm install`.
