# Atualização — Chat da sala e novos temas

Esta atualização adiciona um chat de texto multiplayer e substitui o catálogo anterior por 30 temas humorísticos e rápidos de representar.

## Chat

- Disponível no lobby e dentro do mundo 3D pelo botão **Chat**.
- As mensagens são compartilhadas somente com os jogadores da mesma sala.
- O histórico recente guarda até 60 mensagens e é carregado para quem entra ou reconecta.
- Cada mensagem aceita até 220 caracteres.
- O servidor aplica intervalo e limite por janela para reduzir spam.
- O texto é renderizado como texto simples, sem interpretar HTML.

## Temas

O catálogo contém os 20 temas cotidianos e os 10 temas absurdos enviados pelo usuário. A votação continua apresentando três opções aleatórias por rodada, e a construção continua com o cronômetro atual de cinco minutos.

## Aplicar

Feche o servidor com `Ctrl + C` e extraia `Build-battle-chat-temas.zip` para a pasta do projeto, substituindo os arquivos existentes. O arquivo não contém `.git` nem `node_modules`.

Depois execute:

```powershell
npm test
npm run dev
```

Os testes automatizados desta atualização passaram com 182 aprovações e nenhuma falha no ambiente de desenvolvimento. Ainda é necessário testar o chat em dois navegadores/dispositivos conectados à mesma sala para validar a experiência multiplayer real.
