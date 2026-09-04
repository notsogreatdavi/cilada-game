import * as THREE from "three";
import { chooseRandomAction } from "./game/randomPlayer";
import { applyAction } from "./game/reducer";
import { seedRng } from "./game/rng";
import { playerToAct, setupGame, type GameState } from "./game/state";
import { viewFor } from "./game/view";
import { handRestHeight } from "./render/layout";
import { CardPicker } from "./render/picking";
import { createTableScene, handleResize } from "./render/scene";
import { buildTable } from "./render/table";
import { TweenGroup, easeOutQuad } from "./render/tween";

/**
 * Etapa 3: a mesa desenha, mas ainda nao joga.
 *
 * O estado vem de uma partida real do motor em vez de dados inventados —
 * assim a cena ja exercita a integracao que a etapa 4 vai usar de verdade.
 */

const DEMO_SEED = 7;
const NAMES = ["Voce", "Bia", "Caio", "Davi"];

/**
 * Algumas jogadas reais para a mesa ter monte, descarte e maos de tamanhos
 * diferentes — um estado vazio nao mostraria metade do layout.
 */
function demoState(): GameState {
  let state = setupGame(NAMES, DEMO_SEED);
  let rng = seedRng(DEMO_SEED);

  for (let i = 0; i < 9; i++) {
    const actor = playerToAct(state);
    if (!actor || state.phase.kind === "gameOver") break;

    const [action, next] = chooseRandomAction(state, actor, rng);
    rng = next;
    state = applyAction(state, action).state;
  }

  // Termina no turno do jogador local, com a mao cheia.
  while (playerToAct(state) !== "p0" && state.phase.kind !== "gameOver") {
    const actor = playerToAct(state);
    if (!actor) break;
    const [action, next] = chooseRandomAction(state, actor, rng);
    rng = next;
    state = applyAction(state, action).state;
  }

  return applyAction(state, { type: "draw" }).state;
}

const canvas = document.querySelector<HTMLCanvasElement>("#table");
if (!canvas) throw new Error("Canvas #table nao encontrado no index.html");

const scene = createTableScene(canvas);
const tweens = new TweenGroup();

const view = viewFor(demoState(), "p0");
const { root, handMeshes } = buildTable(view);
scene.scene.add(root);

const picker = new CardPicker(scene.camera, handMeshes);

// Destaque no hover: prova o raycasting e ja e a base da selecao da etapa 4.
let hovered: THREE.Mesh | null = null;

canvas.addEventListener("pointermove", (event) => {
  const hit = picker.pick(event.clientX, event.clientY);
  const mesh = hit instanceof THREE.Mesh ? hit : null;
  if (mesh === hovered) return;

  if (hovered) liftCard(hovered, 0);
  hovered = mesh;
  if (hovered) liftCard(hovered, 0.35);

  canvas.style.cursor = hovered ? "pointer" : "default";
});

function liftCard(mesh: THREE.Mesh, amount: number): void {
  const from = mesh.position.y;
  const to = handRestHeight() + amount;

  tweens.add({
    duration: 0.14,
    easing: easeOutQuad,
    onUpdate: (t) => {
      mesh.position.y = from + (to - from) * t;
    },
  });
}

window.addEventListener("resize", () => handleResize(scene));

const clock = new THREE.Clock();

function renderLoop(): void {
  requestAnimationFrame(renderLoop);
  tweens.advance(clock.getDelta());
  scene.renderer.render(scene.scene, scene.camera);
}

renderLoop();
