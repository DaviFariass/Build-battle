# Fase A — Arena ampliada do Voxel Build Battle

Esta atualização aplica a Fase A aprovada sobre o código atual enviado no arquivo `Build-battle-atual.zip`.

## O que muda

- Oito terrenos individuais organizados em grade de 4 colunas × 2 fileiras.
- Cada terreno passa de 8 × 8 para **27 × 27 blocos**.
- Hub central de **36 × 36 blocos** entre as duas fileiras.
- Corredores de acesso com três blocos de largura ligando a frente dos terrenos ao hub.
- Altura de construção de **32 blocos** (níveis válidos de `y = 0` a `y = 31`).
- Limite padrão de **2.000 blocos por jogador**.
- Arena ampliada para acomodar os oito plots e o hub.
- Mundo 3D ampliado: chão, caminhos, praça central, luminárias, vegetação, câmera, neblina e limites de movimentação.
- O limite de construção continua sendo validado pelo servidor. Cada jogador só pode construir dentro do próprio plot.
- A movimentação/voo foi ampliada para permitir alcançar construções de até 32 blocos de altura.

## Layout

As coordenadas usam limites máximos exclusivos.

| Terreno | X | Z | Dimensão |
|---|---:|---:|---:|
| P1 | -60 a -33 | -48 a -21 | 27 × 27 |
| P2 | -30 a -3 | -48 a -21 | 27 × 27 |
| P3 | 3 a 30 | -48 a -21 | 27 × 27 |
| P4 | 33 a 60 | -48 a -21 | 27 × 27 |
| P5 | -60 a -33 | 21 a 48 | 27 × 27 |
| P6 | -30 a -3 | 21 a 48 | 27 × 27 |
| P7 | 3 a 30 | 21 a 48 | 27 × 27 |
| P8 | 33 a 60 | 21 a 48 | 27 × 27 |

Hub central:
- X: -18 a 18
- Z: -18 a 18
- Dimensão: 36 × 36 blocos

Arena:
- X: -62 a 62
- Z: -50 a 50

O servidor considera `maxX` e `maxZ` limites exclusivos. Portanto, por exemplo, o P1 aceita coordenadas X de -60 até -34 e Z de -48 até -22.

## Arquivos incluídos na atualização

- `src/server/room-manager.js`
- `public/world.js`
- `public/index.html`
- `tests/room-manager.test.js`
- `README.md`
- `INSTRUCOES-FASE-A.md`
- `INSTRUCOES-ETAPA4.md` (adiciona aviso de que o documento antigo foi superado)

Nenhuma dependência foi adicionada. Não é necessário executar `npm install`.

## Aplicar no Windows

1. Baixe `Build-battle-fase-a.zip` para a pasta Downloads.
2. Pare o servidor atual pressionando `Ctrl + C`.
3. Execute o bloco abaixo no PowerShell:

```powershell
$projeto = "C:\Users\davi.faria\Documents\Build-battle"
$zip = Get-ChildItem "$env:USERPROFILE\Downloads\Build-battle-fase-a*.zip" |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 1

if (-not $zip) {
    throw "ZIP da Fase A não encontrado na pasta Downloads."
}

$backup = "$env:USERPROFILE\Documents\Build-battle-backup-fase-a-$(Get-Date -Format 'yyyyMMdd-HHmmss')"

$arquivos = @(
    "src/server/room-manager.js",
    "public/world.js",
    "public/index.html",
    "tests/room-manager.test.js",
    "README.md",
    "INSTRUCOES-ETAPA4.md"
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
Write-Host "Fase A aplicada."
```

4. Rode os testes e inicie:

```powershell
cd C:\Users\davi.faria\Documents\Build-battle
npm test
npm run dev
```

Não é necessário executar `npm install` novamente.

## Resultado esperado

A suíte automatizada deve apresentar **41 testes aprovados e 0 falhas**.

Abra `http://127.0.0.1:3000`, crie uma sala com pelo menos dois jogadores e entre no mundo 3D.

## Roteiro de validação manual

1. Confirme que os terrenos P1 a P8 formam quatro colunas e duas fileiras.
2. Confirme que existe uma praça/hub central entre as duas fileiras.
3. Confirme que seu personagem aparece no corredor em frente ao próprio terreno.
4. Caminhe até as extremidades do terreno e confira que a área total é maior.
5. Construa até a altura `y = 31`; o servidor deve recusar `y = 32`.
6. Confirme que é possível colocar blocos até 2.000 no seu terreno; o próximo deve ser recusado.
7. Tente construir fora do próprio terreno ou em outro plot; o servidor deve recusar.
8. Teste novamente duas sessões para confirmar que as construções continuam sincronizadas.

## Limites e observações

- A sala continua limitada a oito jogadores.
- A Fase A não adiciona avatares nem sincronização de movimento.
- O limite de 2.000 blocos é por jogador; com oito jogadores, a cena pode renderizar até 16.000 blocos construídos individualmente. Otimização por `InstancedMesh`/chunks permanece na Fase C1.
- Os dados continuam em memória e não são salvos permanentemente.
- A validação automatizada desta atualização foi feita com 41 testes; a inspeção visual da nova escala deve ser realizada no navegador local.
- Não fazer commit ou push sem autorização.

