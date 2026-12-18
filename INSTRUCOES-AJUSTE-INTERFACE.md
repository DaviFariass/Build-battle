# Atualização de interface — HUD compacto, inventário e votação no mundo

Esta atualização foi preparada sobre o ZIP atual enviado pelo responsável pelo projeto. Ela não altera o servidor, as regras de construção, a arena da Fase A, o catálogo de blocos, a pontuação B1 nem o histórico B2.

## O que muda

### HUD mais limpo
- Remove da tela as etiquetas permanentes de terreno, bloco selecionado e modo de movimento.
- Remove a faixa extensa com instruções de teclado e mouse.
- Remove o texto de feedback permanente do centro inferior.
- Mantém somente o contador compacto de blocos e o cronômetro.
- Mantém a identificação do tema da rodada.

### Hotbar e inventário
- Hotbar visual com nove espaços, inspirada na barra rápida do Minecraft.
- Seleção pelas teclas `1` a `9` e pela roda do mouse.
- Blocos representados por amostras quadradas com aparência voxel.
- Inventário central com moldura de slots, grade de blocos e seis categorias.
- `E` abre o inventário; `Esc` fecha o painel.
- O inventário só abre durante a fase de construção.
- O botão de inventário e o botão de desfazer ficam compactos, sem textos explicativos longos.

### Apresentação e votação
- O painel de avaliação do mundo foi movido para dentro do quadro 3D, como sobreposição.
- Os sete níveis de voto aparecem sobre o terreno apresentado.
- Quando a construção é do próprio jogador, é exibido um aviso claro de que o voto está bloqueado, em vez de deixar uma área vazia.
- Após o fim das avaliações, aparece um cartão no mundo com botão para voltar ao lobby e abrir o pódio.
- Durante apresentação e resultados, hotbar, ferramentas e crosshair são ocultados para não poluir a tela.
- O clique no cenário não recaptura o mouse durante avaliação/resultados.

## Arquivos substituídos

- `public/index.html`
- `public/styles.css`
- `public/world.js`
- `public/app.js`
- `README.md`

Não há dependências novas. Não é necessário executar `npm install`.

## Instalação no Windows

1. Pare o servidor com `Ctrl + C`.
2. Salve o ZIP da atualização na pasta `Downloads`.
3. Execute o PowerShell:

```powershell
$projeto = "C:\Users\davi.faria\Documents\Build-battle"
$zip = Get-ChildItem "$env:USERPROFILE\Downloads\Build-battle-interface-ajuste*.zip" |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 1

if (-not $zip) { throw "ZIP de atualização não encontrado em Downloads." }

$backup = "$env:USERPROFILE\Documents\Build-battle-backup-interface-$(Get-Date -Format 'yyyyMMdd-HHmmss')"
$arquivos = @(
    "public/app.js",
    "public/index.html",
    "public/styles.css",
    "public/world.js",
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

Expand-Archive -LiteralPath $zip.FullName -DestinationPath $projeto -Force
Write-Host "Atualização aplicada. Backup: $backup"
```

4. Execute:

```powershell
cd C:\Users\davi.faria\Documents\Build-battle
npm test
npm run dev
```

5. Atualize o navegador com `Ctrl + Shift + R`.

## Checklist manual

- [ ] Na construção, a tela mostra apenas tema, contador, cronômetro, botões compactos e hotbar.
- [ ] Hotbar mostra nove espaços.
- [ ] Teclas `1` a `9` selecionam cada espaço.
- [ ] `E` abre o inventário central.
- [ ] O inventário mostra categorias e blocos em uma grade.
- [ ] Ao selecionar um bloco, ele ocupa o slot ativo da hotbar.
- [ ] `Esc` fecha o inventário.
- [ ] `Ctrl + Z` continua desfazendo a última ação.
- [ ] Quando a construção termina, o painel de avaliação aparece sobre o mundo 3D.
- [ ] Construções de outros jogadores exibem os sete botões de avaliação.
- [ ] Na própria construção, aparece o aviso de voto bloqueado.
- [ ] Depois dos resultados, aparece o botão para voltar ao lobby e ver o pódio.

## Validação realizada nesta preparação

- `node --check` em `public/app.js` e `public/world.js`.
- Suíte existente: 51 testes aprovados, 0 falhas.

A interface visual e o fluxo no navegador ainda precisam ser conferidos manualmente no computador do responsável pelo projeto, principalmente com duas janelas multiplayer.
