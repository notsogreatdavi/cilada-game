import { describe, expect, it } from "vitest";
import type { Card } from "../game/cards";
import type { GameEvent } from "../game/events";
import { setupGame, type GameState } from "../game/state";
import { accumulate, bluffRate, challengeAccuracy, emptyStats } from "./stats";

const SPADE: Card = { suit: "spades", rank: "10" };
const FILLER: Card = { suit: "clubs", rank: "3" };

function tableWhere(p0Hand: Card[]): GameState {
  const base = setupGame(["Ana", "Bia", "Caio"], 1);
  return {
    ...base,
    players: base.players.map((p) => (p.id === "p0" ? { ...p, hand: p0Hand } : p)),
  };
}

describe("accumulate", () => {
  it("conta um ataque honesto sem marcar blefe", () => {
    const events: GameEvent[] = [
      { type: "attacked", attacker: "p0", target: "p1", declared: SPADE },
    ];
    const stats = accumulate(emptyStats(), tableWhere([SPADE]), events);

    expect(stats.attacks).toBe(1);
    expect(stats.bluffsAttempted).toBe(0);
  });

  it("detecta o blefe mesmo sem ninguem desafiar", () => {
    const events: GameEvent[] = [
      { type: "attacked", attacker: "p0", target: "p1", declared: SPADE },
    ];
    const stats = accumulate(emptyStats(), tableWhere([FILLER]), events);

    expect(stats.bluffsAttempted).toBe(1);
    expect(bluffRate(stats)).toBe(1);
  });

  it("separa desafio certo de desafio errado", () => {
    const pego = accumulate(emptyStats(), tableWhere([FILLER]), [
      { type: "challenged", challenger: "p1" },
      { type: "revealed", player: "p0", card: SPADE, truthful: false },
    ]);
    expect(pego.bluffsCaught).toBe(1);
    expect(pego.challengesWrong).toBe(0);
    expect(challengeAccuracy(pego)).toBe(1);

    const errado = accumulate(emptyStats(), tableWhere([SPADE]), [
      { type: "challenged", challenger: "p1" },
      { type: "revealed", player: "p0", card: SPADE, truthful: true },
    ]);
    expect(errado.challengesWrong).toBe(1);
    expect(challengeAccuracy(errado)).toBe(0);
  });

  it("soma fichas perdidas por jogador", () => {
    let stats = emptyStats();
    const base = tableWhere([FILLER]);

    stats = accumulate(stats, base, [{ type: "chipLost", player: "p1", remaining: 2 }]);
    stats = accumulate(stats, base, [{ type: "chipLost", player: "p1", remaining: 1 }]);
    stats = accumulate(stats, base, [{ type: "chipLost", player: "p0", remaining: 2 }]);

    expect(stats.chipsLost["p1"]).toBe(2);
    expect(stats.chipsLost["p0"]).toBe(1);
  });

  it("nao muta as estatisticas anteriores", () => {
    const antes = emptyStats();
    accumulate(antes, tableWhere([FILLER]), [{ type: "turnPassed", to: "p1" }]);
    expect(antes.turns).toBe(0);
  });
});
