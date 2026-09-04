import { describe, expect, it, vi } from "vitest";
import type { RedactedEvent } from "../game/view";
import { BOT_PAUSE, Director } from "./director";

const DREW: RedactedEvent = { type: "drew", player: "p0", card: null };
const TURN: RedactedEvent = { type: "turnPassed", to: "p1" };

interface Harness {
  director: Director;
  presented: RedactedEvent[];
  onIdle: ReturnType<typeof vi.fn>;
  step: ReturnType<typeof vi.fn>;
}

function harness(batches: RedactedEvent[][], steps = 0): Harness {
  const pending = [...batches];
  let remaining = steps;
  const presented: RedactedEvent[] = [];
  const onIdle = vi.fn();

  const step = vi.fn(() => {
    if (remaining <= 0) return false;
    remaining--;
    pending.push([DREW]);
    return true;
  });

  const director = new Director({
    present: (event) => {
      presented.push(event);
      return 0.2;
    },
    step,
    take: () => pending.shift() ?? [],
    onIdle,
  });

  return { director, presented, onIdle, step };
}

describe("Director", () => {
  it("comeca parado", () => {
    const { director } = harness([]);
    expect(director.busy).toBe(false);
  });

  it("fica ocupado ao comecar e apresenta cada evento", () => {
    const { director, presented } = harness([[DREW, TURN]]);

    director.begin();
    expect(director.busy).toBe(true);

    director.advance(0.01);
    expect(presented).toEqual([DREW]);

    director.advance(0.3);
    expect(presented).toEqual([DREW, TURN]);
  });

  it("respeita o tempo pedido por cada evento", () => {
    const { director, presented } = harness([[DREW, TURN]]);

    director.begin();
    director.advance(0.01);
    director.advance(0.1);

    // Ainda dentro dos 0.2s do primeiro evento.
    expect(presented).toHaveLength(1);
  });

  it("libera a entrada quando a fila esvazia", () => {
    const { director, onIdle } = harness([[DREW]]);

    director.begin();
    director.advance(0.01);
    director.advance(0.3);

    expect(onIdle).toHaveBeenCalledOnce();
    expect(director.busy).toBe(false);
  });

  it("nao avanca enquanto estiver parado", () => {
    const { director, presented } = harness([[DREW]]);

    director.advance(10);
    expect(presented).toEqual([]);
  });

  it("pede a proxima jogada automatica so depois de esvaziar a fila", () => {
    const { director, step } = harness([[DREW]], 1);

    director.begin();
    director.advance(0.01);
    expect(step).not.toHaveBeenCalled();

    director.advance(0.3);
    expect(step).toHaveBeenCalledOnce();
  });

  it("da pausa entre jogadas automaticas", () => {
    const { director, presented } = harness([[]], 1);

    director.begin();
    director.advance(0.01);

    // O step aconteceu, mas o evento dele so aparece apos a pausa.
    expect(presented).toHaveLength(0);
    director.advance(BOT_PAUSE + 0.01);
    expect(presented).toHaveLength(1);
  });

  it("encerra quando nao ha mais jogada automatica", () => {
    const { director, onIdle, step } = harness([[]], 2);

    director.begin();
    for (let i = 0; i < 40 && director.busy; i++) director.advance(0.5);

    expect(step).toHaveBeenCalledTimes(3);

    expect(director.busy).toBe(false);
    expect(onIdle).toHaveBeenCalled();
  });

  it("reset descarta a fila e destrava", () => {
    const { director, presented } = harness([[DREW, TURN]]);

    director.begin();
    director.reset();
    director.advance(10);

    expect(director.busy).toBe(false);
    expect(presented).toEqual([]);
  });
});
