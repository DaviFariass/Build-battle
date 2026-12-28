# Atualização — Cabines privadas e apresentação livre

Esta atualização reorganiza o fluxo visual da rodada sem alterar o modelo local/LAN, o diretório de salas, o chat, os temas, o cronômetro de cinco minutos ou as regras de construção e votação.

## O que muda

- Cada participante começa dentro da própria cabine fechada. As paredes e a cobertura permanecem opacas durante a contagem e a construção.
- O servidor restringe o movimento do jogador ao próprio terreno durante a construção e só entrega ao cliente os blocos que pertencem àquele jogador. Não é apenas uma barreira visual.
- Ao terminar o cronômetro, a apresentação começa automaticamente. A cabine da obra atual é aberta e a construção é revelada sem identificadores do proprietário nos registros dos blocos.
- O nome do construtor, o tempo de visita e as sete notas aparecem na faixa inferior. Não é necessário apertar um botão para passar à obra seguinte: a apresentação avança quando todos os votos elegíveis forem registrados ou quando o tempo de avaliação terminar.
- Durante a visita, WASD permite caminhar pela área da obra e arrastar o mouse sobre o cenário permite girar a câmera sem capturar o cursor. As teclas 1 a 7 também acionam as notas correspondentes.
- O HUD de informações e ferramentas fica organizado em uma lateral, mantendo os controles de terreno disponíveis.
- No resultado, somente a construção vencedora é exibida. Os participantes são posicionados ao redor dela, podem circular pelo terreno e fogos de artifício são disparados acima da obra.

## Instalação

Feche o servidor com `Ctrl + C` e extraia `Build-battle-apresentacao-privada.zip` na pasta do projeto, substituindo os arquivos atualizados. A extração não inclui `.git` nem `node_modules`.

```powershell
cd C:\Users\davi.faria\Documents\Build-battle

Expand-Archive `
  -LiteralPath "$env:USERPROFILE\Downloads\Build-battle-apresentacao-privada.zip" `
  -DestinationPath "C:\Users\davi.faria\Documents\Build-battle" `
  -Force
```

Depois rode:

```powershell
npm test
npm run dev
```

## Controles na visita e no resultado

- `W A S D`: caminhar.
- Arrastar o botão esquerdo do mouse no cenário: olhar ao redor.
- `1` a `7`: registrar a nota correspondente durante a avaliação.
- No painel inferior: clicar diretamente na nota desejada.

## Validação

A suíte automatizada cobre privacidade dos blocos na construção, restrição de movimento, revelação anonimizada na avaliação, apresentação da obra vencedora e posicionamento dos participantes. A confirmação visual final deve ser feita no navegador, preferencialmente com dois ou mais dispositivos conectados à mesma sala.
