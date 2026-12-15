# Voxel Build Battle — Etapa 3: construção com blocos

Esta atualização acrescenta ferramentas de construção ao mundo 3D existente, sem alterar as dependências ou os testes do servidor.

## O que foi implementado

- Hotbar com oito materiais: grama, terra, pedra, madeira, tábuas, tijolos, areia e vidro.
- Seleção dos materiais pelos números `1` a `8`.
- Seleção pela própria hotbar quando o cursor estiver liberado (`ESC`).
- Seleção do próximo/anterior material pela roda do mouse durante o modo de jogo.
- Clique esquerdo para colocar um bloco.
- Clique direito para remover um bloco colocado pelo jogador.
- Prévia em wireframe do local onde o bloco será colocado.
- Contador de blocos, limite de 500 blocos e altura máxima de 12 blocos.
- Construção limitada ao terreno de 32 x 32 blocos.
- A remoção atua somente nos blocos que foram colocados; não remove árvores, chão ou decoração do cenário.
- A movimentação corrigida da câmera foi preservada: W/S seguem a direção horizontal da câmera e A/D deslocam lateralmente.

## Aplicar a atualização

1. Pare o servidor no PowerShell com `Ctrl + C`.
2. Extraia `Build-battle-etapa3.zip` diretamente em:

   `C:\Users\davi.faria\Documents\Build-battle`

3. Permita substituir os três arquivos dentro de `public`:
   - `public/index.html`
   - `public/styles.css`
   - `public/world.js`

Nenhum outro arquivo é incluído neste pacote. `package.json`, `package-lock.json`, `node_modules`, `server.js`, `README.md`, `LICENSE`, `.git` e os testes existentes não são substituídos.

## Executar

Se abriu um novo PowerShell e o Node portátil não estiver no PATH, configure a sessão:

```powershell
$nodeDir = "$env:LOCALAPPDATA\Programs\nodejs-portable\node-v26.15.0-win-x64"
$env:Path = "$nodeDir;$env:Path"
$env:NODE_USE_SYSTEM_CA = "1"
```

Na pasta do projeto:

```powershell
npm test
npm run dev
```

Abra `http://127.0.0.1:3000`, entre em uma sala e clique em **Construir no mundo 3D**.

## Controles

| Ação | Controle |
|---|---|
| Andar | W, A, S, D |
| Olhar | Mouse |
| Correr | Shift |
| Colocar bloco | Clique esquerdo |
| Remover bloco colocado | Clique direito |
| Escolher material | Teclas 1 a 8 |
| Percorrer materiais | Roda do mouse |
| Liberar o cursor | ESC |

Para selecionar um botão da hotbar com o cursor, pressione `ESC`, clique no material e clique novamente no cenário para retomar o controle da câmera.

## Escopo desta etapa

A construção é local à sessão do navegador. A sincronização dos blocos entre diferentes jogadores, os terrenos individuais e o fluxo completo do Build Battle ainda não fazem parte desta etapa; serão implementados depois.
