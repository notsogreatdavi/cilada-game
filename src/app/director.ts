import type { RedactedEvent } from "../game/view";

/**
 * Ritmo da apresentacao.
 *
 * Consome a fila de eventos do store um a um, dando a cada um o tempo que a
 * sua animacao precisa, e so entao pede a proxima jogada automatica. Enquanto
 * ha fila, a entrada fica travada: um clique no meio de um voo agiria sobre
 * um estado que ja mudou.
 */

export interface DirectorHooks {
  /** Apresenta um evento. Devolve quantos segundos segurar antes do proximo. */
  present: (event: RedactedEvent) => number;
  /** Resolve uma jogada automatica. False quando nao ha nenhuma. */
  step: () => boolean;
  /** Retira da fila os eventos ainda nao apresentados. */
  take: () => RedactedEvent[];
  /** Chamado quando a fila esvazia e a entrada volta a ser aceita. */
  onIdle: () => void;
}

/** Pausa entre jogadas automaticas, para dar tempo de acompanhar. */
export const BOT_PAUSE = 0.75;

export class Director {
  private queue: RedactedEvent[] = [];
  private wait = 0;
  private running = false;

  constructor(private readonly hooks: DirectorHooks) {}

  /** True enquanto ha animacao pendente — a entrada deve ficar travada. */
  get busy(): boolean {
    return this.running;
  }

  /** Chamado depois de uma acao do jogador. */
  begin(): void {
    this.pull();
    this.running = true;
    this.wait = 0;
  }

  /** Avanca o tempo. `delta` em segundos. */
  advance(delta: number): void {
    if (!this.running) return;

    this.wait -= delta;
    if (this.wait > 0) return;

    const next = this.queue.shift();
    if (next) {
      this.wait = this.hooks.present(next);
      return;
    }

    // Fila vazia: ou o proximo bot joga, ou a vez voltou a um humano.
    if (this.hooks.step()) {
      this.pull();
      this.wait = BOT_PAUSE;
      return;
    }

    this.running = false;
    this.hooks.onIdle();
  }

  /** Descarta a fila e devolve o controle. Usado ao reiniciar a partida. */
  reset(): void {
    this.queue = [];
    this.wait = 0;
    this.running = false;
  }

  private pull(): void {
    this.queue = [...this.queue, ...this.hooks.take()];
  }
}
