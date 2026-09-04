import { describe, expect, it } from "vitest";
import type { Action } from "./actions";
import { cardId } from "./cards";
import type { GameEvent } from "./events";
import { legalActions } from "./legal";
import { nextInt, seedRng } from "./rng";
import { applyAction } from "./reducer";
import {
  HAND_SIZE,
  playerToAct,
  setupGame,
  type GameState,
} from "./state";

interface Match {
  state: GameState;
  events: GameEvent[];
  turns: number;
}

/**
 * Joga uma partida inteira escolhendo acoes legais ao acaso. Nao e um bot:
 * serve para provar que nenhuma sequencia de acoes validas trava o motor.
 */
function playRandomMatch(seed: number, maxTurns = 2000): Match {
  let state = setupGame(["Ana", "Bia", "Caio", "Davi"], seed);
  let rng = seedRng(seed + 1);
  const events: GameEvent[] = [];
  let turns = 0;

  while (state.phase.kind !== "gameOver" && turns < maxTurns) {
    const actor = playerToAct(state);
    if (!actor) break;

    const legal = legalActions(state, actor);
    expect(legal.length).toBeGreaterThan(0);

    const [index, next] = nextInt(rng, legal.length);
    rng = next;

    const result = applyAction(state, legal[index] as Action);
    state = result.state;
    events.push(...result.events);
    turns++;
  }

  return { state, events, turns };
}

describe("partida completa", () => {
  it("termina com um vencedor", () => {
    const { state, events, turns } = playRandomMatch(1);

    expect(state.phase).toMatchObject({ kind: "gameOver" });
    expect(turns).toBeLessThan(2000);
    expect(events.at(-1)?.type).toBe("gameOver");
  });

  it("deixa exatamente um jogador de pe, e e o vencedor", () => {
    const { state } = playRandomMatch(1);
    if (state.phase.kind !== "gameOver") throw new Error("partida nao terminou");

    const vivos = state.players.filter((p) => !p.eliminated);
    expect(vivos).toHaveLength(1);
    expect(vivos[0]?.id).toBe(state.phase.winner);
    expect(vivos[0]?.chips).toBeGreaterThan(0);
  });

  it("termina em varias seeds diferentes", () => {
    for (const seed of [2, 3, 4, 5, 6, 7, 8, 9]) {
      expect(playRandomMatch(seed).state.phase.kind).toBe("gameOver");
    }
  });

  it("e reproduzivel: mesma seed, mesma partida", () => {
    const a = playRandomMatch(11);
    const b = playRandomMatch(11);

    expect(a.state).toEqual(b.state);
    expect(a.events).toEqual(b.events);
    expect(playRandomMatch(12).events).not.toEqual(a.events);
  });
});

describe("invariantes ao longo de uma partida", () => {
  it("nunca perde nem duplica carta", () => {
    let state = setupGame(["Ana", "Bia", "Caio", "Davi"], 21);
    let rng = seedRng(99);

    const contar = (s: GameState) => [
      ...s.players.flatMap((p) => p.hand),
      ...s.deck,
      ...s.discard,
      ...s.burned,
    ];

    expect(contar(state)).toHaveLength(52);

    for (let i = 0; i < 400 && state.phase.kind !== "gameOver"; i++) {
      const actor = playerToAct(state);
      if (!actor) break;

      const legal = legalActions(state, actor);
      const [index, next] = nextInt(rng, legal.length);
      rng = next;
      state = applyAction(state, legal[index] as Action).state;

      const todas = contar(state);
      expect(todas).toHaveLength(52);
      expect(new Set(todas.map(cardId)).size).toBe(52);
    }
  });

  it("devolve toda mao ativa a 5 cartas no inicio de cada turno", () => {
    let state = setupGame(["Ana", "Bia", "Caio"], 33);
    let rng = seedRng(33);

    for (let i = 0; i < 300 && state.phase.kind !== "gameOver"; i++) {
      if (state.phase.kind === "draw") {
        for (const player of state.players) {
          if (!player.eliminated) expect(player.hand).toHaveLength(HAND_SIZE);
        }
      }

      const actor = playerToAct(state);
      if (!actor) break;
      const legal = legalActions(state, actor);
      const [index, next] = nextInt(rng, legal.length);
      rng = next;
      state = applyAction(state, legal[index] as Action).state;
    }
  });

  it("nunca deixa fichas negativas", () => {
    const { state } = playRandomMatch(44);
    for (const player of state.players) {
      expect(player.chips).toBeGreaterThanOrEqual(0);
    }
  });
});
