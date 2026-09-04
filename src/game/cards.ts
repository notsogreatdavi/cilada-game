import { nextInt, type Rng } from "./rng";

export const SUITS = ["spades", "clubs", "diamonds", "hearts"] as const;
export const RANKS = [
  "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A",
] as const;

export type Suit = (typeof SUITS)[number];
export type Rank = (typeof RANKS)[number];

export interface Card {
  suit: Suit;
  rank: Rank;
}

/** Id unico e legivel: "10S", "AH". O baralho tem 52 cartas distintas. */
export type CardId = string;

const SUIT_LETTER: Record<Suit, string> = {
  spades: "S",
  clubs: "C",
  diamonds: "D",
  hearts: "H",
};

export function cardId(card: Card): CardId {
  return `${card.rank}${SUIT_LETTER[card.suit]}`;
}

const SUIT_SYMBOL: Record<Suit, string> = {
  spades: "♠",
  clubs: "♣",
  diamonds: "♦",
  hearts: "♥",
};

/** Legivel para humanos: "10♠". Para comparacao use `cardId`. */
export function cardLabel(card: Card): string {
  return `${card.rank}${SUIT_SYMBOL[card.suit]}`;
}

export function sameCard(a: Card, b: Card): boolean {
  return a.suit === b.suit && a.rank === b.rank;
}

export function createDeck(): Card[] {
  return SUITS.flatMap((suit) => RANKS.map((rank) => ({ suit, rank })));
}

/** Fisher-Yates com o gerador do estado. Nao muta a entrada. */
export function shuffle<T>(items: readonly T[], rng: Rng): [T[], Rng] {
  const result = [...items];
  let current = rng;

  for (let i = result.length - 1; i > 0; i--) {
    const [j, next] = nextInt(current, i + 1);
    current = next;
    const a = result[i] as T;
    const b = result[j] as T;
    result[i] = b;
    result[j] = a;
  }

  return [result, current];
}

export function hasCard(hand: readonly Card[], card: Card): boolean {
  return hand.some((held) => sameCard(held, card));
}

export function hasSuit(hand: readonly Card[], suit: Suit): boolean {
  return hand.some((held) => held.suit === suit);
}

/** Remove a primeira ocorrencia. Lanca se a carta nao estiver na mao. */
export function removeCard(hand: readonly Card[], card: Card): Card[] {
  const index = hand.findIndex((held) => sameCard(held, card));
  if (index === -1) {
    throw new Error(`removeCard: ${cardId(card)} nao esta na mao`);
  }
  return [...hand.slice(0, index), ...hand.slice(index + 1)];
}
