import { describe, expect, it } from "vitest";
import { splitHighlights } from "./hud";

/**
 * O prompt marca trechos em destaque com um span. Texto pixelizado e imagem,
 * entao a marcacao precisa virar pedacos de cor — e o parsing disso e a parte
 * que quebra em silencio se alguem mudar o markup.
 */
describe("splitHighlights", () => {
  it("devolve o texto inteiro quando nao ha destaque", () => {
    expect(splitHighlights("escolha uma acao")).toEqual([
      { text: "escolha uma acao", highlight: false },
    ]);
  });

  it("separa o trecho destacado", () => {
    expect(splitHighlights("escolha <span class='highlight'>quem</span> atacar"))
      .toEqual([
        { text: "escolha ", highlight: false },
        { text: "quem", highlight: true },
        { text: " atacar", highlight: false },
      ]);
  });

  it("lida com destaque no comeco", () => {
    expect(splitHighlights("<span class='highlight'>10\u2660</span> — atacar quem?"))
      .toEqual([
        { text: "10\u2660", highlight: true },
        { text: " — atacar quem?", highlight: false },
      ]);
  });

  it("lida com mais de um destaque", () => {
    const parts = splitHighlights(
      "<span class='highlight'>a</span> e <span class='highlight'>b</span>",
    );

    expect(parts.filter((part) => part.highlight).map((part) => part.text))
      .toEqual(["a", "b"]);
  });

  it("nunca devolve lista vazia", () => {
    expect(splitHighlights("").length).toBeGreaterThan(0);
  });
});
