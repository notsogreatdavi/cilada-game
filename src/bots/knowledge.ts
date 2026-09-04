import { RANKS, cardId, hasCard, type Card, type Suit } from "../game/cards";
import type { PlayerView } from "../game/view";

/**
 * O que um bot consegue deduzir olhando so a propria view.
 *
 * Nada aqui usa informacao privilegiada: a mao propria e o descarte publico
 * bastam para as decisoes que importam. E o mesmo que um humano atento faria.
 */

export const RANKS_PER_SUIT = RANKS.length;

/**
 * A carta declarada nao pode estar com o atacante: ou esta na minha mao, ou
 * ja foi para o descarte. Prova certa de blefe.
 */
export function isProvenBluff(view: PlayerView, declared: Card): boolean {
  if (hasCard(view.you.hand, declared)) return true;

  const id = cardId(declared);
  return view.discard.some((card) => cardId(card) === id);
}

/** Quantas cartas de um naipe ainda podem estar nas maos dos outros. */
export function unseenOfSuit(view: PlayerView, suit: Suit): number {
  const mine = view.you.hand.filter((card) => card.suit === suit).length;
  const discarded = view.discard.filter((card) => card.suit === suit).length;

  return Math.max(0, RANKS_PER_SUIT - mine - discarded);
}

/**
 * Chance estimada de o ataque ser blefe, sem prova.
 *
 * Quanto menos espadas restam por ai e quanto menor a mao do atacante, mais
 * provavel que ele esteja inventando. E uma estimativa grosseira de proposito:
 * o valor exato importa menos que a ordem de grandeza.
 */
export function bluffChance(view: PlayerView, attacker: string): number {
  const spadesLeft = unseenOfSuit(view, "spades");
  const opponent = view.opponents.find((other) => other.id === attacker);
  const handSize = opponent?.handSize ?? 5;

  if (spadesLeft === 0) return 1;

  // Com poucas espadas circulando e mao pequena, a declaracao e suspeita.
  const density = spadesLeft / 39;
  const expected = 1 - (1 - density) ** handSize;

  return clamp01(1 - expected);
}

export function cardsOfSuit(hand: readonly Card[], suit: Suit): Card[] {
  return hand.filter((card) => card.suit === suit);
}

/** O naipe mais abundante na mao: o mais barato de descartar. */
export function mostAbundantSuit(hand: readonly Card[]): Suit | null {
  const counts = new Map<Suit, number>();
  for (const card of hand) counts.set(card.suit, (counts.get(card.suit) ?? 0) + 1);

  let best: Suit | null = null;
  let bestCount = 0;
  for (const [suit, count] of counts) {
    if (count > bestCount) {
      best = suit;
      bestCount = count;
    }
  }

  return best;
}

/** Fichas do adversario com menos fichas, entre os que seguem na mesa. */
export function weakestOpponent(view: PlayerView): string | null {
  const alive = view.opponents.filter((other) => !other.eliminated);
  if (alive.length === 0) return null;

  return alive.reduce((weakest, other) =>
    other.chips < weakest.chips ? other : weakest,
  ).id;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}
