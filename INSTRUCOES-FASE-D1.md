# Fase D1 — Personalização do piso por cor

## Escopo

Esta atualização implementa somente a personalização do piso do terreno com **cores sólidas**. Não cria texturas ou padrões de madeira, grama, pedra, areia ou outros materiais.

## Paleta disponível

Verde, Menta, Azul, Ciano, Amarelo, Laranja, Vermelho, Rosa, Roxo, Branco, Cinza e Grafite.

## Funcionamento

- O jogador abre o botão de paleta no HUD do mundo 3D.
- Escolhe uma amostra de cor sólida.
- A alteração é aplicada exclusivamente ao terreno vinculado à sessão do jogador.
- O servidor valida a cor por uma lista permitida e transmite a atualização aos demais clientes.
- A cor aparece também nos snapshots e durante a apresentação anônima.
- Ao sair definitivamente ou expirar a janela de reconexão, o terreno retorna à cor padrão.
- A personalização é permitida nas fases de votação, tema definido, contagem regressiva e construção.
- Não é permitida durante revisão/avaliação ou resultados.

## Arquivos alterados

- `server.js`
- `src/server/room-manager.js`
- `public/index.html`
- `public/styles.css`
- `public/world.js`
- `tests/room-manager.test.js` (ajuste de expectativa de teste desatualizada)
- `tests/plot-floor-customization.test.js`
- `tests/plot-floor-ui.test.js`

## Instalação

1. Pare o servidor com `Ctrl + C`.
2. Faça backup dos arquivos que serão substituídos.
3. Extraia o ZIP diretamente na raiz do projeto.
4. Execute `npm test`.
5. Execute `npm run dev` e abra `http://127.0.0.1:3000`.

Não há dependências novas; não é necessário executar `npm install`.

## Checklist manual

- Abrir o mundo e localizar o botão de paleta.
- Escolher uma cor e confirmar que somente o próprio terreno muda.
- Abrir uma segunda janela para confirmar a sincronização.
- Confirmar que a cor permanece após sair e reentrar durante a janela de reconexão.
- Confirmar que outro jogador não consegue alterar a cor do terreno alheio.
- Confirmar que a alteração fica bloqueada durante avaliação/resultados.

## Fora do escopo desta atualização

Horário/clima, backdrop de apresentação e partículas por terreno ficam para uma etapa posterior. A D1 é deliberadamente limitada à paleta de cores sólidas.
