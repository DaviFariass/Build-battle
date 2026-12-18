> **Nota de atualização:** este documento registra a primeira versão da Etapa 4, que usava terrenos de 8 × 8, limite de 500 blocos e altura 12. Esses parâmetros foram substituídos pela **Fase A**. Consulte `INSTRUCOES-FASE-A.md` para os limites e o layout atuais (27 × 27, 2.000 blocos e altura 32).

# Etapa 4 — Terrenos individuais e construções sincronizadas

Esta é uma atualização incremental para o projeto Voxel Build Battle.

## O que muda

- Cada jogador recebe um terreno exclusivo entre oito terrenos de 8 × 8 blocos.
- O lobby identifica qual terreno foi atribuído a cada jogador.
- Ao abrir o mundo, o jogador começa próximo ao próprio terreno.
- A cena identifica visualmente seu terreno, os terrenos ocupados e os terrenos livres.
- O servidor valida a colocação de blocos, o tipo de material, a altura, a ocupação e o limite individual.
- As construções e remoções são transmitidas em tempo real aos jogadores da mesma sala.
- Um jogador só pode remover blocos que pertencem ao seu próprio terreno.
- Ao sair ou desconectar, as construções daquele jogador são removidas e o terreno fica disponível novamente.

## Arquivos incluídos

- `server.js`
- `src/server/room-manager.js`
- `public/app.js`
- `public/index.html`
- `public/world.js`
- `tests/room-manager.test.js`

Nenhuma dependência nova foi adicionada ao `package.json`.

## Como aplicar no Windows

1. Pare o servidor atual com `Ctrl + C`.
2. Faça uma cópia de segurança dos arquivos que serão substituídos. Exemplo no PowerShell:

```powershell
$projeto = "C:\Users\davi.faria\Documents\Build-battle"
$backup = "$env:USERPROFILE\Documents\Build-battle-backup-etapa4-$(Get-Date -Format 'yyyyMMdd-HHmmss')"

New-Item -ItemType Directory -Force -Path $backup | Out-Null
New-Item -ItemType Directory -Force -Path "$backup\src\server" | Out-Null
New-Item -ItemType Directory -Force -Path "$backup\public" | Out-Null
New-Item -ItemType Directory -Force -Path "$backup\tests" | Out-Null

Copy-Item "$projeto\server.js" "$backup\server.js"
Copy-Item "$projeto\src\server\room-manager.js" "$backup\src\server\room-manager.js"
Copy-Item "$projeto\public\app.js" "$backup\public\app.js"
Copy-Item "$projeto\public\index.html" "$backup\public\index.html"
Copy-Item "$projeto\public\world.js" "$backup\public\world.js"
Copy-Item "$projeto\tests\room-manager.test.js" "$backup\tests\room-manager.test.js"
```

3. Extraia `Build-battle-etapa4.zip` diretamente sobre a pasta `Build-battle`, permitindo substituir os arquivos listados.
4. Não é necessário executar `npm install`, pois esta etapa não adiciona dependências.
5. Se abrir um novo PowerShell e o comando `node` não for reconhecido, restaure o caminho do Node.js portátil e a confiança dos certificados nesta sessão:

```powershell
$nodeDir = "$env:LOCALAPPDATA\Programs\nodejs-portable\node-v26.15.0-win-x64"
$env:Path = "$nodeDir;$env:Path"
$env:NODE_USE_SYSTEM_CA = "1"
```

6. Rode os testes e inicie o servidor:

```powershell
npm test
npm run dev
```

7. Abra `http://127.0.0.1:3000`.

## Como testar a sincronização

1. Abra duas sessões do navegador (por exemplo, janela normal e anônima).
2. Na primeira, crie uma sala; na segunda, entre usando o código.
3. Abra o mundo 3D nas duas sessões. Os jogadores devem receber terrenos diferentes.
4. Na primeira sessão, construa alguns blocos no terreno identificado como seu.
5. Confira se os mesmos blocos aparecem no terreno correspondente da segunda sessão.
6. Construa no terreno do segundo jogador pela segunda sessão e verifique se aparece na primeira.
7. Tente remover um bloco que pertence ao outro jogador. A ação deve ser recusada.
8. Feche uma das sessões ou saia da sala. O terreno ficará livre e os blocos daquele jogador serão removidos para os participantes restantes.

## Limites atuais

- Até oito jogadores por sala.
- Terreno individual de 8 × 8 blocos.
- Até 500 blocos por jogador.
- Altura máxima de 12 blocos.
- O servidor sincroniza construções, mas ainda não sincroniza a posição dos avatares.
- Os dados permanecem em memória e não são salvos após a sala ficar vazia ou o servidor ser encerrado.

A etapa seguinte é implementar a votação entre três temas.
