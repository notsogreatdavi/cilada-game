# CHANGELOG

## 2026-09-04

### Setup inicial do repositorio

- `git init` em `~/10-19_dev/11_pessoal/11.13_card-game/` com branch `main`.
- Projeto Vite + TypeScript + three.js criado do zero.
- Estrutura `src/game/` (regras puras) separada de `src/render/` (three.js). Motivo tecnico: manter as regras testaveis com Vitest sem depender de navegador ou WebGL.
- `.claude/` adicionado ao `.gitignore` antes do primeiro commit, garantindo que nunca seja rastreado.
- Regras do jogo transcritas para o `README.md` a partir da conversa original de onde o jogo surgiu.
- Commits configurados sem trailer de co-autoria do Claude.

Pendente: motor de regras em `src/game/` e renderizacao das cartas.
