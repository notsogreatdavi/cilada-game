import { describe, expect, it, vi } from "vitest";
import {
  Tween,
  TweenGroup,
  clamp01,
  easeInOutQuad,
  easeOutBack,
  easeOutQuad,
  lerp,
  linear,
} from "./tween";

describe("easings", () => {
  it("comecam em 0 e terminam em 1", () => {
    for (const easing of [linear, easeOutQuad, easeInOutQuad, easeOutBack]) {
      expect(easing(0)).toBeCloseTo(0);
      expect(easing(1)).toBeCloseTo(1);
    }
  });

  it("avancam sempre para frente", () => {
    for (const easing of [linear, easeOutQuad, easeInOutQuad]) {
      let previous = -1;
      for (let t = 0; t <= 1; t += 0.05) {
        const value = easing(t);
        expect(value).toBeGreaterThanOrEqual(previous);
        previous = value;
      }
    }
  });

  it("easeOutBack passa do alvo antes de voltar", () => {
    const overshoots = [0.6, 0.7, 0.8].map(easeOutBack);
    expect(Math.max(...overshoots)).toBeGreaterThan(1);
  });
});

describe("lerp e clamp01", () => {
  it("interpola entre os extremos", () => {
    expect(lerp(0, 10, 0)).toBe(0);
    expect(lerp(0, 10, 0.5)).toBe(5);
    expect(lerp(0, 10, 1)).toBe(10);
    expect(lerp(-5, 5, 0.5)).toBe(0);
  });

  it("clamp01 prende fora do intervalo", () => {
    expect(clamp01(-2)).toBe(0);
    expect(clamp01(0.3)).toBe(0.3);
    expect(clamp01(9)).toBe(1);
  });
});

describe("Tween", () => {
  it("avanca ate 1 e avisa quando termina", () => {
    const values: number[] = [];
    const onComplete = vi.fn();
    const tween = new Tween({
      duration: 1, easing: linear, onUpdate: (t) => values.push(t), onComplete,
    });

    tween.advance(0.5);
    tween.advance(0.5);

    expect(values.at(-1)).toBe(1);
    expect(tween.done).toBe(true);
    expect(onComplete).toHaveBeenCalledOnce();
  });

  it("nao passa de 1 mesmo com delta grande", () => {
    const values: number[] = [];
    const tween = new Tween({
      duration: 1, easing: linear, onUpdate: (t) => values.push(t),
    });

    tween.advance(99);
    expect(values).toEqual([1]);
  });

  it("respeita o atraso antes de comecar", () => {
    const onUpdate = vi.fn();
    const tween = new Tween({ duration: 1, delay: 0.5, onUpdate });

    tween.advance(0.3);
    expect(onUpdate).not.toHaveBeenCalled();

    tween.advance(0.3);
    expect(onUpdate).toHaveBeenCalled();
  });

  it("para de atualizar depois de terminado", () => {
    const onUpdate = vi.fn();
    const tween = new Tween({ duration: 1, onUpdate });

    tween.advance(1);
    const calls = onUpdate.mock.calls.length;
    tween.advance(1);

    expect(onUpdate.mock.calls.length).toBe(calls);
  });

  it("finish salta direto para o fim", () => {
    const onUpdate = vi.fn();
    const onComplete = vi.fn();
    const tween = new Tween({ duration: 10, onUpdate, onComplete });

    tween.finish();

    expect(onUpdate).toHaveBeenCalledWith(1);
    expect(onComplete).toHaveBeenCalledOnce();
    expect(tween.done).toBe(true);
  });

  it("finish depois de pronto nao dispara de novo", () => {
    const onComplete = vi.fn();
    const tween = new Tween({ duration: 1, onUpdate: () => {}, onComplete });

    tween.advance(1);
    tween.finish();

    expect(onComplete).toHaveBeenCalledOnce();
  });
});

describe("TweenGroup", () => {
  it("descarta os que terminaram", () => {
    const group = new TweenGroup();
    group.add({ duration: 1, onUpdate: () => {} });
    group.add({ duration: 3, onUpdate: () => {} });

    expect(group.size).toBe(2);
    group.advance(1);
    expect(group.size).toBe(1);
    group.advance(3);
    expect(group.idle).toBe(true);
  });

  it("finishAll esvazia e completa todos", () => {
    const group = new TweenGroup();
    const onComplete = vi.fn();
    group.add({ duration: 10, onUpdate: () => {}, onComplete });
    group.add({ duration: 10, onUpdate: () => {}, onComplete });

    group.finishAll();

    expect(onComplete).toHaveBeenCalledTimes(2);
    expect(group.idle).toBe(true);
  });
});
