# Atualização Build Battle — Etapas 7 e 8

Esta atualização adiciona apresentação individual anônima das construções, avaliação por notas de 1 a 5, cálculo da classificação e pódio. Baseada nos arquivos da Etapa 6.

## Conteúdo do ZIP

- `server.js`
- `src/server/room-manager.js`
- `public/app.js`
- `public/index.html`
- `public/styles.css`
- `public/world.js`
- `tests/room-manager.test.js`

O ZIP é incremental. Não contém `package.json`, `package-lock.json`, `README.md` ou `LICENSE`; não é necessário reinstalar dependências.

## Regras

1. Ao terminar os cinco minutos de construção, o servidor aguarda 3 segundos e inicia a avaliação.
2. Cada terreno é exibido individualmente; a câmera do mundo foca o terreno em avaliação.
3. Durante a avaliação, os nomes dos construtores ficam ocultos na interface e nas placas dos terrenos.
4. Cada participante pode dar uma nota de 1 a 5 em cada construção dos outros participantes. O autor não pode votar na própria criação.
5. Votos duplicados e notas inválidas são recusados pelo servidor.
6. Cada construção aguarda os votos elegíveis ou avança após 30 segundos; votos ausentes não entram no cálculo.
7. Ao terminar todas as apresentações, o servidor calcula a média das notas, revela os nomes e monta o pódio com até três posições. Empates exatos são resolvidos por sorteio.
8. O anfitrião pode iniciar uma nova rodada. Ao iniciar, as construções anteriores são removidas.

## Aplicar no Windows

1. Pare o servidor no PowerShell com `Ctrl + C`.
2. Faça download de `Build-battle-etapas7-8.zip` para a pasta Downloads.
3. Execute no PowerShell:

```powershell
$projeto = "C:\Users\davi.faria\Documents\Build-battle"
$zip = Get-ChildItem "$env:USERPROFILE\Downloads\Build-battle-etapas7-8*.zip" |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 1

if (-not $zip) { throw "ZIP das Etapas 7 e 8 não encontrado em Downloads." }

$backup = "$env:USERPROFILE\Documents\Build-battle-backup-etapas7-8-$(Get-Date -Format 'yyyyMMdd-HHmmss')"
$arquivos = @(
    "server.js",
    "src/server/room-manager.js",
    "public/app.js",
    "public/index.html",
    "public/styles.css",
    "public/world.js",
    "tests/room-manager.test.js"
)

foreach ($arquivo in $arquivos) {
    $origem = Join-Path $projeto $arquivo
    if (Test-Path $origem) {
        $destino = Join-Path $backup $arquivo
        New-Item -ItemType Directory -Force -Path (Split-Path $destino) | Out-Null
        Copy-Item $origem $destino
    }
}

Write-Host "Backup criado em: $backup"
Expand-Archive -LiteralPath $zip.FullName -DestinationPath $projeto -Force
Write-Host "Atualização das Etapas 7 e 8 aplicada."
```

4. Execute os testes e inicie o servidor:

```powershell
cd C:\Users\davi.faria\Documents\Build-battle
npm test
npm run dev
```

Resultado esperado: 38 testes aprovados. Acesse `http://127.0.0.1:3000`.

## Teste manual recomendado

Use duas ou mais sessões do navegador. Complete uma rodada, aguarde a apresentação, confira se cada sessão foca o mesmo terreno, avalie as construções dos outros jogadores e confirme que o pódio apresenta nomes e médias iguais em todas as sessões. Depois, o anfitrião pode iniciar uma nova rodada.

Não faça commit ou push sem revisar as alterações no repositório local.
