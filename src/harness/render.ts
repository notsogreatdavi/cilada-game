import type { Card, Suit } from "../game/cards";
import { cardId } from "../game/cards";
import type { RedactedEvent } from "../game/view";
import type { PlayerView } from "../game/view";

/**
 * Desenha a tela a partir de `PlayerView` e nada mais.
 *
 * Essa restricao e o ponto do harness: se um dado nao esta na view, nao ha
 * como desenha-lo. A barreira de sigilo fica provada aqui, antes de a camada
 * 3D depender dela.
 */

const SUIT_SYMBOL: Record<Suit, string> = {
  spades: "♠",
  clubs: "♣",
  diamonds: "♦",
  hearts: "♥",
};

const RED_SUITS: ReadonlySet<Suit> = new Set<Suit>(["diamonds", "hearts"]);

export function cardLabel(card: Card): string {
  return `${card.rank}${SUIT_SYMBOL[card.suit]}`;
}

export function cardElement(card: Card, extraClass = ""): HTMLElement {
  const span = document.createElement("span");
  span.className = `card ${RED_SUITS.has(card.suit) ? "red" : ""} ${extraClass}`;
  span.textContent = cardLabel(card);
  span.dataset.card = cardId(card);
  return span;
}

export function chips(count: number, total = 3): string {
  return "●".repeat(count) + "○".repeat(Math.max(0, total - count));
}

export function renderHand(hand: readonly Card[]): HTMLElement {
  const wrap = document.createElement("div");
  wrap.className = "row";
  for (const card of hand) wrap.append(cardElement(card));
  return wrap;
}

export function renderOpponents(view: PlayerView): HTMLElement {
  const table = document.createElement("table");
  table.innerHTML =
    "<thead><tr><th>jogador</th><th>cartas</th><th>fichas</th></tr></thead>";

  const body = document.createElement("tbody");
  for (const opponent of view.opponents) {
    const row = document.createElement("tr");
    const status = opponent.eliminated ? " (fora)" : "";
    row.innerHTML = `
      <td>${escapeHtml(opponent.name)}${status}</td>
      <td>${opponent.handSize}</td>
      <td>${chips(opponent.chips)}</td>`;
    if (opponent.eliminated) row.classList.add("dim");
    body.append(row);
  }

  table.append(body);
  return table;
}

export function describeEvent(event: RedactedEvent, name: (id: string) => string): string {
  switch (event.type) {
    case "drew":
      return event.card
        ? `${name(event.player)} comprou ${cardLabel(event.card)}`
        : `${name(event.player)} comprou uma carta`;
    case "attacked":
      return `${name(event.attacker)} ataca ${name(event.target)} declarando ${cardLabel(event.declared)}`;
    case "attackAccepted":
      return `${name(event.target)} aceitou o ataque`;
    case "challenged":
      return `${name(event.challenger)} gritou blefe!`;
    case "revealed":
      return event.truthful
        ? `revelou ${cardLabel(event.card)} — era verdade`
        : `nao tinha ${cardLabel(event.card)} — era blefe`;
    case "defended":
      return event.card
        ? `${name(event.player)} defendeu com ${cardLabel(event.card)}`
        : `${name(event.player)} defendeu com uma copas`;
    case "stole":
      return event.card
        ? `${name(event.thief)} roubou ${cardLabel(event.card)} de ${name(event.target)}`
        : `${name(event.thief)} roubou uma carta de ${name(event.target)}`;
    case "traded":
      return event.given && event.received
        ? `${name(event.initiator)} deu ${cardLabel(event.received)} e recebeu ${cardLabel(event.given)}`
        : `${name(event.initiator)} trocou uma carta com ${name(event.target)}`;
    case "discarded":
      return `${name(event.player)} descartou ${cardLabel(event.card)}`;
    case "chipLost":
      return `${name(event.player)} perdeu uma ficha (restam ${event.remaining})`;
    case "deckReshuffled":
      return `monte acabou — descarte reembaralhado (${event.cards} cartas)`;
    case "eliminated":
      return `${name(event.player)} esta fora`;
    case "turnPassed":
      return `--- vez de ${name(event.to)} ---`;
    case "gameOver":
      return `FIM: ${name(event.winner)} venceu`;
  }
}

export function escapeHtml(text: string): string {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

export function button(label: string, onClick: () => void, className = ""): HTMLButtonElement {
  const element = document.createElement("button");
  element.textContent = label;
  element.className = className;
  element.addEventListener("click", onClick);
  return element;
}

export function section(title: string): HTMLElement {
  const element = document.createElement("section");
  if (title) {
    const heading = document.createElement("h2");
    heading.textContent = title;
    element.append(heading);
  }
  return element;
}
