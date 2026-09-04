import { describe, expect, it } from "vitest";
import { cardId, type Card } from "./cards";
import { applyAction } from "./reducer";
import { HAND_SIZE, playerById, setupGame, type GameState } from "./state";

const CLUB: Card = { suit: "clubs", rank: "4" };
const DIAMOND: Card = { suit: "diamonds", rank: "9" };

function table(): GameState {
  return setupGame(["Ana", "Bia", "Caio"], 1);
}

function withHand(state: GameState, id: string, hand: Card[]): GameState {
  return {
    ...state,
    players: state.players.map((p) => (p.id === id ? { ...p, hand } : p)),
  };
}

describe("draw", () => {
  it("compra uma carta e abre a fase de acao", () => {
    const { state, events } = applyAction(table(), { type: "draw" });

    expect(playerById(state, "p0").hand).toHaveLength(HAND_SIZE + 1);
    expect(state.deck).toHaveLength(table().deck.length - 1);
    expect(state.phase).toEqual({ kind: "action" });
    expect(events[0]?.type).toBe("drew");
  });

  it("recusa comprar duas vezes", () => {
    const { state } = applyAction(table(), { type: "draw" });
    expect(() => applyAction(state, { type: "draw" })).toThrow();
  });
});

describe("steal", () => {
  const armado = (): GameState =>
    withHand({ ...table(), phase: { kind: "action" } }, "p0", [
      CLUB, CLUB, CLUB, CLUB, CLUB, CLUB,
    ]);

  it("move uma carta do alvo para o ladrao e gasta os paus", () => {
    const { state, events } = applyAction(armado(), {
      type: "steal", target: "p1", card: CLUB,
    });

    const roubo = events.find((e) => e.type === "stole");
    expect(roubo).toBeDefined();
    expect(state.discard.map(cardId)).toContain(cardId(CLUB));
    if (roubo?.type === "stole") {
      expect(playerById(state, "p0").hand.map(cardId)).toContain(cardId(roubo.card));
    }
  });

  it("repoe a mao do alvo na hora, para que ela nao encolha", () => {
    const antes = armado();
    const maoAlvoAntes = playerById(antes, "p1").hand.length;

    const { state, events } = applyAction(antes, {
      type: "steal", target: "p1", card: CLUB,
    });

    expect(playerById(state, "p1").hand).toHaveLength(maoAlvoAntes);
    expect(state.deck).toHaveLength(antes.deck.length - 1);
    expect(events.some((e) => e.type === "drew" && e.player === "p1")).toBe(true);
  });

  it("deixa o ladrao com uma carta a mais, exigindo descarte", () => {
    const { state } = applyAction(armado(), {
      type: "steal", target: "p1", card: CLUB,
    });

    expect(playerById(state, "p0").hand).toHaveLength(HAND_SIZE + 1);
    expect(state.phase).toEqual({ kind: "discard" });
  });

  it("e deterministico: mesma seed rouba a mesma carta", () => {
    const roubo = () =>
      applyAction(armado(), { type: "steal", target: "p1", card: CLUB })
        .events.find((e) => e.type === "stole");

    expect(roubo()).toEqual(roubo());
  });
});

describe("trade", () => {
  const armado = (): GameState =>
    withHand({ ...table(), phase: { kind: "action" } }, "p0", [
      DIAMOND, DIAMOND, DIAMOND, DIAMOND, DIAMOND, DIAMOND,
    ]);

  it("espera a resposta do alvo antes de resolver", () => {
    const { state } = applyAction(armado(), {
      type: "trade", target: "p1", card: DIAMOND,
    });

    expect(state.phase).toEqual({
      kind: "awaitingTrade", initiator: "p0", target: "p1", offered: DIAMOND,
    });
    expect(playerById(state, "p0").hand).toHaveLength(HAND_SIZE);
  });

  it("troca as duas cartas escolhidas quando o alvo responde", () => {
    const { state: pendente } = applyAction(armado(), {
      type: "trade", target: "p1", card: DIAMOND,
    });
    const daBia = playerById(pendente, "p1").hand[0] as Card;

    const { state, events } = applyAction(pendente, {
      type: "tradeBack", card: daBia,
    });

    expect(playerById(state, "p0").hand.map(cardId)).toContain(cardId(daBia));
    expect(playerById(state, "p1").hand.map(cardId)).toContain(cardId(DIAMOND));
    expect(playerById(state, "p1").hand).toHaveLength(HAND_SIZE);
    expect(events.some((e) => e.type === "traded")).toBe(true);
  });

  it("deixa o iniciador com uma carta a mais, exigindo descarte", () => {
    const { state: pendente } = applyAction(armado(), {
      type: "trade", target: "p1", card: DIAMOND,
    });
    const daBia = playerById(pendente, "p1").hand[0] as Card;
    const { state } = applyAction(pendente, { type: "tradeBack", card: daBia });

    expect(playerById(state, "p0").hand).toHaveLength(HAND_SIZE + 1);
    expect(state.phase).toEqual({ kind: "discard" });
  });
});

describe("discard", () => {
  it("devolve a mao a 5 e passa a vez", () => {
    const armado = withHand({ ...table(), phase: { kind: "discard" } }, "p0", [
      CLUB, CLUB, CLUB, CLUB, CLUB, DIAMOND,
    ]);

    const { state, events } = applyAction(armado, { type: "discard", card: DIAMOND });

    expect(playerById(state, "p0").hand).toHaveLength(HAND_SIZE);
    expect(state.discard.map(cardId)).toContain(cardId(DIAMOND));
    expect(state.turn).toBe(1);
    expect(state.phase).toEqual({ kind: "draw" });
    expect(events.some((e) => e.type === "turnPassed")).toBe(true);
  });
});

describe("monte vazio", () => {
  it("reembaralha o descarte para continuar servindo", () => {
    const vazio: GameState = {
      ...table(),
      deck: [],
      discard: [CLUB, DIAMOND],
    };

    const { state, events } = applyAction(vazio, { type: "draw" });

    expect(state.discard).toHaveLength(0);
    expect(state.deck).toHaveLength(1);
    expect(events.some((e) => e.type === "deckReshuffled")).toBe(true);
  });
});
