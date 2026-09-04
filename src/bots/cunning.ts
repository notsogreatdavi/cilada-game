import type { Action } from "../game/actions";
import { hasCard } from "../game/cards";
import { nextInt, type Rng } from "../game/rng";
import type { PlayerView } from "../game/view";
import { bluffChance, isProvenBluff, mostAbundantSuit } from "./knowledge";
import type { Bot } from "./types";

/**
 * Joga o jogo do blefe.
 *
 * Mente quando lhe falta espada, escolhe declaracoes dificeis de desmentir,
 * e so acusa no escuro quando pode pagar o erro.
 */

/** Acima disto, acusar no escuro compensa. Calibrado no torneio do harness. */
const SUSPICION_THRESHOLD = 0.62;

export const cunningBot: Bot = {
  level: "ardiloso",

  chooseAction(view: PlayerView, legal: readonly Action[], rng: Rng): [Action, Rng] {
    const defense = defenseChoice(view, legal);
    if (defense) return [defense, rng];

    const attack = attackChoice(view, legal);
    if (attack) return [attack, rng];

    const safe = nonAttackAction(legal);
    if (safe) return [safe, rng];

    const forced = forcedBluff(view, legal);
    if (forced) return [forced, rng];

    const discard = discardChoice(view, legal);
    if (discard) return [discard, rng];

    return pickAny(legal, rng);
  },
};

function defenseChoice(view: PlayerView, legal: readonly Action[]): Action | null {
  if (view.phase.kind !== "awaitingDefense") return null;

  const challenge = legal.find((action) => action.type === "challenge");
  const defend = legal.find((action) => action.type === "defend");
  const accept = legal.find((action) => action.type === "acceptAttack");

  // Prova certa: acusar e lucro garantido.
  if (challenge && isProvenBluff(view, view.phase.declared)) return challenge;

  // Na ultima ficha, errar o desafio elimina. So arrisca com prova.
  const lastChip = view.you.chips <= 1;

  // Defender com copas anula o ataque E repoe a carta: nunca custa ficha.
  // Aceitar o golpe tendo copas na mao e perder ficha de graca — o torneio
  // mostrou que era isso que segurava este bot atras do cauteloso.
  if (defend) return defend;

  // Sem copas, acusar no escuro so com folga de fichas para pagar o erro.
  if (challenge && !lastChip && view.you.chips >= 3) {
    const suspicion = bluffChance(view, view.phase.attacker);
    if (suspicion >= SUSPICION_THRESHOLD) return challenge;
  }

  return accept ?? challenge ?? null;
}

/**
 * Ataque honesto sempre que houver espada; blefe so quando o premio paga o
 * risco — ou seja, quando derruba alguem.
 *
 * O torneio mostrou que blefar por falta de espada e ruim: perde-se ficha
 * para quem acusa com prova, e roubar ou trocar teria sido de graca. Blefar
 * so compensa para dar o golpe final.
 */
function attackChoice(view: PlayerView, legal: readonly Action[]): Action | null {
  const attacks = legal.filter((action) => action.type === "attack");
  if (attacks.length === 0) return null;

  const target = preferredTarget(view, attacks);
  const honest = attacks.filter((action) => hasCard(view.you.hand, action.declared));

  if (honest.length > 0) {
    return honest.find((action) => action.target === target) ?? honest[0] ?? null;
  }

  const finishing = target !== null && chipsOf(view, target) <= 1;
  if (!finishing) return null;

  return leastRefutable(view, attacks.filter((action) => action.target === target));
}

function chipsOf(view: PlayerView, id: string): number {
  return view.opponents.find((other) => other.id === id)?.chips ?? 3;
}

/** Roubar ou trocar: tira valor sem expor a mentira. */
function nonAttackAction(legal: readonly Action[]): Action | null {
  return legal.find(
    (action) => action.type === "steal" || action.type === "trade",
  ) ?? null;
}

/** Agir e obrigatorio: sem espada, paus ou ouros, so resta blefar. */
function forcedBluff(view: PlayerView, legal: readonly Action[]): Action | null {
  const attacks = legal.filter((action) => action.type === "attack");
  if (attacks.length === 0) return null;

  const target = preferredTarget(view, attacks);
  const pool = target
    ? attacks.filter((action) => action.target === target)
    : attacks;

  return leastRefutable(view, pool);
}

/** Alvo preferido: quem esta mais perto de cair. */
function preferredTarget(view: PlayerView, attacks: readonly Action[]): string | null {
  const reachable = new Set(
    attacks.flatMap((action) => (action.type === "attack" ? [action.target] : [])),
  );

  const alive = view.opponents.filter(
    (other) => !other.eliminated && reachable.has(other.id),
  );
  if (alive.length === 0) return null;

  return alive.reduce((weakest, other) =>
    other.chips < weakest.chips ? other : weakest,
  ).id;
}

/**
 * Entre blefes possiveis, prefere a carta que ninguem consegue desmentir:
 * uma que ja esta no descarte entrega a mentira na hora.
 */
function leastRefutable(view: PlayerView, attacks: readonly Action[]): Action | null {
  const safe = attacks.filter(
    (action) => action.type === "attack" && !isProvenBluff(view, action.declared),
  );

  return safe[0] ?? attacks[0] ?? null;
}

function discardChoice(view: PlayerView, legal: readonly Action[]): Action | null {
  const discards = legal.filter(
    (action) => action.type === "discard" || action.type === "tradeBack",
  );
  if (discards.length === 0) return null;

  // Espadas e copas sao munição: espada ataca de verdade, copas defende.
  const expendable = discards.filter(
    (action) =>
      "card" in action && action.card.suit !== "hearts" && action.card.suit !== "spades",
  );
  const pool = expendable.length > 0 ? expendable : discards;

  const abundant = mostAbundantSuit(view.you.hand);
  const preferred = pool.find(
    (action) => "card" in action && action.card.suit === abundant,
  );

  return preferred ?? pool[0] ?? null;
}

function pickAny(legal: readonly Action[], rng: Rng): [Action, Rng] {
  if (legal.length === 0) throw new Error("cunningBot: sem acao legal");

  const [index, next] = nextInt(rng, legal.length);
  return [legal[index] as Action, next];
}
