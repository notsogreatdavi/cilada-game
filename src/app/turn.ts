import type { Action } from "../game/actions";
import { cardId, type Card } from "../game/cards";
import { legalActions } from "../game/legal";
import { viewFor } from "../game/view";
import type { GameState, PlayerId } from "../game/state";
import type { PlayerView } from "../game/view";
import type { HudButton } from "./hud";
import { card, highlight, text, type PromptPart } from "./prompt";

/**
 * Traduz a fase do jogo no que a tela oferece.
 *
 * `legalActions` continua sendo a unica fonte do permitido: aqui so se
 * escolhe COMO oferecer o que ela ja autorizou. Nenhuma regra nova.
 */

/** O que o jogador esta no meio de escolher. */
export type Pending =
  | { kind: "none" }
  /** Pelo botao: escolhe o alvo e depois declara no painel — permite blefar. */
  | { kind: "attack" }
  /** Pela cena: a espada ja foi clicada, falta o alvo. Sempre honesto. */
  | { kind: "attackWith"; declared: Card }
  | { kind: "steal"; card: Card }
  | { kind: "trade"; card: Card };

export interface TurnOffer {
  prompt: PromptPart[];
  buttons: HudButton[];
  /** Oponentes clicaveis, no HUD e na mesa. */
  targetable: PlayerId[];
  /** Cartas da mao clicaveis na mesa, por cardId. */
  clickableCards: Set<string>;
  /** O monte aceita clique para comprar. */
  deckClickable: boolean;
}

export function offerFor(
  state: GameState,
  actor: PlayerId,
  pending: Pending,
  view: PlayerView = viewFor(state, actor),
): TurnOffer {
  const legal = legalActions(state, actor);
  const empty: TurnOffer = {
    prompt: [], buttons: [], targetable: [], clickableCards: new Set(),
    deckClickable: false,
  };

  switch (state.phase.kind) {
    case "draw":
      return {
        ...empty,
        prompt: [text("seu turno — clique no monte para comprar")],
        buttons: [{ label: "comprar carta", action: { kind: "draw" }, enabled: true, style: "primary" }],
        deckClickable: true,
      };

    case "action":
      return actionOffer(view, legal, pending);

    case "awaitingDefense":
      return defenseOffer(legal, state.phase.declared);

    case "awaitingTrade":
      return {
        ...empty,
        prompt: [text("escolha a carta que voce da em troca")],
        clickableCards: cardsFrom(legal, "tradeBack"),
      };

    case "discard":
      return {
        ...empty,
        prompt: [text("descarte uma carta")],
        clickableCards: cardsFrom(legal, "discard"),
      };

    case "gameOver":
      return empty;
  }
}

function actionOffer(
  view: PlayerView,
  legal: readonly Action[],
  pending: Pending,
): TurnOffer {
  if (pending.kind === "attack") {
    return {
      prompt: [text("escolha "), highlight("quem"), text(" atacar")],
      buttons: [{ label: "voltar", action: { kind: "cancel" }, enabled: true }],
      targetable: targetsOf(legal, "attack"),
      clickableCards: new Set(),
      deckClickable: false,
    };
  }

  if (pending.kind === "attackWith") {
    return {
      prompt: [card(pending.declared), text(" — atacar "), highlight("quem"), text("?")],
      buttons: [{ label: "voltar", action: { kind: "cancel" }, enabled: true }],
      targetable: targetsOf(legal, "attack"),
      clickableCards: new Set(),
      deckClickable: false,
    };
  }

  if (pending.kind === "steal" || pending.kind === "trade") {
    const verb = pending.kind === "steal" ? "roubar de" : "trocar com";

    return {
      prompt: [card(pending.card), text(` — ${verb} `), highlight("quem"), text("?")],
      buttons: [{ label: "voltar", action: { kind: "cancel" }, enabled: true }],
      targetable: targetsOf(legal, pending.kind),
      clickableCards: new Set(),
      deckClickable: false,
    };
  }

  const canSteal = legal.some((action) => action.type === "steal");
  const canTrade = legal.some((action) => action.type === "trade");

  return {
    prompt: [text("escolha uma acao")],
    buttons: [
      { label: "atacar ♠", action: { kind: "attack" }, enabled: true },
      {
        label: "roubar ♣", action: { kind: "steal" }, enabled: canSteal,
        title: canSteal ? "clique numa carta de paus" : "sem paus na mao",
      },
      {
        label: "trocar ♦", action: { kind: "trade" }, enabled: canTrade,
        title: canTrade ? "clique numa carta de ouros" : "sem ouros na mao",
      },
    ],
    targetable: [],
    // As espadas da mao acendem para o ataque honesto. Blefar continua so
    // pelo botao: a carta que se quer declarar nao esta na mao para clicar.
    clickableCards: new Set([
      ...cardsFrom(legal, "steal"),
      ...cardsFrom(legal, "trade"),
      ...ownSpades(view, legal),
    ]),
    deckClickable: false,
  };
}

/** Espadas que o jogador realmente tem e pode declarar sem mentir. */
function ownSpades(view: PlayerView, legal: readonly Action[]): string[] {
  const declarable = new Set(
    legal.flatMap((action) =>
      action.type === "attack" ? [cardId(action.declared)] : [],
    ),
  );

  return view.you.hand
    .filter((card) => card.suit === "spades" && declarable.has(cardId(card)))
    .map(cardId);
}

function defenseOffer(legal: readonly Action[], declared: Card): TurnOffer {
  const defenses = cardsFrom(legal, "defend");

  const buttons: HudButton[] = [
    { label: "aceitar (−1 ficha)", action: { kind: "accept" }, enabled: true },
    { label: "gritar blefe!", action: { kind: "challenge" }, enabled: true, style: "danger" },
  ];

  return {
    prompt: [
      text("atacado com "),
      card(declared),
      text(defenses.size > 0 ? " — ou clique numa copas para defender" : ""),
    ],
    buttons,
    targetable: [],
    clickableCards: defenses,
    deckClickable: false,
  };
}

function targetsOf(legal: readonly Action[], type: "attack" | "steal" | "trade"): PlayerId[] {
  return [...new Set(legal.flatMap((a) => (a.type === type ? [a.target] : [])))];
}

function cardsFrom(
  legal: readonly Action[],
  type: "steal" | "trade" | "defend" | "discard" | "tradeBack",
): Set<string> {
  return new Set(
    legal.flatMap((action) =>
      action.type === type && "card" in action ? [cardId(action.card)] : [],
    ),
  );
}

/** Monta a acao final quando alvo e carta ja foram escolhidos. */
export function resolvePending(
  pending: Pending,
  target: PlayerId,
): Action | null {
  switch (pending.kind) {
    case "steal":
      return { type: "steal", target, card: pending.card };
    case "trade":
      return { type: "trade", target, card: pending.card };
    case "attackWith":
      return { type: "attack", target, declared: pending.declared };
    default:
      return null;
  }
}
