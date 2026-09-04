import type { Card } from "./cards";
import type { PlayerId } from "./state";

/**
 * Tudo o que um jogador pode fazer. A UI e os bots so despacham valores
 * desta uniao; nada mais muta o estado.
 */
export type Action =
  | { type: "draw" }
  | { type: "attack"; target: PlayerId; declared: Card }
  | { type: "steal"; target: PlayerId; card: Card }
  | { type: "trade"; target: PlayerId; card: Card }
  | { type: "acceptAttack" }
  | { type: "challenge" }
  | { type: "defend"; card: Card }
  | { type: "tradeBack"; card: Card }
  | { type: "discard"; card: Card };

export type ActionType = Action["type"];
