import { describe as suite, expect, it } from "vitest";
import type { Card } from "../game/cards";
import type { RedactedEvent } from "../game/view";
import { describe } from "./hud";
import { promptToText } from "./prompt";

const SPADE: Card = { suit: "spades", rank: "10" };
const DIAMOND: Card = { suit: "diamonds", rank: "8" };

const nameOf = (id: string) => (id === "p0" ? "Voce" : `Auto ${id.slice(1)}`);

/**
 * O log e o prompt viraram pedacos tipados no lugar de string com markup.
 * O que importa testar e que a carta sai como `card` — porque e ela que
 * ficava ilegivel quando passava pelo pixelizador de texto.
 */
suite("describe", () => {
  it("entrega a carta declarada como selo, nao como texto", () => {
    const parts = describe(
      { type: "attacked", attacker: "p1", target: "p0", declared: SPADE },
      nameOf,
    );

    expect(parts.some((part) => part.kind === "card")).toBe(true);
    expect(parts.find((part) => part.kind === "card")).toMatchObject({
      card: SPADE,
    });
  });

  it("entrega a carta revelada como selo nos dois desfechos", () => {
    for (const truthful of [true, false]) {
      const parts = describe(
        { type: "revealed", player: "p1", card: DIAMOND, truthful },
        nameOf,
      );

      expect(parts.some((part) => part.kind === "card"), String(truthful)).toBe(true);
    }
  });

  it("entrega a carta descartada como selo", () => {
    const parts = describe({ type: "discarded", player: "p0", card: DIAMOND }, nameOf);
    expect(parts.some((part) => part.kind === "card")).toBe(true);
  });

  it("nao inventa selo em evento sem carta", () => {
    const semCarta: RedactedEvent[] = [
      { type: "challenged", challenger: "p1" },
      { type: "chipLost", player: "p0", remaining: 2 },
      { type: "turnPassed", to: "p1" },
      { type: "eliminated", player: "p2" },
      { type: "deckReshuffled", cards: 12 },
      { type: "defended", player: "p1", card: null },
    ];

    for (const event of semCarta) {
      expect(describe(event, nameOf).every((part) => part.kind !== "card"), event.type)
        .toBe(true);
    }
  });

  it("usa o nome do jogador, nao o id", () => {
    const parts = describe({ type: "drew", player: "p1", card: null }, nameOf);
    expect(promptToText(parts)).toBe("Auto 1 comprou");
  });

  it("cobre todo evento sem devolver lista vazia", () => {
    const todos: RedactedEvent[] = [
      { type: "drew", player: "p0", card: null },
      { type: "attacked", attacker: "p0", target: "p1", declared: SPADE },
      { type: "attackAccepted", target: "p1" },
      { type: "challenged", challenger: "p1" },
      { type: "revealed", player: "p0", card: SPADE, truthful: true },
      { type: "defended", player: "p1", card: null },
      { type: "stole", thief: "p0", target: "p1", card: null },
      { type: "traded", initiator: "p0", target: "p1", given: null, received: null },
      { type: "discarded", player: "p0", card: SPADE },
      { type: "chipLost", player: "p1", remaining: 1 },
      { type: "deckReshuffled", cards: 10 },
      { type: "eliminated", player: "p1" },
      { type: "turnPassed", to: "p0" },
      { type: "gameOver", winner: "p0" },
    ];

    for (const event of todos) {
      const parts = describe(event, nameOf);
      expect(parts.length, event.type).toBeGreaterThan(0);
      expect(promptToText(parts).length, event.type).toBeGreaterThan(0);
    }
  });
});

suite("promptToText", () => {
  it("descreve a carta por extenso, para leitores de tela", () => {
    expect(promptToText([{ kind: "card", card: SPADE }])).toBe("10 de espadas");
    expect(promptToText([{ kind: "card", card: DIAMOND }])).toBe("8 de ouros");
  });

  it("junta os pedacos na ordem", () => {
    expect(
      promptToText([
        { kind: "text", text: "atacado com " },
        { kind: "card", card: SPADE },
        { kind: "text", text: " — defenda" },
      ]),
    ).toBe("atacado com 10 de espadas — defenda");
  });
});
