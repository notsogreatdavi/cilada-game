import { describe, expect, it } from "vitest";
import { cardId, type Card } from "./cards";
import { applyAction } from "./reducer";
import { playerById, setupGame, type GameState } from "./state";

const TEN_SPADES: Card = { suit: "spades", rank: "10" };
const FILLER: Card = { suit: "clubs", rank: "3" };

const honesto = [TEN_SPADES, FILLER, FILLER, FILLER, FILLER, FILLER];
const blefe = [FILLER, FILLER, FILLER, FILLER, FILLER, FILLER];

/** Ataque de p0 contra p1 declarado, com as fichas da mesa sob controle. */
function underAttack(
  attackerHand: Card[],
  chips: Record<string, number>,
  names = ["Ana", "Bia", "Caio"],
): GameState {
  const base = setupGame(names, 1);

  return {
    ...base,
    players: base.players.map((p) => ({
      ...p,
      hand: p.id === "p0" ? attackerHand : [FILLER, FILLER],
      chips: chips[p.id] ?? 3,
    })),
    phase: { kind: "awaitingDefense", attacker: "p0", target: "p1", declared: TEN_SPADES },
  };
}

describe("eliminacao", () => {
  it("acontece na ultima ficha perdida", () => {
    const { state, events } = applyAction(
      underAttack(honesto, { p1: 1 }),
      { type: "acceptAttack" },
    );

    const bia = playerById(state, "p1");
    expect(bia.chips).toBe(0);
    expect(bia.eliminated).toBe(true);
    expect(events.some((e) => e.type === "eliminated")).toBe(true);
  });

  it("devolve a mao do eliminado ao descarte", () => {
    const { state } = applyAction(underAttack(honesto, { p1: 1 }), {
      type: "acceptAttack",
    });

    expect(playerById(state, "p1").hand).toEqual([]);
    expect(state.discard.filter((c) => cardId(c) === cardId(FILLER)).length)
      .toBeGreaterThanOrEqual(2);
  });

  it("nao acontece enquanto sobrar ficha", () => {
    const { state } = applyAction(underAttack(honesto, { p1: 2 }), {
      type: "acceptAttack",
    });

    expect(playerById(state, "p1").chips).toBe(1);
    expect(playerById(state, "p1").eliminated).toBe(false);
  });

  it("atinge o proprio atacante quando o blefe e desmascarado", () => {
    const { state } = applyAction(underAttack(blefe, { p0: 1 }), {
      type: "challenge",
    });

    expect(playerById(state, "p0").eliminated).toBe(true);
  });

  it("faz o turno pular o assento vazio", () => {
    const quatro = underAttack(honesto, { p1: 1 }, ["Ana", "Bia", "Caio", "Davi"]);
    const { state } = applyAction(quatro, { type: "acceptAttack" });

    expect(state.turn).toBe(2);
    expect(playerById(state, "p1").eliminated).toBe(true);
  });
});

describe("vitoria", () => {
  it("encerra a partida quando sobra um jogador", () => {
    const duelo = underAttack(honesto, { p1: 1, p2: 0 });
    const comCaioForaJa: GameState = {
      ...duelo,
      players: duelo.players.map((p) =>
        p.id === "p2" ? { ...p, eliminated: true, hand: [] } : p,
      ),
    };

    const { state, events } = applyAction(comCaioForaJa, { type: "acceptAttack" });

    expect(state.phase).toEqual({ kind: "gameOver", winner: "p0" });
    expect(events.at(-1)).toEqual({ type: "gameOver", winner: "p0" });
  });

  it("nao aceita mais acoes depois do fim", () => {
    const state: GameState = {
      ...setupGame(["Ana", "Bia", "Caio"], 1),
      phase: { kind: "gameOver", winner: "p0" },
    };

    expect(() => applyAction(state, { type: "draw" })).toThrow("acabou");
  });
});
