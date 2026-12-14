# 🧱 Voxel Build Battle (Browser Edition)

Um jogo multiplayer de competição de construção em 3D estilo *Minecraft*, jogável diretamente pelo navegador sem necessidade de downloads ou plugins.

![Status do Projeto](https://img.shields.io/badge/Status-Em%20Desenvolvimento-yellow)
![Licença](https://img.shields.io/badge/Licen%C3%A7a-MIT-blue)

## 🎮 Sobre o Jogo

Inspirado nos famosos minigames de servidores de *Minecraft*, o **Voxel Build Battle** coloca a criatividade e a velocidade dos jogadores à prova em partidas rápidas:

1. **Lobby & Salas:** Jogadores entram em uma sala compartilhada em tempo real.
2. **Sorteio de Tema:** Um tema aleatório é escolhido para a rodada (ex: *Castelo Medieval*, *Nave Espacial*, *Dragão*).
3. **Fase de Construção:** Todos têm **5 minutos** em suas próprias parcelas (plots) isoladas para construir usando uma paleta variada de blocos e ferramentas básicas.
4. **Fase de Votação:** Ao fim do tempo, os jogadores são teleportados de parcela em parcela para avaliar as construções dos oponentes com notas (de *Terrível* a *Lendário*).
5. **Pódio:** O jogador com a maior pontuação vence a partida!

---

## ✨ Funcionalidades Planejadas (MVP)

- [ ] **Motor Voxel 3D no Navegador:** Renderização otimizada de blocos com iluminação básica e texturas pixeladas.
- [ ] **Multiplayer em Tempo Real:** Sincronização instantânea de colocação/quebra de blocos e movimentação de avatares.
- [ ] **Sistema de Salas (Lobbies):** Criação de salas privadas com código de convite ou matchmaking rápido.
- [ ] **Ferramentas de Construção:** Seleção de blocos (hotbar), modo voo (fly), preenchimento rápido (fill) e desfazer (undo).
- [ ] **Ciclo de Partida Automatizado:** Temporizador sincronizado entre lobby, sorteio de temas, construção e votação.
- [ ] **Chat em Tempo Real:** Comunicação entre os jogadores durante o lobby e a votação.

---

## 🛠️ Stack Tecnológica (Sugestão de Arquitetura)

- **Frontend / Renderização 3D:** HTML5, CSS3, TypeScript, [Three.js](https://threejs.org/) (ou Babylon.js)
- **Multiplayer / Rede:** [Socket.io](https://socket.io/) ou [Colyseus](https://colyseus.io/) (ideal para jogos autoritativos em Node.js)
- **Backend:** Node.js + Express
- **Infraestrutura / Deploy:** Vercel / Render / Railway

---

## 🚀 Como Rodar Localmente

```bash
# 1. Clone o repositório
git clone [https://github.com/seu-usuario/voxel-build-battle.git](https://github.com/seu-usuario/voxel-build-battle.git)

# 2. Acesse a pasta do projeto
cd voxel-build-battle

# 3. Instale as dependências
npm install

# 4. Inicie o servidor de desenvolvimento
npm run dev
