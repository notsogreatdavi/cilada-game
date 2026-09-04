import * as THREE from "three";
import { cardId, type Card } from "./game/cards";
import type { PlayerId } from "./game/state";
import { viewFor } from "./game/view";
import type { BotLevel } from "./bots";
import { Audio } from "./app/audio";
import { Banner } from "./app/banner";
import { Director } from "./app/director";
import { Hud, type HudAction } from "./app/hud";
import { Presenter } from "./app/presenter";
import { require as requireElement } from "./app/dom";
import { Overlay, type SetupChoice } from "./app/screens";
import { Session } from "./app/store";
import { offerFor, resolvePending, type Pending } from "./app/turn";
import { handRestHeight } from "./render/layout";
import { CardFlights } from "./render/flyingCard";
import { CardPicker } from "./render/picking";
import { createTableScene, handleResize } from "./render/scene";
import { buildTable } from "./render/table";
import { TweenGroup, easeOutQuad } from "./render/tween";

const canvas = requireElement<HTMLCanvasElement>("#table");
const hudRoot = requireElement<HTMLElement>("#hud");
const overlayRoot = requireElement<HTMLElement>("#overlay");

const scene = createTableScene(canvas);
const overlay = new Overlay(overlayRoot);
const tweens = new TweenGroup();
const flights = new CardFlights(scene.scene, tweens);
const banner = new Banner(hudRoot);
const audio = new Audio();

let session: Session | null = null;
let pending: Pending = { kind: "none" };

/**
 * De quem e a perspectiva desenhada agora.
 *
 * Fica congelado durante toda a sequencia de animacao: o estado do motor ja
 * avancou quando os eventos sao apresentados, entao usar o `actor` corrente
 * faria a carta descartada voar do assento de outra pessoa — e a mesa girar
 * de perspectiva no meio da animacao.
 */
let viewerId: PlayerId | null = null;
let tableGroup: THREE.Group | null = null;
let picker: CardPicker | null = null;
let hovered: THREE.Mesh | null = null;

const hud = new Hud(hudRoot, {
  onTarget: chooseTarget,
  onAction: runAction,
});

const presenter = new Presenter({
  flights,
  banner,
  audio,
  seatCount: () => session?.currentState.players.length ?? 3,
  seatIndexOf: (id) => seatIndexOf(id),
  nameOf: (id) => session?.nameOf(id) ?? id,
});

/** O assento 0 e sempre de quem esta olhando; os demais giram em volta. */
function seatIndexOf(id: PlayerId): number {
  if (!session) return 0;

  const players = session.currentState.players;
  const viewer = currentViewer();
  const viewerIndex = players.findIndex((player) => player.id === viewer);
  const targetIndex = players.findIndex((player) => player.id === id);
  if (viewerIndex < 0 || targetIndex < 0) return 0;

  return (targetIndex - viewerIndex + players.length) % players.length;
}

const director = new Director({
  present: (event) => presenter.present(event),
  step: () => {
    const moved = session?.step() ?? false;
    // Sem isto a mesa ficaria congelada durante toda a rodada dos automaticos.
    if (moved) drawTable();
    return moved;
  },
  take: () => session?.takeEvents() ?? [],
  onIdle: () => {
    setBusyStyle(false);
    // Perspectiva liberada: agora a mesa pode girar para quem joga a seguir.
    viewerId = null;
    drawTable();
    drawHud();
    refresh();
  },
});

// --- ciclo de vida ----------------------------------------------------------

function startGame(choice: SetupChoice): void {
  const humans = choice.players - choice.automatic;
  const names = Array.from({ length: choice.players }, (_, i) =>
    i < humans ? `Jogador ${i + 1}` : `Auto ${i + 1}`,
  );
  const automatic = new Map<PlayerId, BotLevel>(
    names
      .map((_, index) => `p${index}` as PlayerId)
      .slice(humans)
      .map((id) => [id, choice.level]),
  );

  audio.unlock();

  session = new Session({ names, automatic, seed: choice.seed });
  pending = { kind: "none" };
  director.reset();

  overlay.close();
  banner.hide();
  setBusyStyle(false);
  drawHud();
  runDirector(session.actor);
}

/** Chamado quando a fila de animacao esvazia: e quando a tela pode mudar. */
function refresh(): void {
  if (!session) return;

  if (session.finished) {
    const winner = session.winner;
    if (winner) overlay.gameOver(session.nameOf(winner), () => overlay.setup(startGame));
    return;
  }

  if (session.awaitingHandoff) {
    // A cena fica coberta ate a pessoa certa confirmar: sem isso o hotseat
    // vazaria a mao de quem acabou de jogar.
    const actor = session.actor;
    if (actor) overlay.handoff(session.nameOf(actor), takeDevice);
    return;
  }

  overlay.close();
}

/**
 * Deixa o director tocar a fila antes de a tela voltar a aceitar cliques.
 *
 * A mesa e redesenhada AQUI, e nao so no fim: o estado ja esta atualizado,
 * entao a mao ja aparece sem a carta descartada e o voo mostra ela saindo.
 * Redesenhar so no fim deixava a carta visivel na mao durante todo o voo.
 */
function runDirector(viewer: PlayerId | null): void {
  viewerId = viewer;
  drawTable();
  director.begin();
  setBusyStyle(true);
}

/** Avisa na tela que a entrada esta travada, para o clique ignorado nao
 * parecer o jogo ter travado. */
function setBusyStyle(busy: boolean): void {
  hudRoot.classList.toggle("busy", busy);
  canvas.style.cursor = busy ? "default" : "auto";
}

function takeDevice(): void {
  if (!session) return;

  session.takeDevice();
  overlay.close();
  // Aqui a mesa gira de verdade: e o unico momento em que deve girar.
  viewerId = null;
  drawTable();
  drawHud();
}

// --- cena -------------------------------------------------------------------

/**
 * Reconstroi a mesa inteira a cada mudanca.
 *
 * E o mais simples que funciona e mantem a cena uma funcao pura da view.
 * As animacoes da parte 2 vao exigir que a malha persista entre estados —
 * a troca por um mapa cardId -> mesh entra la, com caso de uso real.
 */
function currentViewer(): PlayerId {
  if (!session) return "p0";
  return viewerId ?? session.actor ?? session.currentState.players[0]?.id ?? "p0";
}

function drawTable(): void {
  if (!session) return;

  const view = viewFor(session.currentState, currentViewer());

  if (tableGroup) scene.scene.remove(tableGroup);
  const built = buildTable(view);
  tableGroup = built.root;
  scene.scene.add(tableGroup);

  picker = new CardPicker(scene.camera, built.handMeshes);
  hovered = null;
}

function drawHud(): void {
  if (!session) return;

  const actor = session.actor;
  if (!actor) return;

  const offer = offerFor(session.currentState, actor, pending);

  hud.render({
    view: viewFor(session.currentState, actor),
    muted: audio.isMuted,
    prompt: offer.prompt,
    buttons: offer.buttons,
    targetable: offer.targetable,
    log: session.events,
    nameOf: (id) => session!.nameOf(id),
  });
}

// --- entrada ----------------------------------------------------------------

function runAction(action: HudAction): void {
  if (!session) return;
  if (director.busy && action.kind !== "restart") return;

  switch (action.kind) {
    case "draw":
      return dispatch({ type: "draw" });
    case "accept":
      return dispatch({ type: "acceptAttack" });
    case "challenge":
      return dispatch({ type: "challenge" });
    case "attack":
      pending = { kind: "attack" };
      return drawHud();
    case "steal":
    case "trade":
      // A carta vem do clique na mesa; aqui so se anuncia o que fazer.
      pending = { kind: "none" };
      return drawHud();
    case "cancel":
      pending = { kind: "none" };
      return drawHud();
    case "mute":
      audio.toggleMute();
      return drawHud();
    case "restart":
      director.reset();
      setBusyStyle(false);
      return overlay.setup(startGame);
  }
}

function chooseTarget(target: PlayerId): void {
  if (!session || director.busy) return;

  if (pending.kind === "attack") {
    const actor = session.actor;
    if (!actor) return;

    const hand = viewFor(session.currentState, actor).you.hand;
    overlay.declareAttack(
      session.nameOf(target),
      hand,
      (declared) => {
        overlay.close();
        dispatch({ type: "attack", target, declared });
      },
      () => {
        overlay.close();
        pending = { kind: "none" };
        drawHud();
      },
    );
    return;
  }

  const action = resolvePending(pending, target);
  if (action) dispatch(action);
}

function clickCard(id: string): void {
  if (!session || director.busy) return;

  const actor = session.actor;
  if (!actor) return;

  const state = session.currentState;
  const offer = offerFor(state, actor, pending);
  if (!offer.clickableCards.has(id)) return;

  const card = findInHand(actor, id);
  if (!card) return;

  switch (state.phase.kind) {
    case "discard":
      return dispatch({ type: "discard", card });
    case "awaitingTrade":
      return dispatch({ type: "tradeBack", card });
    case "awaitingDefense":
      return dispatch({ type: "defend", card });
    case "action":
      // Paus e ouros so precisam do alvo; a carta ja foi escolhida.
      pending = card.suit === "clubs"
        ? { kind: "steal", card }
        : { kind: "trade", card };
      return drawHud();
    default:
      return;
  }
}

function findInHand(actor: PlayerId, id: string): Card | null {
  const hand = viewFor(session!.currentState, actor).you.hand;
  return hand.find((card) => cardId(card) === id) ?? null;
}

function dispatch(action: Parameters<Session["dispatch"]>[0]): void {
  if (!session || director.busy) return;

  // Quem agiu segue sendo a perspectiva ate a animacao terminar.
  const viewer = session.actor;
  pending = { kind: "none" };
  session.dispatch(action);
  runDirector(viewer);
}

// --- ponteiro ---------------------------------------------------------------

canvas.addEventListener("pointermove", (event) => {
  if (!picker || director.busy) return;

  const hit = picker.pick(event.clientX, event.clientY);
  const mesh = hit instanceof THREE.Mesh ? hit : null;
  if (mesh === hovered) return;

  if (hovered) liftCard(hovered, 0);
  hovered = mesh;
  if (hovered) liftCard(hovered, 0.3);

  canvas.style.cursor = hovered ? "pointer" : "default";
});

canvas.addEventListener("click", (event) => {
  const id = picker?.pickCardId(event.clientX, event.clientY);
  if (id) clickCard(id);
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

// --- loop -------------------------------------------------------------------

const clock = new THREE.Clock();

function renderLoop(): void {
  requestAnimationFrame(renderLoop);

  const delta = clock.getDelta();
  tweens.advance(delta);
  director.advance(delta);

  scene.renderer.render(scene.scene, scene.camera);
}

renderLoop();
overlay.setup(startGame);
