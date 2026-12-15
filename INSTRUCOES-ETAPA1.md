# Voxel Build Battle — Etapa 1

Esta pasta contém a base local do jogo: servidor Express, comunicação Socket.IO, criação/entrada em salas e lobby sincronizado.

## Requisitos

- Node.js 20 ou superior.
- npm (instalado junto com o Node.js).
- Navegador moderno.

## Instalação no Windows (PowerShell)

Abra o terminal na pasta `Build-battle` e confirme o local:

```powershell
Get-Location
```

Copie o conteúdo desta etapa para essa pasta, preservando os arquivos `README.md` e `LICENSE` existentes. Depois execute:

```powershell
npm install
npm run dev
```

Abra no navegador:

```text
http://127.0.0.1:3000
```

Para encerrar o servidor, volte ao terminal e pressione `Ctrl + C`.

## Como testar o lobby com duas pessoas simuladas

1. Abra `http://127.0.0.1:3000` em uma aba.
2. Digite um apelido e clique em **Criar sala**.
3. Copie o código exibido no lobby.
4. Abra uma segunda aba do navegador (ou uma janela anônima).
5. Digite outro apelido, informe o código e clique em **Entrar**.
6. As duas abas devem mostrar os dois jogadores em tempo real.
7. Feche uma das abas: a lista deve ser atualizada. Se o anfitrião sair, a liderança passa para o jogador restante.

As abas são duas conexões de teste no mesmo computador; ainda não existe suporte a computadores diferentes ou jogo pela internet.

## Verificação

Em outro terminal, execute:

```powershell
npm test
```

Com o servidor ligado, a rota abaixo deve responder com um JSON indicando `ok: true`:

```text
http://127.0.0.1:3000/api/health
```

## Escopo desta etapa

Implementado:

- Servidor HTTP local, vinculado somente a `127.0.0.1`.
- Interface inicial responsiva, sem imagens ou APIs remotas.
- Criar sala com código de seis caracteres.
- Entrar em sala por código.
- Lobby com lista de jogadores sincronizada.
- Limite de oito jogadores por sala.
- Nomes duplicados bloqueados dentro da mesma sala.
- Transferência do anfitrião quando ele sai.
- Testes unitários do gerenciador de salas.

Ainda não implementado: mundo 3D, movimentação, construção com blocos, votação, temporizador e pontuação. Esses recursos pertencem às próximas etapas.
