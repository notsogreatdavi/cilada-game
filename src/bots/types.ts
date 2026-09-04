import type { Action } from "../game/actions";
import type { Rng } from "../game/rng";
import type { PlayerView } from "../game/view";

/**
 * Um adversario automatico.
 *
 * Recebe a `PlayerView` e nao o `GameState`: as maos alheias simplesmente
 * nao estao ali. Trapacear fica impossivel por construcao, e nao por
 * disciplina de quem escreve a heuristica.
 *
 * `legal` ja vem calculado pelo motor — o bot escolhe dentro dele e nunca
 * inventa uma jogada.
 */
export interface Bot {
  readonly level: BotLevel;
  chooseAction(view: PlayerView, legal: readonly Action[], rng: Rng): [Action, Rng];
}

export const BOT_LEVELS = ["aleatorio", "cauteloso", "ardiloso"] as const;
export type BotLevel = (typeof BOT_LEVELS)[number];

export const LEVEL_LABEL: Record<BotLevel, string> = {
  aleatorio: "aleatorio",
  cauteloso: "cauteloso",
  ardiloso: "ardiloso",
};
