import { describe, expect, it } from "vitest";
import {
  LOGO_LETTERS,
  LOGO_LETTER_HEIGHT,
  LOGO_LETTER_WIDTH,
  canRender,
} from "./logoGlyphs";
import { bitmapSize, parseBitmap } from "./pixel";

describe("letras do letreiro", () => {
  it("cobrem CILADA GAME", () => {
    expect(canRender("CILADA GAME")).toBe(true);
  });

  it("recusam letra sem glifo", () => {
    expect(canRender("CILADA GAMES")).toBe(false);
    expect(canRender("XYZ")).toBe(false);
  });

  it("nao carregam glifo que ninguem usa", () => {
    const usadas = new Set([..."CILADAGAME"]);
    for (const letter of Object.keys(LOGO_LETTERS)) {
      expect(usadas.has(letter), `${letter} nao aparece no titulo`).toBe(true);
    }
  });

  it("tem todas o mesmo tamanho, para o letreiro alinhar", () => {
    for (const [letter, bitmap] of Object.entries(LOGO_LETTERS)) {
      expect(bitmapSize(bitmap), letter).toEqual({
        width: LOGO_LETTER_WIDTH,
        height: LOGO_LETTER_HEIGHT,
      });
    }
  });

  it("desenham alguma coisa", () => {
    for (const [letter, bitmap] of Object.entries(LOGO_LETTERS)) {
      expect(parseBitmap(bitmap).length, letter).toBeGreaterThan(10);
    }
  });

  it("sao distintas entre si", () => {
    const shapes = Object.values(LOGO_LETTERS).map((b) => b.join("|"));
    expect(new Set(shapes).size).toBe(shapes.length);
  });
});
