# Fase D3 — Fundos de apresentação e inspeção da construção

Esta atualização parte da versão com Fases A, B1, B2, C1, C2, D1 e D2 já integradas.

## O que mudou

- Cada terreno tem uma escolha de fundo própria: Original, Montanhas, Floresta, Cidade ou Estúdio.
- A escolha é feita no painel existente de clima/horário, na seção **Fundo durante a avaliação**.
- O servidor valida o ID e resolve o terreno pela sessão autenticada; o cliente não envia `plotId`.
- A escolha aparece em `getPublicPlots`, portanto sincroniza com os outros clientes e entra nos snapshots/reconexões.
- O fundo é exibido somente quando aquele terreno é o alvo da fase `reviewing`.
- A placa frontal dos terrenos é ocultada durante a avaliação para não cobrir a construção.
- Durante a avaliação, o jogador pode clicar na área 3D para capturar o mouse, olhar ao redor e caminhar pelo entorno do terreno com WASD e Shift.
- O movimento de inspeção é limitado a uma margem de 5,5 unidades ao redor do terreno atual.
- Colocação, remoção, seleção de hotbar, inventário, roda do mouse e Undo continuam bloqueados durante a avaliação.
- Ao sair da avaliação, o fundo é removido e os rótulos voltam para o modo normal.
- O piso continua sendo apenas uma cor sólida; não foram adicionadas texturas de madeira, grama, pedra ou areia.

## Instalação

1. Pare o servidor com `Ctrl + C`.
2. Faça backup dos arquivos listados no comando de instalação enviado na conversa.
3. Extraia `Build-battle-fase-D3-apresentacao.zip` diretamente sobre a pasta `Build-battle`.
4. Execute `npm test` e confirme 137 testes aprovados.
5. Execute `npm run dev` e teste uma sala com pelo menos dois jogadores.

Não é necessário executar `npm install`; não foram adicionadas dependências.

## Teste manual

1. Durante a construção, abra Personalização → Clima e horário → Fundo durante a avaliação.
2. Selecione Montanhas, Floresta, Cidade ou Estúdio.
3. Abra outra janela e confira se a configuração aparece no terreno correto.
4. Termine a rodada e entre na avaliação.
5. Confirme que a placa frontal desapareceu.
6. Clique na área 3D, capture o mouse e use WASD/Shift para observar a construção de outros ângulos.
7. Tente colocar/remover blocos ou usar Undo: essas ações devem permanecer bloqueadas.
8. Avalie até o fim e confirme que o fundo/inspeção não afetam o pódio nem a próxima rodada.

## Limitação conhecida

Os fundos são geometrias decorativas locais, não imagens panorâmicas. A inspeção é individual por cliente; cada avaliador movimenta sua própria câmera e não altera a posição compartilhada do avatar do jogador durante `reviewing`.
