
import { PALETTE } from "../render/palette";
import type { PlayerId } from "../game/state";
import type { PlayerView, RedactedEvent } from "../game/view";
import { button, element } from "./dom";
import { cardBadgeElement } from "./cardBadge";
import { pixelTextElement, wordElements } from "./pixelText";
import { card, promptToText, text, type PromptPart } from "./prompt";
import { chipElement, pileElement } from "./sprites";

/**
 * Interface 2D sobre a cena.
 *
 * Os oponentes ficam no topo e sao o alvo clicavel das acoes: as cartas deles
 * na mesa sao versos pequenos e apertados, alvo ruim para o mouse, e um
 * oponente sem carta nao teria nada para clicar.
 */

export interface HudCallbacks {
  onTarget: (id: PlayerId) => void;
  onAction: (action: HudAction) => void;
}

export type HudAction =
  | { kind: "mute" }
  | { kind: "draw" }
  | { kind: "attack" }
  | { kind: "steal" }
  | { kind: "trade" }
  | { kind: "accept" }
  | { kind: "challenge" }
  | { kind: "cancel" }
  | { kind: "restart" };

export interface HudModel {
  view: PlayerView;
  muted: boolean;
  prompt: readonly PromptPart[];
  buttons: HudButton[];
  targetable: readonly PlayerId[];
  log: readonly RedactedEvent[];
  nameOf: (id: PlayerId) => string;
}

export interface HudButton {
  label: string;
  action: HudAction;
  enabled: boolean;
  style?: "primary" | "danger" | "defence";
  title?: string;
}

export class Hud {
  private readonly opponents = element("div", "");
  private readonly you = element("div", "panel");
  private readonly prompt = element("div", "panel");
  private readonly actions = element("div", "");
  private readonly log = element("div", "panel");

  constructor(root: HTMLElement, private readonly callbacks: HudCallbacks) {
    this.opponents.id = "opponents";
    this.you.id = "you";
    this.prompt.id = "prompt";
    this.log.id = "log";

    const middle = element("div", "");
    middle.id = "actions";
    middle.append(this.prompt, this.actions);

    const bottom = element("div", "");
    bottom.id = "bottom";
    bottom.append(this.you, middle, this.log);

    root.append(this.opponents, bottom);
  }

  render(model: HudModel): void {
    this.renderOpponents(model);
    this.renderYou(model.view, model.muted);
    this.renderPrompt(model.prompt);
    this.renderActions(model.buttons);
    this.renderLog(model.log, model.nameOf);
  }

  /** Cada pedaco vira o seu proprio elemento; o tipo diz qual. */
  private renderPrompt(parts: readonly PromptPart[]): void {
    this.prompt.replaceChildren();
    this.prompt.setAttribute("aria-label", promptToText(parts));

    this.prompt.append(...promptElements(parts));
  }

  private renderOpponents(model: HudModel): void {
    const targets = new Set(model.targetable);
    this.opponents.replaceChildren();

    for (const opponent of model.view.opponents) {
      const card = element("div", "opponent");
      if (opponent.eliminated) card.classList.add("out");

      card.append(
        pixelTextElement(opponent.name, { size: TYPE.body, color: PALETTE.cardFace, bold: true }),
        chipRow(opponent.chips),
        pixelTextElement(`${opponent.handSize} cartas`, { size: TYPE.small, color: "#9a9aa8" }),
      );

      if (targets.has(opponent.id)) {
        card.classList.add("targetable");
        card.addEventListener("click", () => this.callbacks.onTarget(opponent.id));
      }

      this.opponents.append(card);
    }
  }

  private renderYou(view: PlayerView, muted: boolean): void {
    const menu = element("div", "menu");
    menu.append(
      smallButton("nova partida", () => this.callbacks.onAction({ kind: "restart" })),
      smallButton(muted ? "som off" : "som on",
        () => this.callbacks.onAction({ kind: "mute" })),
    );

    this.you.replaceChildren(
      pixelTextElement(view.you.name, { size: TYPE.body, color: PALETTE.gold, bold: true }),
      chipRow(view.you.chips),
      pileCounts(view.deckSize, view.discard.length),
      menu,
    );
  }

  private renderActions(buttons: readonly HudButton[]): void {
    this.actions.replaceChildren();

    for (const spec of buttons) {
      const node = button("", () => this.callbacks.onAction(spec.action), spec.style ?? "");
      node.append(
        pixelTextElement(spec.label, { size: TYPE.body, color: PALETTE.cardFace }),
      );
      node.disabled = !spec.enabled;
      if (spec.title) node.title = spec.title;
      this.actions.append(node);
    }
  }

  private renderLog(
    events: readonly RedactedEvent[],
    nameOf: (id: PlayerId) => string,
  ): void {
    this.log.replaceChildren();

    // Apenas o que cabe no painel: cada linha e um canvas, e gerar o que
    // ninguem ve so custaria tempo.
    for (const event of events.slice(-LOG_LINES).reverse()) {
      const line = element("div", `log-line ${logClass(event)}`);
      const color = logColor(event);

      for (const part of describe(event, nameOf)) {
        line.append(
          part.kind === "card"
            ? cardBadgeElement(part.card, 2)
            : pixelTextElement(part.text, { size: TYPE.small, color }),
        );
      }

      this.log.append(line);
    }
  }
}

const LOG_LINES = 14;

/**
 * A escala de texto, em px de origem antes da escala inteira.
 *
 * Eram cinco tamanhos escolhidos caso a caso: 8, 9, 10, 11 e 12. O 10
 * colidia com o corpo e o 12 so aparecia num titulo que o letreiro ja
 * resolve, entao os dois sairam.
 */
export const TYPE = {
  /** Banner e prompt: o que decide a jogada. */
  loud: 11,
  /** Botoes, nomes, instrucoes. */
  body: 9,
  /** Log e metadados. */
  small: 8,
} as const;

/** Estes dois tinham ficado com texto comum enquanto o resto virou pixel. */
function smallButton(label: string, onClick: () => void): HTMLButtonElement {
  const node = button("", onClick);
  node.append(pixelTextElement(label, { size: TYPE.small, color: PALETTE.cardFace }));
  return node;
}

/** Icone mais numero le mais rapido de relance, e relance e o que se tem. */
function pileCounts(deck: number, discard: number): HTMLElement {
  const row = element("div", "piles");

  for (const [kind, count] of [["deck", deck], ["discard", discard]] as const) {
    const group = element("div", "pile");
    group.append(
      pileElement(kind, 2),
      pixelTextElement(String(count), { size: TYPE.small, color: "#9a9aa8" }),
    );
    row.append(group);
  }

  return row;
}

function chipRow(count: number, total = 3): HTMLElement {
  const row = element("div", "chips");
  for (let i = 0; i < total; i++) row.append(chipElement(i < count));
  return row;
}

function logClass(event: RedactedEvent): string {
  if (event.type === "turnPassed") return "turn";
  return "";
}

function logColor(event: RedactedEvent): string {
  switch (event.type) {
    case "revealed":
    case "challenged":
      return PALETTE.gold;
    case "gameOver":
      return PALETTE.gold;
    case "defended":
      return "#7fa8d8";
    case "chipLost":
    case "eliminated":
      return PALETTE.red;
    default:
      return PALETTE.cardFace;
  }
}

/**
 * Os pedacos do aviso viram uma lista plana de elementos: selos de carta e
 * palavras soltas. Assim o flex-wrap do #prompt quebra a linha em qualquer
 * fronteira, e uma frase longa cabe numa tela estreita em duas linhas.
 */
export function promptElements(parts: readonly PromptPart[]): HTMLElement[] {
  const nodes: HTMLElement[] = [];

  for (const part of parts) {
    if (part.kind === "card") {
      nodes.push(cardBadgeElement(part.card, 3));
      continue;
    }

    // Um espaco no comeco do pedaco separa-o do anterior.
    const previous = nodes.at(-1);
    if (previous && /^\s/.test(part.text)) previous.classList.add("word-gap");

    nodes.push(...wordElements(part.text, part.kind === "highlight"
      ? { size: TYPE.loud, color: PALETTE.gold, bold: true }
      : { size: TYPE.loud, color: PALETTE.cardFace }));
  }

  return nodes;
}

/** Descreve um evento em pedacos: cartas viram selo, o resto vira texto. */
export function describe(
  event: RedactedEvent,
  nameOf: (id: PlayerId) => string,
): PromptPart[] {
  const who = (id: PlayerId) => text(nameOf(id));

  switch (event.type) {
    case "drew":
      return [who(event.player), text(" comprou")];
    case "attacked":
      return [
        who(event.attacker), text(" ataca "), who(event.target), text(": "),
        card(event.declared),
      ];
    case "attackAccepted":
      return [who(event.target), text(" aceitou")];
    case "challenged":
      return [who(event.challenger), text(" gritou blefe!")];
    case "revealed":
      return event.truthful
        ? [text("era verdade: "), card(event.card)]
        : [text("era blefe: nao tinha "), card(event.card)];
    case "defended":
      return [who(event.player), text(" defendeu com copas")];
    case "stole":
      return [who(event.thief), text(" roubou de "), who(event.target)];
    case "traded":
      return [who(event.initiator), text(" trocou com "), who(event.target)];
    case "discarded":
      return [who(event.player), text(" descartou "), card(event.card)];
    case "chipLost":
      return [who(event.player), text(` perdeu ficha (${event.remaining})`)];
    case "deckReshuffled":
      return [text("descarte reembaralhado")];
    case "eliminated":
      return [who(event.player), text(" esta fora")];
    case "turnPassed":
      return [text("vez de "), who(event.to)];
    case "gameOver":
      return [text("FIM: "), who(event.winner), text(" venceu")];
  }
}
