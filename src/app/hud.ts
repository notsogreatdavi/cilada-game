import { cardLabel } from "../game/cards";
import type { PlayerId } from "../game/state";
import type { PlayerView, RedactedEvent } from "../game/view";
import { button, chips, element } from "./dom";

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
    this.prompt.innerHTML = model.prompt;
    this.renderActions(model.buttons);
    this.renderLog(model.log, model.nameOf);
  }

  private renderOpponents(model: HudModel): void {
    const targets = new Set(model.targetable);
    this.opponents.replaceChildren();

    for (const opponent of model.view.opponents) {
      const card = element("div", "opponent");
      if (opponent.eliminated) card.classList.add("out");

      card.append(
        element("div", "name", opponent.name),
        element("div", "chips", chips(opponent.chips)),
        element("div", "meta", `${opponent.handSize} cartas`),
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
      element("div", "name", view.you.name),
      element("div", "chips", chips(view.you.chips)),
      element("div", "meta", `monte ${view.deckSize} · descarte ${view.discard.length}`),
      menu,
    );
  }

  private renderActions(buttons: readonly HudButton[]): void {
    this.actions.replaceChildren();

    for (const spec of buttons) {
      const node = button(spec.label, () => this.callbacks.onAction(spec.action), spec.style ?? "");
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

    for (const event of events.slice(-30).reverse()) {
      const line = element("div", "", describe(event, nameOf));
      if (event.type === "turnPassed") line.className = "turn";
      if (event.type === "revealed" || event.type === "challenged") line.className = "bluff";
      if (event.type === "gameOver") line.className = "over";
      this.log.append(line);
    }
  }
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
