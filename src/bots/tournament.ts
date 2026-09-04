import { botFor, type BotLevel } from "./index";
import { chooseActionFor } from "./play";
import { applyAction } from "../game/reducer";
import { seedRng } from "../game/rng";
import { playerToAct, setupGame } from "../game/state";

/**
 * Cruza niveis de bot para medir qual e mais forte.
 *
 * Existe porque "parece mais esperto" nao e medida. Se o ardiloso nao vence
 * o cauteloso aqui, a heuristica esta errada — e o numero diz isso antes de
 * alguem perder uma tarde jogando contra ele.
 */

export interface MatchupResult {
  /** Nivel do assento 0, medido contra os demais. */
  challenger: BotLevel;
  field: BotLevel;
  matches: number;
  challengerWins: number;
  winRate: number;
  averageTurns: number;
  bluffRate: number;
  challengeAccuracy: number;
}

const MAX_ACTIONS = 5000;

export function runMatchup(
  challenger: BotLevel,
  field: BotLevel,
  matches: number,
  players = 3,
  firstSeed = 1,
): MatchupResult {
  let wins = 0;
  let turns = 0;
  let finished = 0;
  let attacks = 0;
  let bluffs = 0;
  let challenges = 0;
  let caught = 0;

  const names = Array.from({ length: players }, (_, i) => `p${i}`);

  for (let match = 0; match < matches; match++) {
    const seed = firstSeed + match;
    // Gira o assento do desafiante: sentar antes ou depois nao deve pesar.
    const seat = match % players;

    let state = setupGame(names, seed);
    let rng = seedRng(seed + 4241);
    let actions = 0;

    while (state.phase.kind !== "gameOver" && actions < MAX_ACTIONS) {
      const actor = playerToAct(state);
      if (!actor) break;

      const level = actor === `p${seat}` ? challenger : field;
      const before = state;
      const [action, next] = chooseActionFor(botFor(level), before, actor, rng);
      rng = next;

      const applied = applyAction(before, action);
      state = applied.state;
      actions++;

      for (const event of applied.events) {
        if (event.type === "attacked") {
          attacks++;
          const attacker = before.players.find((p) => p.id === event.attacker);
          const held = attacker?.hand.some(
            (card) =>
              card.suit === event.declared.suit && card.rank === event.declared.rank,
          );
          if (!held) bluffs++;
        }
        if (event.type === "challenged") challenges++;
        if (event.type === "revealed" && !event.truthful) caught++;
        if (event.type === "turnPassed") turns++;
      }
    }

    if (state.phase.kind !== "gameOver") continue;

    finished++;
    if (state.phase.winner === `p${seat}`) wins++;
  }

  return {
    challenger,
    field,
    matches,
    challengerWins: wins,
    winRate: finished === 0 ? 0 : wins / finished,
    averageTurns: finished === 0 ? 0 : turns / finished,
    bluffRate: attacks === 0 ? 0 : bluffs / attacks,
    challengeAccuracy: challenges === 0 ? 0 : caught / challenges,
  };
}
