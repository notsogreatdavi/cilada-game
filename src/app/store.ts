import type { Action } from "../game/actions";
import type { GameEvent } from "../game/events";
import { chooseRandomAction } from "../game/randomPlayer";
import { applyAction } from "../game/reducer";
import { seedRng, type Rng } from "../game/rng";
import {
  playerById,
  playerToAct,
  setupGame,
  type GameState,
  type PlayerId,
} from "../game/state";
import { redactEvents, type RedactedEvent } from "../game/view";

/**
 * A sessao de jogo.
 *
 * Guarda o estado, o log e quem esta com o dispositivo. Nao sabe nada de DOM
 * nem de three.js — por isso da para testar o fluxo inteiro sem navegador.
 */

export interface SessionOptions {
  names: readonly string[];
  automatic: readonly PlayerId[];
  seed: number;
}

export type Listener = (session: Session) => void;

export class Session {
  private state: GameState;
  private rng: Rng;
  private readonly automatic: ReadonlySet<PlayerId>;
  private readonly listeners = new Set<Listener>();

  /** Quem ja confirmou estar olhando a tela. */
  private holder: PlayerId | null = null;
  private log: RedactedEvent[] = [];

  constructor(options: SessionOptions) {
    this.state = setupGame(options.names, options.seed);
    this.rng = seedRng(options.seed + 1000);
    this.automatic = new Set(options.automatic);
    this.resolveAutomatic();
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  get currentState(): GameState {
    return this.state;
  }

  get events(): readonly RedactedEvent[] {
    return this.log;
  }

  get finished(): boolean {
    return this.state.phase.kind === "gameOver";
  }

  get winner(): PlayerId | null {
    return this.state.phase.kind === "gameOver" ? this.state.phase.winner : null;
  }

  /** Quem o motor espera que aja. Null quando a partida acabou. */
  get actor(): PlayerId | null {
    return playerToAct(this.state);
  }

  isAutomatic(id: PlayerId): boolean {
    return this.automatic.has(id);
  }

  nameOf(id: PlayerId): string {
    return playerById(this.state, id).name;
  }

  /**
   * True quando a tela precisa esconder tudo ate a pessoa certa confirmar.
   * So faz sentido com mais de um humano na mesa.
   */
  get awaitingHandoff(): boolean {
    const actor = this.actor;
    if (!actor || this.finished) return false;
    if (!this.sharedScreen) return false;

    return actor !== this.holder;
  }

  private get sharedScreen(): boolean {
    return this.state.players.length - this.automatic.size > 1;
  }

  /** A pessoa da vez confirmou que esta olhando. */
  takeDevice(): void {
    this.holder = this.actor;
    this.notify();
  }

  dispatch(action: Action): void {
    const actor = this.actor;
    if (!actor) throw new Error("dispatch: a partida acabou");

    this.apply(action);
    this.resolveAutomatic();
    this.notify();
  }

  private apply(action: Action): void {
    const before = this.state;
    const result = applyAction(before, action);
    this.state = result.state;
    this.record(result.events);
  }

  /** Resolve assentos automaticos ate a vez voltar a um humano. */
  private resolveAutomatic(): void {
    while (!this.finished) {
      const actor = this.actor;
      if (!actor || !this.automatic.has(actor)) break;

      const [action, rng] = chooseRandomAction(this.state, actor, this.rng);
      this.rng = rng;
      this.apply(action);
    }

    // Um unico humano nunca precisa passar o dispositivo.
    if (!this.sharedScreen) this.holder = this.actor;
  }

  /**
   * O log e publico: usa a redacao de um espectador, nunca os eventos crus.
   * Sem isso a carta comprada por um jogador apareceria para a mesa toda.
   */
  private record(events: readonly GameEvent[]): void {
    this.log = [...this.log, ...redactEvents(events, SPECTATOR)];
  }

  private notify(): void {
    for (const listener of this.listeners) listener(this);
  }
}

/** Id que nao pertence a nenhum jogador: ve so o que a mesa veria. */
const SPECTATOR = "__espectador__";
