# 🧱 Voxel Build Battle (Browser Edition)

Um jogo de construção e competição em 3D, inspirado em minigames de Build Battle, executado localmente e acessado pelo navegador. Os jogadores entram em salas, escolhem um tema, constroem com blocos e votam nas criações dos participantes.

![Status do Projeto](https://img.shields.io/badge/Status-Em%20desenvolvimento-yellow)
![Licença](https://img.shields.io/badge/Licença-MIT-blue)
![Execução](https://img.shields.io/badge/Execução-Local-blue)

> **Escopo atual:** o jogo roda no computador que inicia o servidor. O multiplayer já foi testado entre duas abas/janelas do navegador no mesmo computador. Acesso por outros computadores da rede e partidas pela internet não fazem parte da versão atual.

---

## 🎮 Sobre o Jogo

O **Voxel Build Battle** é um jogo multiplayer local de construção em blocos 3D. A proposta é reunir jogadores em uma sala, escolher um tema entre três opções, construir em terrenos individuais e votar nas construções dos adversários.

### Ciclo planejado de uma partida

1. **Lobby e salas:** jogadores criam uma sala local ou entram usando um código de convite.
2. **Votação do tema:** o jogo apresenta três opções; cada participante vota em uma. O tema mais votado vence e, em caso de empate, a escolha é sorteada entre as opções empatadas.
3. **Construção:** cada participante recebe um terreno individual e constrói dentro do tempo da rodada, usando uma hotbar de blocos.
4. **Apresentação e votação:** as construções são exibidas sem revelar seus autores. Cada jogador avalia as construções dos demais, sem votar na própria.
5. **Resultado e pódio:** as notas são contabilizadas e o jogo apresenta os vencedores.

As etapas acima descrevem o funcionamento pretendido. Consulte a seção **Estado do desenvolvimento** para distinguir o que já foi testado do que ainda está planejado.

---

## ✅ Estado do desenvolvimento

| Funcionalidade | Estado | Observações |
|---|---|---|
| Servidor local e acesso pelo navegador | ✅ Testado | Aplicação acessível em `http://127.0.0.1:3000`. |
| Criação de salas por código | ✅ Testado | Código de sala gerado pelo servidor. |
| Entrada em sala por código | ✅ Testado | Entrada validada com uma segunda janela/aba. |
| Lobby em tempo real | ✅ Testado | O primeiro navegador atualizou de 1/8 para 2/8 jogadores. |
| Identificação do anfitrião | ✅ Testado | O criador aparece como anfitrião. |
| Mundo 3D com Three.js | ✅ Testado | Cenário voxel renderizado no navegador. |
| Movimento em primeira pessoa | ✅ Testado | Teclas W, A, S e D e câmera pelo mouse. A orientação do movimento foi corrigida e testada pelo usuário. |
| Hotbar e construção com blocos | 🧪 Em teste | Atualização da Etapa 3 aplicada para testar seleção, colocação e remoção de blocos. Ainda não marcar como concluída até validar no navegador. |
| Terrenos individuais e construções sincronizadas | ⬜ Planejado | Próxima etapa após validar a construção básica. |
| Votação entre três temas | ⬜ Planejado | Ainda não implementada. |
| Cronômetro sincronizado | ⬜ Planejado | Ainda não implementado. |
| Apresentação e votação das construções | ⬜ Planejado | Ainda não implementadas. |
| Pontuação e pódio | ⬜ Planejado | Ainda não implementados. |
| Chat | ⬜ Planejado | Funcionalidade futura. |

### Testes já realizados

- Os cinco testes automatizados do gerenciamento de salas passaram (`npm test`: 5 aprovados, 0 falhas).
- Duas janelas do navegador entraram na mesma sala e visualizaram os dois jogadores no lobby.
- O mundo 3D abriu no navegador e permitiu movimentação em primeira pessoa.
- O cálculo da direção de movimento foi ajustado para acompanhar a orientação horizontal da câmera.

Os testes automatizados mencionados cobrem o gerenciamento de salas; eles não significam que todas as funcionalidades do jogo estejam concluídas.

---

## 🕹️ Controles atuais do mundo

| Ação | Controle |
|---|---|
| Avançar | `W` |
| Recuar | `S` |
| Deslocar à esquerda | `A` |
| Deslocar à direita | `D` |
| Olhar ao redor | Mouse |
| Aumentar velocidade | `Shift` |
| Liberar o cursor | `Esc` |

Os controles de construção da Etapa 3 devem ser confirmados durante os testes da versão correspondente.

---

## 🛠️ Tecnologias

- **Frontend:** HTML, CSS e JavaScript.
- **Renderização 3D:** Three.js.
- **Servidor local:** Node.js e Express.
- **Comunicação em tempo real:** Socket.IO.
- **Testes:** Node.js Test Runner (`node --test`).

Não há dependência planejada de hospedagem em nuvem, banco de dados externo, autenticação externa ou APIs remotas para executar uma partida local.

---

## 💻 Como executar localmente

### Requisitos

- Windows, macOS ou Linux.
- Node.js e npm instalados ou disponibilizados por uma distribuição portátil.
- Acesso à internet durante a instalação inicial das dependências (`npm install`). Depois que as dependências estiverem instaladas, o servidor e a partida local não precisam consultar serviços externos.

### Instalação

1. Clone o repositório ou abra a pasta do projeto:

   ```bash
   git clone https://github.com/DaviFariass/Build-battle.git
   cd Build-battle
   ```

2. Instale as dependências:

   ```bash
   npm install
   ```

3. Execute os testes:

   ```bash
   npm test
   ```

4. Inicie o servidor de desenvolvimento:

   ```bash
   npm run dev
   ```

5. Abra no navegador:

   ```text
   http://127.0.0.1:3000
   ```

Para encerrar o servidor, volte ao terminal e pressione `Ctrl + C`.

### Observação para Windows com inspeção de certificados

Em redes gerenciadas que apresentam o erro `SELF_SIGNED_CERT_IN_CHAIN` durante `npm install`, o Node.js pode ser configurado para usar os certificados confiáveis do Windows na sessão atual do PowerShell:

```powershell
$env:NODE_USE_SYSTEM_CA = "1"
npm install
```

Essa configuração mantém a validação de certificados habilitada. Não use opções que desativem a verificação SSL/TLS.

---

## 🗺️ Próximas etapas

1. **Concluir os testes da construção:** validar seleção de blocos, prévia de posicionamento, colocação e remoção.
2. **Terrenos individuais:** criar uma parcela isolada para cada jogador.
3. **Sincronização das construções:** transmitir ao servidor as alterações de blocos e atualizar os outros participantes.
4. **Votação do tema:** apresentar três opções e contabilizar os votos.
5. **Partida cronometrada:** controlar o início e o fim da construção de forma sincronizada.
6. **Apresentação e votação:** visitar as construções e impedir voto na própria criação ou votos duplicados.
7. **Resultado:** calcular as pontuações e exibir o pódio.
8. **Polimento:** melhorar interface, desempenho, efeitos sonoros e experiência de jogo.

---

## 📌 Regras de desenvolvimento do projeto

- O desenvolvimento e os testes devem ocorrer primeiro localmente.
- Não fazer commit ou push sem autorização explícita do responsável pelo projeto.
- Não substituir arquivos existentes sem verificar seu conteúdo e sua finalidade.
- Implementar e testar uma etapa por vez, preservando as funcionalidades já validadas.
- Não marcar uma funcionalidade como concluída antes de testá-la no navegador e, quando aplicável, em mais de uma janela.

---

## 📄 Licença

Este projeto utiliza a licença MIT. Consulte o arquivo [`LICENSE`](./LICENSE) para ver o texto completo.
