# Fase C1 — Otimização de renderização e consulta espacial

## Objetivo

Reduzir o custo dos blocos colocados nos oito terrenos de 27 × 27, mantendo o limite de 2.000 blocos por jogador, a altura 32, a sincronização Socket.IO, colisões, seleção por raycast, remoção e desfazer.

## O que mudou

- Cada bloco colocado é armazenado como um registro lógico (célula, proprietário, tipo e índice de instância), não como um `THREE.Mesh` individual.
- Blocos são agrupados em `THREE.InstancedMesh` por terreno, chunk 9 × 9 × 16 e tipo de bloco.
- A capacidade de cada lote começa pequena e cresce geometricamente quando necessário; os lotes antigos são descartados com `InstancedMesh.dispose()`.
- Ao remover uma instância, a última instância do lote é movida para o espaço liberado, evitando reconstruir o lote inteiro.
- Chunks usam `frustumCulled` e limites espaciais estáveis para descarte automático fora do campo de visão.
- Raycasting resolve o bloco atingido pelo `instanceId`.
- Colisões e aterrissagens consultam somente células próximas ao jogador, em vez de percorrer todos os blocos da sala.
- Contagem de blocos por proprietário é incremental.
- O carregamento inicial preenche lotes com crescimento geométrico, sem reconstruir meshes a cada bloco.

## Arquivos da atualização

- `public/world.js`
- `public/block-chunk-utils.js` (novo)
- `tests/block-chunk-utils.test.js` (novo)
- `README.md`

Nenhum pacote npm novo é necessário. `package.json` e `package-lock.json` não mudam.

## Instalação no Windows

1. Pare o servidor com `Ctrl + C`.
2. Baixe `Build-battle-fase-C1.zip` para Downloads.
3. Execute no PowerShell:

```powershell
$projeto = "C:\Users\davi.faria\Documents\Build-battle"
$zip = "$env:USERPROFILE\Downloads\Build-battle-fase-C1.zip"

if (-not (Test-Path $zip)) {
    throw "ZIP da Fase C1 não encontrado em Downloads."
}

$backup = "$env:USERPROFILE\Documents\Build-battle-backup-C1-$(Get-Date -Format 'yyyyMMdd-HHmmss')"
$arquivos = @(
    "public/world.js",
    "public/block-chunk-utils.js",
    "tests/block-chunk-utils.test.js",
    "README.md"
)

foreach ($arquivo in $arquivos) {
    $origem = Join-Path $projeto $arquivo
    if (Test-Path $origem) {
        $destino = Join-Path $backup $arquivo
        New-Item -ItemType Directory -Force -Path (Split-Path $destino) | Out-Null
        Copy-Item $origem $destino -Force
    }
}

Expand-Archive -LiteralPath $zip -DestinationPath $projeto -Force
Write-Host "Fase C1 aplicada. Backup: $backup"
```

## Teste

```powershell
cd C:\Users\davi.faria\Documents\Build-battle
npm test
npm run dev
```

Esperado nesta versão: 63 testes aprovados. Não é necessário `npm install`.

## Validação manual obrigatória

- Entrar com duas sessões e confirmar que construções continuam sincronizadas.
- Colocar vários blocos de tipos diferentes, inclusive vidro e água.
- Remover blocos próprios e confirmar que raycasting seleciona o bloco correto.
- Usar `Ctrl + Z` e confirmar que a instância é restaurada/removida corretamente.
- Caminhar contra blocos, pular e pousar sobre blocos sem atravessá-los.
- Confirmar que a contagem de blocos continua correta para cada proprietário.
- Abrir apresentação e verificar que blocos anônimos continuam visíveis.
- Observar a fluidez com uma construção densa; comparar com a versão anterior se possível.

## Escopo que não faz parte desta fase

Avatares, sincronização de movimento, reconexão e snapshots pertencem à Fase C2. O protocolo do servidor e as fases de partida não são alterados aqui.
