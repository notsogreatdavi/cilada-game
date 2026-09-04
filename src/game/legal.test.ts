import { describe, expect, it } from "vitest";
import type { Card } from "./cards";
import { isLegal, legalActions } from "./legal";
import { setupGame, type GameState } from "./state";

const SPADE: Card = { suit: "spades", rank: "10" };
const HEART: Card = { suit: "hearts", rank: "7" };
const CLUB: Card = { suit: "clubs", rank: "4" };

function withHand(state: GameState, id: string, hand: Card[]): GameState {
  return {
    ...state,
    players: state.players.map((p) => (p.id === id ? { ...p, hand } : p)),
  };
}

function base(): GameState {
  return setupGame(["Ana", "Bia", "Caio"], 1);
}

describe("legalActions", () => {
  it("so oferece acoes a quem o motor espera", () => {
    const state = base();
    expect(legalActions(state, "p0")).toEqual([{ type: "draw" }]);
    expect(legalActions(state, "p1")).toEqual([]);
  });

  it("permite atacar declarando espada que nao se tem", () => {
    const state = withHand({ ...base(), phase: { kind: "action" } }, "p0", [HEART]);
    const ataques = legalActions(state, "p0").filter((a) => a.type === "attack");

    expect(ataques.length).toBeGreaterThan(0);
    expect(isLegal(state, "p0", { type: "attack", target: "p1", declared: SPADE }))
      .toBe(true);
  });

  it("nao permite roubar sem paus na mao", () => {
    const semPaus = withHand({ ...base(), phase: { kind: "action" } }, "p0", [HEART]);
    expect(legalActions(semPaus, "p0").some((a) => a.type === "steal")).toBe(false);

    const comPaus = withHand({ ...base(), phase: { kind: "action" } }, "p0", [CLUB]);
    expect(isLegal(comPaus, "p0", { type: "steal", target: "p1", card: CLUB }))
      .toBe(true);
  });

  it("nunca oferece a si mesmo como alvo", () => {
    const state = withHand({ ...base(), phase: { kind: "action" } }, "p0", [CLUB]);
    const alvos = legalActions(state, "p0")
      .filter((a) => a.type !== "draw" && "target" in a)
      .map((a) => (a as { target: string }).target);

    expect(alvos).not.toContain("p0");
  });

  it("nao oferece jogador eliminado como alvo", () => {
    const state = withHand(
      {
        ...base(),
        phase: { kind: "action" },
        players: base().players.map((p) =>
          p.id === "p1" ? { ...p, eliminated: true } : p,
        ),
      },
      "p0",
      [CLUB],
    );

    const alvos = legalActions(state, "p0")
      .filter((a) => "target" in a)
      .map((a) => (a as { target: string }).target);

    expect(alvos).not.toContain("p1");
    expect(alvos).toContain("p2");
  });
});

describe("legalActions na defesa", () => {
  const atacado = (hand: Card[]): GameState =>
    withHand(
      {
        ...base(),
        phase: {
          kind: "awaitingDefense",
          attacker: "p0",
          target: "p1",
          declared: SPADE,
        },
      },
      "p1",
      hand,
    );

  it("sem copas na mao, defender e ilegal", () => {
    const state = atacado([SPADE, CLUB]);
    const tipos = legalActions(state, "p1").map((a) => a.type);

    expect(tipos).toEqual(["acceptAttack", "challenge"]);
    expect(isLegal(state, "p1", { type: "defend", card: HEART })).toBe(false);
  });

  it("com copas na mao, defender aparece", () => {
    const state = atacado([HEART, CLUB]);
    expect(isLegal(state, "p1", { type: "defend", card: HEART })).toBe(true);
  });

  it("so o alvo responde ao ataque", () => {
    const state = atacado([HEART]);
    expect(legalActions(state, "p0")).toEqual([]);
    expect(legalActions(state, "p2")).toEqual([]);
  });
});

describe("legalActions no fim da partida", () => {
  it("nao oferece nada", () => {
    const state: GameState = { ...base(), phase: { kind: "gameOver", winner: "p0" } };
    expect(legalActions(state, "p0")).toEqual([]);
  });
});
