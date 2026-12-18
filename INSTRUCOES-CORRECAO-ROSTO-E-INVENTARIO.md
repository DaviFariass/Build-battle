# Correção visual — rosto dos avatares e ícones do inventário

Esta atualização é incremental sobre a Fase C2 e não altera movimentação, animações, voo, regras de construção, sincronização ou reconexão.

## Correções

### Rosto dos avatares
- Os olhos estavam posicionados no lado `+Z` da cabeça.
- A câmera e os avatares usam `-Z` como direção frontal quando o yaw é zero.
- Os olhos foram reposicionados para `-Z`; a rotação do avatar continua acompanhando o yaw recebido do servidor.

### Inventário e hotbar
- Substitui os quadrados de cor chapada por miniaturas isométricas de cubos com três faces visíveis.
- As faces recebem iluminação diferente para mostrar volume.
- Adiciona padrões estilizados para grama/terra, madeira, tábuas, pedra, tijolos, vidro/água, folhas, estante, feno, pedra luminosa e telha.
- O ícone usa a cor e o ID do mesmo tipo de bloco usado pelo mundo 3D.
- A alteração é apenas visual: seleção, colocação e materiais reais não mudam.

## Instalação

1. Pare o servidor com `Ctrl + C`.
2. Faça backup de `public/world.js` e `public/styles.css`.
3. Extraia o ZIP na raiz de `C:\Users\davi.faria\Documents\Build-battle`, permitindo substituir os arquivos.
4. Execute `npm test`.
5. Execute `npm run dev` e atualize o navegador com `Ctrl + Shift + R`.

Não é necessário executar `npm install`.

## Arquivos incluídos

- `public/world.js`
- `public/styles.css`
- `tests/avatar-inventory-visual.test.js`
- `README.md`

## Verificação manual

1. Abra duas sessões e confira o rosto do avatar remoto de frente e de costas.
2. Gire o avatar; os olhos devem permanecer no lado frontal do rosto.
3. Abra o inventário e confira as miniaturas cúbicas em cada categoria.
4. Confira a hotbar e troque entre vários materiais.
5. Selecione os blocos e confirme que o bloco colocado no terreno continua com o material correto.
