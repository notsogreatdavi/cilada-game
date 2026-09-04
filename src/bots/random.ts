import type { Action } from "../game/actions";
import { nextInt, type Rng } from "../game/rng";
import type { PlayerView } from "../game/view";
import type { Bot } from "./types";

/**
 * Escolhe uma acao legal ao acaso.
 *
 * Nao avalia nada: blefa por acidente e desafia por acidente. Serve como
 * nivel facil e como base de comparacao — um bot que nao ganha deste nao
 * esta pensando.
 */
export const randomBot: Bot = {
  level: "aleatorio",

  chooseAction(_view: PlayerView, legal: readonly Action[], rng: Rng): [Action, Rng] {
    if (legal.length === 0) throw new Error("randomBot: sem acao legal");

    const [index, next] = nextInt(rng, legal.length);
    return [legal[index] as Action, next];
  },
};
