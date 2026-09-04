import type { Action } from "./actions";
import { RANKS, SUITS, hasSuit, type Card } from "./cards";
import { activePlayers, playerById, playerToAct, type GameState, type PlayerId } from "./state";

/**
 * Unica fonte do que e permitido. A UI desenha botoes a partir daqui e os
 * bots escolhem de dentro daqui. O reducer revalida, mas nao redefine.
 */
export function legalActions(state: GameState, playerId: PlayerId): Action[] {
  if (playerToAct(state) !== playerId) return [];

  const player = playerById(state, playerId);
  if (player.eliminated) return [];

  switch (state.phase.kind) {
    case "draw":
      return [{ type: "draw" }];

    case "action":
      return turnActions(state, playerId);

    case "awaitingDefense":
      return defenseActions(player.hand);

    case "awaitingTrade":
      return player.hand.map((card) => ({ type: "tradeBack", card }));

    case "discard":
      return player.hand.map((card) => ({ type: "discard", card }));

    case "gameOver":
      return [];
  }
}

function turnActions(state: GameState, playerId: PlayerId): Action[] {
  const player = playerById(state, playerId);
  const targets = activePlayers(state)
    .filter((other) => other.id !== playerId)
    .map((other) => other.id);

  const actions: Action[] = [];

  // Espadas e a unica acao declarada: pode-se anunciar qualquer carta do
  // naipe, inclusive uma que nao se tem. E dai que nasce o blefe.
  for (const target of targets) {
    for (const declared of everySpade()) {
      actions.push({ type: "attack", target, declared });
    }
  }

  // Paus, ouros e copas exigem a carta real — o motor e o arbitro.
  for (const target of targets) {
    for (const card of player.hand) {
      if (card.suit === "clubs") actions.push({ type: "steal", target, card });
      if (card.suit === "diamonds") actions.push({ type: "trade", target, card });
    }
  }

  return actions;
}

function defenseActions(hand: readonly Card[]): Action[] {
  const actions: Action[] = [
    { type: "acceptAttack" },
    { type: "challenge" },
  ];

  if (hasSuit(hand, "hearts")) {
    for (const card of hand) {
      if (card.suit === "hearts") actions.push({ type: "defend", card });
    }
  }

  return actions;
}

function everySpade(): Card[] {
  return RANKS.map((rank) => ({ suit: SUITS[0], rank }));
}

export function isLegal(state: GameState, playerId: PlayerId, action: Action): boolean {
  return legalActions(state, playerId).some(
    (candidate) => JSON.stringify(candidate) === JSON.stringify(action),
  );
}
