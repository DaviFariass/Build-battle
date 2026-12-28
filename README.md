# 🧱 Voxel Build Battle

Jogo local de construção competitiva em blocos 3D, inspirado no formato Build Battle do Minecraft. O projeto roda no próprio computador e é acessado pelo navegador.

![Status](https://img.shields.io/badge/Status-Em%20desenvolvimento-yellow)
![Execução](https://img.shields.io/badge/Execução-Local-blue)
![Licença](https://img.shields.io/badge/Licença-MIT-blue)

## Visão geral

Os jogadores criam salas ou escolhem uma partida na lista de salas do servidor local, votam em um tema entre três opções, constroem em terrenos individuais e depois avaliam anonimamente as criações. O servidor local controla as fases da partida, as construções, os votos e os resultados.

**Escopo:** execução pelo navegador em um computador anfitrião, com acesso por outros dispositivos da mesma rede local (LAN). Não há hospedagem, matchmaking pela internet, autenticação externa ou banco de dados remoto.

## Estado atual

| Recurso | Situação no código |
|---|---|
| Servidor local, lobby, diretório de salas e anfitrião | Implementado |
| Multiplayer local entre janelas/abas | Testado manualmente pelo usuário nas etapas anteriores |
| Mundo 3D voxel, câmera em primeira pessoa e WASD | Implementado; movimento alinhado à câmera |
| Colocação/remoção sincronizada, colisão e modo voo | Implementado |
| Oito terrenos individuais com proteção de propriedade | Implementado |
| Fase A — arena 4 × 2, plots 27 × 27, hub central, altura 32 e limite 2.000 blocos por jogador | Integrada ao projeto |
| Votação de tema com três opções, iniciada automaticamente no lobby | Implementado |
| Cronômetro de 5 minutos e bloqueio de construção ao encerrar | Implementado |
| B1 — escala de votação com sete categorias e pesos clássicos | Implementado no servidor e na interface |
| B1 — avaliação anônima, temporizador/progresso, contador de construção e avanço automático | Implementado no código |
| B1 — pódio e classificação completa | Implementado no código |
| B2 — inventário com categorias e catálogo de 39 blocos | Implementado no código |
| B2 — pré-visualização translúcida do bloco | Implementado no código |
| B2 — desfazer últimas 30 ações por jogador | Implementado no servidor e na interface |
| B2 — contador de blocos usados / limite de 2.000 | Implementado no HUD compacto |
| HUD reduzido e hotbar visual no estilo Minecraft com 9 espaços | Integrado nesta atualização |
| Inventário central com categorias e grade de slots estilo Minecraft | Integrado nesta atualização |
| Painel de votação sobreposto ao mundo durante a apresentação | Integrado nesta atualização |
| Aviso de resultados no mundo com atalho para abrir o pódio no lobby | Integrado nesta atualização |
| Fase C2 — avatares voxel, animações e sincronização interpolada de movimento | Implementado no cliente e servidor |
| Fase C2 — reconexão por 60 segundos, snapshot, preservação de terreno e transferência de anfitrião | Implementado e coberto por testes |
| Fase C1 — blocos construídos agrupados em InstancedMesh por chunk 9×9×16 e tipo de bloco | Implementado no cliente; aguarda validação visual/performance no computador |
| Fase C1 — frustum culling por chunk e colisão por consulta espacial local | Implementado no cliente; evita percorrer todos os blocos em cada atualização de movimento |
| Fase D1 — cores sólidas independentes por terreno | Implementado e sincronizado |
| Fase D2 — horário e clima independentes por terreno | Implementado e sincronizado |
| Fase D3 — fundos de apresentação por terreno, inspeção anônima e placa frontal oculta | Implementado; validado manualmente pelo usuário
| Fase F — menu de configurações local e preferências persistidas | Implementado: áudio, volume, partículas, qualidade gráfica e movimento reduzido |
| Fase F — efeitos sonoros sintetizados sem arquivos externos | Implementado para blocos, Undo, votos, contagem, início/fim de fase e vitória |
| Fase F — transições entre telas e fases | Implementado com respeito à preferência de movimento reduzido |
| Fase F — perfis gráficos | Implementado: baixa, média e alta; ajusta pixel ratio e sombras do Three.js |
| Tela inicial — layout ampliado em duas colunas, paisagem voxel CSS e visual inspirado em jogos de blocos | Implementado nesta atualização |
| Tela cheia — botão no cabeçalho usando a Fullscreen API do navegador, com retorno por Esc | Implementado nesta atualização |

> B1 e B2 foram integradas nesta atualização e passaram nos testes automatizados. A validação visual e o teste manual ponta a ponta no navegador do usuário ainda precisam ser feitos.

## Arena — Fase A

A Fase A define a arena ampliada:

- **8 terrenos**, organizados em **4 colunas × 2 fileiras**.
- Cada terreno mede **27 × 27 blocos**.
- **Hub central de 36 × 36 blocos** entre as fileiras.
- Caminhos de pedra ligam os terrenos ao hub.
- Altura de construção de até **32 blocos** (coordenadas verticais de 0 a 31).
- Limite de **2.000 blocos por jogador**.
- O servidor valida terreno, coordenadas, altura, tipo e limite de blocos.

## Ciclo da partida

1. **Lobby e votação de tema:** três temas aparecem automaticamente; cada participante vota uma vez. O tema mais votado vence e empates são resolvidos aleatoriamente.
2. **Tema escolhido e contagem:** o tema vencedor é mostrado; uma contagem regressiva sincronizada prepara os jogadores.
3. **Construção:** cinco minutos para construir no próprio terreno.
4. **Encerramento:** o servidor bloqueia colocação, remoção e desfazer quando o tempo termina.
5. **Apresentação:** cada construção não vazia é exibida individualmente, sem revelar o autor. O cliente recebe o indicador “Construção X de Y”, progresso e tempo da avaliação. A câmera faz uma transição suave entre os terrenos; a placa frontal é ocultada e o avaliador pode capturar o mouse para caminhar ao redor da obra dentro dos limites do terreno, sem colocar ou remover blocos.
6. **Votação:** cada participante avalia as construções dos outros, sem votar na própria e sem repetir voto na mesma construção. Se todos votarem, a apresentação avança; caso contrário, o prazo da avaliação encerra e o servidor avança automaticamente.
7. **Resultados:** os autores são revelados, as médias e totais são calculados e a classificação completa é apresentada junto ao pódio. O anfitrião pode iniciar uma nova rodada.

### Escala de votação B1

| Categoria | Pontos |
|---|---:|
| Super Poop | 1 |
| Poop | 2 |
| Meh | 4 |
| OK | 7 |
| Good | 10 |
| Epic | 14 |
| Legendary | 18 |

A classificação usa a média das notas recebidas (máximo de 18), com total de pontos como critério seguinte de desempate e sorteio como último critério.

Terrenos sem blocos não entram na apresentação, mas seus donos continuam podendo avaliar as demais construções. Se ninguém construir, a partida segue direto para os resultados.

## Inventário e construção B2

O inventário contém **39 tipos de blocos** divididos em seis categorias:

- Naturais
- Madeira
- Pedra
- Construção
- Decoração
- Cores

O jogador pode escolher um bloco no inventário e atribuí-lo ao espaço selecionado da hotbar. O alvo de colocação recebe uma pré-visualização translúcida com contorno. O HUD mostra a quantidade de blocos usados em relação ao limite individual. O servidor mantém um histórico de até 30 ações por jogador para desfazer colocações e remoções.

### Controles

| Ação | Controle |
|---|---|
| Caminhar | `W`, `A`, `S`, `D` |
| Olhar | Mouse |
| Correr | `Shift` |
| Pular | `Espaço` |
| Ativar/desativar voo | `F` |
| Subir durante o voo | `Espaço` |
| Descer durante o voo | `Ctrl` |
| Colocar bloco | Clique esquerdo |
| Remover bloco | Clique direito |
| Selecionar espaço da hotbar | Teclas `1` a `9` |
| Alternar espaço da hotbar | Roda do mouse |
| Abrir/fechar inventário | `E` |
| Desfazer última ação | `Ctrl + Z` ou botão “Desfazer” |
| Liberar o cursor | `Esc` |

O inventário também possui botão próprio para abrir e fechar. Ao abrir, o mouse é liberado para interação com a interface. A hotbar tem nove espaços e usa slots quadrados com destaque de seleção, inspirados na interface de inventário de jogos voxel. Durante a construção, o HUD mantém apenas o contador de blocos e o cronômetro; as instruções extensas foram removidas da tela. Na fase de avaliação, o painel de votação aparece sobre o próprio mundo 3D para evitar que fique fora da área visível.

## Tecnologias

- **Frontend:** HTML, CSS e JavaScript.
- **3D:** Three.js.
- **Servidor:** Node.js e Express.
- **Tempo real:** Socket.IO.
- **Testes:** Node.js Test Runner (`node --test`).

## Como executar no Windows

### Requisitos

- Node.js 20 ou superior.
- npm.
- Acesso à internet na instalação inicial das dependências.

Na pasta do projeto:

```powershell
npm install
npm test
npm run dev
```

Abra no navegador:

```text
http://127.0.0.1:3000
```

### Jogar com outros dispositivos na mesma rede (LAN)

O servidor escuta na rede local e continua disponível neste computador em `http://127.0.0.1:3000`. Para convidar outros dispositivos:

1. Inicie o jogo no computador que será o anfitrião com `npm run dev`.
2. Na tela inicial ou no lobby, consulte **Acesso pela rede local** e compartilhe um dos endereços IPv4 exibidos.
3. Conecte os outros dispositivos à mesma rede Wi-Fi/rede local e abra o endereço no navegador.
4. O anfitrião cria a sala. Ela aparece automaticamente no diretório para os outros jogadores conectados ao mesmo servidor local.

Se o Windows Firewall perguntar, permita o Node.js somente em redes privadas. Se a conexão continuar bloqueada, crie uma regra de entrada TCP para a porta `3000`, limitada ao perfil **Privado**. Não habilite acesso em redes públicas e não configure encaminhamento de porta no roteador. O jogo não precisa de hospedagem na internet; qualquer pessoa com acesso à mesma rede e ao endereço poderá tentar entrar.

Para encerrar o servidor, pressione `Ctrl + C` no terminal.

Se estiver usando o Node.js portátil configurado em `%LOCALAPPDATA%`, restaure o PATH em uma nova janela do PowerShell:

```powershell
$nodeDir = "$env:LOCALAPPDATA\Programs\nodejs-portable\node-v26.15.0-win-x64"
$env:Path = "$nodeDir;$env:Path"
$env:NODE_USE_SYSTEM_CA = "1"
```

A configuração usa os certificados confiáveis do Windows e mantém a validação TLS habilitada.

## Testes automatizados

A suíte cobre salas, propriedade e limites dos terrenos da Fase A, ciclo de jogo, votação de tema, cronômetros, apresentação anônima, sete níveis de avaliação, pontuação, pódio, undo e catálogo de blocos.

Execute:

```powershell
npm test
```

**Verificação desta atualização LAN: 171 testes aprovados, 0 falhas.** Isso valida regras, preferências, integrações e estrutura da interface; não substitui o teste visual e auditivo no navegador.

## Desempenho — Fase C1

Os blocos colocados são mantidos como registros lógicos por célula e renderizados em lotes `THREE.InstancedMesh`, agrupados por terreno, chunk espacial de 9 × 9 × 16 células e tipo de bloco. Cada lote tem capacidade dinâmica que cresce geometricamente, preservando a seleção por raycasting via `instanceId`. Os chunks usam limites espaciais estáveis e `frustumCulled` para que o Three.js descarte lotes fora do campo de visão.

A colisão do jogador consulta somente as células próximas ao corpo e à trajetória vertical, em vez de percorrer todos os blocos da sala. O contador do próprio jogador usa contagem incremental por proprietário. A geometria e os materiais continuam compartilhados.

Esta etapa reduz a quantidade de objetos renderizáveis e o trabalho de colisão; não foi feita uma medição de FPS neste ambiente. A validação final deve comparar a fluidez no navegador com várias construções e verificar colocação, remoção, undo, raycasting e colisões.

## Multiplayer robusto — Fase C2

Durante as fases `build-countdown` e `building`, os outros participantes aparecem como avatares voxel com cabeça, corpo, braços, pernas e identificação acima do personagem. O cliente envia atualizações de posição e rotação; o servidor valida fase, conexão, coordenadas, altura, frequência e deslocamento permitido. Os movimentos recebidos são interpolados no cliente para evitar saltos visuais.

Ao perder a conexão, o jogador fica marcado como desconectado por até 60 segundos. Nesse período, seu terreno, blocos, posição e histórico de desfazer permanecem reservados. O anfitrião é transferido para um participante conectado. Ao reconectar na mesma aba, o navegador usa um token temporário armazenado em `sessionStorage`; o servidor renova esse token, migra a identidade para o novo socket e envia um snapshot atualizado. A construção permanece preservada mesmo quando a janela de reconexão expira, até a limpeza no início da próxima rodada.

A identidade e as posições dos jogadores continuam ocultas durante `reviewing`; o recurso de avatar não deve revelar o autor da construção avaliada. O token de reconexão nunca é incluído no estado público da sala.

**Limite importante:** a sessão de reconexão é temporária (60 segundos) e depende da mesma aba do navegador. Não é persistência em disco; reiniciar o processo Node.js apaga salas, jogadores e construções, pois o jogo continua usando memória local.

## Personalização do terreno — Fase D1

Cada jogador pode escolher uma cor sólida para o piso do próprio terreno pelo botão de paleta no HUD do mundo 3D. A seleção contém Verde, Menta, Azul, Ciano, Amarelo, Laranja, Vermelho, Rosa, Roxo, Branco, Cinza e Grafite.

O piso é renderizado como uma superfície lisa de cor uniforme. Não são aplicadas texturas, estampas ou simulações de materiais como madeira, grama, pedra ou areia. A escolha é sincronizada para todos os participantes da sala, mas somente o proprietário do terreno pode alterá-la. O servidor ignora qualquer `plotId` enviado pelo cliente e determina o terreno pela sessão/socket autenticado.

A configuração permanece na memória da sala enquanto o proprietário estiver nela. Quando ele sai definitivamente ou o prazo de reconexão expira, o terreno volta à cor padrão. Alterações são permitidas antes e durante a construção, mas ficam bloqueadas na apresentação/avaliação e nos resultados.

## Personalização ambiental — Fase D2

Cada terreno pode ter horário e clima próprios, independentes dos demais. As opções de horário são Dia, Pôr do sol e Noite; as opções de clima são Limpo, Chuva e Neve. A chuva e a neve usam partículas limitadas às coordenadas do terreno. Pôr do sol e Noite usam uma camada translúcida de cor e iluminação local, sem alterar o céu ou o relógio global da arena.

As configurações são validadas no servidor, associadas ao terreno da sessão autenticada e transmitidas para os demais clientes. Também fazem parte dos snapshots e permanecem durante a janela de reconexão. A personalização é permitida antes e durante a construção; fica bloqueada na apresentação/avaliação e nos resultados. Quando o jogador sai definitivamente ou expira o prazo de reconexão, o ambiente volta ao padrão (Dia e Limpo). A aparência ambiental é uma representação visual local; não simula um sistema físico completo de iluminação ou meteorologia.

## Fundos de apresentação — Fase D3

Cada jogador pode escolher um fundo decorativo para ser exibido apenas quando sua construção estiver em avaliação. As opções são Original, Montanhas, Floresta, Cidade e Estúdio. O fundo é associado ao terreno do jogador, sincronizado com a sala e restaurado em snapshots/reconexão. A escolha só pode ser alterada antes ou durante a construção; durante a avaliação e os resultados fica bloqueada.

Na apresentação, a placa que ficava à frente da construção é ocultada. O avaliador pode clicar na área 3D para capturar o mouse, olhar ao redor e caminhar pelo entorno do terreno com WASD/Shift. O deslocamento fica limitado à área de inspeção daquele terreno; ferramentas de construção, hotbar, remoção e Undo permanecem bloqueados. O fundo decorativo é composto por geometria simples e não altera o piso, o clima ou o horário global da arena.

## Polimento final — Fase F

O menu de configurações fica no topo da interface e salva as preferências em `localStorage`, somente neste navegador. É possível ativar/desativar efeitos sonoros, regular o volume, ligar/desligar partículas climáticas, escolher qualidade gráfica (baixa, média ou alta) e reduzir animações. Restaurar padrão redefine essas opções.

Os efeitos sonoros são sintetizados com Web Audio API, sem baixar arquivos ou acessar serviços externos. Há sons curtos para colocar/remover blocos, desfazer, votar, contagem regressiva, início da construção, início da avaliação e resultado. O navegador pode exigir uma interação do usuário antes de liberar áudio; abrir o menu de configurações ou realizar uma ação do jogo ativa o contexto de áudio.

As transições entre fases e telas usam animações discretas. A opção **Reduzir animações** e a preferência de acessibilidade do sistema operacional diminuem/removem esses movimentos. Os perfis gráficos alteram o limite de pixel ratio e a resolução/sombra direcional; a opção Baixa desativa sombras para priorizar desempenho.

## Próximas melhorias

As ferramentas Pro da antiga Fase E (seleção de região, Fill, Copy, Paste, Cut e operações em área) foram deliberadamente deixadas fora do escopo. O próximo trabalho deve partir de testes manuais da Fase F e correções encontradas no navegador, sem presumir que qualquer recurso opcional foi validado visualmente.

## Regras de desenvolvimento

- Desenvolver e testar localmente antes de publicar.
- Não fazer commit ou push sem autorização do responsável pelo projeto.
- Não substituir arquivos sem revisar sua finalidade.
- O servidor valida fase, propriedade, coordenadas, altura, tipo e limite de blocos; o cliente não é autoridade para essas regras.
- Não marcar funcionalidades como concluídas sem teste correspondente.
- Preferir atualizações incrementais e manter backup dos arquivos substituídos.

## Licença

MIT. Consulte [`LICENSE`](./LICENSE).


## Correção da votação e do pódio — dezembro de 2026

O painel de votação durante a apresentação agora é uma camada flutuante sobre o mundo 3D, com prioridade visual e interação própria. Antes, o elemento estava no fluxo normal do quadro, atrás do canvas do Three.js, o que podia impedir que os sete botões fossem vistos ou clicados.

Durante a avaliação:
- o painel de votação fica visível sobre o cenário;
- os botões recebem cliques normalmente;
- a dica central de captura do mouse, hotbar e ferramentas de construção são ocultadas para não cobrir a obra;
- o cursor fica liberado ao começar cada apresentação; para inspecionar a construção, clique no cenário para capturar o mouse e pressione ESC para voltar a votar;
- a votação continua impedindo voto próprio, voto duplicado e notas fora da escala de sete níveis.

Ao terminar a rodada, o mundo 3D também mostra uma ação para voltar ao lobby e abrir o pódio. Se ninguém votar, o resultado informa que não houve avaliações e não apresenta um vencedor fictício com zero pontos.

A suíte automatizada da correção da votação passou com 142 testes naquela atualização; a suíte completa foi ampliada para 153 testes após a Fase F. A validação visual, sonora e multiplayer deve ser confirmada no navegador local.

## Redesign do lobby

A segunda tela (lobby após criar ou entrar em uma sala) recebeu um layout voxel alinhado à tela inicial: cabeçalho de navegação, banner ilustrado com paisagem feita em CSS, cartão de status da sala, votação de temas em destaque, grade de participantes e painel de acesso ao mundo 3D. A página aproveita uma largura maior em monitores e mantém disposição responsiva em tablets e celulares. A paisagem decorativa é local, sem imagens ou serviços externos.

Os elementos funcionais existentes foram preservados: sair da sala, localizar salas pelo diretório, votar em temas, acompanhar estado e resultado da votação, visualizar jogadores, abrir o mundo, consultar o pódio e iniciar nova rodada. O botão de tela cheia do cabeçalho também continua disponível no lobby.


**Validação automatizada do redesign do lobby:** a suíte completa passou com 161 testes e 0 falhas nesta atualização. A aparência final, responsividade e comportamento multiplayer ainda devem ser conferidos no navegador local.


## Polimento visual do mundo 3D

O cenário usa um céu em gradiente low-poly, neblina suave, iluminação de preenchimento e silhuetas de montanhas no horizonte. A praça central recebeu canteiros, bancos, aro decorativo e cristais com animação leve. Esses elementos são apenas cenográficos: não alteram os limites, a propriedade dos terrenos nem a validação de construção do servidor.

Os blocos construíveis usam texturas pixel-art procedurais de 16 × 16 geradas em tempo de execução no navegador, sem baixar imagens ou acessar serviços externos. Os padrões variam conforme o material (madeira, tábuas, pedra, tijolos, areia, folhas, estante, feno, telha, entre outros). O filtro Nearest preserva os pixels nítidos. O piso personalizável dos terrenos permanece liso e com cor sólida, sem texturas.

As texturas e geometrias são descartadas ao fechar o mundo 3D. O custo visual permanece sujeito ao perfil gráfico escolhido nas configurações; recomenda-se validar a fluidez no computador anfitrião e nos clientes da rede local.

## Janela expansível do mundo 3D

Ao abrir **Construir no mundo 3D**, a experiência ocupa toda a área visível do navegador e solicita tela cheia nativa quando o navegador permite. A barra superior oferece três ações: voltar ao lobby, transformar o jogo em janela flutuante ou minimizá-lo.

No modo janela, é possível arrastar a barra superior para posicionar o jogo e usar a alça nativa no canto inferior direito para redimensioná-lo. A posição e o tamanho são lembrados neste navegador. Ao minimizar, a partida continua ativa e pode ser restaurada pela barra no canto inferior direito. O renderer do Three.js acompanha o redimensionamento por `ResizeObserver` e reduz a renderização enquanto a janela está minimizada.


## Diretório de salas na rede local

A tela inicial consulta o diretório de salas do servidor local. As salas são atualizadas automaticamente quando são criadas, recebem jogadores, ficam cheias, mudam de fase ou são encerradas. Cada item mostra o anfitrião, ocupação, participantes conectados, tema/fase e se a entrada está liberada. O jogador entra pelo botão **Entrar**, sem digitar código.

O diretório reúne as salas que existem no mesmo processo de servidor ao qual o navegador está conectado. Na partida LAN, um computador hospeda o servidor e os demais dispositivos acessam o endereço IPv4 dele; não é uma descoberta entre vários servidores independentes iniciados em computadores diferentes. Durante contagem regressiva, construção e avaliação, a entrada permanece bloqueada conforme as regras atuais do jogo; salas cheias também aparecem, mas não aceitam novos jogadores. Salas sem participantes conectados ficam temporariamente marcadas como **Aguardando reconexão** e não aceitam entradas; se todos os jogadores deixarem a sala desconectados e os prazos de reconexão expirarem, ela é removida automaticamente do diretório.
