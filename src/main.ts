import * as THREE from "three";
import { cardId, type Card } from "./game/cards";
import type { PlayerId } from "./game/state";
import { viewFor } from "./game/view";
import { chooseActionFor, type BotLevel } from "./bots";
import { randomBot } from "./bots/random";
import { applyAction } from "./game/reducer";
import { seedRng } from "./game/rng";
import { playerToAct, setupGame, type GameState } from "./game/state";
import { Audio } from "./app/audio";
import { feltTextureUrl } from "./app/sprites";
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
import { buildTable, pickRoleOf, type Interactable, type PickRole } from "./render/table";
import { TweenGroup, easeOutQuad } from "./render/tween";

const canvas = requireElement<HTMLCanvasElement>("#table");
const hudRoot = requireElement<HTMLElement>("#hud");
const overlayRoot = requireElement<HTMLElement>("#overlay");

// A textura de feltro entra como variavel CSS: gerada uma vez, usada por
// todos os paineis sem repetir o data URI no folha de estilo.
document.documentElement.style.setProperty(
  "--felt-texture", `url(${feltTextureUrl()})`,
);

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
 * faria a carta descartada voar do assento de outra pessoa, e a mesa girar
 * de perspectiva no meio da animacao.
 */
let viewerId: PlayerId | null = null;
let tableGroup: THREE.Group | null = null;
let picker: CardPicker | null = null;
let handMeshes: THREE.Mesh[] = [];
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

  session = new Session({ names, automatic, seed: choice.seed });
  pending = { kind: "none" };
  director.reset();

  overlay.close();
  banner.hide();
  setBusyStyle(false);
  setHudVisible(true);
  drawHud();
  runDirector(session.actor);
}

/**
 * Abre o menu com uma mesa de demonstracao por tras.
 *
 * A cena ja e renderizada a cada frame de qualquer forma; sem isto ela ficaria
 * vazia e coberta. Uma partida de exemplo do proprio motor promete o jogo em
 * vez de esconder, e e substituida assim que a partida real comeca.
 */
function showMenu(): void {
  session = null;
  setHudVisible(false);
  drawDemoTable();
  overlay.attract(showOptions);
}

function showOptions(): void {
  // O primeiro gesto do jogador ja destrava o audio: a politica de autoplay
  // exige um, e aqui ele acontece antes de a partida comecar.
  audio.unlock();
  overlay.options(startGame, showMenu, showHowTo);
}

/** As regras voltam sempre ao menu: ninguem fica preso nelas. */
function showHowTo(): void {
  overlay.howToPlay(showOptions);
}

/**
 * O HUD so existe durante a partida.
 *
 * Fora dela os paineis ficavam desenhados e vazios: retangulos pretos sobre
 * o menu. Um painel sem conteudo nao deveria existir, nao apenas estar
 * transparente.
 */
function setHudVisible(visible: boolean): void {
  hudRoot.classList.toggle("hidden", !visible);
}

function drawDemoTable(): void {
  const demo = playedOutDemo();
  const view = viewFor(demo, "p0");

  if (tableGroup) scene.scene.remove(tableGroup);
  const built = buildTable(view, NOTHING);
  tableGroup = built.root;
  scene.scene.add(tableGroup);

  // Nada e clicavel no menu: quem manda ali e o overlay.
  picker = null;
  handMeshes = [];
}

/** Uma partida levada a meio caminho, so para a mesa ter o que mostrar. */
function playedOutDemo(): GameState {
  let state = setupGame(["Voce", "Bia", "Caio"], 7);
  let rng = seedRng(7);

  for (let i = 0; i < 8; i++) {
    const actor = playerToAct(state);
    if (!actor || state.phase.kind === "gameOver") break;

    const [action, next] = chooseActionFor(randomBot, state, actor, rng);
    rng = next;
    state = applyAction(state, action).state;
  }

  return state;
}

/** Chamado quando a fila de animacao esvazia, e quando a tela pode mudar. */
function refresh(): void {
  if (!session) return;

  if (session.finished) {
    const winner = session.winner;
    if (winner) {
      setHudVisible(false);
      overlay.gameOver(session.nameOf(winner), showMenu);
    }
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
  // Aqui a mesa gira de verdade, e o unico momento em que deve girar.
  viewerId = null;
  drawTable();
  drawHud();
}

// --- cena -------------------------------------------------------------------

/**
 * Reconstroi a mesa inteira a cada mudanca.
 *
 * E o mais simples que funciona e mantem a cena uma funcao pura da view.
 * As animacoes da parte 2 vao exigir que a malha persista entre estados: * a troca por um mapa cardId -> mesh entra la, com caso de uso real.
 */
function currentViewer(): PlayerId {
  if (!session) return "p0";
  return viewerId ?? session.actor ?? session.currentState.players[0]?.id ?? "p0";
}

function drawTable(): void {
  if (!session) return;

  const view = viewFor(session.currentState, currentViewer());

  if (tableGroup) scene.scene.remove(tableGroup);
  const built = buildTable(view, interactableNow());
  tableGroup = built.root;
  scene.scene.add(tableGroup);

  picker = new CardPicker(scene.camera, built.pickTargets);
  handMeshes = built.handMeshes;
  hovered = null;
}

/**
 * O que a cena deve destacar e aceitar como clique agora.
 *
 * Sai de `offerFor`, a mesma fonte que alimenta os botoes: cena e HUD nunca
 * divergem sobre o que e permitido.
 */
function interactableNow(): Interactable {
  if (!session || session.finished) return NOTHING;

  const actor = session.actor;
  if (!actor || director.busy || session.awaitingHandoff) return NOTHING;

  const offer = offerFor(session.currentState, actor, pending);

  return {
    cards: offer.clickableCards,
    seats: new Set(offer.targetable),
    deck: offer.deckClickable,
  };
}

const NOTHING: Interactable = { cards: new Set(), seats: new Set(), deck: false };

function isActionable(role: PickRole): boolean {
  const now = interactableNow();

  switch (role.role) {
    case "deck":
      return now.deck;
    case "seat":
      return now.seats.has(role.owner);
    case "hand":
      return now.cards.has(role.cardId);
  }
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
      return showMenu();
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

/** Roteia o clique na cena conforme o papel do que foi atingido. */
function clickScene(target: PickRole): void {
  if (!session || director.busy) return;

  const actor = session.actor;
  if (!actor) return;

  const offer = offerFor(session.currentState, actor, pending);

  switch (target.role) {
    case "deck":
      if (offer.deckClickable) dispatch({ type: "draw" });
      return;

    case "seat":
      if (offer.targetable.includes(target.owner)) chooseTarget(target.owner);
      return;

    case "hand":
      if (offer.clickableCards.has(target.cardId)) clickCard(target.cardId);
      return;
  }
}

function clickCard(id: string): void {
  if (!session) return;

  const actor = session.actor;
  if (!actor) return;

  const card = findInHand(actor, id);
  if (!card) return;

  switch (session.currentState.phase.kind) {
    case "discard":
      return dispatch({ type: "discard", card });
    case "awaitingTrade":
      return dispatch({ type: "tradeBack", card });
    case "awaitingDefense":
      return dispatch({ type: "defend", card });
    case "action":
      // A carta ja foi escolhida; falta o alvo. Espada clicada e sempre
      // ataque honesto: para mentir e preciso o painel, porque a carta
      // que se quer declarar nao esta na mao para ser clicada.
      pending = pendingForCard(card);
      drawTable();
      return drawHud();
    default:
      return;
  }
}

function pendingForCard(card: Card): Pending {
  switch (card.suit) {
    case "clubs":
      return { kind: "steal", card };
    case "diamonds":
      return { kind: "trade", card };
    case "spades":
      return { kind: "attackWith", declared: card };
    default:
      return { kind: "none" };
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

  // Um raycast so: `pick` ja devolve o objeto de onde sai tanto o hover
  // quanto o papel, e raycast por movimento de mouse sai caro.
  const hit = picker.pick(event.clientX, event.clientY);
  const role = hit ? pickRoleOf(hit) : null;

  // O cursor so promete clique onde ha acao nesta fase: prometer sobre um
  // oponente que ainda nao e alvo faz o jogador clicar e nada acontecer.
  canvas.style.cursor = role && isActionable(role) ? "pointer" : "default";

  const mesh =
    hit instanceof THREE.Mesh && handMeshes.includes(hit) ? hit : null;
  if (mesh === hovered) return;

  if (hovered) liftCard(hovered, 0);
  hovered = mesh;
  if (hovered) liftCard(hovered, 0.3);
});

canvas.addEventListener("click", (event) => {
  const target = picker?.pickRole(event.clientX, event.clientY);
  if (target) clickScene(target);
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
showMenu();
