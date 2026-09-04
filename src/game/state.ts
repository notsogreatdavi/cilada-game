import { createDeck, shuffle, type Card } from "./cards";
import { seedRng, type Rng } from "./rng";

export type PlayerId = string;

export const HAND_SIZE = 5;
export const STARTING_CHIPS = 3;
export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 6;

export interface Player {
  id: PlayerId;
  name: string;
  hand: Card[];
  chips: number;
  eliminated: boolean;
}

/**
 * A fase diz de quem o motor espera acao e o que ela pode ser.
 * `awaitingDefense` e `awaitingTrade` esperam do alvo, nao de quem joga.
 */
export type Phase =
  | { kind: "draw" }
  | { kind: "action" }
  | { kind: "awaitingDefense"; attacker: PlayerId; target: PlayerId; declared: Card }
  | { kind: "awaitingTrade"; initiator: PlayerId; target: PlayerId; offered: Card }
  | { kind: "discard" }
  | { kind: "gameOver"; winner: PlayerId };

export interface GameState {
  players: Player[];
  turn: number;
  phase: Phase;
  deck: Card[];
  discard: Card[];
  /**
   * Cartas gastas viradas para baixo — hoje so a copas usada em defesa.
   * Ficam fora do descarte publico para que ninguem descubra qual foi,
   * mas voltam ao monte no reembaralhamento: seguem no jogo.
   */
  burned: Card[];
  rng: Rng;
}

export function setupGame(names: readonly string[], seed: number): GameState {
  if (names.length < MIN_PLAYERS || names.length > MAX_PLAYERS) {
    throw new Error(
      `setupGame: ${MIN_PLAYERS} a ${MAX_PLAYERS} jogadores, recebeu ${names.length}`,
    );
  }

  const [deck, rng] = shuffle(createDeck(), seedRng(seed));

  const players = names.map((name, index) => ({
    id: `p${index}`,
    name,
    hand: deck.slice(index * HAND_SIZE, (index + 1) * HAND_SIZE),
    chips: STARTING_CHIPS,
    eliminated: false,
  }));

  return {
    players,
    turn: 0,
    phase: { kind: "draw" },
    deck: deck.slice(names.length * HAND_SIZE),
    discard: [],
    burned: [],
    rng,
  };
}

export function playerAt(state: GameState, index: number): Player {
  const player = state.players[index];
  if (!player) throw new Error(`playerAt: indice ${index} fora da mesa`);
  return player;
}

export function playerById(state: GameState, id: PlayerId): Player {
  const player = state.players.find((candidate) => candidate.id === id);
  if (!player) throw new Error(`playerById: jogador ${id} nao existe`);
  return player;
}

export function currentPlayer(state: GameState): Player {
  return playerAt(state, state.turn);
}

export function activePlayers(state: GameState): Player[] {
  return state.players.filter((player) => !player.eliminated);
}

/** Quem o motor espera que aja agora. */
export function playerToAct(state: GameState): PlayerId | null {
  switch (state.phase.kind) {
    case "draw":
    case "action":
    case "discard":
      return currentPlayer(state).id;
    case "awaitingDefense":
      return state.phase.target;
    case "awaitingTrade":
      return state.phase.target;
    case "gameOver":
      return null;
  }
}

/** Proximo assento ocupado, pulando eliminados. */
export function nextTurn(state: GameState): number {
  const total = state.players.length;
  for (let step = 1; step <= total; step++) {
    const index = (state.turn + step) % total;
    if (!playerAt(state, index).eliminated) return index;
  }
  throw new Error("nextTurn: nenhum jogador ativo");
}
