# Atualização — Animações dos avatares e voo por duplo toque

Esta é uma atualização incremental sobre a Fase C2. Não substitui o restante do projeto e não adiciona dependências.

## O que muda

### Animação dos avatares remotos
- Braços e pernas passam a girar a partir dos ombros e quadris, em vez de permanecerem rígidos.
- Caminhada e corrida têm cadências diferentes.
- Salto, queda e voo usam poses próprias.
- O movimento é animado a partir da posição interpolada recebida pela rede.

### Controle de voo
- A pé: pressione Espaço uma vez para pular.
- A pé: pressione Espaço duas vezes rapidamente (até 320 ms entre os toques) para ativar o voo.
- Voando: mantenha Espaço para subir e Ctrl para descer.
- Voando: pressione Espaço duas vezes rapidamente para voltar ao modo a pé; o personagem passa a cair normalmente até pousar.
- A tecla F continua funcionando como atalho alternativo para alternar o voo.

O estado de voo também é enviado pelo Socket.IO e incluído nos snapshots, para que os outros jogadores vejam a pose correta do avatar.

## Instalação

1. Pare o servidor com `Ctrl + C`.
2. Extraia `Build-battle-animacao-voo-C2.zip` em `C:\Users\davi.faria\Documents\Build-battle`, permitindo mesclar as pastas e substituir os arquivos correspondentes.
3. Execute `npm test`.
4. Execute `npm run dev` e abra `http://127.0.0.1:3000`.

Não é necessário executar `npm install`.

## Arquivos incluídos

- `public/world.js`
- `public/avatar-motion.mjs` (novo)
- `src/server/room-manager.js`
- `tests/multiplayer-presence.test.js`
- `tests/avatar-motion.test.js` (novo)
- `tests/avatar-motion-integration.test.js` (novo)

## Teste manual recomendado

Use duas janelas ou dois navegadores na mesma sala:
1. Entre no mundo com ambos os jogadores.
2. Faça um jogador caminhar e correr; o outro deve ver braços e pernas alternando.
3. Faça o jogador pular; o avatar remoto deve adotar a pose de salto e depois de queda.
4. Dê dois toques rápidos em Espaço; o jogador deve começar a voar e o outro deve ver a pose de voo.
5. Dê dois toques rápidos em Espaço novamente; o jogador deve voltar ao modo a pé e cair até o chão.
6. Pressione F para confirmar que o atalho anterior continua funcionando.

Os testes automatizados desta atualização validam as funções de pose, a janela de duplo toque, a sincronização do estado de voo e a sintaxe dos arquivos. A validação visual deve ser feita no navegador.
