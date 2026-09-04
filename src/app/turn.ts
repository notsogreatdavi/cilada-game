import type { Action } from "../game/actions";
import { cardId, cardLabel, type Card } from "../game/cards";
import { legalActions } from "../game/legal";
import type { GameState, PlayerId } from "../game/state";
import type { HudButton } from "./hud";

/**
 * Traduz a fase do jogo no que a tela oferece.
 *
 * `legalActions` continua sendo a unica fonte do permitido: aqui so se
 * escolhe COMO oferecer o que ela ja autorizou. Nenhuma regra nova.
 */

/** O que o jogador esta no meio de escolher. */
export type Pending =
  | { kind: "none" }
  | { kind: "attack" }
  | { kind: "attackTarget"; target: PlayerId }
  | { kind: "steal"; card: Card }
  | { kind: "trade"; card: Card };

export interface TurnOffer {
  prompt: string;
  buttons: HudButton[];
  /** Oponentes clicaveis no HUD. */
  targetable: PlayerId[];
  /** Cartas da mao clicaveis na mesa, por cardId. */
  clickableCards: Set<string>;
}

export function offerFor(
  state: GameState,
  actor: PlayerId,
  pending: Pending,
): TurnOffer {
  const legal = legalActions(state, actor);
  const empty: TurnOffer = {
    prompt: "", buttons: [], targetable: [], clickableCards: new Set(),
  };

  switch (state.phase.kind) {
    case "draw":
      return {
        ...empty,
        prompt: "seu turno",
        buttons: [{ label: "comprar carta", action: { kind: "draw" }, enabled: true, style: "primary" }],
      };

    case "action":
      return actionOffer(legal, pending);

    case "awaitingDefense":
      return defenseOffer(legal, state.phase.declared);

    case "awaitingTrade":
      return {
        ...empty,
        prompt: "escolha a carta que voce da em troca",
        clickableCards: cardsFrom(legal, "tradeBack"),
      };

    case "discard":
      return {
        ...empty,
        prompt: "descarte uma carta",
        clickableCards: cardsFrom(legal, "discard"),
      };

    case "gameOver":
      return empty;
  }
}

function actionOffer(legal: readonly Action[], pending: Pending): TurnOffer {
  if (pending.kind === "attack") {
    return {
      prompt: "escolha <span class='highlight'>quem</span> atacar",
      buttons: [{ label: "voltar", action: { kind: "cancel" }, enabled: true }],
      targetable: targetsOf(legal, "attack"),
      clickableCards: new Set(),
    };
  }

  if (pending.kind === "steal" || pending.kind === "trade") {
    const verb = pending.kind === "steal" ? "roubar de" : "trocar com";

    return {
      prompt: `${cardLabel(pending.card)} — ${verb} <span class='highlight'>quem</span>?`,
      buttons: [{ label: "voltar", action: { kind: "cancel" }, enabled: true }],
      targetable: targetsOf(legal, pending.kind),
      clickableCards: new Set(),
    };
  }

  const canSteal = legal.some((action) => action.type === "steal");
  const canTrade = legal.some((action) => action.type === "trade");

  return {
    prompt: "escolha uma acao",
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
    // Atacar nao entra aqui: e a unica acao que permite declarar carta que
    // nao se tem, entao passa pelo painel das 13 espadas.
    clickableCards: new Set([
      ...cardsFrom(legal, "steal"),
      ...cardsFrom(legal, "trade"),
    ]),
  };
}

function defenseOffer(legal: readonly Action[], declared: Card): TurnOffer {
  const defenses = cardsFrom(legal, "defend");

  const buttons: HudButton[] = [
    { label: "aceitar (−1 ficha)", action: { kind: "accept" }, enabled: true },
    { label: "gritar blefe!", action: { kind: "challenge" }, enabled: true, style: "danger" },
  ];

  return {
    prompt:
      `atacado com <span class='highlight'>${cardLabel(declared)}</span>` +
      (defenses.size > 0 ? " — ou clique numa copas para defender" : ""),
    buttons,
    targetable: [],
    clickableCards: defenses,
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
    default:
      return null;
  }
}
