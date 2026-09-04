import * as THREE from "three";

const TABLE_GREEN = 0x2f4f3f;
const CAMERA_HEIGHT = 8;

export interface TableScene {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
}

export function createTableScene(canvas: HTMLCanvasElement): TableScene {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(TABLE_GREEN);

  const camera = new THREE.PerspectiveCamera(
    50,
    window.innerWidth / window.innerHeight,
    0.1,
    100,
  );
  camera.position.set(0, CAMERA_HEIGHT, CAMERA_HEIGHT);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  scene.add(new THREE.AmbientLight(0xffffff, 1.2));

  return { scene, camera, renderer };
}

export function handleResize({ camera, renderer }: TableScene): void {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
