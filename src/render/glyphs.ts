import type { Rank, Suit } from "../game/cards";
import type { Bitmap } from "./pixel";

/**
 * Os glifos, pixel a pixel.
 *
 * Sao 17 no total — 4 naipes e 13 valores — em duas escalas. Desenhar a mao
 * custa menos que domar o antialiasing de uma fonte web num canvas de 71px,
 * e cada pixel fica exatamente onde deve.
 */

// --- naipes grandes (11x11), para o centro do As e as figuras --------------

const SPADE_LARGE: Bitmap = [
  ".....X.....",
  "....XXX....",
  "...XXXXX...",
  "..XXXXXXX..",
  ".XXXXXXXXX.",
  "XXXXXXXXXXX",
  "XXXXXXXXXXX",
  ".XXXXXXXXX.",
  "...XX.XX...",
  "....XXX....",
  "...XXXXX...",
];

const HEART_LARGE: Bitmap = [
  ".XXX...XXX.",
  "XXXXX.XXXXX",
  "XXXXXXXXXXX",
  "XXXXXXXXXXX",
  "XXXXXXXXXXX",
  ".XXXXXXXXX.",
  "..XXXXXXX..",
  "...XXXXX...",
  "....XXX....",
  ".....X.....",
  "...........",
];

const DIAMOND_LARGE: Bitmap = [
  ".....X.....",
  "....XXX....",
  "...XXXXX...",
  "..XXXXXXX..",
  ".XXXXXXXXX.",
  "XXXXXXXXXXX",
  ".XXXXXXXXX.",
  "..XXXXXXX..",
  "...XXXXX...",
  "....XXX....",
  ".....X.....",
];

const CLUB_LARGE: Bitmap = [
  "....XXX....",
  "...XXXXX...",
  "...XXXXX...",
  "XX..XXX..XX",
  "XXXX.X.XXXX",
  "XXXXXXXXXXX",
  "XXXXXXXXXXX",
  ".XXX.X.XXX.",
  "....XXX....",
  "...XXXXX...",
  "..XXXXXXX..",
];

// --- naipes pequenos (5x5), para os cantos e os pips ------------------------

// Todos em 5x7.
//
// A linha extra existe para as silhuetas divergirem no TOPO, nao so na
// haste: espadas e paus antes diferiam em uma unica linha, e confundir os
// dois e confundir atacar com roubar.
const SPADE_SMALL: Bitmap = [
  "..X..",
  ".XXX.",
  "XXXXX",
  "XXXXX",
  ".XXX.",
  "..X..",
  ".XXX.",
];

const CLUB_SMALL: Bitmap = [
  "..X..",
  "..X..",
  "XX.XX",
  "XXXXX",
  "..X..",
  "..X..",
  ".XXX.",
];

const HEART_SMALL: Bitmap = [
  "XX.XX",
  "XXXXX",
  "XXXXX",
  "XXXXX",
  ".XXX.",
  ".XXX.",
  "..X..",
];

const DIAMOND_SMALL: Bitmap = [
  "..X..",
  ".XXX.",
  "XXXXX",
  "XXXXX",
  "XXXXX",
  ".XXX.",
  "..X..",
];

export const SUIT_LARGE: Record<Suit, Bitmap> = {
  spades: SPADE_LARGE,
  hearts: HEART_LARGE,
  diamonds: DIAMOND_LARGE,
  clubs: CLUB_LARGE,
};

export const SUIT_SMALL: Record<Suit, Bitmap> = {
  spades: SPADE_SMALL,
  hearts: HEART_SMALL,
  diamonds: DIAMOND_SMALL,
  clubs: CLUB_SMALL,
};

/** Vermelho e a metade quente do baralho. */
export const RED_SUITS: ReadonlySet<Suit> = new Set<Suit>(["hearts", "diamonds"]);

// --- valores (3x5, e o 10 em 7x5) -------------------------------------------

const DIGITS: Record<string, Bitmap> = {
  "1": ["..X", ".XX", "..X", "..X", "..X"],
  "2": ["XXX", "..X", "XXX", "X..", "XXX"],
  "3": ["XXX", "..X", "XXX", "..X", "XXX"],
  "4": ["X.X", "X.X", "XXX", "..X", "..X"],
  "5": ["XXX", "X..", "XXX", "..X", "XXX"],
  "6": ["XXX", "X..", "XXX", "X.X", "XXX"],
  "7": ["XXX", "..X", "..X", "..X", "..X"],
  "8": ["XXX", "X.X", "XXX", "X.X", "XXX"],
  "9": ["XXX", "X.X", "XXX", "..X", "XXX"],
  "0": ["XXX", "X.X", "X.X", "X.X", "XXX"],
  A: [".X.", "X.X", "XXX", "X.X", "X.X"],
  J: ["..X", "..X", "..X", "X.X", "XXX"],
  Q: ["XXX", "X.X", "X.X", "XXX", "..X"],
  K: ["X.X", "X.X", "XX.", "X.X", "X.X"],
};

/** Junta glifos lado a lado com uma coluna vazia entre eles. */
function joinGlyphs(parts: readonly Bitmap[]): Bitmap {
  const height = Math.max(...parts.map((part) => part.length));

  return Array.from({ length: height }, (_, y) =>
    parts.map((part) => part[y] ?? "").join("."),
  );
}

export const RANK_GLYPH: Record<Rank, Bitmap> = {
  "2": DIGITS["2"] as Bitmap,
  "3": DIGITS["3"] as Bitmap,
  "4": DIGITS["4"] as Bitmap,
  "5": DIGITS["5"] as Bitmap,
  "6": DIGITS["6"] as Bitmap,
  "7": DIGITS["7"] as Bitmap,
  "8": DIGITS["8"] as Bitmap,
  "9": DIGITS["9"] as Bitmap,
  "10": joinGlyphs([DIGITS["1"] as Bitmap, DIGITS["0"] as Bitmap]),
  J: DIGITS["J"] as Bitmap,
  Q: DIGITS["Q"] as Bitmap,
  K: DIGITS["K"] as Bitmap,
  A: DIGITS["A"] as Bitmap,
};

// --- figuras (13x17), estilizadas e simples ---------------------------------

const JACK_FIGURE: Bitmap = [
  "....XXXXX....",
  "...XX...XX...",
  "..XX..X..XX..",
  "..X..XXX..X..",
  "..X.XXXXX.X..",
  "..XXXXXXXXX..",
  "...XXXXXXX...",
  "....XXXXX....",
  "...XX...XX...",
  "..XX.....XX..",
  ".XX..XXX..XX.",
  "XX..XXXXX..XX",
  "X..XXXXXXX..X",
  "X.XXXXXXXXX.X",
  "XXXXXXXXXXXXX",
  "XXX.XXXXX.XXX",
  "XX...XXX...XX",
];

const QUEEN_FIGURE: Bitmap = [
  "..X.X.X.X.X..",
  "..XXXXXXXXX..",
  "...XXXXXXX...",
  "..XX.....XX..",
  ".XX..X.X..XX.",
  ".X.........X.",
  ".X...XXX...X.",
  ".XX.......XX.",
  "..XXXXXXXXX..",
  "...XXXXXXX...",
  "..XX.XXX.XX..",
  ".XX..XXX..XX.",
  "XX...XXX...XX",
  "X...XXXXX...X",
  "X..XXXXXXX..X",
  "XXXXXXXXXXXXX",
  "XX.XXXXXXX.XX",
];

const KING_FIGURE: Bitmap = [
  "X.X.XXX.X.X..",
  "XXX.XXX.XXX..",
  ".XXXXXXXXX...",
  ".XXXXXXXXX...",
  "..XX.....XX..",
  ".XX..X.X..XX.",
  ".X.........X.",
  ".X...XXX...X.",
  ".XX..XXX..XX.",
  "..XXXXXXXXX..",
  "...XXXXXXX...",
  "..XXX.X.XXX..",
  ".XXXX.X.XXXX.",
  "XXXXX.X.XXXXX",
  "XXXX..X..XXXX",
  "XXX.XXXXX.XXX",
  "XX..XXXXX..XX",
];

export const FACE_FIGURE: Partial<Record<Rank, Bitmap>> = {
  J: JACK_FIGURE,
  Q: QUEEN_FIGURE,
  K: KING_FIGURE,
};

export function isFaceCard(rank: Rank): boolean {
  return rank in FACE_FIGURE;
}
