import { cardLabel } from "../game/cards";
import { PALETTE } from "../render/palette";
import type { PlayerId } from "../game/state";
import type { PlayerView, RedactedEvent } from "../game/view";
import { button, element } from "./dom";
import { pixelTextElement } from "./pixelText";
import { chipElement } from "./sprites";

/**
 * Interface 2D sobre a cena.
 *
 * Os oponentes ficam no topo e sao o alvo clicavel das acoes: as cartas deles
 * na mesa sao versos pequenos e apertados, alvo ruim para o mouse — e um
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
  prompt: string;
  buttons: HudButton[];
  targetable: readonly PlayerId[];
  log: readonly RedactedEvent[];
  nameOf: (id: PlayerId) => string;
}

export interface HudButton {
  label: string;
  action: HudAction;
  enabled: boolean;
  style?: "primary" | "danger";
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

  /**
   * O prompt vem com trechos marcados em <span class="highlight">. Texto
   * pixelizado e imagem, entao a marcacao vira dois pedacos com cores
   * diferentes em vez de HTML aninhado.
   */
  private renderPrompt(markup: string): void {
    this.prompt.replaceChildren();

    for (const part of splitHighlights(markup)) {
      this.prompt.append(
        pixelTextElement(part.text, {
          size: 10,
          color: part.highlight ? PALETTE.gold : PALETTE.cardFace,
          bold: part.highlight,
        }),
      );
    }
  }

  private renderOpponents(model: HudModel): void {
    const targets = new Set(model.targetable);
    this.opponents.replaceChildren();

    for (const opponent of model.view.opponents) {
      const card = element("div", "opponent");
      if (opponent.eliminated) card.classList.add("out");

      card.append(
        pixelTextElement(opponent.name, { size: 9, color: PALETTE.cardFace, bold: true }),
        chipRow(opponent.chips),
        pixelTextElement(`${opponent.handSize} cartas`, { size: 8, color: "#9a9aa8" }),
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
      button("nova partida", () => this.callbacks.onAction({ kind: "restart" })),
      button(muted ? "som off" : "som on", () => this.callbacks.onAction({ kind: "mute" })),
    );

    this.you.replaceChildren(
      pixelTextElement(view.you.name, { size: 10, color: PALETTE.gold, bold: true }),
      chipRow(view.you.chips),
      pixelTextElement(
        `monte ${view.deckSize} · descarte ${view.discard.length}`,
        { size: 8, color: "#9a9aa8" },
      ),
      menu,
    );
  }

  private renderActions(buttons: readonly HudButton[]): void {
    this.actions.replaceChildren();

    for (const spec of buttons) {
      const node = button("", () => this.callbacks.onAction(spec.action), spec.style ?? "");
      node.append(
        pixelTextElement(spec.label, { size: 9, color: PALETTE.cardFace }),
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
      const line = element("div", logClass(event));
      line.append(
        pixelTextElement(describe(event, nameOf), {
          size: 8,
          color: logColor(event),
        }),
      );
      this.log.append(line);
    }
  }
}

const LOG_LINES = 14;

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
    case "chipLost":
    case "eliminated":
      return PALETTE.red;
    default:
      return PALETTE.cardFace;
  }
}

export interface PromptPart {
  text: string;
  highlight: boolean;
}

/** Quebra o markup do prompt em pedacos de cor, sem interpretar HTML. */
export function splitHighlights(markup: string): PromptPart[] {
  const parts: PromptPart[] = [];
  const pattern = /<span class='highlight'>(.*?)<\/span>/g;
  let last = 0;

  for (const match of markup.matchAll(pattern)) {
    const before = markup.slice(last, match.index);
    if (before) parts.push({ text: before, highlight: false });
    parts.push({ text: match[1] ?? "", highlight: true });
    last = (match.index ?? 0) + match[0].length;
  }

  const tail = markup.slice(last);
  if (tail) parts.push({ text: tail, highlight: false });

  return parts.length > 0 ? parts : [{ text: markup, highlight: false }];
}

function describe(event: RedactedEvent, nameOf: (id: PlayerId) => string): string {
  switch (event.type) {
    case "drew":
      return `${nameOf(event.player)} comprou`;
    case "attacked":
      return `${nameOf(event.attacker)} ataca ${nameOf(event.target)}: ${cardLabel(event.declared)}`;
    case "attackAccepted":
      return `${nameOf(event.target)} aceitou`;
    case "challenged":
      return `${nameOf(event.challenger)} gritou blefe!`;
    case "revealed":
      return event.truthful
        ? `era verdade: ${cardLabel(event.card)}`
        : `era blefe: nao tinha ${cardLabel(event.card)}`;
    case "defended":
      return `${nameOf(event.player)} defendeu com copas`;
    case "stole":
      return `${nameOf(event.thief)} roubou de ${nameOf(event.target)}`;
    case "traded":
      return `${nameOf(event.initiator)} trocou com ${nameOf(event.target)}`;
    case "discarded":
      return `${nameOf(event.player)} descartou ${cardLabel(event.card)}`;
    case "chipLost":
      return `${nameOf(event.player)} perdeu ficha (${event.remaining})`;
    case "deckReshuffled":
      return `descarte reembaralhado`;
    case "eliminated":
      return `${nameOf(event.player)} esta fora`;
    case "turnPassed":
      return `— vez de ${nameOf(event.to)} —`;
    case "gameOver":
      return `FIM: ${nameOf(event.winner)} venceu`;
  }
}
