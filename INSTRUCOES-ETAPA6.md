# Voxel Build Battle — Etapa 6
## Cronômetro sincronizado e fases automáticas da partida

Esta é uma atualização incremental sobre a Etapa 5 corrigida (votação automática no lobby). Não substitua a pasta inteira do projeto.

## O que muda

O ciclo da rodada passa a ser controlado pelo servidor:

1. `theme-voting`: os jogadores votam em um dos três temas no lobby.
2. `theme-selected`: o tema vencedor é mostrado por 3 segundos.
3. `build-countdown`: contagem regressiva de 5 segundos para todos.
4. `building`: fase de construção com duração de 5 minutos.
5. `build-ended`: o tempo termina e o servidor bloqueia novas colocações e remoções.

O cronômetro usa prazos definidos pelo servidor. As telas do lobby e do mundo 3D exibem a contagem regressiva localmente a partir desses prazos, sem depender de um contador independente em cada jogador.

É possível abrir o mundo 3D antes do início da construção para se preparar, mas não é possível colocar ou remover blocos até a fase `building`. Quando o tempo acaba, a interface bloqueia as ações e o servidor também rejeita solicitações tardias.

Jogadores novos não podem entrar depois que a votação termina e durante uma rodada em andamento. Depois de `build-ended`, a sala aceita novos participantes novamente.

## Arquivos incluídos

- `server.js`
- `src/server/room-manager.js`
- `public/app.js`
- `public/index.html`
- `public/styles.css`
- `public/world.js`
- `tests/room-manager.test.js`

Não há alterações em `package.json` nem novas dependências. Não é necessário executar `npm install` novamente.

## Aplicar no Windows

1. Pare o servidor atual com `Ctrl + C`.
2. Baixe `Build-battle-etapa6.zip` e salve em `Downloads`.
3. No PowerShell, execute o bloco abaixo a partir de qualquer pasta:

```powershell
$projeto = "C:\Users\davi.faria\Documents\Build-battle"

$zip = Get-ChildItem "$env:USERPROFILE\Downloads\Build-battle-etapa6*.zip" |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 1

if (-not $zip) {
    throw "ZIP da Etapa 6 não encontrado na pasta Downloads."
}

$backup = "$env:USERPROFILE\Documents\Build-battle-backup-etapa6-$(Get-Date -Format 'yyyyMMdd-HHmmss')"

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
Write-Host "Etapa 6 aplicada."
```

## Testar e iniciar

```powershell
cd C:\Users\davi.faria\Documents\Build-battle
npm test
npm run dev
```

Resultado esperado dos testes: **30 aprovados, 0 falhas**.

Abra `http://127.0.0.1:3000`.

## Teste multiplayer recomendado

1. Abra duas sessões do navegador (por exemplo, normal e anônima).
2. Crie uma sala na primeira e entre com o código na segunda.
3. Vote em um tema em cada sessão.
4. Confira se as duas telas exibem o mesmo tema vencedor.
5. Após aproximadamente 3 segundos, confira a contagem regressiva de 5 segundos.
6. Quando ela chegar a zero, confirme que as duas sessões exibem `CONSTRUINDO` e o tempo `05:00`.
7. Entre no mundo 3D e confirme que é possível colocar e remover blocos durante a fase de construção.
8. Quando o cronômetro chegar a zero, confira se a interface mostra `ENCERRADO` e se colocar/remover blocos deixa de funcionar.

A validação automatizada cobre o ciclo e as regras do servidor. A renderização e a experiência nas duas janelas ainda precisam ser confirmadas no seu navegador local.

## Observações

- O servidor local controla os prazos e as transições de fase.
- O cronômetro da rodada tem duração padrão de 5 minutos.
- O resultado do tema fica visível por 3 segundos e a contagem regressiva dura 5 segundos.
- As construções permanecem em memória; não há salvamento permanente.
- A etapa de apresentação e votação das construções será implementada na Etapa 7.
- Não faça commit ou push automático; valide localmente antes.
