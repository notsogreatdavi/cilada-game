import type { Card } from "./cards";
import type { PlayerId } from "./state";

/**
 * O que aconteceu, em ordem. A camada 3D anima a partir daqui em vez de
 * comparar estados: diff de estado nao diz de onde a carta veio.
 *
 * Alguns eventos carregam informacao oculta (`card`). Use `redactEvents`
 * de view.ts antes de entregar a um jogador.
 */
export type GameEvent =
  | { type: "drew"; player: PlayerId; card: Card }
  | { type: "attacked"; attacker: PlayerId; target: PlayerId; declared: Card }
  | { type: "attackAccepted"; target: PlayerId }
  | { type: "challenged"; challenger: PlayerId }
  | { type: "revealed"; player: PlayerId; card: Card; truthful: boolean }
  | { type: "defended"; player: PlayerId; card: Card }
  | { type: "stole"; thief: PlayerId; target: PlayerId; card: Card }
  | { type: "traded"; initiator: PlayerId; target: PlayerId; given: Card; received: Card }
  | { type: "discarded"; player: PlayerId; card: Card }
  | { type: "chipLost"; player: PlayerId; remaining: number }
  | { type: "deckReshuffled"; cards: number }
  | { type: "eliminated"; player: PlayerId }
  | { type: "turnPassed"; to: PlayerId }
  | { type: "gameOver"; winner: PlayerId };
