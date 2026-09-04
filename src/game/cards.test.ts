import { describe, expect, it } from "vitest";
import {
  cardId,
  createDeck,
  hasCard,
  hasSuit,
  removeCard,
  shuffle,
  type Card,
} from "./cards";
import { seedRng } from "./rng";

const TEN_OF_SPADES: Card = { suit: "spades", rank: "10" };
const ACE_OF_HEARTS: Card = { suit: "hearts", rank: "A" };

describe("createDeck", () => {
  it("cria 52 cartas distintas", () => {
    const deck = createDeck();
    expect(deck).toHaveLength(52);
    expect(new Set(deck.map(cardId)).size).toBe(52);
  });
});

describe("cardId", () => {
  it("gera ids legiveis", () => {
    expect(cardId(TEN_OF_SPADES)).toBe("10S");
    expect(cardId(ACE_OF_HEARTS)).toBe("AH");
  });
});

describe("shuffle", () => {
  it("preserva todas as cartas", () => {
    const [shuffled] = shuffle(createDeck(), seedRng(1));
    expect(new Set(shuffled.map(cardId))).toEqual(
      new Set(createDeck().map(cardId)),
    );
  });

  it("e deterministico por seed", () => {
    const [a] = shuffle(createDeck(), seedRng(5));
    const [b] = shuffle(createDeck(), seedRng(5));
    const [c] = shuffle(createDeck(), seedRng(6));

    expect(a.map(cardId)).toEqual(b.map(cardId));
    expect(a.map(cardId)).not.toEqual(c.map(cardId));
  });

  it("nao muta a entrada", () => {
    const deck = createDeck();
    const original = deck.map(cardId);
    shuffle(deck, seedRng(9));
    expect(deck.map(cardId)).toEqual(original);
  });
});

describe("consultas de mao", () => {
  const hand: Card[] = [TEN_OF_SPADES, ACE_OF_HEARTS];

  it("hasCard exige naipe e valor", () => {
    expect(hasCard(hand, TEN_OF_SPADES)).toBe(true);
    expect(hasCard(hand, { suit: "spades", rank: "A" })).toBe(false);
  });

  it("hasSuit ignora o valor", () => {
    expect(hasSuit(hand, "hearts")).toBe(true);
    expect(hasSuit(hand, "clubs")).toBe(false);
  });
});

describe("removeCard", () => {
  it("remove sem mutar", () => {
    const hand: Card[] = [TEN_OF_SPADES, ACE_OF_HEARTS];
    const result = removeCard(hand, TEN_OF_SPADES);

    expect(result.map(cardId)).toEqual(["AH"]);
    expect(hand).toHaveLength(2);
  });

  it("remove apenas uma ocorrencia", () => {
    const hand: Card[] = [TEN_OF_SPADES, TEN_OF_SPADES];
    expect(removeCard(hand, TEN_OF_SPADES)).toHaveLength(1);
  });

  it("lanca quando a carta nao esta na mao", () => {
    expect(() => removeCard([ACE_OF_HEARTS], TEN_OF_SPADES)).toThrow("10S");
  });
});
