import { describe, expect, it } from "vitest";
import { RANKS } from "../game/cards";
import { pipLayout } from "./cardTexture";

const NUMBERED = RANKS.filter((rank) => !["A", "J", "Q", "K"].includes(rank));

describe("pipLayout", () => {
  it("desenha tantos pips quanto o valor da carta", () => {
    for (const rank of NUMBERED) {
      expect(pipLayout(rank), `valor ${rank}`).toHaveLength(Number(rank));
    }
  });

  it("nao usa pips em As nem nas figuras", () => {
    for (const rank of ["A", "J", "Q", "K"] as const) {
      expect(pipLayout(rank)).toEqual([]);
    }
  });

  it("mantem todos os pips dentro da area central", () => {
    for (const rank of NUMBERED) {
      for (const [x, y] of pipLayout(rank)) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(1);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(1);
      }
    }
  });

  it("e simetrico no eixo vertical da carta", () => {
    const round = (value: number) => Number(value.toFixed(3));
    const sort = (points: number[][]) =>
      [...points].sort((a, b) => (a[1]! - b[1]!) || (a[0]! - b[0]!));

    for (const rank of NUMBERED) {
      const layout = pipLayout(rank).map(([x, y]) => [round(x), round(y)]);
      const mirrored = layout.map(([x, y]) => [round(1 - x!), y!]);

      expect(sort(mirrored), `valor ${rank}`).toEqual(sort(layout));
    }
  });

  it("mantem o setimo pip acima do centro, como numa carta real", () => {
    const seven = pipLayout("7").map(([, y]) => y);
    expect(seven).toContain(0.25);
    expect(seven).not.toContain(0.75);
  });

  it("nao sobrepoe dois pips na mesma posicao", () => {
    for (const rank of NUMBERED) {
      const layout = pipLayout(rank);
      const unique = new Set(layout.map(([x, y]) => `${x},${y}`));

      expect(unique.size, `valor ${rank}`).toBe(layout.length);
    }
  });
});
