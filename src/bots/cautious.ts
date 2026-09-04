import type { Action } from "../game/actions";
import { hasCard } from "../game/cards";
import { nextInt, type Rng } from "../game/rng";
import type { PlayerView } from "../game/view";
import { isProvenBluff, mostAbundantSuit } from "./knowledge";
import type { Bot } from "./types";

/**
 * Joga o jogo honesto.
 *
 * Nunca declara carta que nao tem, so acusa quando tem prova, e guarda copas
 * para se defender. Perde para quem blefa bem, mas nunca se entrega de graca.
 */
export const cautiousBot: Bot = {
  level: "cauteloso",

  chooseAction(view: PlayerView, legal: readonly Action[], rng: Rng): [Action, Rng] {
    const choice =
      provenChallenge(view, legal) ??
      safeDefense(view, legal) ??
      honestAttack(view, legal) ??
      nonAttackAction(legal) ??
      cheapestDiscard(view, legal);

    if (choice) return [choice, rng];

    // Sem espada, sem paus e sem ouros, o motor so deixa blefar um ataque.
    // Aqui a mentira e forcada, nao escolhida.
    return pickAny(legal, rng);
  },
};

/** So ataca com espada que tem de verdade. */
function honestAttack(view: PlayerView, legal: readonly Action[]): Action | null {
  const honest = legal.filter(
    (action) => action.type === "attack" && hasCard(view.you.hand, action.declared),
  );

  return honest[0] ?? null;
}

function provenChallenge(view: PlayerView, legal: readonly Action[]): Action | null {
  if (view.phase.kind !== "awaitingDefense") return null;

  const challenge = legal.find((action) => action.type === "challenge");
  if (challenge && isProvenBluff(view, view.phase.declared)) return challenge;

  return null;
}

/**
 * Sem prova, prefere gastar copas a perder ficha — e aceita o golpe se nao
 * tiver copas, em vez de acusar no escuro.
 */
function safeDefense(view: PlayerView, legal: readonly Action[]): Action | null {
  if (view.phase.kind !== "awaitingDefense") return null;

  const defend = legal.find((action) => action.type === "defend");
  if (defend) return defend;

  return legal.find((action) => action.type === "acceptAttack") ?? null;
}

/** Roubar ou trocar: age sem precisar mentir. */
function nonAttackAction(legal: readonly Action[]): Action | null {
  return legal.find(
    (action) => action.type === "steal" || action.type === "trade",
  ) ?? null;
}

/** Descarta do naipe mais abundante, e nunca uma copas se houver alternativa. */
function cheapestDiscard(view: PlayerView, legal: readonly Action[]): Action | null {
  const discards = legal.filter(
    (action) => action.type === "discard" || action.type === "tradeBack",
  );
  if (discards.length === 0) return null;

  const keepingHearts = discards.filter(
    (action) => "card" in action && action.card.suit !== "hearts",
  );
  const pool = keepingHearts.length > 0 ? keepingHearts : discards;

  const abundant = mostAbundantSuit(view.you.hand);
  const preferred = pool.find(
    (action) => "card" in action && action.card.suit === abundant,
  );

  return preferred ?? pool[0] ?? null;
}

function pickAny(legal: readonly Action[], rng: Rng): [Action, Rng] {
  if (legal.length === 0) throw new Error("cautiousBot: sem acao legal");

  const [index, next] = nextInt(rng, legal.length);
  return [legal[index] as Action, next];
}
