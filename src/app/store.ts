import type { Action } from "../game/actions";
import type { GameEvent } from "../game/events";
import { botFor, chooseActionFor, type BotLevel } from "../bots";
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
  /** Assentos automaticos e o nivel de cada um. */
  automatic: ReadonlyMap<PlayerId, BotLevel>;
  seed: number;
}

export type Listener = (session: Session) => void;

export class Session {
  private state: GameState;
  private rng: Rng;
  private readonly automatic: ReadonlyMap<PlayerId, BotLevel>;
  private readonly listeners = new Set<Listener>();

  /** Quem ja confirmou estar olhando a tela. */
  private holder: PlayerId | null = null;
  private log: RedactedEvent[] = [];

  /** Eventos ainda nao apresentados. Quem define o ritmo e a camada de cima. */
  private queue: RedactedEvent[] = [];

  constructor(options: SessionOptions) {
    this.state = setupGame(options.names, options.seed);
    this.rng = seedRng(options.seed + 1000);
    this.automatic = new Map(options.automatic);
    this.syncHolder();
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

  private levelOf(id: PlayerId): BotLevel {
    return this.automatic.get(id) ?? "aleatorio";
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
    this.syncHolder();
    this.notify();
  }

  /**
   * Resolve UMA jogada automatica. Devolve false quando nao ha nenhuma
   * pendente — a vez e de um humano, ou a partida acabou.
   *
   * Uma por chamada e nao todas de uma vez: e o que permite a camada de
   * apresentacao dar pausa entre elas em vez de o jogador ver tres turnos
   * resolverem num piscar.
   */
  step(): boolean {
    if (this.finished) return false;

    const actor = this.actor;
    if (!actor || !this.automatic.has(actor)) return false;

    const [action, rng] = chooseActionFor(botFor(this.levelOf(actor)), this.state, actor, this.rng);
    this.rng = rng;
    this.apply(action);
    this.syncHolder();
    this.notify();

    return true;
  }

  /** True quando ainda ha jogada automatica a resolver. */
  get hasPendingStep(): boolean {
    const actor = this.actor;
    return !this.finished && actor !== null && this.automatic.has(actor);
  }

  /** Retira da fila os eventos ainda nao apresentados. */
  takeEvents(): RedactedEvent[] {
    const pending = this.queue;
    this.queue = [];
    return pending;
  }

  private apply(action: Action): void {
    const before = this.state;
    const result = applyAction(before, action);
    this.state = result.state;
    this.record(result.events);
  }

  /** Um unico humano nunca precisa passar o dispositivo. */
  private syncHolder(): void {
    if (!this.sharedScreen) this.holder = this.actor;
  }

  /**
   * O log e publico: usa a redacao de um espectador, nunca os eventos crus.
   * Sem isso a carta comprada por um jogador apareceria para a mesa toda.
   */
  private record(events: readonly GameEvent[]): void {
    const redacted = redactEvents(events, SPECTATOR);
    this.log = [...this.log, ...redacted];
    this.queue = [...this.queue, ...redacted];
  }

  private notify(): void {
    for (const listener of this.listeners) listener(this);
  }
}

/** Id que nao pertence a nenhum jogador: ve so o que a mesa veria. */
const SPECTATOR = "__espectador__";
