# Voxel Build Battle — Etapa 2: mundo 3D

Esta atualização acrescenta uma primeira cena voxel 3D explorável, renderizada pelo Three.js instalado localmente via npm. O servidor Express serve o módulo Three.js a partir de `node_modules`, sem CDN ou chamadas a serviços externos durante o jogo.

## Aplicar a atualização

Extraia o ZIP da Etapa 2 sobre a pasta atual `Build-battle`, mantendo a estrutura de diretórios e permitindo substituir somente os arquivos incluídos no pacote. Os arquivos `README.md`, `LICENSE`, `package.json`, `package-lock.json`, `src/`, `tests/` e `.git/` não fazem parte deste pacote de atualização.

## Executar

Se o servidor estiver rodando, pressione `Ctrl + C` no terminal e inicie novamente:

```powershell
npm run dev
```

Abra `http://127.0.0.1:3000`, entre ou crie uma sala e clique em **Explorar mundo 3D**.

## Controles

- Clique no cenário para capturar o mouse.
- `W`, `A`, `S`, `D` ou setas: caminhar.
- Mouse: olhar ao redor.
- `Shift`: caminhar mais rápido.
- `Esc`: liberar o mouse.
- Botão **Voltar ao lobby**: sair da exploração.

## Escopo desta etapa

Implementado: cena 3D local com céu, iluminação, sombras, terreno em blocos, caminho, árvores e decoração voxel; câmera em primeira pessoa; movimentação por teclado; olhar com mouse; liberação de cursor; encerramento e limpeza da cena ao voltar ao lobby.

Ainda não implementado: colocar/remover blocos, hotbar, colisão com objetos, terrenos individuais, multiplayer dentro do mundo, votação e ciclo de partidas. Esses itens pertencem às próximas etapas.
