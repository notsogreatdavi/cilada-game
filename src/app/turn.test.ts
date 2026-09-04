import { describe, expect, it } from "vitest";
import { cardId, type Card } from "../game/cards";
import { setupGame, type GameState } from "../game/state";
import { promptToText } from "./prompt";
import { offerFor, resolvePending } from "./turn";

const CLUB: Card = { suit: "clubs", rank: "4" };
const DIAMOND: Card = { suit: "diamonds", rank: "9" };
const HEART: Card = { suit: "hearts", rank: "7" };
const SPADE: Card = { suit: "spades", rank: "10" };

function table(hand: Card[], phase: GameState["phase"]): GameState {
  const base = setupGame(["Ana", "Bia", "Caio"], 1);
  return {
    ...base,
    phase,
    players: base.players.map((p) => (p.id === "p0" ? { ...p, hand } : p)),
  };
}

describe("offerFor", () => {
  it("na compra oferece o botao e o monte", () => {
    const offer = offerFor(table([CLUB], { kind: "draw" }), "p0", { kind: "none" });

    expect(offer.buttons).toHaveLength(1);
    expect(offer.buttons[0]!.action).toEqual({ kind: "draw" });
    expect(offer.deckClickable).toBe(true);
    expect(offer.targetable).toEqual([]);
  });

  it("o monte so aceita clique na fase de compra", () => {
    for (const phase of [
      { kind: "action" as const },
      { kind: "discard" as const },
    ]) {
      expect(offerFor(table([CLUB], phase), "p0", { kind: "none" }).deckClickable)
        .toBe(false);
    }
  });

  it("desabilita roubar e trocar sem o naipe na mao", () => {
    const offer = offerFor(table([HEART], { kind: "action" }), "p0", { kind: "none" });
    const byLabel = new Map(offer.buttons.map((b) => [b.action.kind, b]));

    expect(byLabel.get("attack")!.enabled).toBe(true);
    expect(byLabel.get("steal")!.enabled).toBe(false);
    expect(byLabel.get("trade")!.enabled).toBe(false);
  });

  it("habilita roubar quando ha paus", () => {
    const offer = offerFor(table([CLUB], { kind: "action" }), "p0", { kind: "none" });
    const steal = offer.buttons.find((b) => b.action.kind === "steal");

    expect(steal!.enabled).toBe(true);
    expect(offer.clickableCards.has(cardId(CLUB))).toBe(true);
  });

  it("torna clicaveis as espadas que o jogador realmente tem", () => {
    const offer = offerFor(
      table([SPADE, CLUB], { kind: "action" }), "p0", { kind: "none" },
    );

    expect(offer.clickableCards.has(cardId(SPADE))).toBe(true);
    expect(offer.clickableCards.has(cardId(CLUB))).toBe(true);
  });

  it("clicar numa espada leva ao alvo, sem passar pelo painel", () => {
    const offer = offerFor(
      table([SPADE], { kind: "action" }), "p0",
      { kind: "attackWith", declared: SPADE },
    );

    expect(offer.targetable).toEqual(["p1", "p2"]);
    expect(promptToText(offer.prompt)).toContain("atacar");
  });

  it("lista alvos ao escolher atacar", () => {
    const offer = offerFor(table([CLUB], { kind: "action" }), "p0", { kind: "attack" });

    expect(offer.targetable).toEqual(["p1", "p2"]);
    expect(offer.targetable).not.toContain("p0");
  });

  it("lista alvos com a carta ja escolhida para roubar", () => {
    const offer = offerFor(
      table([CLUB], { kind: "action" }), "p0", { kind: "steal", card: CLUB },
    );

    expect(offer.targetable).toEqual(["p1", "p2"]);
    expect(promptToText(offer.prompt)).toContain("roubar de");
  });
});

describe("offerFor na defesa", () => {
  const defending = (hand: Card[]) =>
    offerFor(
      table(hand, {
        kind: "awaitingDefense", attacker: "p1", target: "p0", declared: SPADE,
      }),
      "p0",
      { kind: "none" },
    );

  it("sempre oferece aceitar e desafiar", () => {
    const kinds = defending([CLUB]).buttons.map((b) => b.action.kind);
    expect(kinds).toEqual(["accept", "challenge"]);
  });

  it("torna a copas clicavel quando existe", () => {
    expect(defending([HEART]).clickableCards.has(cardId(HEART))).toBe(true);
  });

  it("nao oferece defender sem copas", () => {
    const offer = defending([CLUB]);
    expect(offer.clickableCards.size).toBe(0);
    expect(promptToText(offer.prompt)).not.toContain("copas");
  });
});

describe("offerFor nas fases de carta", () => {
  it("no descarte torna toda a mao clicavel", () => {
    const hand = [CLUB, DIAMOND, HEART];
    const offer = offerFor(table(hand, { kind: "discard" }), "p0", { kind: "none" });

    expect(offer.clickableCards.size).toBe(3);
    expect(offer.buttons).toEqual([]);
  });

  it("na troca pede a carta que se da", () => {
    const offer = offerFor(
      table([CLUB, DIAMOND], {
        kind: "awaitingTrade", initiator: "p1", target: "p0", offered: DIAMOND,
      }),
      "p0",
      { kind: "none" },
    );

    expect(offer.clickableCards.size).toBe(2);
    expect(promptToText(offer.prompt)).toContain("troca");
  });

  it("nao oferece nada apos o fim", () => {
    const offer = offerFor(
      table([CLUB], { kind: "gameOver", winner: "p1" }), "p0", { kind: "none" },
    );

    expect(offer.buttons).toEqual([]);
    expect(offer.clickableCards.size).toBe(0);
  });
});

describe("resolvePending", () => {
  it("monta roubar e trocar com alvo e carta", () => {
    expect(resolvePending({ kind: "steal", card: CLUB }, "p1"))
      .toEqual({ type: "steal", target: "p1", card: CLUB });
    expect(resolvePending({ kind: "trade", card: DIAMOND }, "p2"))
      .toEqual({ type: "trade", target: "p2", card: DIAMOND });
  });

  it("monta o ataque honesto a partir da espada clicada", () => {
    expect(resolvePending({ kind: "attackWith", declared: SPADE }, "p1"))
      .toEqual({ type: "attack", target: "p1", declared: SPADE });
  });

  it("nao monta nada sem carta escolhida", () => {
    expect(resolvePending({ kind: "none" }, "p1")).toBeNull();
    // O botao de atacar ainda precisa do painel: a carta pode ser mentira.
    expect(resolvePending({ kind: "attack" }, "p1")).toBeNull();
  });
});
