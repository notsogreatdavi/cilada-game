import { hasCard } from "../game/cards";
import type { GameEvent } from "../game/events";
import { playerById, type GameState, type PlayerId } from "../game/state";

/**
 * Instrumentacao de playtest.
 *
 * Diferente do resto da interface, isto espia o `GameState` cru: precisa saber
 * que um ataque era blefe mesmo quando ninguem desafiou, e essa e justamente
 * a informacao que a mesa nao tem. E ferramenta de dev, nao caminho de jogo.
 */
export interface Stats {
  turns: number;
  attacks: number;
  bluffsAttempted: number;
  bluffsCaught: number;
  challenges: number;
  challengesWrong: number;
  defenses: number;
  steals: number;
  trades: number;
  chipsLost: Record<PlayerId, number>;
  reshuffles: number;
}

export function emptyStats(): Stats {
  return {
    turns: 0,
    attacks: 0,
    bluffsAttempted: 0,
    bluffsCaught: 0,
    challenges: 0,
    challengesWrong: 0,
    defenses: 0,
    steals: 0,
    trades: 0,
    chipsLost: {},
    reshuffles: 0,
  };
}

/**
 * Acumula uma transicao. `before` e o estado ANTES da acao — e onde a mao do
 * atacante ainda mostra se a declaracao era verdade.
 */
export function accumulate(
  stats: Stats,
  before: GameState,
  events: readonly GameEvent[],
): Stats {
  const next = { ...stats, chipsLost: { ...stats.chipsLost } };

  for (const event of events) {
    switch (event.type) {
      case "attacked": {
        next.attacks++;
        const attacker = playerById(before, event.attacker);
        if (!hasCard(attacker.hand, event.declared)) next.bluffsAttempted++;
        break;
      }
      case "challenged":
        next.challenges++;
        break;
      case "revealed":
        if (event.truthful) next.challengesWrong++;
        else next.bluffsCaught++;
        break;
      case "defended":
        next.defenses++;
        break;
      case "stole":
        next.steals++;
        break;
      case "traded":
        next.trades++;
        break;
      case "chipLost":
        next.chipsLost[event.player] = (next.chipsLost[event.player] ?? 0) + 1;
        break;
      case "deckReshuffled":
        next.reshuffles++;
        break;
      case "turnPassed":
        next.turns++;
        break;
      default:
        break;
    }
  }

  return next;
}

export function bluffRate(stats: Stats): number {
  return stats.attacks === 0 ? 0 : stats.bluffsAttempted / stats.attacks;
}

export function challengeRate(stats: Stats): number {
  return stats.attacks === 0 ? 0 : stats.challenges / stats.attacks;
}

/** Fracao dos desafios que acertaram um blefe de verdade. */
export function challengeAccuracy(stats: Stats): number {
  return stats.challenges === 0 ? 0 : stats.bluffsCaught / stats.challenges;
}

export function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}
