# Correção da votação e do pódio

## O que foi corrigido

O painel de avaliação da construção estava dentro do quadro 3D, mas sem posicionamento e prioridade visual. Como o canvas ocupa o quadro inteiro, o painel podia ficar atrás dele ou fora da área útil.

Esta atualização:
- posiciona o painel de avaliação como overlay sobre o mundo 3D;
- garante `z-index` e `pointer-events` para os sete botões de voto;
- esconde a dica central "Clique para jogar", hotbar, ferramentas e mira durante a avaliação para não encobrir a construção;
- libera o cursor ao começar a avaliação;
- orienta o jogador: clique no cenário para inspecionar e pressione ESC para liberar o cursor e votar;
- exibe um overlay ao concluir a votação, com botão para voltar ao lobby e abrir o pódio;
- mostra "Rodada sem avaliações" quando nenhum voto foi recebido, em vez de apresentar um pódio com todos zerados.

A regra do servidor para as notas continua sendo a escala de sete níveis:
Super Poop (1), Poop (2), Meh (4), OK (7), Good (10), Epic (14), Legendary (18).

## Arquivos incluídos

- `public/app.js`
- `public/index.html`
- `public/styles.css`
- `public/world.js`
- `tests/review-voting-visibility.test.js`
- `README.md`

Nenhuma dependência nova foi adicionada.

## Instalação

1. Pare o servidor com `Ctrl + C`.
2. Baixe `Build-battle-correcao-votacao.zip` para a pasta Downloads.
3. Execute o bloco PowerShell abaixo.

```powershell
$projeto = "C:\Users\davi.faria\Documents\Build-battle"
$zip = "$env:USERPROFILE\Downloads\Build-battle-correcao-votacao.zip"

if (-not (Test-Path $zip)) {
    throw "ZIP da correção não encontrado em Downloads."
}

$backup = "$env:USERPROFILE\Documents\Build-battle-backup-votacao-$(Get-Date -Format 'yyyyMMdd-HHmmss')"

$arquivos = @(
    "public/app.js",
    "public/index.html",
    "public/styles.css",
    "public/world.js",
    "tests/review-voting-visibility.test.js",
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

Write-Host "Correção de votação aplicada."
Write-Host "Backup criado em: $backup"
```

4. Rode os testes e inicie o servidor:

```powershell
cd C:\Users\davi.faria\Documents\Build-battle
npm test
npm run dev
```

Resultado esperado: **142 testes aprovados**. Não é necessário executar `npm install`.

## Como validar manualmente

Use duas janelas do navegador, com dois jogadores que construíram:
1. Aguarde o fim do cronômetro.
2. Quando a primeira construção entrar em avaliação, confira se o painel com os sete votos aparece sobre o mundo 3D.
3. No terreno que não é seu, pressione ESC se necessário para liberar o cursor e clique em uma nota.
4. Confirme a mensagem de voto registrado e a transição para a próxima construção.
5. Na sua própria construção, confirme que o voto fica bloqueado.
6. Quando terminar, confira o overlay de resultado e use "Ver pódio".
7. Se ninguém votar, o lobby deve informar que não houve avaliações.

Não fazer commit ou push sem autorização.
