# Cilada Game

Jogo de cartas de blefe com baralho comum, jogavel no navegador. Renderizacao
3D com three.js.

O nome diz a mecanica: cada turno e uma chance de armar uma cilada para os
outros — declarar uma carta que voce nao tem e torcer para ninguem duvidar.

## Regras base

**Setup:** cada jogador comeca com **5 cartas** na mao e **3 fichas**.

**Turno:** compre 1 carta, execute 1 acao, descarte 1 carta.

A acao e escolhida pelo naipe da carta usada:

| Naipe | Acao |
|---|---|
| Espadas | Atacar um jogador |
| Paus | Roubar uma carta de um jogador |
| Ouros | Trocar uma carta com um jogador |
| Copas | Defender-se de um ataque |

### Ataque e blefe

1. O atacante **declara** a carta em voz alta: "vou te atacar com um 10 de espadas".
2. O alvo pode **acusar blefe** ou aceitar o ataque.
3. Se acusar, o atacante mostra a carta:
   - **Tinha a carta** -> o alvo perde 1 ficha.
   - **Nao tinha** -> o atacante perde 1 ficha.

### Defesa

O alvo pode se defender com uma carta de **copas sem declarar qual e**. Isso permite blefar na defesa.

### Fim de jogo

Um jogador eliminado ao ficar sem fichas. Vence o ultimo de pe.

## Stack

- [Vite](https://vite.dev) + TypeScript
- [three.js](https://threejs.org) para a mesa e as cartas
- [Vitest](https://vitest.dev) para as regras do jogo

Multiplayer: **hotseat local** (todos no mesmo navegador, passando a vez).

## Rodando

```bash
npm install
npm run dev
```

| Script | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento em `localhost:5173` |
| `npm run build` | Typecheck + build de producao em `dist/` |
| `npm run preview` | Serve o build de producao |
| `npm test` | Roda os testes das regras |
| `npm run typecheck` | So o typecheck |

## Estrutura

```
src/
  game/     regras puras do jogo, sem three.js
  render/   cena e objetos three.js
  main.ts   bootstrap
```

A fronteira entre `game/` e `render/` e obrigatoria: as regras precisam ser testaveis sem navegador.
