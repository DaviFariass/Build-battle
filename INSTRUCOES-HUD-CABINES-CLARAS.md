# Atualização visual — cabines claras e HUD lateral

Esta atualização parte da versão com apresentação privada, cabines fechadas e visitação da obra vencedora.

## Mudanças

- Céu diurno azul-claro com neblina azulada e iluminação global mais clara.
- Cabines privadas revestidas em madeira pixelada clara, com vigas, molduras, frisos, base de pedra, lanternas emissivas e claraboia azulada.
- Fonte de luz dinâmica somente na cabine ativa para evitar multiplicar luzes na arena.
- Repetições de vigas, frisos, molduras e lanternas agrupadas em `InstancedMesh` para reduzir draw calls.
- Painel lateral quadrado com tema, fase, jogadores, terreno, blocos e botões de inventário, desfazer, piso, ambiente e chat.
- Cronômetro compacto centralizado no topo com barra de progresso que avança do início ao fim da construção ou da visitação.
- Painéis de inventário e personalização abrem ao lado do placar, sem deslocar o conjunto de ferramentas.

## Instalação

Extraia o conteúdo do ZIP sobre a pasta do projeto, substituindo os arquivos indicados. O pacote é incremental e não contém `.git` ou `node_modules`.

```powershell
cd C:\Users\davi.faria\Documents\Build-battle
Expand-Archive `
  -LiteralPath "$env:USERPROFILE\Downloads\Build-battle-hud-cabines-claras.zip" `
  -DestinationPath "C:\Users\davi.faria\Documents\Build-battle" `
  -Force
npm test
npm run dev
```

A validação automatizada desta atualização foi executada com Node.js e `node --test`: 191 testes aprovados, 0 falhas. A aparência final e o desempenho 3D ainda devem ser conferidos no navegador do computador anfitrião.
