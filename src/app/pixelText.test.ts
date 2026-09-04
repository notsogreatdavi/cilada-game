import { describe, expect, it } from "vitest";
import { cacheKey, parseColor } from "./pixelText";

/**
 * O desenho em si depende de CanvasRenderingContext2D, que nao existe no
 * Vitest sem jsdom + node-canvas. Aqui ficam as partes puras — a chave de
 * cache e a conversao de cor — que sao onde os erros silenciosos moram.
 */

describe("cacheKey", () => {
  it("separa textos diferentes", () => {
    expect(cacheKey("ataque", {})).not.toBe(cacheKey("defesa", {}));
  });

  it("separa tamanhos, cores e peso", () => {
    const base = cacheKey("x", { size: 9, color: "#fff", bold: false });

    expect(cacheKey("x", { size: 12, color: "#fff", bold: false })).not.toBe(base);
    expect(cacheKey("x", { size: 9, color: "#000", bold: false })).not.toBe(base);
    expect(cacheKey("x", { size: 9, color: "#fff", bold: true })).not.toBe(base);
  });

  it("reaproveita a mesma combinacao", () => {
    expect(cacheKey("Auto 2 comprou", { size: 9, color: "#f4ecd8" }))
      .toBe(cacheKey("Auto 2 comprou", { size: 9, color: "#f4ecd8" }));
  });

  it("distingue textos com acento", () => {
    expect(cacheKey("voce", {})).not.toBe(cacheKey("você", {}));
  });
});

describe("parseColor", () => {
  it("le hex de seis digitos", () => {
    expect(parseColor("#e8b84b")).toEqual({ r: 232, g: 184, b: 75 });
  });

  it("le hex de tres digitos", () => {
    expect(parseColor("#fff")).toEqual({ r: 255, g: 255, b: 255 });
    expect(parseColor("#0a0")).toEqual({ r: 0, g: 170, b: 0 });
  });

  it("aceita sem o cerquilha", () => {
    expect(parseColor("d1344a")).toEqual({ r: 209, g: 52, b: 74 });
  });

  it("nao quebra com entrada invalida", () => {
    expect(parseColor("#zzz")).toEqual({ r: 0, g: 0, b: 0 });
    expect(parseColor("")).toEqual({ r: 0, g: 0, b: 0 });
  });
});
