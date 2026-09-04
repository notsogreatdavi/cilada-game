import type { Action } from "../game/actions";
import { legalActions } from "../game/legal";
import { applyAction } from "../game/reducer";
import type { Rng } from "../game/rng";
import { playerToAct, type GameState, type PlayerId } from "../game/state";
import { viewFor } from "../game/view";
import type { Bot } from "./types";

/**
 * Ponte entre o motor e um bot.
 *
 * E aqui, e so aqui, que o `GameState` vira `PlayerView`. O bot nunca ve o
 * estado completo, entao nao ha como ele espiar a mao de ninguem.
 */
export function chooseActionFor(
  bot: Bot,
  state: GameState,
  playerId: PlayerId,
  rng: Rng,
): [Action, Rng] {
  const legal = legalActions(state, playerId);
  if (legal.length === 0) {
    throw new Error(`chooseActionFor: ${playerId} nao tem acao legal`);
  }

  return bot.chooseAction(viewFor(state, playerId), legal, rng);
}

export interface BotMatch {
  state: GameState;
  actions: number;
}

/** Joga uma partida inteira entre bots. `bots` mapeia assento para bot. */
export function playBotMatch(
  initial: GameState,
  bots: (id: PlayerId) => Bot,
  rng: Rng,
  maxActions = 5000,
): BotMatch {
  let state = initial;
  let current = rng;
  let actions = 0;

  while (state.phase.kind !== "gameOver" && actions < maxActions) {
    const actor = playerToAct(state);
    if (!actor) break;

    const [action, next] = chooseActionFor(bots(actor), state, actor, current);
    current = next;
    state = applyAction(state, action).state;
    actions++;
  }

  return { state, actions };
}
