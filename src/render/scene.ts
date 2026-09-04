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

const CAMERA_DISTANCE = 9.2;
const REFERENCE_ASPECT = 16 / 9;
const MAX_PULLBACK = 1.35;
const CAMERA_ANGLE = THREE.MathUtils.degToRad(52);
const TABLE_SIZE = 40;
const LOOK_AHEAD = 0.7;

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
  placeCamera(camera);

  const table = createFelt();
  scene.add(table);
  addLighting(scene);

  return { scene, camera, renderer, table };
}

/**
 * A distancia cresce em telas estreitas.
 *
 * A mesa e mais larga que alta; numa janela quase quadrada os assentos
 * laterais saem pela borda se a camera nao recuar.
 */
function placeCamera(camera: THREE.PerspectiveCamera): void {
  // Raiz quadrada e nao razao direta: compensar linearmente afasta demais e
  // a mesa fica minuscula numa janela quase quadrada.
  const ratio = REFERENCE_ASPECT / Math.max(camera.aspect, 0.5);
  const narrowness = Math.min(MAX_PULLBACK, Math.max(1, Math.sqrt(ratio)));
  const distance = CAMERA_DISTANCE * narrowness;

  camera.position.set(
    0,
    Math.sin(CAMERA_ANGLE) * distance,
    Math.cos(CAMERA_ANGLE) * distance,
  );
  // Mira a frente do centro: sobe a mesa na tela e abre espaco embaixo para
  // a mao local, que sem isso sai pela borda inferior.
  camera.lookAt(0, 0, LOOK_AHEAD);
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
  placeCamera(camera);
  renderer.setSize(window.innerWidth, window.innerHeight);
}
