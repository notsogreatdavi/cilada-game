import { chooseActionFor } from "../bots";
import { randomBot } from "../bots/random";
import { applyAction } from "../game/reducer";
import { seedRng } from "../game/rng";
import { playerToAct, setupGame, type PlayerId } from "../game/state";
import { accumulate, emptyStats, type Stats } from "./stats";

/**
 * Roda muitas partidas automaticas e agrega.
 *
 * LIMITE IMPORTANTE: os jogadores sao aleatorios. Blefam por acidente e
 * desafiam por acidente. O lote responde bem "a partida termina? em quantos
 * turnos? algum assento e favorecido?" e responde MAL "a defesa esta forte
 * demais?", porque ninguem esta jogando com intencao.
 */
export interface BatchResult {
  matches: number;
  unfinished: number;
  averageTurns: number;
  minTurns: number;
  maxTurns: number;
  winsBySeat: Record<PlayerId, number>;
  totals: Stats;
}

const MAX_ACTIONS = 5000;

export function simulateBatch(
  playerCount: number,
  matches: number,
  firstSeed: number,
): BatchResult {
  const names = Array.from({ length: playerCount }, (_, i) => `p${i}`);
  const winsBySeat: Record<PlayerId, number> = {};
  let totals = emptyStats();
  let unfinished = 0;
  let turnSum = 0;
  let minTurns = Number.POSITIVE_INFINITY;
  let maxTurns = 0;

  for (let match = 0; match < matches; match++) {
    const seed = firstSeed + match;
    let state = setupGame(names, seed);
    let rng = seedRng(seed + 7919);
    let stats = emptyStats();
    let actions = 0;

    while (state.phase.kind !== "gameOver" && actions < MAX_ACTIONS) {
      const actor = playerToAct(state);
      if (!actor) break;

      const [action, next] = chooseActionFor(randomBot, state, actor, rng);
      rng = next;

      const before = state;
      const applied = applyAction(before, action);
      state = applied.state;
      stats = accumulate(stats, before, applied.events);
      actions++;
    }

    if (state.phase.kind !== "gameOver") {
      unfinished++;
      continue;
    }

    const winner = state.phase.winner;
    winsBySeat[winner] = (winsBySeat[winner] ?? 0) + 1;

    turnSum += stats.turns;
    minTurns = Math.min(minTurns, stats.turns);
    maxTurns = Math.max(maxTurns, stats.turns);
    totals = mergeStats(totals, stats);
  }

  const finished = matches - unfinished;

  return {
    matches,
    unfinished,
    averageTurns: finished === 0 ? 0 : turnSum / finished,
    minTurns: finished === 0 ? 0 : minTurns,
    maxTurns,
    winsBySeat,
    totals,
  };
}

function mergeStats(a: Stats, b: Stats): Stats {
  const chipsLost = { ...a.chipsLost };
  for (const [id, count] of Object.entries(b.chipsLost)) {
    chipsLost[id] = (chipsLost[id] ?? 0) + count;
  }

  return {
    turns: a.turns + b.turns,
    attacks: a.attacks + b.attacks,
    bluffsAttempted: a.bluffsAttempted + b.bluffsAttempted,
    bluffsCaught: a.bluffsCaught + b.bluffsCaught,
    challenges: a.challenges + b.challenges,
    challengesWrong: a.challengesWrong + b.challengesWrong,
    defenses: a.defenses + b.defenses,
    steals: a.steals + b.steals,
    trades: a.trades + b.trades,
    chipsLost,
    reshuffles: a.reshuffles + b.reshuffles,
  };
}

/** Maior desvio da taxa de vitoria em relacao ao esperado por assento. */
export function seatBias(result: BatchResult, playerCount: number): number {
  const finished = result.matches - result.unfinished;
  if (finished === 0) return 0;

  const expected = 1 / playerCount;
  let worst = 0;

  for (let seat = 0; seat < playerCount; seat++) {
    const wins = result.winsBySeat[`p${seat}`] ?? 0;
    worst = Math.max(worst, Math.abs(wins / finished - expected));
  }

  return worst;
}
