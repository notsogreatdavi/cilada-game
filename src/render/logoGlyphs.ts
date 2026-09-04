import type { Bitmap } from "./pixel";

/**
 * Letras do letreiro, desenhadas a mao.
 *
 * `pixelText` limiariza a fonte do sistema — otimo para texto corrido, mas
 * um logo feito assim seria so "texto grande", com a forma das letras vinda
 * da fonte. Sao apenas 8 glifos para "CILADA GAME", entao desenhar se paga:
 * foi o alfabeto completo com acentos, de 50 glifos, que nao se pagava.
 *
 * Sete por nove, com traco de dois pixels para o letreiro ter peso.
 */

const C: Bitmap = [
  ".XXXXX.",
  "XX...XX",
  "XX....X",
  "XX.....",
  "XX.....",
  "XX.....",
  "XX....X",
  "XX...XX",
  ".XXXXX.",
];

const I: Bitmap = [
  "XXXXXXX",
  "..XXX..",
  "..XXX..",
  "..XXX..",
  "..XXX..",
  "..XXX..",
  "..XXX..",
  "..XXX..",
  "XXXXXXX",
];

const L: Bitmap = [
  "XX.....",
  "XX.....",
  "XX.....",
  "XX.....",
  "XX.....",
  "XX.....",
  "XX.....",
  "XX....X",
  "XXXXXXX",
];

const A: Bitmap = [
  "..XXX..",
  ".XX.XX.",
  "XX...XX",
  "XX...XX",
  "XXXXXXX",
  "XX...XX",
  "XX...XX",
  "XX...XX",
  "XX...XX",
];

const D: Bitmap = [
  "XXXXX..",
  "XX..XX.",
  "XX...XX",
  "XX...XX",
  "XX...XX",
  "XX...XX",
  "XX...XX",
  "XX..XX.",
  "XXXXX..",
];

const G: Bitmap = [
  ".XXXXX.",
  "XX...XX",
  "XX.....",
  "XX.....",
  "XX.XXXX",
  "XX...XX",
  "XX...XX",
  "XX...XX",
  ".XXXXX.",
];

const M: Bitmap = [
  "XX...XX",
  "XXX.XXX",
  "XXXXXXX",
  "XX.X.XX",
  "XX.X.XX",
  "XX...XX",
  "XX...XX",
  "XX...XX",
  "XX...XX",
];

const E: Bitmap = [
  "XXXXXXX",
  "XX.....",
  "XX.....",
  "XX.....",
  "XXXXXX.",
  "XX.....",
  "XX.....",
  "XX.....",
  "XXXXXXX",
];

export const LOGO_LETTERS: Record<string, Bitmap> = {
  C, I, L, A, D, G, M, E,
};

export const LOGO_LETTER_WIDTH = 7;
export const LOGO_LETTER_HEIGHT = 9;

/** True quando toda letra da palavra tem glifo. Espaco conta como vazio. */
export function canRender(word: string): boolean {
  return [...word.toUpperCase()].every(
    (letter) => letter === " " || letter in LOGO_LETTERS,
  );
}
