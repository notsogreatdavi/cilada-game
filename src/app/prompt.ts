import type { Card } from "../game/cards";

/**
 * O aviso da vez, em pedacos tipados.
 *
 * Antes era uma string com markup desfeita por regex. Inserir cartas ali
 * exigiria um segundo marcador e uma regex maior — trocar por tipo faz o
 * compilador cobrar o tratamento de cada caso e dispensa o parsing.
 */
export type PromptPart =
  | { kind: "text"; text: string }
  | { kind: "highlight"; text: string }
  | { kind: "card"; card: Card };

export const text = (value: string): PromptPart => ({ kind: "text", text: value });
export const highlight = (value: string): PromptPart => ({ kind: "highlight", text: value });
export const card = (value: Card): PromptPart => ({ kind: "card", card: value });

/** Versao textual, para acessibilidade e para os testes. */
export function promptToText(parts: readonly PromptPart[]): string {
  return parts
    .map((part) => (part.kind === "card" ? cardText(part.card) : part.text))
    .join("");
}

function cardText(value: Card): string {
  return `${value.rank} de ${SUIT_NAME[value.suit]}`;
}

const SUIT_NAME = {
  spades: "espadas",
  clubs: "paus",
  diamonds: "ouros",
  hearts: "copas",
} as const;
