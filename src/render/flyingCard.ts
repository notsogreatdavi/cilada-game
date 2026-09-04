import * as THREE from "three";
import type { Card } from "../game/cards";
import { createCardMesh } from "./cardMesh";
import { CARD_THICKNESS, type Vec3 } from "./layout";
import { TweenGroup, easeInOutQuad, easeOutQuad, lerp } from "./tween";

/**
 * Carta efemera: nasce so para o voo e morre no fim dele.
 *
 * A mesa por baixo continua sendo reconstruida a cada mudanca de estado, e o
 * voo acontece por cima. Isso da o mesmo resultado visual sem precisar
 * rastrear qual malha corresponde a qual carta entre dois estados.
 */

export interface FlightOptions {
  from: Vec3;
  to: Vec3;
  card?: Card | null;
  duration?: number;
  /** Altura do arco. Zero desliza pela mesa. */
  arc?: number;
  /** Gira meia volta no caminho: usado para virar a carta. */
  flip?: boolean;
  /** Voltas no proprio plano. Da leitura ao movimento de uma carta jogada. */
  spin?: number;
  scale?: number;
  onDone?: () => void;
}

const DEFAULT_DURATION = 0.45;
const DEFAULT_ARC = 0.9;

export class CardFlights {
  constructor(
    private readonly scene: THREE.Scene,
    private readonly tweens: TweenGroup,
  ) {}

  fly(options: FlightOptions): void {
    const mesh = createCardMesh(options.card ?? null);
    const scale = options.scale ?? 1;
    mesh.scale.setScalar(scale);
    mesh.position.set(options.from.x, options.from.y, options.from.z);
    mesh.rotation.set(-Math.PI / 2, 0, 0);
    this.scene.add(mesh);

    const arc = options.arc ?? DEFAULT_ARC;
    const flip = options.flip ?? false;
    const spin = options.spin ?? 0;

    this.tweens.add({
      duration: options.duration ?? DEFAULT_DURATION,
      easing: easeInOutQuad,
      onUpdate: (t) => {
        mesh.position.x = lerp(options.from.x, options.to.x, t);
        mesh.position.z = lerp(options.from.z, options.to.z, t);

        // Parabola simples: sobe ate a metade do caminho e desce.
        const lift = Math.sin(t * Math.PI) * arc;
        mesh.position.y = lerp(options.from.y, options.to.y, t) + lift;

        if (flip) mesh.rotation.y = t * Math.PI;
        if (spin) mesh.rotation.z = t * spin * Math.PI * 2;
      },
      onComplete: () => {
        this.dispose(mesh);
        options.onDone?.();
      },
    });
  }

  /**
   * Sobe a carta ao centro, vira e segura antes de sumir.
   * E o momento da revelacao de um blefe.
   */
  reveal(at: Vec3, card: Card, hold: number, onDone?: () => void): void {
    const mesh = createCardMesh(card);
    mesh.scale.setScalar(1.6);
    mesh.position.set(at.x, at.y, at.z);
    // Comeca de costas para quem olha: o giro e que mostra a verdade.
    mesh.rotation.set(-Math.PI / 2, Math.PI, 0);
    this.scene.add(mesh);

    const riseTo = at.y + 2.2;

    this.tweens.add({
      duration: 0.5,
      easing: easeOutQuad,
      onUpdate: (t) => {
        mesh.position.y = lerp(at.y, riseTo, t);
        mesh.rotation.y = Math.PI * (1 - t);
        mesh.rotation.x = lerp(-Math.PI / 2, -Math.PI / 2 + 0.6, t);
      },
      onComplete: () => {
        this.tweens.add({
          duration: hold,
          onUpdate: () => { /* segura no ar para dar tempo de ler */ },
          onComplete: () => {
            this.dispose(mesh);
            onDone?.();
          },
        });
      },
    });
  }

  private dispose(mesh: THREE.Mesh): void {
    this.scene.remove(mesh);
    // A geometria e as texturas sao compartilhadas e cacheadas em cardMesh;
    // descartar aqui quebraria as cartas da mesa.
  }
}

export function above(position: Vec3, height = CARD_THICKNESS * 4): Vec3 {
  return { x: position.x, y: position.y + height, z: position.z };
}
