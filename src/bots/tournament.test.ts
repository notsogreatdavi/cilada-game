import { describe, expect, it } from "vitest";
import { runMatchup } from "./tournament";

/**
 * Trava a forca relativa dos bots.
 *
 * Sem isto, uma heuristica "que parece mais esperta" pode deixar o bot mais
 * fraco sem ninguem notar — foi exatamente o que aconteceu na primeira versao
 * do ardiloso, que perdia para o cauteloso.
 */

/** Numa mesa de 3, um jogador sem vantagem ganha um terco das partidas. */
const BASELINE = 1 / 3;
const MATCHES = 240;

describe("forca dos bots", () => {
  it("os que pensam vencem o aleatorio com folga", () => {
    for (const level of ["cauteloso", "ardiloso"] as const) {
      const result = runMatchup(level, "aleatorio", MATCHES);
      expect(result.winRate, level).toBeGreaterThan(BASELINE * 1.6);
    }
  });

  it("o ardiloso leva vantagem sobre o cauteloso", () => {
    const ardiloso = runMatchup("ardiloso", "cauteloso", MATCHES);
    const cauteloso = runMatchup("cauteloso", "ardiloso", MATCHES);

    expect(ardiloso.winRate).toBeGreaterThan(BASELINE);
    expect(ardiloso.winRate).toBeGreaterThan(cauteloso.winRate);
  });

  it("o aleatorio contra si mesmo fica na media", () => {
    const result = runMatchup("aleatorio", "aleatorio", MATCHES);

    expect(result.winRate).toBeGreaterThan(BASELINE - 0.12);
    expect(result.winRate).toBeLessThan(BASELINE + 0.12);
  });

  it("os que pensam blefam bem menos que o aleatorio", () => {
    const aleatorio = runMatchup("aleatorio", "aleatorio", MATCHES);
    const pensante = runMatchup("ardiloso", "ardiloso", MATCHES);

    expect(pensante.bluffRate).toBeLessThan(aleatorio.bluffRate);
  });

  it("toda partida do torneio termina", () => {
    const result = runMatchup("ardiloso", "cauteloso", 60);
    expect(result.challengerWins).toBeGreaterThanOrEqual(0);
    expect(result.averageTurns).toBeGreaterThan(0);
  });
});
