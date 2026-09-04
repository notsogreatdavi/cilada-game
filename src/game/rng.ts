/**
 * PRNG deterministico (mulberry32).
 *
 * O reducer e puro, entao o gerador nao pode guardar estado proprio: cada
 * chamada recebe o estado e devolve o proximo junto com o valor. E isso que
 * torna uma partida reproduzivel a partir de uma seed.
 */

export type Rng = number;

export function seedRng(seed: number): Rng {
  return seed >>> 0;
}

/** Devolve [valor em [0,1), proximo estado]. */
export function nextFloat(rng: Rng): [number, Rng] {
  const next = (rng + 0x6d2b79f5) >>> 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [value, next];
}

/** Devolve [inteiro em [0, max), proximo estado]. */
export function nextInt(rng: Rng, max: number): [number, Rng] {
  const [value, next] = nextFloat(rng);
  return [Math.floor(value * max), next];
}

export function pick<T>(items: readonly T[], rng: Rng): [T, Rng] {
  if (items.length === 0) throw new Error("pick: lista vazia");
  const [index, next] = nextInt(rng, items.length);
  return [items[index] as T, next];
}
