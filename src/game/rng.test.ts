import { describe, expect, it } from "vitest";
import { nextFloat, nextInt, pick, seedRng } from "./rng";

describe("rng", () => {
  it("produz a mesma sequencia para a mesma seed", () => {
    const draw = (seed: number) => {
      let rng = seedRng(seed);
      return Array.from({ length: 10 }, () => {
        const [value, next] = nextFloat(rng);
        rng = next;
        return value;
      });
    };

    expect(draw(42)).toEqual(draw(42));
    expect(draw(42)).not.toEqual(draw(43));
  });

  it("mantem nextFloat dentro de [0, 1)", () => {
    let rng = seedRng(7);
    for (let i = 0; i < 1000; i++) {
      const [value, next] = nextFloat(rng);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
      rng = next;
    }
  });

  it("mantem nextInt dentro de [0, max)", () => {
    let rng = seedRng(99);
    for (let i = 0; i < 1000; i++) {
      const [value, next] = nextInt(rng, 5);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(5);
      expect(Number.isInteger(value)).toBe(true);
      rng = next;
    }
  });

  it("nao devolve o mesmo estado duas vezes seguidas", () => {
    const [, a] = nextFloat(seedRng(1));
    const [, b] = nextFloat(a);
    expect(a).not.toBe(b);
  });

  it("pick escolhe um elemento da lista e recusa lista vazia", () => {
    const [item] = pick(["a", "b", "c"], seedRng(3));
    expect(["a", "b", "c"]).toContain(item);
    expect(() => pick([], seedRng(3))).toThrow();
  });
});
