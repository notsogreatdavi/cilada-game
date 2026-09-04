/**
 * Matematica do layout da mesa.
 *
 * Funcoes puras, sem three.js: da para provar que os assentos nao se
 * sobrepoem e que o leque fica centrado sem abrir um navegador.
 *
 * Convencao de eixos: a mesa esta no plano XZ, com Y para cima. A camera
 * olha do +Z, entao o jogador local ocupa o assento de maior Z.
 */

export const CARD_ASPECT = 71 / 95;
export const CARD_WIDTH = 1;
export const CARD_HEIGHT = CARD_WIDTH / CARD_ASPECT;
export const CARD_THICKNESS = 0.02;

const TABLE_RADIUS = 3.3;
const FAN_SPREAD = 0.72;
const FAN_MAX_ANGLE = 0.2;
const FAN_ARC_HEIGHT = 0.12;

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Seat {
  /** Angulo em radianos. 0 e o assento local, avancando no sentido horario. */
  angle: number;
  position: Vec3;
  /** Rotacao em Y para a carta encarar o centro da mesa. */
  facing: number;
}

/**
 * Assentos em circulo, com o jogador local sempre a frente.
 *
 * O local fica em +Z (perto da camera) e os oponentes se distribuem pelo
 * arco restante, de modo que a mesa parece cheia em qualquer numero.
 */
export function seatPositions(count: number): Seat[] {
  if (count < 2) throw new Error("seatPositions: mesa precisa de 2 ou mais");

  return Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2;

    return {
      angle,
      position: {
        x: Math.sin(angle) * TABLE_RADIUS,
        y: 0,
        z: Math.cos(angle) * TABLE_RADIUS,
      },
      facing: angle + Math.PI,
    };
  });
}

export interface CardSlot {
  position: Vec3;
  /** Rotacao em Z, para o leque abrir. */
  tilt: number;
}

/**
 * Leque da mao: cartas lado a lado, levemente rotacionadas e arqueadas.
 *
 * Uma carta sozinha fica reta no centro — sem isso o leque de um elemento
 * apareceria torto.
 */
export function fanLayout(count: number): CardSlot[] {
  if (count <= 0) return [];
  if (count === 1) return [{ position: { x: 0, y: 0, z: 0 }, tilt: 0 }];

  const half = (count - 1) / 2;

  return Array.from({ length: count }, (_, index) => {
    const offset = index - half;
    const normalized = offset / half;

    return {
      position: {
        x: offset * FAN_SPREAD,
        y: -Math.abs(normalized) * FAN_ARC_HEIGHT,
        z: index * 0.001,
      },
      tilt: -normalized * FAN_MAX_ANGLE,
    };
  });
}

/** Inclinacao da mao local: aponta a face para quem joga. */
export const HAND_TILT = 0.3;
export const LOCAL_HAND_SCALE = 0.9;

/** Folga minima sobre o feltro, para a carta nunca ficar coplanar com ele. */
const FELT_CLEARANCE = 0.03;

/**
 * Altura em que a mao repousa.
 *
 * A carta gira em torno do proprio centro, entao inclina-la afunda a metade
 * de baixo. Sem levantar por essa mesma medida, o plano do feltro corta a
 * carta ao meio — e o corte, sendo reto, passa facil por borda da carta.
 */
export function handRestHeight(
  tilt = HAND_TILT,
  scale = LOCAL_HAND_SCALE,
): number {
  return (CARD_HEIGHT * scale) / 2 * Math.sin(tilt) + FELT_CLEARANCE;
}

export const DECK_POSITION: Vec3 = { x: -1.4, y: 0, z: 0 };
export const DISCARD_POSITION: Vec3 = { x: 1.4, y: 0, z: 0 };

/** Altura de uma carta numa pilha, para o monte parecer ter volume. */
export function stackHeight(index: number): number {
  return index * CARD_THICKNESS * 0.6;
}

export function distanceBetween(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}
