# Voxel Build Battle — Fase F: polimento final

Esta atualização adiciona configurações locais, efeitos sonoros, transições de interface e perfis gráficos. Ela foi preparada sobre a versão atual enviada pelo usuário e mantém o escopo de execução local no navegador.

## O que foi incluído

### Menu de configurações
- Botão de engrenagem no topo da interface.
- Efeitos sonoros: ativar/desativar.
- Volume geral ajustável de 0 a 100%.
- Partículas climáticas: ativar/desativar.
- Qualidade gráfica: baixa, média ou alta.
- Movimento reduzido para diminuir transições decorativas.
- Restaurar configurações padrão.
- Preferências salvas no `localStorage` deste navegador; não são sincronizadas entre jogadores.

### Áudio
- Sons sintetizados pela Web Audio API, sem arquivos de áudio externos.
- Feedback para interface, colocação/remoção de blocos, Undo, votos, contagem regressiva, início da construção, apresentação e resultado.
- Alguns navegadores só liberam áudio depois de uma interação do usuário. Abrir o menu ou realizar uma ação do jogo ativa o contexto de áudio.

### Visual e acessibilidade
- Transições discretas entre telas e fases.
- A opção de movimento reduzido e a preferência `prefers-reduced-motion` do sistema diminuem/removem essas animações.
- Perfil Baixo reduz o pixel ratio e desativa sombras; Médio e Alto oferecem níveis progressivos de resolução e sombras.
- As preferências gráficas são aplicadas ao renderer local e não mudam a configuração de outros jogadores.
- Menu responsivo, estados de foco visíveis, fechamento com Escape e clique fora do painel.

## Arquivos incluídos

- `public/settings-core.js` — normalização de preferências e perfis gráficos.
- `public/settings.js` — menu, persistência local e áudio sintetizado.
- `public/index.html` — botão e painel de configurações.
- `public/styles.css` — aparência, responsividade e transições.
- `public/app.js` — sons e feedback nas mudanças de fase e ações da interface.
- `public/world.js` — aplicação dos perfis gráficos, partículas e sons de construção/Undo.
- `tests/game-settings.test.js` — testes das preferências e perfis.
- `tests/game-polish-integration.test.js` — testes de integração da interface e efeitos.
- `README.md` — documentação atualizada.

Nenhuma dependência nova foi adicionada; não é necessário executar `npm install`.

## Aplicar no Windows

1. Pare o servidor atual com `Ctrl + C`.
2. Baixe `Build-battle-fase-F.zip` para a pasta Downloads.
3. Execute o bloco abaixo no PowerShell:

```powershell
$projeto = "C:\Users\davi.faria\Documents\Build-battle"
$zip = "$env:USERPROFILE\Downloads\Build-battle-fase-F.zip"

if (-not (Test-Path $zip)) {
    throw "ZIP da Fase F não encontrado na pasta Downloads."
}

$backup = "$env:USERPROFILE\Documents\Build-battle-backup-F-$(Get-Date -Format 'yyyyMMdd-HHmmss')"
$arquivos = @(
    "public/settings-core.js",
    "public/settings.js",
    "public/index.html",
    "public/styles.css",
    "public/app.js",
    "public/world.js",
    "tests/game-settings.test.js",
    "tests/game-polish-integration.test.js",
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
Write-Host "Fase F aplicada. Backup: $backup"
```

## Executar testes e jogo

```powershell
cd C:\Users\davi.faria\Documents\Build-battle
npm test
npm run dev
```

Acesse `http://127.0.0.1:3000`.

Resultado esperado dos testes: **153 aprovados, 0 falhas**.

Se abrir uma nova janela do PowerShell e estiver usando o Node.js portátil, restaure o PATH antes:

```powershell
$nodeDir = "$env:LOCALAPPDATA\Programs\nodejs-portable\node-v26.15.0-win-x64"
$env:Path = "$nodeDir;$env:Path"
$env:NODE_USE_SYSTEM_CA = "1"
```

## Checklist manual no navegador

- [ ] O botão de engrenagem abre o menu de configurações.
- [ ] Ativar/desativar efeitos sonoros funciona.
- [ ] Alterar o volume modifica o nível dos efeitos.
- [ ] A preferência de partículas afeta chuva e neve no mundo 3D.
- [ ] Baixa, Média e Alta alteram qualidade/resolução/sombras.
- [ ] Movimento reduzido diminui transições da interface.
- [ ] As preferências continuam após atualizar a página no mesmo navegador.
- [ ] Colocar/remover blocos, votar, contagem e resultado produzem os efeitos correspondentes quando o áudio está habilitado.
- [ ] O menu se adapta a uma janela estreita e pode ser fechado com Escape.
- [ ] Lobby, salas, construção, avaliação e pódio continuam funcionando.

## Limites conhecidos

- As preferências do menu são locais ao navegador e não são compartilhadas pela sala.
- Os efeitos sonoros são sintetizados, não são gravações de áudio do Minecraft.
- A validação automatizada e a análise de sintaxe passaram neste pacote, mas a aparência, o áudio e o comportamento final precisam ser conferidos no navegador local.
- Não foram adicionadas ferramentas Pro de seleção de região, Fill, Copy, Paste ou Cut; elas permanecem fora do escopo, conforme decisão do projeto.
