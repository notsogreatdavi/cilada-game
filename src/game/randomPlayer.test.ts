import { describe, expect, it } from "vitest";
import { isLegal } from "./legal";
import { chooseRandomAction, playRandomMatch } from "./randomPlayer";
import { seedRng } from "./rng";
import { playerToAct, setupGame } from "./state";

describe("chooseRandomAction", () => {
  it("so escolhe acoes legais", () => {
    let state = setupGame(["Ana", "Bia", "Caio"], 5);
    let rng = seedRng(5);

    for (let i = 0; i < 50 && state.phase.kind !== "gameOver"; i++) {
      const actor = playerToAct(state);
      if (!actor) break;

      const [action, next] = chooseRandomAction(state, actor, rng);
      rng = next;
      expect(isLegal(state, actor, action)).toBe(true);
      state = setupGame(["Ana", "Bia", "Caio"], 5);
    }
  });

  it("e deterministico por rng", () => {
    const state = setupGame(["Ana", "Bia", "Caio"], 5);
    const a = chooseRandomAction(state, "p0", seedRng(1));
    const b = chooseRandomAction(state, "p0", seedRng(1));

    expect(a).toEqual(b);
  });

  it("lanca quando o jogador nao tem acao legal", () => {
    const state = setupGame(["Ana", "Bia", "Caio"], 5);
    expect(() => chooseRandomAction(state, "p1", seedRng(1))).toThrow("p1");
  });
});

describe("playRandomMatch", () => {
  it("leva a partida ate o fim", () => {
    const { state, actions } = playRandomMatch(
      setupGame(["Ana", "Bia", "Caio"], 3),
      seedRng(3),
    );

    expect(state.phase.kind).toBe("gameOver");
    expect(actions).toBeGreaterThan(0);
  });

  it("e reproduzivel", () => {
    const run = () =>
      playRandomMatch(setupGame(["Ana", "Bia", "Caio"], 8), seedRng(8));

    expect(run()).toEqual(run());
  });
});
