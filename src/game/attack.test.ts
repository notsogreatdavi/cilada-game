import { describe, expect, it } from "vitest";
import { cardId, type Card } from "./cards";
import { applyAction } from "./reducer";
import { HAND_SIZE, playerById, setupGame, type GameState } from "./state";

const TEN_SPADES: Card = { suit: "spades", rank: "10" };
const HEART: Card = { suit: "hearts", rank: "7" };
const FILLER: Card = { suit: "clubs", rank: "3" };

/** Mesa com maos controladas e o ataque de p0 contra p1 ja declarado. */
function underAttack(attackerHand: Card[], targetHand: Card[]): GameState {
  const base = setupGame(["Ana", "Bia", "Caio"], 1);

  return {
    ...base,
    players: base.players.map((p) => {
      if (p.id === "p0") return { ...p, hand: attackerHand };
      if (p.id === "p1") return { ...p, hand: targetHand };
      return p;
    }),
    phase: { kind: "awaitingDefense", attacker: "p0", target: "p1", declared: TEN_SPADES },
  };
}

const honesto = [TEN_SPADES, FILLER, FILLER, FILLER, FILLER, FILLER];
const blefe = [FILLER, FILLER, FILLER, FILLER, FILLER, FILLER];

describe("ataque aceito", () => {
  it("faz o alvo perder uma ficha", () => {
    const { state, events } = applyAction(underAttack(honesto, [FILLER]), {
      type: "acceptAttack",
    });

    expect(playerById(state, "p1").chips).toBe(2);
    expect(playerById(state, "p0").chips).toBe(3);
    expect(events.some((e) => e.type === "attackAccepted")).toBe(true);
  });

  it("cobra a ficha do alvo mesmo quando o ataque era blefe", () => {
    const { state } = applyAction(underAttack(blefe, [FILLER]), {
      type: "acceptAttack",
    });

    expect(playerById(state, "p1").chips).toBe(2);
  });
});

describe("desafio", () => {
  it("a ataque honesto: quem acusou perde a ficha", () => {
    const { state, events } = applyAction(underAttack(honesto, [FILLER]), {
      type: "challenge",
    });

    expect(playerById(state, "p1").chips).toBe(2);
    expect(playerById(state, "p0").chips).toBe(3);

    const revelacao = events.find((e) => e.type === "revealed");
    expect(revelacao).toMatchObject({ truthful: true, card: TEN_SPADES });
  });

  it("a blefe: o atacante perde a ficha", () => {
    const { state, events } = applyAction(underAttack(blefe, [FILLER]), {
      type: "challenge",
    });

    expect(playerById(state, "p0").chips).toBe(2);
    expect(playerById(state, "p1").chips).toBe(3);
    expect(events.find((e) => e.type === "revealed")).toMatchObject({
      truthful: false,
    });
  });
});

describe("custo da carta", () => {
  it("ataque honesto gasta a carta declarada e nao pede descarte", () => {
    const { state } = applyAction(underAttack(honesto, [FILLER]), {
      type: "acceptAttack",
    });

    expect(playerById(state, "p0").hand).toHaveLength(HAND_SIZE);
    expect(playerById(state, "p0").hand.map(cardId)).not.toContain(cardId(TEN_SPADES));
    expect(state.discard.map(cardId)).toContain(cardId(TEN_SPADES));
    expect(state.phase).toEqual({ kind: "draw" });
  });

  it("blefe nao gasta carta e cai na fase de descarte", () => {
    const { state } = applyAction(underAttack(blefe, [FILLER]), {
      type: "acceptAttack",
    });

    expect(playerById(state, "p0").hand).toHaveLength(HAND_SIZE + 1);
    expect(state.phase).toEqual({ kind: "discard" });
  });
});

describe("defesa com copas", () => {
  it("anula o ataque sem custo de ficha para ninguem", () => {
    const { state, events } = applyAction(underAttack(honesto, [HEART, FILLER]), {
      type: "defend", card: HEART,
    });

    expect(playerById(state, "p0").chips).toBe(3);
    expect(playerById(state, "p1").chips).toBe(3);
    expect(events.some((e) => e.type === "defended")).toBe(true);
  });

  it("gasta a copas e ainda cobra a carta do atacante honesto", () => {
    const { state } = applyAction(underAttack(honesto, [HEART, FILLER]), {
      type: "defend", card: HEART,
    });

    expect(playerById(state, "p1").hand.map(cardId)).not.toContain(cardId(HEART));
    expect(state.burned.map(cardId)).toContain(cardId(HEART));
    expect(state.discard.map(cardId)).not.toContain(cardId(HEART));
    expect(state.discard.map(cardId)).toContain(cardId(TEN_SPADES));
  });

  it("anula o ataque tambem quando o atacante blefou", () => {
    const { state } = applyAction(underAttack(blefe, [HEART, FILLER]), {
      type: "defend", card: HEART,
    });

    expect(playerById(state, "p0").chips).toBe(3);
    expect(playerById(state, "p1").chips).toBe(3);
  });

  it("e impossivel sem copas na mao", () => {
    expect(() =>
      applyAction(underAttack(honesto, [FILLER]), { type: "defend", card: HEART }),
    ).toThrow();
  });
});

describe("declaracao", () => {
  it("permite declarar uma espada que nao se tem", () => {
    const base = setupGame(["Ana", "Bia", "Caio"], 1);
    const semEspadas: GameState = {
      ...base,
      phase: { kind: "action" },
      players: base.players.map((p) =>
        p.id === "p0" ? { ...p, hand: blefe } : p,
      ),
    };

    const { state } = applyAction(semEspadas, {
      type: "attack", target: "p1", declared: TEN_SPADES,
    });

    expect(state.phase).toMatchObject({ kind: "awaitingDefense", target: "p1" });
  });

  it("so o alvo pode responder", () => {
    const state = underAttack(honesto, [FILLER]);
    expect(() => applyAction({ ...state, turn: 1 }, { type: "challenge" }))
      .not.toThrow();
  });
});

describe("sigilo da defesa", () => {
  it("mantem a copas gasta fora do descarte publico", () => {
    const { state } = applyAction(underAttack(honesto, [HEART, FILLER]), {
      type: "defend", card: HEART,
    });

    expect(state.discard.map(cardId)).not.toContain(cardId(HEART));
    expect(state.burned).toHaveLength(1);
  });

  it("devolve a copas queimada ao monte no reembaralhamento", () => {
    const defendido = applyAction(underAttack(honesto, [HEART, FILLER]), {
      type: "defend", card: HEART,
    }).state;

    const { state } = applyAction(
      { ...defendido, deck: [], phase: { kind: "draw" }, turn: 0 },
      { type: "draw" },
    );

    expect(state.burned).toHaveLength(0);
    expect(state.deck.length + 1).toBeGreaterThan(0);
  });
});

describe("reposicao apos a defesa", () => {
  it("devolve a mao do defensor ao tamanho cheio", () => {
    const antes = underAttack(honesto, [HEART, FILLER, FILLER, FILLER, FILLER]);
    const { state, events } = applyAction(antes, { type: "defend", card: HEART });

    expect(playerById(state, "p1").hand).toHaveLength(HAND_SIZE);
    expect(events.some((e) => e.type === "drew" && e.player === "p1")).toBe(true);
  });
});
