import { describe, expect, it } from "vitest";
import { seatBias, simulateBatch } from "./simulate";

describe("simulateBatch", () => {
  it("termina todas as partidas de um lote pequeno", () => {
    const result = simulateBatch(3, 30, 1);

    expect(result.matches).toBe(30);
    expect(result.unfinished).toBe(0);
    expect(result.averageTurns).toBeGreaterThan(0);
    expect(result.minTurns).toBeLessThanOrEqual(result.maxTurns);
  });

  it("distribui as vitorias entre os assentos", () => {
    const result = simulateBatch(3, 60, 100);
    const total = Object.values(result.winsBySeat).reduce((a, b) => a + b, 0);

    expect(total).toBe(60);
    expect(Object.keys(result.winsBySeat).length).toBeGreaterThan(1);
  });

  it("e reproduzivel a partir da seed inicial", () => {
    expect(simulateBatch(4, 20, 5)).toEqual(simulateBatch(4, 20, 5));
    expect(simulateBatch(4, 20, 5)).not.toEqual(simulateBatch(4, 20, 6));
  });

  it("funciona com a mesa cheia", () => {
    const result = simulateBatch(6, 15, 3);
    expect(result.unfinished).toBe(0);
  });

  it("acumula estatisticas de todas as partidas", () => {
    const result = simulateBatch(3, 25, 2);

    expect(result.totals.attacks).toBeGreaterThan(0);
    expect(result.totals.turns).toBeGreaterThan(0);
  });
});

describe("seatBias", () => {
  it("fica entre 0 e 1", () => {
    const bias = seatBias(simulateBatch(3, 40, 9), 3);
    expect(bias).toBeGreaterThanOrEqual(0);
    expect(bias).toBeLessThanOrEqual(1);
  });
});
