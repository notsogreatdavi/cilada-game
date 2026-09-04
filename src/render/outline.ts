import * as THREE from "three";
import { CARD_HEIGHT, CARD_THICKNESS, CARD_WIDTH } from "./layout";
import { PALETTE } from "./palette";

/**
 * Contorno do que aceita clique.
 *
 * Nao mexe no material da carta: eles sao cacheados e compartilhados em
 * cardMesh, entao acender um acenderia todas. O contorno e um objeto de
 * linha filho da malha — geometria e material compartilhados, e ele some
 * junto quando a mesa e reconstruida.
 */

const edges = new THREE.EdgesGeometry(
  new THREE.BoxGeometry(CARD_WIDTH, CARD_HEIGHT, CARD_THICKNESS),
);

const material = new THREE.LineBasicMaterial({
  color: PALETTE.gold,
  transparent: true,
  opacity: 0.95,
});

export function addOutline(mesh: THREE.Mesh): void {
  const outline = new THREE.LineSegments(edges, material);
  // Um fio de folga para a linha nao brigar com a face da carta.
  outline.scale.setScalar(1.03);
  outline.userData.outline = true;
  mesh.add(outline);
}
