# Redesign da segunda tela — Lobby

## Conteúdo
- Atualiza a apresentação visual do lobby após criar ou entrar em uma sala.
- Aumenta a largura útil da página em monitores maiores.
- Adiciona paisagem voxel decorativa construída em CSS, sem imagens externas.
- Reestiliza cartão do código da sala, painel de votação, lista de jogadores e chamada para abrir o mundo 3D.
- Mantém todos os IDs e pontos de integração usados por `public/app.js`.
- Ajusta a disposição para monitores, tablets e celulares.
- Preserva botão de tela cheia no cabeçalho.

## Arquivos alterados
- `public/index.html`
- `public/styles.css`
- `tests/lobby-redesign.test.js` (novo)
- `README.md`

## Instalação
Pare o servidor com `Ctrl + C`, extraia o ZIP na raiz do projeto e autorize a substituição dos arquivos.

Depois execute:

```powershell
npm test
npm run dev
```

Não foram adicionadas dependências.

## Teste manual
1. Crie uma sala e confira o novo banner e o cartão do código.
2. Abra uma segunda janela e entre pelo código; confira os cartões de jogadores atualizando.
3. Faça a votação de tema e confira se as três opções e os resultados continuam aparecendo.
4. Clique em copiar código.
5. Entre no mundo 3D pelo botão do lobby.
6. Retorne ao lobby e teste o botão de tela cheia.
7. Redimensione o navegador para uma largura menor e confira o layout responsivo.
