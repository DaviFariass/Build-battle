# Atualização — Polimento visual do Build Battle

Esta atualização é incremental e foi preparada sobre o ZIP mais recente enviado.

## O que mudou

- Céu do mundo 3D em gradiente low-poly, com neblina atmosférica e luz de preenchimento.
- Silhuetas de montanhas no horizonte e brilho suave no sol.
- Praça central mais trabalhada com canteiros, bancos, aro decorativo e cristais animados.
- Texturas pixel-art procedurais de 16 × 16 para os 39 blocos, com padrões adequados por família de material. As texturas são criadas no navegador; não há imagens externas.
- Miniaturas do inventário com detalhes adicionais para bétula, madeira escura, areia, neve, pedra polida, ardósia, ouro, lã e argila.
- Acabamento de hotbar, botões de ferramentas e inventário refinado.
- Limpeza explícita de texturas e materiais ao sair do mundo.

## O que foi preservado

- O piso dos terrenos continua usando somente cores sólidas, sem texturas.
- Dimensões dos plots, limite de blocos, colisões, regras do servidor, multiplayer, chat, diretório de salas, votação e cronômetros não foram alterados.
- Nenhuma dependência foi adicionada.

## Validação executada

- `node --check public/world.js`: aprovado.
- `npm test`: 189 testes aprovados, 0 falhas.
- Os testes desta atualização verificam presença das texturas procedurais, padrões por família, gradiente de céu, elementos decorativos, piso sólido e descarte de recursos.

## Instalação

Extraia o ZIP na raiz da pasta `Build-battle`, substituindo os arquivos. O pacote contém apenas arquivos alterados e a documentação; não contém `.git` nem `node_modules`.
