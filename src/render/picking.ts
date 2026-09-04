import * as THREE from "three";
import { pickRoleOf, type PickRole } from "./table";

/** Traduz a posicao do mouse na tela para a carta sob o cursor. */
export class CardPicker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();

  constructor(
    private readonly camera: THREE.Camera,
    private readonly targets: THREE.Object3D[],
  ) {}

  /** `event` em coordenadas de tela; devolve a malha atingida ou null. */
  pick(clientX: number, clientY: number): THREE.Object3D | null {
    this.pointer.x = (clientX / window.innerWidth) * 2 - 1;
    this.pointer.y = -(clientY / window.innerHeight) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.targets, false);

    return hits[0]?.object ?? null;
  }

  /** O papel do que esta sob o cursor: carta da mao, monte ou assento. */
  pickRole(clientX: number, clientY: number): PickRole | null {
    const object = this.pick(clientX, clientY);
    if (!object) return null;

    return pickRoleOf(object);
  }
}
