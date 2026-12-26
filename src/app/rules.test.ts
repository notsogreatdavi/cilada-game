import { describe, expect, it } from "vitest";
import { RULES } from "./rules";

/**
 * A tela de regras nao tem teste de render: o que pode quebrar sem que
 * ninguem veja e o TEXTO estourar a tela estreita ou contar a regra errada.
 * O texto e imagem, nao quebra sozinho, entao o tamanho da linha e contrato.
 */

const TITLE_LIMIT = 16;
const LINE_LIMIT = 24;
/** Linha com selo carrega o badge na frente: sobra menos espaco pro texto. */
const BADGE_LINE_LIMIT = 20;

const allText = () =>
  RULES.flatMap((page) => [page.title, ...page.lines.map((line) => line.text)]);

describe("tela de regras", () => {
  it("tem as quatro paginas na ordem do jogo", () => {
    expect(RULES.map((page) => page.title)).toEqual([
      "a partida",
      "os naipes",
      "o blefe",
      "copas e a mesa",
    ]);
  });

  it("mantem cada titulo dentro da tela de 360px", () => {
    for (const page of RULES) {
      expect(page.title.length).toBeLessThanOrEqual(TITLE_LIMIT);
    }
  });

  it("mantem cada linha dentro da tela de 360px", () => {
    for (const line of RULES.flatMap((page) => page.lines)) {
      const limit = line.card ? BADGE_LINE_LIMIT : LINE_LIMIT;
      expect(line.text.length).toBeLessThanOrEqual(limit);
    }
  });

  it("nao usa travessao em texto nenhum", () => {
    for (const value of allText()) {
      expect(value).not.toMatch(/[\u2013\u2014]/);
    }
  });

  it("mostra os quatro naipes como selo, na ordem da acao", () => {
    const suits = RULES[1]?.lines.flatMap((line) =>
      line.card ? [line.card.suit] : [],
    );

    expect(suits).toEqual(["spades", "clubs", "diamonds", "hearts"]);
  });

  it("segue o motor, nao o readme antigo", () => {
    const joined = allText().join(" ");

    // Blefe nao gasta carta (reducer: spendDeclared so gasta se tiver).
    expect(joined).toContain("gasta carta nenhuma");
    // Defesa exige copas real e anula sem ficha (legal: defenseActions).
    expect(joined).toContain("copas na mao anula");
    expect(joined).toContain("ninguem");
    // Acusacao errada custa a mesma ficha que aceitar (challenge).
    expect(joined).toContain("acusou perde 1 ficha");
  });
});
