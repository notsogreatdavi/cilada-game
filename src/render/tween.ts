/**
 * Interpolacao minima.
 *
 * O jogo precisa de lerp de posicao e rotacao com easing — cerca de 40 linhas.
 * Uma biblioteca de animacao inteira para isso contraria o YAGNI do projeto.
 */

export type Easing = (t: number) => number;

export const linear: Easing = (t) => t;
export const easeOutQuad: Easing = (t) => 1 - (1 - t) * (1 - t);
export const easeInOutQuad: Easing = (t) =>
  t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;

/** Passa um pouco do alvo e volta — bom para carta que assenta na mesa. */
export const easeOutBack: Easing = (t) => {
  const overshoot = 1.70158;
  return 1 + (overshoot + 1) * (t - 1) ** 3 + overshoot * (t - 1) ** 2;
};

export function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}

export function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export interface TweenOptions {
  duration: number;
  easing?: Easing;
  delay?: number;
  onUpdate: (t: number) => void;
  onComplete?: () => void;
}

export class Tween {
  private elapsed = 0;
  private finished = false;
  private readonly easing: Easing;
  private readonly delay: number;

  constructor(private readonly options: TweenOptions) {
    this.easing = options.easing ?? easeOutQuad;
    this.delay = options.delay ?? 0;
  }

  get done(): boolean {
    return this.finished;
  }

  /** Avanca o tempo. `delta` em segundos. */
  advance(delta: number): void {
    if (this.finished) return;

    this.elapsed += delta;
    if (this.elapsed < this.delay) return;

    const progress = clamp01(
      (this.elapsed - this.delay) / Math.max(this.options.duration, 1e-6),
    );

    this.options.onUpdate(this.easing(progress));

    if (progress >= 1) {
      this.finished = true;
      this.options.onComplete?.();
    }
  }

  /** Salta para o fim. Util quando o jogador pula a animacao. */
  finish(): void {
    if (this.finished) return;
    this.finished = true;
    this.options.onUpdate(this.easing(1));
    this.options.onComplete?.();
  }
}

export class TweenGroup {
  private tweens: Tween[] = [];

  add(options: TweenOptions): Tween {
    const tween = new Tween(options);
    this.tweens.push(tween);
    return tween;
  }

  get size(): number {
    return this.tweens.length;
  }

  get idle(): boolean {
    return this.tweens.length === 0;
  }

  advance(delta: number): void {
    for (const tween of this.tweens) tween.advance(delta);
    this.tweens = this.tweens.filter((tween) => !tween.done);
  }

  finishAll(): void {
    for (const tween of this.tweens) tween.finish();
    this.tweens = [];
  }
}
