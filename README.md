# Cilada Game

Jogo de cartas de blefe com baralho comum, jogavel no navegador. Renderizacao
3D com three.js.

O nome diz a mecanica: cada turno e uma chance de armar uma cilada para os
outros: declarar uma carta que voce nao tem e torcer para ninguem duvidar.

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

## Jogar

**Online:** https://notsogreatdavi.github.io/cilada-game

**Local:**

```bash
npm install
npm run dev
```

Na tela inicial, aperte qualquer tecla e escolha quantos jogadores e quantos
adversarios automaticos. Com mais de um humano o jogo pede o dispositivo a
cada turno: sem isso nao existe blefe.

Na mesa da para clicar direto: no monte para comprar, numa carta da mao para
agir com ela, e na mao de um oponente para escolhe-lo como alvo. Atacar por
uma espada da mao e sempre honesto; para blefar, use o botao `atacar`, que
abre o painel com as treze espadas.

| Script | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento em `localhost:5173` |
| `npm run build` | Typecheck + build de producao em `dist/` |
| `npm run build:pages` | Build com a base do GitHub Pages |
| `npm run build:itch` | Gera `cilada-game-itch.zip` para subir no itch.io |
| `npm run preview` | Serve o build de producao |
| `npm test` | Roda os testes |
| `npm run typecheck` | So o typecheck |
| `npm run assets` | Regenera as imagens de compartilhamento |

`/cards.html` mostra as 52 cartas e os selos usados nos avisos, e onde se
confere a arte sem abrir o jogo.

As imagens de compartilhamento (cartao social, icone de toque e favicon)
saem da mesma arte: `npm run assets` compoe tudo em `/social.html` e grava
os PNGs em `public/`. Nenhuma versao paralela da marca para manter em
sincronia: regenerar apos mexer em paleta, glifos ou marca.

## Estrutura

```
src/
  game/     regras puras, sem three.js e sem DOM
  bots/     adversarios automaticos e medicao de balanceamento
  render/   cena, cartas e texturas
  app/      interface, ritmo e som
  main.ts   bootstrap
```

A fronteira entre `game/` e o resto e obrigatoria: as regras precisam ser
testaveis sem navegador. Os bots recebem `PlayerView`, nunca `GameState`: com a mao alheia fora do argumento, trapacear fica impossivel por construcao.
