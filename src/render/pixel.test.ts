import { describe, expect, it } from "vitest";
import { bitmapSize, flipVertical, parseBitmap, rotate180 } from "./pixel";

const L_SHAPE = ["X..", "X..", "XX."];

describe("parseBitmap", () => {
  it("lista apenas os pixels pintados", () => {
    expect(parseBitmap(["X.", ".X"])).toEqual([
      [0, 0],
      [1, 1],
    ]);
  });

  it("aceita qualquer caractere como pintado, menos o ponto", () => {
    expect(parseBitmap(["#o."])).toEqual([
      [0, 0],
      [1, 0],
    ]);
  });

  it("devolve vazio para bitmap todo apagado", () => {
    expect(parseBitmap(["...", "..."])).toEqual([]);
  });

  it("percorre em ordem de leitura", () => {
    expect(parseBitmap(L_SHAPE)).toEqual([
      [0, 0],
      [0, 1],
      [0, 2],
      [1, 2],
    ]);
  });
});

describe("bitmapSize", () => {
  it("mede pela linha mais larga", () => {
    expect(bitmapSize(["X", "XXX", "XX"])).toEqual({ width: 3, height: 3 });
  });

  it("trata bitmap vazio", () => {
    expect(bitmapSize([])).toEqual({ width: 0, height: 0 });
  });
});

describe("transformacoes", () => {
  it("flipVertical inverte as linhas", () => {
    expect(flipVertical(L_SHAPE)).toEqual(["XX.", "X..", "X.."]);
  });

  it("rotate180 inverte linhas e colunas", () => {
    expect(rotate180(L_SHAPE)).toEqual([".XX", "..X", "..X"]);
  });

  it("rotate180 duas vezes volta ao original", () => {
    expect(rotate180(rotate180(L_SHAPE))).toEqual(L_SHAPE);
  });

  it("nao muta a entrada", () => {
    const original = [...L_SHAPE];
    rotate180(L_SHAPE);
    flipVertical(L_SHAPE);
    expect(L_SHAPE).toEqual(original);
  });
});
