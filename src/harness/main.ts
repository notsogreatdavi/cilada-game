import type { Action } from "../game/actions";
import { RANKS, type Card } from "../game/cards";
import type { GameEvent } from "../game/events";
import { legalActions } from "../game/legal";
import { chooseActionFor } from "../bots";
import { randomBot } from "../bots/random";
import { seedRng, type Rng } from "../game/rng";
import { applyAction } from "../game/reducer";
import {
  playerById,
  playerToAct,
  setupGame,
  type GameState,
  type PlayerId,
} from "../game/state";
import { redactEvents, viewFor } from "../game/view";
import { seatBias, simulateBatch, type BatchResult } from "./simulate";
import {
  accumulate,
  bluffRate,
  challengeAccuracy,
  challengeRate,
  emptyStats,
  percent,
  type Stats,
} from "./stats";
import {
  button,
  cardElement,
  cardLabel,
  chips,
  describeEvent,
  renderHand,
  renderOpponents,
  section,
} from "./render";

/** Escolha de acao em tres cliques: verbo, alvo, carta. */
type Pending =
  | { kind: "none" }
  | { kind: "attack"; target?: PlayerId }
  | { kind: "steal"; target?: PlayerId }
  | { kind: "trade"; target?: PlayerId };

interface Session {
  state: GameState;
  rng: Rng;
  automatic: Set<PlayerId>;
  log: string[];
  pending: Pending;
  handOff: boolean;
  reveal: boolean;
  stats: Stats;
  /** Quem esta com o dispositivo agora — decide quando pedi-lo de volta. */
  holder: PlayerId | null;
}

const app = document.querySelector<HTMLElement>("#app");
if (!app) throw new Error("#app nao encontrado");

let session: Session | null = null;

// --- telas ------------------------------------------------------------------

function renderSetup(): void {
  const view = section("");
  view.innerHTML = `
    <h1>Cilada Game — harness de playtest</h1>
    <p class="dim">
      Interface descartavel para jogar as regras antes de investir no 3D.
      Removida na etapa 5.
    </p>`;

  const form = document.createElement("div");
  form.innerHTML = `
    <div class="row" style="margin-bottom:.5rem">
      <label>jogadores <input type="number" id="count" min="3" max="6" value="3" /></label>
      <label>automaticos <input type="number" id="bots" min="0" max="5" value="0" /></label>
      <label>seed <input type="number" id="seed" value="1" /></label>
    </div>`;

  form.append(
    button("comecar partida", startGame, "primary"),
    button("abrir simulador em lote", renderSimulator),
  );

  view.append(form);
  app!.replaceChildren(view);
}

function startGame(): void {
  const count = numberInput("count", 3);
  const bots = Math.min(numberInput("bots", 0), count - 1);
  const seed = numberInput("seed", 1);

  const names = Array.from({ length: count }, (_, i) =>
    i < count - bots ? `Humano ${i + 1}` : `Auto ${i + 1}`,
  );

  const state = setupGame(names, seed);
  const automatic = new Set(
    state.players.slice(count - bots).map((player) => player.id),
  );

  session = {
    state,
    rng: seedRng(seed + 1000),
    automatic,
    log: [],
    pending: { kind: "none" },
    handOff: automatic.size < count,
    reveal: false,
    stats: emptyStats(),
    holder: null,
  };

  advance();
}

function renderGame(): void {
  if (!session) return;
  const { state } = session;

  if (state.phase.kind === "gameOver") return renderGameOver();

  const actor = playerToAct(state);
  if (!actor) return;

  if (session.handOff) return renderHandOff(actor);

  const view = viewFor(state, actor);
  const screen = document.createElement("div");

  const header = section("");
  header.innerHTML = `<h1>vez de ${view.you.name} · fichas ${chips(view.you.chips)}</h1>`;
  header.append(
    button(session.reveal ? "esconder debug" : "revelar tudo (debug)", () => {
      session!.reveal = !session!.reveal;
      renderGame();
    }),
    button("nova partida", renderSetup),
  );
  screen.append(header);

  const mesa = section("mesa");
  mesa.append(renderOpponents(view));
  const pilhas = document.createElement("p");
  pilhas.className = "dim";
  pilhas.textContent =
    `monte ${view.deckSize} · descarte ${view.discard.length} · ` +
    `viradas para baixo ${view.burnedSize}`;
  mesa.append(pilhas);
  screen.append(mesa);

  const mao = section("sua mao");
  mao.append(renderHand(view.you.hand));
  screen.append(mao);

  screen.append(renderActions(actor));
  if (session.reveal) screen.append(renderDebug());
  screen.append(renderStats());
  screen.append(renderLog());

  app!.replaceChildren(screen);
}

/** Tela entre turnos: sem ela, todos veem a mao de todos e o blefe morre. */
function renderHandOff(actor: PlayerId): void {
  const player = playerById(session!.state, actor);
  const screen = section("");
  screen.innerHTML = `<h1>passe o dispositivo para ${player.name}</h1>
    <p class="dim">a tela so revela a mao depois que ${player.name} confirmar</p>`;
  screen.append(
    button(`sou ${player.name}, pode mostrar`, () => {
      session!.handOff = false;
      renderGame();
    }, "primary"),
  );
  screen.append(renderLog());
  app!.replaceChildren(screen);
}

function renderGameOver(): void {
  const { state } = session!;
  if (state.phase.kind !== "gameOver") return;

  const screen = section("");
  screen.innerHTML = `<h1>${playerById(state, state.phase.winner).name} venceu</h1>`;
  screen.append(button("nova partida", renderSetup, "primary"));
  app!.replaceChildren(screen);
  app!.append(renderStats());
  app!.append(renderLog());
}

// --- acoes ------------------------------------------------------------------

function renderActions(actor: PlayerId): HTMLElement {
  const { state, pending } = session!;
  const legal = legalActions(state, actor);
  const box = section("sua vez");

  if (state.phase.kind === "draw") {
    box.append(button("comprar carta", () => dispatch({ type: "draw" }), "primary"));
    return box;
  }

  if (state.phase.kind === "awaitingDefense") {
    return renderDefense(box, legal);
  }

  if (state.phase.kind === "awaitingTrade" || state.phase.kind === "discard") {
    const label =
      state.phase.kind === "discard" ? "descarte uma carta" : "escolha a carta que voce da";
    box.append(paragraph(label));
    box.append(cardChoices(legal));
    return box;
  }

  if (pending.kind === "none") {
    box.append(paragraph("escolha uma acao"));
    box.append(
      verbButton("atacar ♠", "attack", legal),
      verbButton("roubar ♣", "steal", legal),
      verbButton("trocar ♦", "trade", legal),
    );
    return box;
  }

  if (!pending.target) return renderTargets(box, legal, pending.kind);
  return renderActionCards(box, legal, pending);
}

function renderDefense(box: HTMLElement, legal: readonly Action[]): HTMLElement {
  const phase = session!.state.phase;
  if (phase.kind !== "awaitingDefense") return box;

  const attacker = playerById(session!.state, phase.attacker).name;
  box.append(
    paragraph(`${attacker} declarou ${cardLabel(phase.declared)} contra voce`),
  );

  box.append(
    button("aceitar (perde 1 ficha)", () => dispatch({ type: "acceptAttack" })),
    button("gritar blefe!", () => dispatch({ type: "challenge" }), "danger"),
  );

  const defenses = legal.filter((action) => action.type === "defend");
  if (defenses.length === 0) {
    box.append(paragraph("sem copas na mao — nao da para defender"));
    return box;
  }

  box.append(paragraph("ou defenda com uma copas:"));
  box.append(cardChoices(defenses));
  return box;
}

function renderTargets(
  box: HTMLElement,
  legal: readonly Action[],
  kind: "attack" | "steal" | "trade",
): HTMLElement {
  box.append(paragraph("contra quem?"));

  const targets = new Set(
    legal.flatMap((action) => (action.type === kind ? [action.target] : [])),
  );

  for (const target of targets) {
    const name = playerById(session!.state, target).name;
    box.append(
      button(name, () => {
        session!.pending = { kind, target };
        renderGame();
      }),
    );
  }

  box.append(button("voltar", cancelPending));
  return box;
}

function renderActionCards(
  box: HTMLElement,
  legal: readonly Action[],
  pending: Pending & { target?: PlayerId },
): HTMLElement {
  if (pending.kind === "attack") {
    box.append(paragraph("qual espada voce declara? (pode mentir)"));
    box.append(spadeChoices(pending.target as PlayerId, actorHand()));
    box.append(button("voltar", cancelPending));
    return box;
  }

  box.append(paragraph("qual carta voce gasta?"));
  const matching = legal.filter(
    (action) =>
      action.type === pending.kind && action.target === pending.target,
  );
  box.append(cardChoices(matching));
  box.append(button("voltar", cancelPending));
  return box;
}

/** As 13 espadas: as que voce nao tem ficam apagadas, mas continuam clicaveis. */
function actorHand(): readonly Card[] {
  const actor = playerToAct(session!.state);
  if (!actor) throw new Error("actorHand: ninguem para agir");
  return playerById(session!.state, actor).hand;
}

function spadeChoices(target: PlayerId, hand: readonly Card[]): HTMLElement {
  const row = document.createElement("div");
  row.className = "row";

  for (const rank of RANKS) {
    const declared: Card = { suit: "spades", rank };
    const held = hand.some((card) => card.suit === "spades" && card.rank === rank);

    const element = cardElement(declared, held ? "" : "missing");
    element.style.cursor = "pointer";
    element.title = held ? "voce tem essa carta" : "voce nao tem: seria blefe";
    element.addEventListener("click", () =>
      dispatch({ type: "attack", target, declared }),
    );
    row.append(element);
  }

  return row;
}

function cardChoices(actions: readonly Action[]): HTMLElement {
  const row = document.createElement("div");
  row.className = "row";

  for (const action of actions) {
    if (!("card" in action)) continue;
    const element = cardElement(action.card);
    element.style.cursor = "pointer";
    element.addEventListener("click", () => dispatch(action));
    row.append(element);
  }

  return row;
}

function verbButton(
  label: string,
  kind: "attack" | "steal" | "trade",
  legal: readonly Action[],
): HTMLButtonElement {
  const available = legal.some((action) => action.type === kind);
  const element = button(label, () => {
    session!.pending = { kind };
    renderGame();
  });
  element.disabled = !available;
  if (!available) element.title = "sem carta desse naipe na mao";
  return element;
}

function cancelPending(): void {
  session!.pending = { kind: "none" };
  renderGame();
}

// --- loop -------------------------------------------------------------------

function dispatch(action: Action): void {
  if (!session) return;

  const before = session.state;
  const applied = applyAction(before, action);
  session.state = applied.state;
  session.stats = accumulate(session.stats, before, applied.events);
  recordLog(applied.events);
  session.pending = { kind: "none" };

  advance();
}

/**
 * Resolve assentos automaticos ate a vez voltar a um humano, e so entao
 * pede o dispositivo de volta.
 */
function advance(): void {
  if (!session) return;

  while (session.state.phase.kind !== "gameOver") {
    const actor = playerToAct(session.state);
    if (!actor || !session.automatic.has(actor)) break;

    const [action, rng] = chooseActionFor(randomBot, session.state, actor, session.rng);
    session.rng = rng;

    const before = session.state;
    const applied = applyAction(before, action);
    session.state = applied.state;
    session.stats = accumulate(session.stats, before, applied.events);
    recordLog(applied.events);
  }

  const next = playerToAct(session.state);
  session.handOff = next !== null && humansSharingScreen() && next !== session.holder;
  if (next && !session.automatic.has(next)) session.holder = next;

  renderGame();
}

function humansSharingScreen(): boolean {
  if (!session) return false;
  return session.state.players.length - session.automatic.size > 1;
}

function recordLog(events: readonly GameEvent[]): void {
  if (!session) return;

  // O log e publico: usa a redacao de um espectador, nunca os eventos crus.
  const name = (id: PlayerId) => playerById(session!.state, id).name;
  for (const event of redactEvents(events, "__espectador__")) {
    session.log.push(describeEvent(event, name));
  }
}

function renderLog(): HTMLElement {
  const box = section("o que aconteceu");
  const log = document.createElement("div");
  log.className = "log";

  for (const line of session!.log.slice(-40).reverse()) {
    const row = document.createElement("div");
    row.textContent = line;
    if (line.startsWith("---")) row.className = "dim";
    if (line.includes("blefe")) row.className = "warn";
    if (line.includes("FIM")) row.className = "good";
    log.append(row);
  }

  box.append(log);
  return box;
}

function renderStats(): HTMLElement {
  const { stats } = session!;
  const box = section("estatisticas da partida");

  const rows: Array<[string, string]> = [
    ["turnos", String(stats.turns)],
    ["ataques", String(stats.attacks)],
    ["blefes tentados", `${stats.bluffsAttempted} (${percent(bluffRate(stats))} dos ataques)`],
    ["blefes pegos", String(stats.bluffsCaught)],
    ["desafios", `${stats.challenges} (${percent(challengeRate(stats))} dos ataques)`],
    ["acerto ao desafiar", percent(challengeAccuracy(stats))],
    ["defesas com copas", String(stats.defenses)],
    ["roubos / trocas", `${stats.steals} / ${stats.trades}`],
    ["reembaralhamentos", String(stats.reshuffles)],
  ];

  const table = document.createElement("table");
  const body = document.createElement("tbody");
  for (const [label, value] of rows) {
    const row = document.createElement("tr");
    row.innerHTML = `<th>${label}</th><td>${value}</td>`;
    body.append(row);
  }
  table.append(body);
  box.append(table);

  return box;
}

/** Caminho de debug: le o estado cru, separado do caminho normal de render. */
function renderDebug(): HTMLElement {
  const box = section("debug — todas as maos");
  box.className = "banner";

  for (const player of session!.state.players) {
    const row = document.createElement("div");
    row.className = "row";
    row.append(`${player.name}: `);
    for (const card of player.hand) row.append(cardElement(card));
    box.append(row);
  }

  return box;
}

// --- utilitarios ------------------------------------------------------------

function paragraph(text: string): HTMLElement {
  const element = document.createElement("p");
  element.textContent = text;
  return element;
}

function numberInput(id: string, fallback: number): number {
  const input = document.querySelector<HTMLInputElement>(`#${id}`);
  const value = Number(input?.value);
  return Number.isFinite(value) ? value : fallback;
}

function renderSimulator(): void {
  const screen = document.createElement("div");

  const header = section("");
  header.innerHTML = "<h1>simulador em lote</h1>";
  header.append(button("voltar", renderSetup));
  screen.append(header);

  const aviso = document.createElement("div");
  aviso.className = "banner";
  aviso.textContent =
    "Os jogadores sao aleatorios: blefam por acidente e desafiam por acidente. " +
    "Confie nestes numeros para duracao e equilibrio entre assentos. NAO confie " +
    "neles para dizer se a defesa esta forte demais — para isso e preciso jogar.";
  screen.append(aviso);

  const form = section("");
  form.innerHTML = `
    <div class="row">
      <label>jogadores <input type="number" id="simPlayers" min="3" max="6" value="4" /></label>
      <label>partidas <input type="number" id="simMatches" min="1" max="20000" value="1000" /></label>
      <label>seed <input type="number" id="simSeed" value="1" /></label>
    </div>`;

  const output = document.createElement("div");

  form.append(
    button("rodar", () => {
      const players = numberInput("simPlayers", 4);
      const matches = numberInput("simMatches", 1000);
      const started = performance.now();
      const result = simulateBatch(players, matches, numberInput("simSeed", 1));
      const elapsed = Math.round(performance.now() - started);

      output.replaceChildren(renderBatch(result, players, elapsed));
    }, "primary"),
  );

  screen.append(form, output);
  app!.replaceChildren(screen);
}

function renderBatch(
  result: BatchResult,
  players: number,
  elapsed: number,
): HTMLElement {
  const box = section(`resultado — ${result.matches} partidas em ${elapsed}ms`);
  const finished = result.matches - result.unfinished;
  const totals = result.totals;

  const rows: Array<[string, string]> = [
    ["partidas terminadas", `${finished} de ${result.matches}`],
    ["turnos por partida", `${result.averageTurns.toFixed(1)} (de ${result.minTurns} a ${result.maxTurns})`],
    ["desvio entre assentos", percent(seatBias(result, players))],
    ["ataques por partida", perMatch(totals.attacks, finished)],
    ["blefes por partida", perMatch(totals.bluffsAttempted, finished)],
    ["defesas por partida", perMatch(totals.defenses, finished)],
    ["roubos por partida", perMatch(totals.steals, finished)],
    ["trocas por partida", perMatch(totals.trades, finished)],
    ["reembaralhamentos", perMatch(totals.reshuffles, finished)],
  ];

  const table = document.createElement("table");
  const body = document.createElement("tbody");
  for (const [label, value] of rows) {
    const row = document.createElement("tr");
    row.innerHTML = `<th>${label}</th><td>${value}</td>`;
    body.append(row);
  }
  table.append(body);
  box.append(table);

  const seats = document.createElement("p");
  seats.className = "dim";
  seats.textContent =
    "vitorias por assento: " +
    Array.from({ length: players }, (_, seat) => {
      const wins = result.winsBySeat[`p${seat}`] ?? 0;
      return `p${seat} ${percent(finished === 0 ? 0 : wins / finished)}`;
    }).join(" · ");
  box.append(seats);

  if (result.unfinished > 0) {
    const alerta = document.createElement("p");
    alerta.className = "bad";
    alerta.textContent =
      `${result.unfinished} partidas nao terminaram no limite de acoes — ` +
      "sinal de que alguma regra permite jogo infinito.";
    box.append(alerta);
  }

  return box;
}

function perMatch(total: number, matches: number): string {
  return matches === 0 ? "0" : (total / matches).toFixed(1);
}

renderSetup();
