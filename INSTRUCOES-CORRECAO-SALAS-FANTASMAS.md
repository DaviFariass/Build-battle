# Correção de salas fantasmas e indicação de acesso LAN

## O que mudou

1. Quando todos os participantes desconectam, a sala continua disponível durante cada janela individual de reconexão (60 segundos).
2. A sala é removida automaticamente somente quando todos os participantes estiverem desconectados e todos os prazos de reconexão tiverem expirado.
3. Ao remover a sala, os timers de fase e de reconexão restantes são cancelados.
4. Salas com zero jogadores conectados aparecem no diretório como **Aguardando reconexão** e não aceitam novas entradas.
5. Se pelo menos um participante continuar conectado, a sala permanece ativa. A expiração de um jogador isolado não apaga a partida nem sua construção antes da próxima rodada.
6. As APIs `/api/health` e `/api/network` agora informam `lanAccess: true`, em vez de `localOnly: true`, pois o servidor pode receber conexões de outros dispositivos da mesma rede local.
7. O README esclarece o escopo LAN e o comportamento das salas em reconexão.

## Arquivos alterados

- `src/server/room-manager.js`
- `server.js`
- `README.md`
- `tests/multiplayer-presence.test.js`
- `tests/room-directory.test.js`
- `tests/lan-access.test.js`
- `tests/world-visual-upgrade.test.js` — alinhamento de uma expectativa antiga de neblina com o céu azul-claro atual já implementado.

## Validação

- `npm test`: 203 aprovados, 0 falhas.
- `node --check server.js`: aprovado.
- `node --check src/server/room-manager.js`: aprovado.

A validação automatizada não substitui a verificação manual com duas janelas/dispositivos na rede local.
