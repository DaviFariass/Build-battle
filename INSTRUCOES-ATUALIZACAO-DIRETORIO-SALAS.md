# Atualização — Diretório de salas na rede local

Esta atualização substitui a entrada manual por código por uma lista automática de salas disponíveis no servidor local.

## Aplicar

1. Feche o servidor em execução com `Ctrl + C`.
2. Faça o download de `Build-battle-diretorio-salas.zip`.
3. Extraia o conteúdo diretamente sobre a pasta do projeto `Build-battle`, permitindo substituir os arquivos.
4. Não apague `.git` nem `node_modules`.

PowerShell:

```powershell
Expand-Archive `
  -LiteralPath "$env:USERPROFILE\Downloads\Build-battle-diretorio-salas.zip" `
  -DestinationPath "C:\Users\davi.faria\Documents\Build-battle" `
  -Force
```

## Validar

```powershell
cd C:\Users\davi.faria\Documents\Build-battle
npm test
npm run dev
```

A suíte desta versão deve apresentar 175 testes aprovados e nenhuma falha.

## Como funciona

- A tela inicial mostra as salas do servidor local automaticamente.
- A lista é atualizada quando salas são criadas, jogadores entram ou saem e as partidas mudam de fase.
- Cada sala mostra o anfitrião, ocupação, participantes conectados, tema/fase e disponibilidade.
- O botão **Entrar** substitui a digitação do código.
- Salas cheias e partidas em fases que não aceitam novos jogadores continuam visíveis, porém com entrada desabilitada.
- O código continua sendo usado internamente pelo servidor para identificar a sala e restaurar sessões; ele não é solicitado nem exibido na interface normal.

O diretório lista as salas do mesmo servidor. Para jogar pela LAN, um computador executa `npm run dev` e os outros aparelhos abrem o endereço IPv4 desse computador. Não é uma busca automática entre servidores independentes executados em diferentes computadores.
