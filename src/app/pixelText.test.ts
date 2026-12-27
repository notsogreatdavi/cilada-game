import { describe, expect, it } from "vitest";
import { cacheKey, choosePhase, PHASES, parseColor } from "./pixelText";

/**
 * O desenho em si depende de CanvasRenderingContext2D, que nao existe no
 * Vitest sem jsdom + node-canvas. Aqui ficam as partes puras: a chave de
 * cache e a conversao de cor, que sao onde os erros silenciosos moram.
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

/**
 * A fonte e vetorial e o limiar de alpha decide cada pixel no cara ou coroa
 * quando uma haste cai entre dois pixels. A mesma letra sai certa numa
 * posicao e quebrada em outra: foi o que truncou o fim de "comum" no slogan.
 * choosePhase escolhe, por letra, o deslocamento de subpixel mais nitido.
 */
describe("choosePhase", () => {
  const crisp = { ink: 20, ambiguous: 2 };

  it("fica em x inteiro quando a letra ja sai nitida", () => {
    const scores = [crisp, { ink: 20, ambiguous: 1 }, crisp, crisp];

    expect(choosePhase(scores)).toBe(0);
  });

  it("fica em x inteiro quando a melhora e pequena", () => {
    // 10 -> 8 e 20% menos ambiguidade: abaixo do corte de 25%
    const scores = [
      { ink: 20, ambiguous: 10 },
      { ink: 20, ambiguous: 8 },
      { ink: 20, ambiguous: 10 },
      { ink: 20, ambiguous: 10 },
    ];

    expect(choosePhase(scores)).toBe(0);
  });

  it("desloca quando a melhora e clara e a tinta se mantem", () => {
    const scores = [
      { ink: 20, ambiguous: 12 },
      { ink: 20, ambiguous: 11 },
      { ink: 20, ambiguous: 4 },
      { ink: 20, ambiguous: 12 },
    ];

    expect(choosePhase(scores)).toBe(PHASES[2]);
  });

  it("nao troca nitidez por letra apagada", () => {
    // a fase 0.25 e a mais limpa, mas perdeu um terco da tinta
    const scores = [
      { ink: 30, ambiguous: 12 },
      { ink: 20, ambiguous: 1 },
      { ink: 30, ambiguous: 12 },
      { ink: 30, ambiguous: 12 },
    ];

    expect(choosePhase(scores)).toBe(0);
  });

  it("entre duas fases boas, fica com a de menor ambiguidade", () => {
    const scores = [
      { ink: 20, ambiguous: 16 },
      { ink: 20, ambiguous: 8 },
      { ink: 20, ambiguous: 4 },
      { ink: 20, ambiguous: 8 },
    ];

    expect(choosePhase(scores)).toBe(PHASES[2]);
  });

  it("empate fica com a fase mais proxima do pixel inteiro", () => {
    const scores = [
      { ink: 20, ambiguous: 16 },
      { ink: 20, ambiguous: 6 },
      { ink: 20, ambiguous: 6 },
      { ink: 20, ambiguous: 16 },
    ];

    expect(choosePhase(scores)).toBe(PHASES[1]);
  });

  it("sem medidas, nao desloca", () => {
    expect(choosePhase([])).toBe(0);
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
