import { describe, expect, it } from "vitest";
import { RANKS, SUITS } from "../game/cards";
import {
  FACE_FIGURE,
  RANK_GLYPH,
  RED_SUITS,
  SUIT_LARGE,
  SUIT_SMALL,
  isFaceCard,
} from "./glyphs";
import { bitmapSize, parseBitmap } from "./pixel";

describe("cobertura dos glifos", () => {
  it("tem um glifo para cada valor", () => {
    for (const rank of RANKS) {
      expect(RANK_GLYPH[rank], `valor ${rank}`).toBeDefined();
      expect(parseBitmap(RANK_GLYPH[rank]).length).toBeGreaterThan(0);
    }
  });

  it("tem naipe grande e pequeno para os quatro naipes", () => {
    for (const suit of SUITS) {
      expect(parseBitmap(SUIT_LARGE[suit]).length).toBeGreaterThan(0);
      expect(parseBitmap(SUIT_SMALL[suit]).length).toBeGreaterThan(0);
    }
  });

  it("tem figura para J, Q e K, e so para eles", () => {
    expect(Object.keys(FACE_FIGURE).sort()).toEqual(["J", "K", "Q"]);
    expect(isFaceCard("J")).toBe(true);
    expect(isFaceCard("10")).toBe(false);
    expect(isFaceCard("A")).toBe(false);
  });
});

describe("dimensoes", () => {
  it("mantem os naipes pequenos em 5x7", () => {
    for (const suit of SUITS) {
      expect(bitmapSize(SUIT_SMALL[suit]), suit).toEqual({ width: 5, height: 7 });
    }
  });

  it("da haste a espadas e paus, para nao confundir com ouros e copas", () => {
    for (const suit of ["spades", "clubs"] as const) {
      expect(SUIT_SMALL[suit].at(-1), suit).toBe(".XXX.");
    }
    for (const suit of ["hearts", "diamonds"] as const) {
      expect(SUIT_SMALL[suit].at(-1), suit).not.toBe(".XXX.");
    }
  });

  /**
   * A regressao que motivou o redesenho: os dois bitmaps diferiam numa
   * unica linha, e confundir espadas com paus e confundir atacar com roubar.
   */
  it("separa espadas de paus em varias linhas, nao so numa", () => {
    const spades = SUIT_SMALL.spades;
    const clubs = SUIT_SMALL.clubs;

    const diferentes = spades.filter((row, i) => row !== clubs[i]).length;
    expect(diferentes).toBeGreaterThanOrEqual(3);
  });

  it("separa o topo de espadas do topo de paus", () => {
    // O terco superior e o que se ve primeiro num pip pequeno.
    expect(SUIT_SMALL.spades.slice(0, 3)).not.toEqual(SUIT_SMALL.clubs.slice(0, 3));
  });

  it("mantem os naipes grandes em 11x11", () => {
    for (const suit of SUITS) {
      expect(bitmapSize(SUIT_LARGE[suit]), suit).toEqual({ width: 11, height: 11 });
    }
  });

  it("mantem os valores com 5 de altura", () => {
    for (const rank of RANKS) {
      expect(bitmapSize(RANK_GLYPH[rank]).height, rank).toBe(5);
    }
  });

  it("desenha o 10 mais largo que os demais", () => {
    expect(bitmapSize(RANK_GLYPH["10"]).width).toBe(7);
    expect(bitmapSize(RANK_GLYPH["9"]).width).toBe(3);
  });

  it("mantem as figuras no mesmo tamanho", () => {
    const sizes = Object.values(FACE_FIGURE).map((figure) => bitmapSize(figure!));
    expect(new Set(sizes.map((s) => `${s.width}x${s.height}`)).size).toBe(1);
  });
});

describe("naipes vermelhos", () => {
  it("sao copas e ouros", () => {
    expect(RED_SUITS.has("hearts")).toBe(true);
    expect(RED_SUITS.has("diamonds")).toBe(true);
    expect(RED_SUITS.has("spades")).toBe(false);
    expect(RED_SUITS.has("clubs")).toBe(false);
  });
});
