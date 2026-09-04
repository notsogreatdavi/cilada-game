import * as THREE from "three";
import type { Card } from "../game/cards";
import type { PlayerView } from "../game/view";
import { createCardMesh } from "./cardMesh";
import {
  CARD_HEIGHT,
  DECK_POSITION,
  DISCARD_POSITION,
  HAND_TILT,
  LOCAL_HAND_SCALE,
  fanLayout,
  handRestHeight,
  seatPositions,
  stackHeight,
  type Seat,
} from "./layout";

/**
 * Monta a mesa a partir de um `PlayerView`.
 *
 * Le a view e nunca o `GameState`: e a mesma barreira que o harness provou.
 * Se um dado nao esta na view, nao ha como desenha-lo — o compilador impede.
 */

const OPPONENT_FAN_SCALE = 0.42;
/** Puxa a mao local para dentro da mesa: no assento cru ela sai da tela. */
const LOCAL_HAND_PULL = 0.88;
const STACK_DEPTH = 6;

export interface TableObjects {
  root: THREE.Group;
  /** Cartas da mao local — os alvos do raycasting. */
  handMeshes: THREE.Mesh[];
}

export function buildTable(view: PlayerView): TableObjects {
  const root = new THREE.Group();
  const seats = seatPositions(view.opponents.length + 1);

  const localSeat = seats[0];
  if (!localSeat) throw new Error("buildTable: mesa sem assento local");

  const handMeshes = buildHand(view.you.hand, localSeat);
  for (const mesh of handMeshes) root.add(mesh);

  view.opponents.forEach((opponent, index) => {
    const seat = seats[index + 1];
    if (!seat || opponent.eliminated) return;

    for (const mesh of buildOpponentHand(opponent.handSize, seat)) {
      root.add(mesh);
    }
  });

  root.add(buildStack(view.deckSize, DECK_POSITION, null));
  root.add(buildStack(view.discard.length, DISCARD_POSITION, view.discard.at(-1) ?? null));

  return { root, handMeshes };
}

/**
 * A mao local deita na mesa perto da camera, inclinada para tras: assim a
 * face aponta para quem joga sem precisar levantar a carta.
 */
function buildHand(hand: readonly Card[], seat: Seat): THREE.Mesh[] {
  const slots = fanLayout(hand.length);

  return hand.map((card, index) => {
    const slot = slots[index];
    if (!slot) throw new Error("buildHand: leque menor que a mao");

    const mesh = createCardMesh(card);
    mesh.position.set(
      seat.position.x + slot.position.x,
      handRestHeight() + slot.position.z * 4,
      seat.position.z * LOCAL_HAND_PULL + slot.position.y * 0.6,
    );
    mesh.rotation.set(-Math.PI / 2 + HAND_TILT, 0, slot.tilt);
    mesh.scale.setScalar(LOCAL_HAND_SCALE);

    return mesh;
  });
}

function buildOpponentHand(handSize: number, seat: Seat): THREE.Mesh[] {
  const slots = fanLayout(handSize);

  return slots.map((slot) => {
    const mesh = createCardMesh(null);
    const offsetX = slot.position.x * OPPONENT_FAN_SCALE;
    const offsetZ = slot.position.y * OPPONENT_FAN_SCALE;

    const rotated = rotateAroundY(offsetX, offsetZ, seat.facing);

    mesh.position.set(
      seat.position.x + rotated.x,
      0.02 + slot.position.z * 4,
      seat.position.z + rotated.z,
    );
    mesh.rotation.set(-Math.PI / 2, 0, seat.facing + slot.tilt);
    mesh.scale.setScalar(0.8);

    return mesh;
  });
}

function buildStack(count: number, at: { x: number; z: number }, top: Card | null): THREE.Group {
  const group = new THREE.Group();
  const visible = Math.min(count, STACK_DEPTH);

  for (let index = 0; index < visible; index++) {
    const isTop = index === visible - 1;
    const mesh = createCardMesh(isTop ? top : null);

    mesh.position.set(at.x, 0.01 + stackHeight(index), at.z);
    mesh.rotation.set(-Math.PI / 2, 0, 0);
    group.add(mesh);
  }

  return group;
}

function rotateAroundY(x: number, z: number, angle: number): { x: number; z: number } {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  return { x: x * cos - z * sin, z: x * sin + z * cos };
}

export const HAND_CARD_HEIGHT = CARD_HEIGHT;
