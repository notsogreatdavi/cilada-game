import * as THREE from "three";
import { configureTextures } from "./cardMesh";
import { PALETTE } from "./palette";

/**
 * Camera fixa em angulo, olhando a mesa de cima.
 *
 * Um jogo de cartas nao precisa que o jogador orbite: a informacao que
 * importa esta sempre no mesmo lugar. Camera parada tambem deixa o layout
 * previsivel, o que a etapa 4 vai agradecer ao posicionar telas e prompts.
 */

const CAMERA_DISTANCE = 9.5;
const CAMERA_ANGLE = THREE.MathUtils.degToRad(50);
const TABLE_SIZE = 40;

export interface TableScene {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  table: THREE.Mesh;
}

export function createTableScene(canvas: HTMLCanvasElement): TableScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  configureTextures(renderer);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PALETTE.feltShadow);

  const camera = new THREE.PerspectiveCamera(
    45, window.innerWidth / window.innerHeight, 0.1, 100,
  );
  camera.position.set(
    0,
    Math.sin(CAMERA_ANGLE) * CAMERA_DISTANCE,
    Math.cos(CAMERA_ANGLE) * CAMERA_DISTANCE,
  );
  camera.lookAt(0, 0, 0);

  const table = createFelt();
  scene.add(table);
  addLighting(scene);

  return { scene, camera, renderer, table };
}

function createFelt(): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(TABLE_SIZE, TABLE_SIZE),
    new THREE.MeshLambertMaterial({ color: PALETTE.feltGreen }),
  );

  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;

  return mesh;
}

function addLighting(scene: THREE.Scene): void {
  // Ambiente alto: a sombra e para dar volume, nao para escurecer a carta.
  scene.add(new THREE.AmbientLight(0xffffff, 1.6));

  const key = new THREE.DirectionalLight(0xfff4e0, 1.5);
  key.position.set(-4, 9, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 30;
  key.shadow.camera.left = -10;
  key.shadow.camera.right = 10;
  key.shadow.camera.top = 10;
  key.shadow.camera.bottom = -10;
  key.shadow.bias = -0.0005;

  scene.add(key);
}

export function handleResize({ camera, renderer }: TableScene): void {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
