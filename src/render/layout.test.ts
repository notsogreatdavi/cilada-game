import { describe, expect, it } from "vitest";
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  DECK_POSITION,
  DISCARD_POSITION,
  distanceBetween,
  fanLayout,
  seatPositions,
  stackHeight,
} from "./layout";

describe("seatPositions", () => {
  it("cria um assento por jogador", () => {
    for (const count of [2, 3, 4, 5, 6]) {
      expect(seatPositions(count)).toHaveLength(count);
    }
  });

  it("poe o jogador local a frente, em +Z", () => {
    const [local] = seatPositions(4);

    expect(local!.angle).toBe(0);
    expect(local!.position.z).toBeGreaterThan(0);
    expect(local!.position.x).toBeCloseTo(0);
  });

  it("nunca sobrepoe dois assentos", () => {
    for (const count of [3, 4, 5, 6]) {
      const seats = seatPositions(count);

      for (let a = 0; a < seats.length; a++) {
        for (let b = a + 1; b < seats.length; b++) {
          const gap = distanceBetween(seats[a]!.position, seats[b]!.position);
          expect(gap, `${count} jogadores, assentos ${a} e ${b}`)
            .toBeGreaterThan(CARD_WIDTH * 1.5);
        }
      }
    }
  });

  it("mantem todos a mesma distancia do centro", () => {
    const seats = seatPositions(5);
    const center = { x: 0, y: 0, z: 0 };
    const radii = seats.map((seat) => distanceBetween(seat.position, center));

    for (const radius of radii) {
      expect(radius).toBeCloseTo(radii[0]!);
    }
  });

  it("recusa mesa de menos de 2", () => {
    expect(() => seatPositions(1)).toThrow();
  });
});

describe("fanLayout", () => {
  it("cria um lugar por carta", () => {
    for (const count of [1, 2, 5, 6, 10]) {
      expect(fanLayout(count)).toHaveLength(count);
    }
  });

  it("devolve vazio para mao vazia", () => {
    expect(fanLayout(0)).toEqual([]);
  });

  it("deixa a carta unica reta e centrada", () => {
    const [only] = fanLayout(1);
    expect(only).toEqual({ position: { x: 0, y: 0, z: 0 }, tilt: 0 });
  });

  it("centra o leque no zero", () => {
    for (const count of [2, 5, 6]) {
      const xs = fanLayout(count).map((slot) => slot.position.x);
      const middle = (Math.min(...xs) + Math.max(...xs)) / 2;

      expect(middle, `${count} cartas`).toBeCloseTo(0);
    }
  });

  it("mantem a ordem da esquerda para a direita", () => {
    const xs = fanLayout(6).map((slot) => slot.position.x);
    const sorted = [...xs].sort((a, b) => a - b);

    expect(xs).toEqual(sorted);
  });

  it("inclina as pontas em sentidos opostos", () => {
    const slots = fanLayout(5);

    expect(slots.at(0)!.tilt).toBeGreaterThan(0);
    expect(slots.at(-1)!.tilt).toBeLessThan(0);
    expect(slots[2]!.tilt).toBeCloseTo(0);
  });

  it("arqueia as pontas para baixo", () => {
    const slots = fanLayout(5);

    expect(slots[2]!.position.y).toBeGreaterThan(slots[0]!.position.y);
    expect(slots[0]!.position.y).toBeCloseTo(slots.at(-1)!.position.y);
  });

  it("empilha em z para nao brigar pelo mesmo pixel", () => {
    const zs = fanLayout(5).map((slot) => slot.position.z);
    expect(new Set(zs).size).toBe(5);
  });
});

describe("pilhas", () => {
  it("separa monte e descarte", () => {
    expect(distanceBetween(DECK_POSITION, DISCARD_POSITION))
      .toBeGreaterThan(CARD_WIDTH);
  });

  it("cresce com o numero de cartas", () => {
    expect(stackHeight(0)).toBe(0);
    expect(stackHeight(10)).toBeGreaterThan(stackHeight(1));
  });
});

describe("proporcao da carta", () => {
  it("segue a textura de 71x95", () => {
    expect(CARD_HEIGHT / CARD_WIDTH).toBeCloseTo(95 / 71, 3);
  });
});

describe("legibilidade do leque", () => {
  it("espaca as cartas o bastante para o indice aparecer", () => {
    const slots = fanLayout(6);

    for (let i = 1; i < slots.length; i++) {
      const gap = slots[i]!.position.x - slots[i - 1]!.position.x;
      // O indice ocupa o canto esquerdo: a carta seguinte nao pode cobri-lo.
      expect(gap).toBeGreaterThan(CARD_WIDTH * 0.4);
    }
  });
});
