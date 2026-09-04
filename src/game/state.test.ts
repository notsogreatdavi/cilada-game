import { describe, expect, it } from "vitest";
import { cardId } from "./cards";
import {
  HAND_SIZE,
  STARTING_CHIPS,
  nextTurn,
  playerById,
  playerToAct,
  setupGame,
} from "./state";

describe("setupGame", () => {
  it("distribui maos, fichas e o resto do monte", () => {
    const state = setupGame(["Ana", "Bia", "Caio", "Davi"], 1);

    expect(state.players).toHaveLength(4);
    for (const player of state.players) {
      expect(player.hand).toHaveLength(HAND_SIZE);
      expect(player.chips).toBe(STARTING_CHIPS);
      expect(player.eliminated).toBe(false);
    }
    expect(state.deck).toHaveLength(52 - 4 * HAND_SIZE);
    expect(state.discard).toHaveLength(0);
    expect(state.phase).toEqual({ kind: "draw" });
  });

  it("nao repete carta entre maos e monte", () => {
    const state = setupGame(["Ana", "Bia", "Caio"], 2);
    const todas = [...state.players.flatMap((p) => p.hand), ...state.deck];

    expect(todas).toHaveLength(52);
    expect(new Set(todas.map(cardId)).size).toBe(52);
  });

  it("e deterministico por seed", () => {
    const a = setupGame(["Ana", "Bia", "Caio"], 7);
    const b = setupGame(["Ana", "Bia", "Caio"], 7);
    const c = setupGame(["Ana", "Bia", "Caio"], 8);

    expect(a).toEqual(b);
    expect(a.players[0]?.hand.map(cardId)).not.toEqual(
      c.players[0]?.hand.map(cardId),
    );
  });

  it("recusa mesa fora de 3 a 6 jogadores", () => {
    expect(() => setupGame(["Ana", "Bia"], 1)).toThrow();
    expect(() => setupGame(["a", "b", "c", "d", "e", "f", "g"], 1)).toThrow();
  });
});

describe("playerToAct", () => {
  it("aponta para o jogador da vez nas fases dele", () => {
    const state = setupGame(["Ana", "Bia", "Caio"], 1);
    expect(playerToAct(state)).toBe("p0");
    expect(playerToAct({ ...state, phase: { kind: "action" } })).toBe("p0");
  });

  it("aponta para o alvo quando o motor espera resposta", () => {
    const state = setupGame(["Ana", "Bia", "Caio"], 1);
    const defending = {
      ...state,
      phase: {
        kind: "awaitingDefense" as const,
        attacker: "p0",
        target: "p2",
        declared: { suit: "spades" as const, rank: "10" as const },
      },
    };

    expect(playerToAct(defending)).toBe("p2");
  });

  it("nao espera ninguem apos o fim da partida", () => {
    const state = setupGame(["Ana", "Bia", "Caio"], 1);
    expect(playerToAct({ ...state, phase: { kind: "gameOver", winner: "p1" } }))
      .toBeNull();
  });
});

describe("nextTurn", () => {
  it("avanca circularmente", () => {
    const state = setupGame(["Ana", "Bia", "Caio"], 1);
    expect(nextTurn(state)).toBe(1);
    expect(nextTurn({ ...state, turn: 2 })).toBe(0);
  });

  it("pula eliminados", () => {
    const state = setupGame(["Ana", "Bia", "Caio"], 1);
    const semBia = {
      ...state,
      players: state.players.map((p) =>
        p.id === "p1" ? { ...p, eliminated: true } : p,
      ),
    };

    expect(nextTurn(semBia)).toBe(2);
  });
});

describe("playerById", () => {
  it("lanca para jogador inexistente", () => {
    const state = setupGame(["Ana", "Bia", "Caio"], 1);
    expect(playerById(state, "p1").name).toBe("Bia");
    expect(() => playerById(state, "p9")).toThrow("p9");
  });
});
