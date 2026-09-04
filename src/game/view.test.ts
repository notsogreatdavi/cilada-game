import { describe, expect, it } from "vitest";
import type { Card } from "./cards";
import type { GameEvent } from "./events";
import { setupGame } from "./state";
import { redactEvents, viewFor } from "./view";

const CARD: Card = { suit: "spades", rank: "10" };
const OTHER: Card = { suit: "hearts", rank: "2" };

describe("viewFor", () => {
  const state = setupGame(["Ana", "Bia", "Caio"], 1);

  it("mostra a propria mao por inteiro", () => {
    const view = viewFor(state, "p0");
    expect(view.you.hand).toHaveLength(5);
    expect(view.you.name).toBe("Ana");
  });

  it("reduz a mao alheia a uma contagem", () => {
    const view = viewFor(state, "p0");

    expect(view.opponents).toHaveLength(2);
    for (const opponent of view.opponents) {
      expect(opponent.handSize).toBe(5);
      expect(JSON.stringify(opponent)).not.toContain("suit");
    }
  });

  it("nao contem nenhuma carta alheia em lugar nenhum", () => {
    const bia = state.players[1];
    const serializado = JSON.stringify(viewFor(state, "p0"));

    for (const card of bia?.hand ?? []) {
      expect(serializado).not.toContain(JSON.stringify(card));
    }
  });

  it("expoe a pilha queimada so como contagem", () => {
    const comQueima = { ...state, burned: [OTHER] };
    const view = viewFor(comQueima, "p0");

    expect(view.burnedSize).toBe(1);
    expect(JSON.stringify(view)).not.toContain(JSON.stringify(OTHER));
  });

  it("lanca para jogador inexistente", () => {
    expect(() => viewFor(state, "p9")).toThrow("p9");
  });
});

describe("redactEvents", () => {
  it("esconde a compra alheia e revela a propria", () => {
    const events: GameEvent[] = [{ type: "drew", player: "p1", card: CARD }];

    expect(redactEvents(events, "p1")[0]).toMatchObject({ card: CARD });
    expect(redactEvents(events, "p0")[0]).toMatchObject({ card: null });
  });

  it("mostra o roubo aos dois envolvidos e esconde da mesa", () => {
    const events: GameEvent[] = [
      { type: "stole", thief: "p0", target: "p1", card: CARD },
    ];

    expect(redactEvents(events, "p0")[0]).toMatchObject({ card: CARD });
    expect(redactEvents(events, "p1")[0]).toMatchObject({ card: CARD });
    expect(redactEvents(events, "p2")[0]).toMatchObject({ card: null });
  });

  it("esconde a copas usada na defesa de todos menos do defensor", () => {
    const events: GameEvent[] = [{ type: "defended", player: "p1", card: OTHER }];

    expect(redactEvents(events, "p1")[0]).toMatchObject({ card: OTHER });
    expect(redactEvents(events, "p0")[0]).toMatchObject({ card: null });
  });

  it("esconde a troca de quem nao participou", () => {
    const events: GameEvent[] = [
      { type: "traded", initiator: "p0", target: "p1", given: CARD, received: OTHER },
    ];

    expect(redactEvents(events, "p2")[0]).toMatchObject({
      given: null, received: null,
    });
  });

  it("mantem publica a revelacao de um blefe", () => {
    const events: GameEvent[] = [
      { type: "revealed", player: "p0", card: CARD, truthful: false },
    ];

    expect(redactEvents(events, "p2")[0]).toEqual(events[0]);
  });

  it("mantem publicas fichas, eliminacao e turno", () => {
    const events: GameEvent[] = [
      { type: "chipLost", player: "p1", remaining: 1 },
      { type: "eliminated", player: "p1" },
      { type: "turnPassed", to: "p2" },
    ];

    expect(redactEvents(events, "p0")).toEqual(events);
  });
});
