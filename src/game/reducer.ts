import type { Action } from "./actions";
import { hasCard, removeCard, shuffle, type Card } from "./cards";
import type { GameEvent } from "./events";
import { isLegal } from "./legal";
import { nextInt } from "./rng";
import {
  HAND_SIZE,
  nextTurn,
  playerById,
  playerToAct,
  type GameState,
  type Player,
  type PlayerId,
} from "./state";

export interface Result {
  state: GameState;
  events: GameEvent[];
}

export function applyAction(state: GameState, action: Action): Result {
  const actor = playerToAct(state);
  if (!actor) throw new Error("applyAction: a partida acabou");
  if (!isLegal(state, actor, action)) {
    throw new Error(`applyAction: ${action.type} e ilegal na fase ${state.phase.kind}`);
  }

  switch (action.type) {
    case "draw":
      return draw(state, actor);
    case "steal":
      return steal(state, actor, action.target, action.card);
    case "trade":
      return offerTrade(state, actor, action.target, action.card);
    case "tradeBack":
      return completeTrade(state, actor, action.card);
    case "discard":
      return discard(state, actor, action.card);
    default:
      throw new Error(`applyAction: ${action.type} ainda nao implementado`);
  }
}

// --- fases do turno ---------------------------------------------------------

function draw(state: GameState, actor: PlayerId): Result {
  const [card, drawn, events] = drawCard(state);

  return {
    state: {
      ...updateHand(drawn, actor, (hand) => [...hand, card]),
      phase: { kind: "action" },
    },
    events: [...events, { type: "drew", player: actor, card }],
  };
}

function steal(
  state: GameState,
  actor: PlayerId,
  targetId: PlayerId,
  club: Card,
): Result {
  const target = playerById(state, targetId);
  if (target.hand.length === 0) {
    throw new Error("steal: alvo sem cartas");
  }

  const [index, rng] = nextInt(state.rng, target.hand.length);
  const stolen = target.hand[index] as Card;

  const withTransfer = updateHand(
    updateHand({ ...state, rng }, targetId, (hand) => removeCard(hand, stolen)),
    actor,
    (hand) => [...removeCard(hand, club), stolen],
  );

  return endAction(
    { ...withTransfer, discard: [...withTransfer.discard, club] },
    actor,
    [{ type: "stole", thief: actor, target: targetId, card: stolen }],
  );
}

/**
 * A troca e uma interacao de dois lados: cada um escolhe a carta que da.
 * A carta de ouros e a propria oferta — nao vai ao descarte, vai ao alvo.
 */
function offerTrade(
  state: GameState,
  actor: PlayerId,
  targetId: PlayerId,
  offered: Card,
): Result {
  return {
    state: {
      ...updateHand(state, actor, (hand) => removeCard(hand, offered)),
      phase: { kind: "awaitingTrade", initiator: actor, target: targetId, offered },
    },
    events: [],
  };
}

function completeTrade(state: GameState, target: PlayerId, given: Card): Result {
  if (state.phase.kind !== "awaitingTrade") {
    throw new Error("completeTrade: fase incorreta");
  }
  const { initiator, offered } = state.phase;

  const swapped = updateHand(
    updateHand(state, target, (hand) => [...removeCard(hand, given), offered]),
    initiator,
    (hand) => [...hand, given],
  );

  return endAction(swapped, initiator, [
    { type: "traded", initiator, target, given, received: offered },
  ]);
}

function discard(state: GameState, actor: PlayerId, card: Card): Result {
  const dropped = updateHand(state, actor, (hand) => removeCard(hand, card));

  return endTurn(
    { ...dropped, discard: [...dropped.discard, card] },
    [{ type: "discarded", player: actor, card }],
  );
}

// --- transicoes -------------------------------------------------------------

/**
 * Fim da acao. A mao precisa voltar a HAND_SIZE: quem gastou exatamente uma
 * carta ja esta no tamanho certo e passa a vez; quem blefou, roubou ou trocou
 * termina com uma a mais e precisa descartar.
 */
function endAction(state: GameState, actor: PlayerId, events: GameEvent[]): Result {
  const hand = playerById(state, actor).hand.length;

  if (hand > HAND_SIZE) {
    return { state: { ...state, phase: { kind: "discard" } }, events };
  }

  return endTurn(state, events);
}

function endTurn(state: GameState, events: GameEvent[]): Result {
  const turn = nextTurn(state);

  return {
    state: { ...state, turn, phase: { kind: "draw" } },
    events: [...events, { type: "turnPassed", to: state.players[turn]?.id ?? "" }],
  };
}

// --- baralho ----------------------------------------------------------------

/** O monte vazio nunca e visivel fora daqui: reembaralha antes de servir. */
function drawCard(state: GameState): [Card, GameState, GameEvent[]] {
  const replenished = state.deck.length > 0 ? state : reshuffle(state);
  const events: GameEvent[] =
    replenished === state ? [] : [{ type: "deckReshuffled", cards: replenished.deck.length }];

  const card = replenished.deck[0];
  if (!card) throw new Error("drawCard: sem cartas no monte nem no descarte");

  return [card, { ...replenished, deck: replenished.deck.slice(1) }, events];
}

function reshuffle(state: GameState): GameState {
  if (state.discard.length === 0) {
    throw new Error("reshuffle: descarte vazio");
  }
  const [deck, rng] = shuffle(state.discard, state.rng);
  return { ...state, deck, discard: [], rng };
}

// --- helpers ----------------------------------------------------------------

function updateHand(
  state: GameState,
  id: PlayerId,
  change: (hand: Card[]) => Card[],
): GameState {
  return {
    ...state,
    players: state.players.map((player) =>
      player.id === id ? { ...player, hand: change(player.hand) } : player,
    ),
  };
}

export function holdsDeclared(player: Player, declared: Card): boolean {
  return hasCard(player.hand, declared);
}
