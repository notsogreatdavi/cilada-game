import { cardId, type Card } from "../game/cards";
import { RANK_GLYPH, RED_SUITS, SUIT_SMALL } from "../render/glyphs";
import { PALETTE } from "../render/palette";
import { bitmapSize, createPixelCanvas, drawBitmap } from "../render/pixel";

/**
 * Selo de carta: valor e naipe nos mesmos glifos das cartas.
 *
 * O texto pixelizado limiariza um caractere Unicode, e em 10px o naipe vira
 * mancha — foi o que deixou "atacado com 10♦" ilegivel. Aqui a nitidez vem
 * do bitmap desenhado a mao, entao nao depende de limiar nenhum.
 */

const PADDING = 2;
const GAP = 2;
const BORDER = 1;

const cache = new Map<string, HTMLCanvasElement>();

export function badgeKey(card: Card, scale: number): string {
  return `${cardId(card)}|${scale}`;
}

export function cardBadge(card: Card, scale = 3): HTMLCanvasElement {
  const key = badgeKey(card, scale);
  const cached = cache.get(key);
  if (cached) return cached;

  const canvas = render(card);
  cache.set(key, canvas);
  return canvas;
}

/** Dimensoes do selo em pixels de origem, antes da escala. */
export function badgeSize(card: Card): { width: number; height: number } {
  const rank = bitmapSize(RANK_GLYPH[card.rank]);
  const suit = bitmapSize(SUIT_SMALL[card.suit]);

  return {
    width: BORDER * 2 + PADDING * 2 + rank.width + GAP + suit.width,
    height: BORDER * 2 + PADDING * 2 + Math.max(rank.height, suit.height),
  };
}

function render(card: Card): HTMLCanvasElement {
  const { width, height } = badgeSize(card);
  const { canvas, context } = createPixelCanvas(width, height);

  const ink = RED_SUITS.has(card.suit) ? PALETTE.red : PALETTE.ink;

  context.fillStyle = PALETTE.ink;
  context.fillRect(0, 0, width, height);
  context.fillStyle = PALETTE.cardFace;
  context.fillRect(BORDER, BORDER, width - BORDER * 2, height - BORDER * 2);

  const rank = RANK_GLYPH[card.rank];
  const suit = SUIT_SMALL[card.suit];
  const rankSize = bitmapSize(rank);
  const suitSize = bitmapSize(suit);
  const inner = height - BORDER * 2 - PADDING * 2;

  const left = BORDER + PADDING;
  drawBitmap(
    context, rank,
    left,
    BORDER + PADDING + Math.floor((inner - rankSize.height) / 2),
    ink,
  );
  drawBitmap(
    context, suit,
    left + rankSize.width + GAP,
    BORDER + PADDING + Math.floor((inner - suitSize.height) / 2),
    ink,
  );

  return canvas;
}

/** Elemento pronto para o layout, ja escalado. */
export function cardBadgeElement(card: Card, scale = 3): HTMLElement {
  const source = cardBadge(card, scale);

  const image = document.createElement("canvas");
  image.width = source.width;
  image.height = source.height;
  const context = image.getContext("2d");
  if (context) {
    context.imageSmoothingEnabled = false;
    context.drawImage(source, 0, 0);
  }

  image.className = "card-badge";
  image.style.width = `${source.width * scale}px`;
  image.style.height = `${source.height * scale}px`;
  image.setAttribute("role", "img");
  image.setAttribute("aria-label", cardId(card));

  return image;
}
