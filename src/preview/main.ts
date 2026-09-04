import { RANKS, SUITS, cardId, type Card } from "../game/cards";
import { CARD_HEIGHT, CARD_WIDTH, cardBackTexture, cardFaceTexture } from "../render/cardTexture";
import { cardBadgeElement } from "../app/cardBadge";

/**
 * Galeria das 52 cartas.
 *
 * Existe para julgar as texturas antes de a cena 3D ser construida em cima
 * delas. O criterio e visual e nao ha teste que o substitua: os pixels
 * precisam continuar nitidos em toda escala, e valor e naipe precisam ser
 * legiveis ja em 2x, que e o tamanho aproximado na mesa.
 */

const SCALES = [1, 2, 3, 4, 6, 8] as const;
const SUIT_NAME: Record<string, string> = {
  spades: "espadas ♠",
  hearts: "copas ♥",
  diamonds: "ouros ♦",
  clubs: "paus ♣",
};

let scale = 3;

const app = document.querySelector<HTMLElement>("#app");
if (!app) throw new Error("#app nao encontrado");

function cardCanvas(source: HTMLCanvasElement, title: string): HTMLElement {
  const wrapper = document.createElement("div");
  wrapper.title = title;

  const canvas = document.createElement("canvas");
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  canvas.style.width = `${CARD_WIDTH * scale}px`;
  canvas.style.height = `${CARD_HEIGHT * scale}px`;

  const context = canvas.getContext("2d");
  if (!context) throw new Error("contexto 2d indisponivel");
  context.imageSmoothingEnabled = false;
  context.drawImage(source, 0, 0);

  wrapper.append(canvas);
  return wrapper;
}

function render(): void {
  const screen = document.createElement("div");

  const header = document.createElement("div");
  header.innerHTML = `
    <h1>preview das cartas — ${CARD_WIDTH}×${CARD_HEIGHT} px</h1>
    <p class="dim">
      pixel art desenhada em canvas, sem fonte externa.
      confira nitidez em toda escala e legibilidade a partir de 2×.
    </p>`;
  screen.append(header);

  const controls = document.createElement("div");
  controls.className = "controls";
  controls.append(document.createTextNode("escala:"));

  for (const option of SCALES) {
    const element = document.createElement("button");
    element.textContent = `${option}×`;
    element.setAttribute("aria-pressed", String(option === scale));
    element.addEventListener("click", () => {
      scale = option;
      render();
    });
    controls.append(element);
  }
  screen.append(controls);

  // Os selos usados nos avisos do jogo. Ficam aqui porque esta pagina e
  // estatica: da para conferir a legibilidade por screenshot sem depender
  // de a aba estar visivel.
  const badges = document.createElement("div");
  badges.innerHTML = `<h2>selos dos avisos — escala ${scale >= 3 ? 3 : 2}×</h2>`;
  const badgeGrid = document.createElement("div");
  badgeGrid.className = "grid felt";
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      badgeGrid.append(cardBadgeElement({ suit, rank }, scale >= 3 ? 3 : 2));
    }
  }
  badges.append(badgeGrid);
  screen.append(badges);

  const back = document.createElement("div");
  back.innerHTML = "<h2>verso</h2>";
  const backGrid = document.createElement("div");
  backGrid.className = "grid felt";
  backGrid.append(cardCanvas(cardBackTexture(), "verso"));
  back.append(backGrid);
  screen.append(back);

  for (const suit of SUITS) {
    const block = document.createElement("div");
    block.innerHTML = `<h2>${SUIT_NAME[suit] ?? suit}</h2>`;

    const grid = document.createElement("div");
    grid.className = "grid felt";

    for (const rank of RANKS) {
      const card: Card = { suit, rank };
      grid.append(cardCanvas(cardFaceTexture(card), cardId(card)));
    }

    block.append(grid);
    screen.append(block);
  }

  app!.replaceChildren(screen);
}

render();
