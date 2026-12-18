# Aplicação da atualização — Fases B1 + B2

Esta atualização integra B1 e B2 sobre a versão que já contém a Fase A (arena 4 × 2, terrenos 27 × 27, hub, altura 32 e limite de 2.000 blocos por jogador).

## Incluído

### B1 — Votação e resultados
- Sete categorias de avaliação: Super Poop (1), Poop (2), Meh (4), OK (7), Good (10), Epic (14) e Legendary (18).
- Avaliação anônima por construção, sem permitir voto próprio ou duplicado.
- Indicador “Construção X de Y”, número de votos, cronômetro e barra de progresso.
- Avanço imediato quando todos os votos válidos são registrados; avanço automático ao terminar o prazo.
- Terrenos vazios são pulados na apresentação; seus donos ainda avaliam os demais.
- Transição suave da câmera entre terrenos.
- Pódio, classificação completa e revelação dos autores nos resultados.

### B2 — Ferramentas de construção
- Inventário com 39 blocos em Naturais, Madeira, Pedra, Construção, Decoração e Cores.
- O bloco escolhido é atribuído ao espaço selecionado da hotbar.
- Prévia translúcida e contorno para a célula de colocação.
- Contador de blocos usados em relação ao limite de 2.000.
- Undo de até 30 ações de colocação/remoção por jogador, validado pelo servidor.

## Arquivos da atualização

- `server.js`
- `src/server/room-manager.js`
- `public/app.js`
- `public/index.html`
- `public/styles.css`
- `public/world.js`
- `tests/room-manager.test.js`
- `README.md`

Não há alteração no `package.json` nem dependências novas. Não é necessário executar `npm install` novamente.

## Aplicar no Windows

1. Pare o servidor com `Ctrl + C`.
2. Baixe `Build-battle-fases-B1-B2.zip` para a pasta Downloads.
3. Abra o PowerShell e execute:

```powershell
$projeto = "C:\Users\davi.faria\Documents\Build-battle"
$zip = "$env:USERPROFILE\Downloads\Build-battle-fases-B1-B2.zip"

if (-not (Test-Path -LiteralPath $zip)) {
    throw "ZIP não encontrado em Downloads: $zip"
}

$backup = "$env:USERPROFILE\Documents\Build-battle-backup-B1-B2-$(Get-Date -Format 'yyyyMMdd-HHmmss')"
$arquivos = @(
    "server.js",
    "src/server/room-manager.js",
    "public/app.js",
    "public/index.html",
    "public/styles.css",
    "public/world.js",
    "tests/room-manager.test.js",
    "README.md"
)

foreach ($arquivo in $arquivos) {
    $origem = Join-Path $projeto $arquivo
    if (Test-Path -LiteralPath $origem) {
        $destino = Join-Path $backup $arquivo
        New-Item -ItemType Directory -Force -Path (Split-Path $destino) | Out-Null
        Copy-Item -LiteralPath $origem -Destination $destino -Force
    }
}

Expand-Archive -LiteralPath $zip -DestinationPath $projeto -Force
Write-Host "Atualização B1+B2 aplicada. Backup: $backup"
```

4. Execute os testes e inicie o jogo:

```powershell
cd C:\Users\davi.faria\Documents\Build-battle
npm test
npm run dev
```

Resultado esperado dos testes: 51 aprovados e 0 falhas.

5. Abra `http://127.0.0.1:3000` e teste com duas janelas do navegador.

## Roteiro de validação manual

### B1
- Complete uma rodada com ao menos dois jogadores e construa pelo menos um bloco em cada terreno.
- Confirme os sete botões e seus respectivos pesos.
- Confirme que o dono da construção não vê seu nome durante a apresentação.
- Confirme o número da construção, cronômetro, barra de progresso e transição da câmera.
- Confirme que não é possível votar na própria construção nem votar duas vezes.
- Confirme que a apresentação avança após todos votarem e também após o limite de tempo.
- Confira a revelação dos autores, pontuação, ranking e pódio.

### B2
- Abra o inventário com `E` e percorra as seis categorias.
- Escolha um bloco e confirme que ele ocupa o espaço selecionado da hotbar.
- Confirme que o preview translúcido acompanha a célula válida de colocação.
- Coloque e remova alguns blocos; confira o contador.
- Use `Ctrl + Z` e o botão Desfazer para testar tanto a restauração de um bloco removido quanto a remoção do último bloco colocado.
- Confirme que Undo fica indisponível fora da fase de construção.

A suíte automatizada verifica as regras no servidor e as integrações estáticas. A experiência visual e o fluxo completo devem ser validados no navegador local.
