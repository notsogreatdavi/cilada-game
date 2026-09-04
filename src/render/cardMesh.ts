import * as THREE from "three";
import { cardId, type Card } from "../game/cards";
import { cardBackTexture, cardFaceTexture } from "./cardTexture";
import { CARD_HEIGHT, CARD_THICKNESS, CARD_WIDTH } from "./layout";
import { PALETTE } from "./palette";

/**
 * A carta como caixa fina, nao como plano.
 *
 * A espessura da borda visivel e sombra projetada — e o que separa "carta
 * sobre a mesa" de "adesivo colado no chao".
 */

const geometry = new THREE.BoxGeometry(CARD_WIDTH, CARD_HEIGHT, CARD_THICKNESS);
const textureCache = new Map<string, THREE.Texture>();

let backMaterial: THREE.Material | null = null;
let edgeMaterial: THREE.Material | null = null;
let anisotropy = 1;

/** Chamado uma vez pela cena: o renderer sabe o maximo que a GPU aceita. */
export function configureTextures(renderer: THREE.WebGLRenderer): void {
  anisotropy = renderer.capabilities.getMaxAnisotropy();
}

/**
 * NearestFilter na ampliacao preserva os pixels — e o ponto de toda a arte.
 * Na minificacao ele serrilharia feio nas cartas distantes dos oponentes,
 * entao ali entra mipmap, que nao custa nitidez de perto.
 */
function toTexture(canvas: HTMLCanvasElement, key: string): THREE.Texture {
  const cached = textureCache.get(key);
  if (cached) return cached;

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;

  textureCache.set(key, texture);
  return texture;
}

function faceMaterial(card: Card): THREE.Material {
  return new THREE.MeshLambertMaterial({
    map: toTexture(cardFaceTexture(card), cardId(card)),
  });
}

function sharedBackMaterial(): THREE.Material {
  backMaterial ??= new THREE.MeshLambertMaterial({
    map: toTexture(cardBackTexture(), "__back__"),
  });
  return backMaterial;
}

function sharedEdgeMaterial(): THREE.Material {
  edgeMaterial ??= new THREE.MeshLambertMaterial({ color: PALETTE.cardEdge });
  return edgeMaterial;
}

export interface CardMeshData {
  cardId: string | null;
  faceUp: boolean;
}

/**
 * Ordem dos materiais numa BoxGeometry: +x, -x, +y, -y, +z, -z.
 * A face vai em +z e o verso em -z.
 */
export function createCardMesh(card: Card | null): THREE.Mesh {
  const edge = sharedEdgeMaterial();
  const front = card ? faceMaterial(card) : sharedBackMaterial();

  const mesh = new THREE.Mesh(geometry, [
    edge, edge, edge, edge, front, sharedBackMaterial(),
  ]);

  mesh.castShadow = true;
  mesh.receiveShadow = false;

  const data: CardMeshData = {
    cardId: card ? cardId(card) : null,
    faceUp: card !== null,
  };
  Object.assign(mesh.userData, data);

  return mesh;
}

/**
 * `userData` do three.js e Record<string, any>. Ler por aqui, e nao por um
 * cast, mantem o acesso tipado sem mentir para o compilador.
 */
export function cardMeshData(object: THREE.Object3D): CardMeshData | null {
  const data = object.userData as Partial<CardMeshData>;
  if (typeof data.faceUp !== "boolean") return null;

  return { cardId: data.cardId ?? null, faceUp: data.faceUp };
}

export function disposeTextureCache(): void {
  for (const texture of textureCache.values()) texture.dispose();
  textureCache.clear();
  backMaterial = null;
  edgeMaterial = null;
}
