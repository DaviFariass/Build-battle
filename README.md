# 🧱 Voxel Build Battle

Jogo multiplayer de construção competitiva em blocos 3D, inspirado no formato Build Battle. O projeto roda localmente em um computador e é acessado pelo navegador. Outros jogadores podem participar pela mesma rede Wi-Fi/LAN, sem hospedagem na internet.

![Status](https://img.shields.io/badge/Status-Em%20desenvolvimento-yellow)
![Execução](https://img.shields.io/badge/Execução-Local%20%2F%20LAN-blue)
![Tecnologias](https://img.shields.io/badge/3D-Three.js-green)
![Licença](https://img.shields.io/badge/Licença-MIT-blue)

## 📸 Captura de tela

A imagem abaixo mostra uma partida durante a fase de construção, com o terreno individual, a hotbar de nove espaços, o cronômetro e o painel lateral de informações e ferramentas.

<p align="center">
  <img src="docs/images/build-battle-construcao.webp" alt="Captura do Voxel Build Battle durante a construção de uma obra em formato de coração, com hotbar, cronômetro e painel lateral" width="100%">
</p>

## 🎮 Sobre o jogo

No Voxel Build Battle, os participantes entram em uma sala, escolhem um tema entre três opções, constroem suas próprias obras em blocos e depois visitam e avaliam as construções dos outros jogadores. O servidor controla as salas, os jogadores, o tempo, as construções, as votações e os resultados.

O jogo foi pensado para partidas entre amigos em uma rede local:

- Um computador inicia e mantém o servidor.
- Os demais dispositivos acessam o endereço de rede exibido pelo anfitrião.
- Todos visualizam o diretório de salas daquele servidor e entram na partida desejada.
- Não é necessário criar uma conta, usar banco de dados remoto ou publicar o jogo em um serviço de hospedagem.

> **Importante:** as salas existem somente no processo local do servidor. Se o computador anfitrião desligar ou o processo Node.js for encerrado, as salas e construções em memória são perdidas.

## ✨ Recursos

### Salas e multiplayer

- Criação de salas locais com anfitrião e diretório de partidas.
- Lista atualizada de salas, com anfitrião, jogadores, ocupação e estado da partida.
- Entrada por botão **Entrar**, sem precisar digitar código da sala.
- Suporte a até oito participantes por sala.
- Sincronização em tempo real por Socket.IO.
- Avatares voxel com movimentação sincronizada e animações.
- Reconexão por até 60 segundos, preservando temporariamente jogador, terreno, posição, construção e histórico de desfazer.
- Transferência da função de anfitrião quando o anfitrião atual sai.
- Chat de texto compartilhado entre os participantes da mesma sala.

### Temas e ciclo da partida

- Votação de tema entre três opções apresentadas no lobby.
- Catálogo de temas variados, incluindo ideias simples e temas humorísticos.
- Contagem regressiva sincronizada antes da construção.
- Cinco minutos para construir.
- Encerramento automático da construção quando o tempo termina; o servidor bloqueia novas colocações e remoções.
- Apresentação das construções e votação dos participantes.
- Resultado com classificação e pódio.

### Construção em blocos

- Oito terrenos individuais, organizados em uma arena de quatro colunas por duas fileiras.
- Construção limitada ao terreno do próprio jogador.
- Limite de 2.000 blocos por jogador e altura máxima de 32 blocos.
- Inventário com categorias e catálogo de blocos.
- Hotbar com nove espaços e seleção por teclado ou roda do mouse.
- Pré-visualização translúcida do bloco antes de colocá-lo.
- Remoção de blocos e desfazer das últimas 30 ações.
- Colisões e validações executadas no servidor.
- Cabines individuais para manter as construções reservadas durante a etapa de construção; a apresentação permite visitar as obras depois do encerramento.

### Apresentação e avaliação

- Apresentação das construções dos participantes, sem mostrar a identidade do autor durante a avaliação.
- Possibilidade de circular ao redor da obra durante a apresentação, sem poder construir ou remover blocos.
- Sete categorias de avaliação:

  | Categoria | Pontos |
  |---|---:|
  | Super Poop | 1 |
  | Poop | 2 |
  | Meh | 4 |
  | OK | 7 |
  | Good | 10 |
  | Epic | 14 |
  | Legendary | 18 |

- Não é permitido votar na própria construção nem repetir o voto na mesma obra.
- Resultado com autores revelados, pontuação e classificação.
- Destaque para a construção vencedora e efeitos de comemoração.

### Personalização e visual

- Escolha de cor sólida para o piso de cada terreno. O piso permanece liso, sem texturas.
- Opções próprias de horário e clima para cada terreno: dia, pôr do sol, noite, limpo, chuva e neve.
- Fundos de apresentação, como original, montanhas, floresta, cidade e estúdio.
- Texturas pixel-art procedurais para os blocos, geradas localmente no navegador.
- Céu, iluminação, neblina e elementos decorativos no ambiente 3D.
- Painel lateral com informações da partida e ferramentas de construção.
- Cronômetro de construção e hotbar na interface do mundo 3D.
- Configurações de áudio, volume, partículas, qualidade gráfica e movimento reduzido.
- Efeitos sonoros sintetizados no navegador, sem arquivos de áudio externos.
- Janela do mundo 3D que pode ser maximizada, minimizada, movida e redimensionada.

## 🗺️ Dimensões da arena

| Elemento | Configuração |
|---|---:|
| Terrenos | 8 |
| Organização | 4 colunas × 2 fileiras |
| Dimensão de cada terreno | 27 × 27 blocos |
| Hub central | 36 × 36 blocos |
| Altura máxima de construção | 32 blocos |
| Limite por jogador | 2.000 blocos |
| Participantes por sala | Até 8 |
| Tempo de construção | 5 minutos |

O servidor valida a propriedade do terreno, as coordenadas, a altura, o tipo do bloco e o limite individual. O cliente não é a autoridade para essas regras.

## 🕹️ Controles

| Ação | Controle |
|---|---|
| Caminhar | `W`, `A`, `S`, `D` |
| Olhar ao redor | Mouse |
| Correr | `Shift` |
| Pular | `Espaço` |
| Ativar/desativar voo | `F` ou duplo toque em `Espaço` |
| Subir durante o voo | `Espaço` |
| Descer durante o voo | `Ctrl` |
| Colocar bloco | Clique esquerdo |
| Remover bloco | Clique direito |
| Selecionar espaço da hotbar | Teclas `1` a `9` |
| Alternar espaço da hotbar | Roda do mouse |
| Abrir/fechar inventário | `E` |
| Desfazer última ação | `Ctrl + Z` ou botão **Desfazer** |
| Liberar o cursor | `Esc` |

Durante a avaliação, os controles de construção ficam bloqueados. A movimentação é usada para inspecionar a obra; o cursor pode ser liberado com `Esc` para interagir com a votação.

## 🧰 Tecnologias utilizadas

| Camada | Tecnologia | Uso |
|---|---|---|
| Interface | HTML, CSS e JavaScript | Telas, menus, HUD e controles |
| Renderização 3D | Three.js | Mundo voxel, blocos, câmera, luzes e avatares |
| Servidor | Node.js | Execução do servidor local |
| Aplicação web | Express.js | Entrega dos arquivos e rotas HTTP |
| Multiplayer | Socket.IO | Eventos e sincronização em tempo real |
| Testes | Node.js Test Runner | Testes automatizados com `node --test` |

Não é utilizado Unity ou Unreal Engine. O ambiente 3D é renderizado diretamente no navegador com Three.js.

## ▶️ Como executar no Windows

### Requisitos

- Windows 10 ou 11.
- Node.js 20 ou superior e npm.
- Navegador atualizado com suporte a WebGL.
- Acesso à internet na primeira instalação das dependências.

### 1. Abrir a pasta do projeto

No PowerShell:

```powershell
cd C:\Users\davi.faria\Documents\Build-battle
```

Use o caminho em que você salvou o repositório, caso seja diferente.

### 2. Configurar o Node.js portátil (quando necessário)

Neste computador, o Node.js também pode ser utilizado na versão portátil. Em cada nova janela do PowerShell, configure o caminho antes de executar `npm`:

```powershell
$nodeDir = "$env:LOCALAPPDATA\Programs\nodejs-portable\node-v26.15.0-win-x64"
$env:Path = "$nodeDir;$env:Path"
$env:NODE_USE_SYSTEM_CA = "1"
```

Confirme que os comandos estão disponíveis:

```powershell
node -v
npm -v
```

Se você já instalou Node.js normalmente e `node` e `npm` funcionam, pode pular a configuração portátil.

### 3. Instalar as dependências

Execute uma vez, ou novamente quando as dependências do projeto forem alteradas:

```powershell
npm install
```

### 4. Rodar os testes

```powershell
npm test
```

A suíte automatizada verifica as regras de sala, construção, terrenos, votação, apresentação, sincronização, interface e outros comportamentos implementados. O número de testes pode crescer conforme o projeto recebe melhorias.

### 5. Iniciar o servidor

```powershell
npm run dev
```

Mantenha essa janela do PowerShell aberta enquanto estiver jogando. Para encerrar o servidor, pressione `Ctrl + C` no terminal.

### 6. Abrir o jogo

No computador anfitrião, abra o navegador em:

```text
http://127.0.0.1:3000
```

A tela inicial apresenta o diretório de salas e as opções para criar uma nova partida ou entrar em uma sala disponível.

## 🌐 Jogar com outros dispositivos pela rede local (LAN)

O computador anfitrião executa o servidor. Os demais participantes acessam esse mesmo servidor pelo endereço IPv4 da rede local.

1. Conecte o computador anfitrião e os demais dispositivos à mesma rede Wi-Fi ou LAN.
2. No computador anfitrião, inicie o jogo com `npm run dev`.
3. Na tela inicial ou no lobby, localize a seção **Acesso pela rede local**.
4. Compartilhe com os outros jogadores um dos endereços IPv4 exibidos, por exemplo `http://192.168.1.100:3000`. Use o endereço real apresentado no seu computador; o IP deste exemplo é fictício.
5. Nos outros dispositivos, abra esse endereço no navegador.
6. Todos verão as salas hospedadas naquele servidor e poderão entrar pelo botão **Entrar**.

### Firewall do Windows

Se o Windows perguntar se o Node.js pode aceitar conexões, permita somente em redes privadas. Se necessário, autorize a porta TCP `3000` no perfil **Privado** do Firewall do Windows. Não habilite acesso em redes públicas e não configure encaminhamento de portas no roteador.

> O diretório mostra as salas do mesmo processo de servidor. Não é uma lista global da internet nem uma descoberta de servidores independentes. O computador anfitrião precisa permanecer ligado, com o servidor em execução, para que os outros jogadores continuem conectados.

## 🧪 Testes automatizados

Para executar toda a suíte:

```powershell
npm test
```

Os testes são executados pelo comando `node --test`. Eles verificam regras do servidor e integrações do cliente, mas não substituem a validação visual no navegador nem o teste real entre dois ou mais dispositivos na rede local.

## ⚙️ Desempenho e funcionamento interno

- Os blocos são organizados por terreno, chunk espacial e tipo de bloco, usando `THREE.InstancedMesh` para reduzir a quantidade de objetos renderizados.
- O cenário utiliza descarte de elementos fora do campo de visão (*frustum culling*).
- As colisões consultam células próximas ao jogador em vez de percorrer toda a construção.
- O servidor valida as ações de construção e mantém o estado autoritativo da partida.
- As configurações de áudio e gráficos são salvas localmente no navegador.
- As salas, os jogadores e as construções ficam em memória no servidor. Não há persistência em banco de dados ou em disco.

## 🧭 Escopo e limitações atuais

- O projeto é voltado a partidas locais e em LAN, não a matchmaking público pela internet.
- É necessário manter o computador anfitrião e o servidor ativos durante a partida.
- Reiniciar o processo Node.js encerra as salas e elimina os dados que estavam somente em memória.
- O acesso LAN depende de os dispositivos conseguirem se comunicar pela rede; redes Wi-Fi com isolamento de clientes podem impedir a conexão.
- Recursos em desenvolvimento devem ser confirmados no navegador antes de serem considerados validados.

## 📁 Estrutura principal do projeto

```text
Build-battle/
├── public/               # Interface, estilos e cliente 3D
├── src/server/           # Regras e gerenciamento das salas
├── tests/                # Testes automatizados
├── docs/images/          # Capturas de tela da documentação
├── server.js             # Inicialização do servidor Express/Socket.IO
├── package.json          # Scripts e dependências
├── README.md             # Esta documentação
└── LICENSE               # Licença do projeto
```

## 🛠️ Desenvolvimento

- Desenvolver e testar localmente antes de publicar.
- Manter as alterações em branches de trabalho até a revisão.
- Não fazer commit, push ou merge sem autorização do responsável pelo projeto.
- Fazer atualizações incrementais e preservar backups quando substituir arquivos.
- Não marcar recursos como concluídos sem testes correspondentes e validação manual quando necessária.

## 📄 Licença

Este projeto está sob a licença MIT. Consulte o arquivo [`LICENSE`](./LICENSE).
