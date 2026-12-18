# Janela expansível do mundo 3D

## Comportamento

- Ao clicar em **Construir no mundo 3D**, o jogo ocupa toda a área visível do navegador e solicita tela cheia nativa quando o navegador permite.
- O botão **Janela** transforma o mundo em uma janela flutuante.
- No modo janela, arraste a barra superior para posicionar o jogo.
- Use a alça nativa no canto inferior direito para redimensionar a janela.
- O botão **—** minimiza o mundo para uma barra no canto inferior direito. **Restaurar** reabre a janela no tamanho anterior.
- O botão **Lobby** encerra a sessão 3D e retorna ao lobby.
- A posição e o tamanho da janela são lembrados neste navegador.
- O renderer Three.js acompanha as mudanças de tamanho com `ResizeObserver`.
- Enquanto minimizado, o jogo continua conectado e mantém a partida, mas suspende a chamada de renderização para economizar GPU.

## Instalação

1. Pare o servidor com `Ctrl + C`.
2. Baixe `Build-battle-janela-mundo-3d.zip` para a pasta Downloads.
3. Execute o bloco abaixo no PowerShell:

```powershell
$projeto = "C:\Users\davi.faria\Documents\Build-battle"
$zip = "$env:USERPROFILE\Downloads\Build-battle-janela-mundo-3d.zip"

if (-not (Test-Path $zip)) {
    throw "ZIP da janela do mundo 3D não encontrado."
}

$backup = "$env:USERPROFILE\Documents\Build-battle-backup-janela-3d-$(Get-Date -Format 'yyyyMMdd-HHmmss')"
$arquivos = @(
    "public/index.html",
    "public/styles.css",
    "public/world.js",
    "public/world-window-controls.js",
    "tests/world-window-controls.test.js",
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
Write-Host "Atualização aplicada. Backup: $backup"
```

4. Valide e inicie:

```powershell
cd C:\Users\davi.faria\Documents\Build-battle
npm test
npm run dev
```

Não há dependências novas; não execute `npm install`.

## Teste manual

1. Crie/entre em uma sala e clique em **Construir no mundo 3D**. A tela do jogo deve preencher a área visível e solicitar tela cheia do navegador.
2. Clique em **Janela**. O mundo deve virar uma janela flutuante.
3. Arraste a barra superior para mover a janela.
4. Arraste o canto inferior direito para redimensionar. A câmera deve ajustar a proporção sem deformar a cena.
5. Clique em **—** para minimizar. O mundo deve ficar em uma barra no canto inferior direito, sem encerrar a partida.
6. Clique em **Restaurar** e confirme que o tamanho e a posição anteriores foram recuperados.
7. Volte ao lobby pelo botão **Lobby**.

## Observações

- O modo maximizado preenche toda a área visível do navegador e solicita a tela cheia nativa. Se o navegador bloquear a API de tela cheia, o layout CSS continua ocupando o viewport.
- Em telas estreitas, a janela flutuante usa quase toda a largura e altura disponíveis; o redimensionamento manual é desativado para manter os controles acessíveis.
- A minimização não desconecta o jogador nem destrói o mundo.
