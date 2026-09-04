import { describe, expect, it } from "vitest";
import { isLegal } from "../game/legal";
import { seedRng } from "../game/rng";
import { playerToAct, setupGame } from "../game/state";
import { chooseActionFor, playBotMatch } from "./play";
import { randomBot } from "./random";

describe("randomBot", () => {
  it("so escolhe acoes legais", () => {
    const state = setupGame(["Ana", "Bia", "Caio"], 5);
    let rng = seedRng(5);

    for (let i = 0; i < 50; i++) {
      const [action, next] = chooseActionFor(randomBot, state, "p0", rng);
      rng = next;
      expect(isLegal(state, "p0", action)).toBe(true);
    }
  });

  it("e deterministico por rng", () => {
    const state = setupGame(["Ana", "Bia", "Caio"], 5);
    const a = chooseActionFor(randomBot, state, "p0", seedRng(1));
    const b = chooseActionFor(randomBot, state, "p0", seedRng(1));

    expect(a).toEqual(b);
  });

  it("lanca quando o jogador nao tem acao legal", () => {
    const state = setupGame(["Ana", "Bia", "Caio"], 5);
    expect(() => chooseActionFor(randomBot, state, "p1", seedRng(1))).toThrow("p1");
  });
});

describe("playBotMatch", () => {
  it("leva a partida ate o fim", () => {
    const { state, actions } = playBotMatch(
      setupGame(["Ana", "Bia", "Caio"], 3),
      () => randomBot,
      seedRng(3),
    );

    expect(state.phase.kind).toBe("gameOver");
    expect(actions).toBeGreaterThan(0);
    expect(playerToAct(state)).toBeNull();
  });

  it("e reproduzivel", () => {
    const run = () =>
      playBotMatch(setupGame(["Ana", "Bia", "Caio"], 8), () => randomBot, seedRng(8));

    expect(run()).toEqual(run());
  });
});
