import type { Action } from "./actions";
import { legalActions } from "./legal";
import { applyAction } from "./reducer";
import { nextInt, type Rng } from "./rng";
import { playerToAct, type GameState, type PlayerId } from "./state";

/**
 * Escolhe uma acao legal ao acaso.
 *
 * Nao e um bot: nao avalia nada, blefa por acidente e desafia por acidente.
 * Serve para provar que nenhuma sequencia de acoes validas trava o motor e
 * para preencher assentos durante o playtest. O bot de verdade vem na etapa 6.
 */
export function chooseRandomAction(
  state: GameState,
  playerId: PlayerId,
  rng: Rng,
): [Action, Rng] {
  const legal = legalActions(state, playerId);
  if (legal.length === 0) {
    throw new Error(`chooseRandomAction: ${playerId} nao tem acao legal`);
  }

  const [index, next] = nextInt(rng, legal.length);
  return [legal[index] as Action, next];
}

export interface RandomMatch {
  state: GameState;
  actions: number;
}

/** Joga uma partida inteira ao acaso. Devolve o estado final. */
export function playRandomMatch(
  initial: GameState,
  rng: Rng,
  maxActions = 5000,
): RandomMatch {
  let state = initial;
  let current = rng;
  let actions = 0;

  while (state.phase.kind !== "gameOver" && actions < maxActions) {
    const actor = playerToAct(state);
    if (!actor) break;

    const [action, next] = chooseRandomAction(state, actor, current);
    current = next;
    state = applyAction(state, action).state;
    actions++;
  }

  return { state, actions };
}
