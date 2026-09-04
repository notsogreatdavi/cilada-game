import { cardId, type Card, type Rank } from "../game/cards";
import { FACE_FIGURE, RANK_GLYPH, RED_SUITS, SUIT_LARGE, SUIT_SMALL } from "./glyphs";
import { PALETTE } from "./palette";
import {
  createPixelCanvas,
  drawBitmap,
  drawBitmapCentered,
  rotate180,
  type Bitmap,
} from "./pixel";

export const CARD_WIDTH = 71;
export const CARD_HEIGHT = 95;

const CORNER_CUT = 3;
const MARGIN = 4;
const PIP_AREA = { x: 14, y: 14, width: 43, height: 67 };

/**
 * Posicoes dos pips em fracoes da area central, no arranjo classico de
 * baralho. Funcao pura para poder ser testada sem canvas.
 *
 * Um pip com y > 0.5 e desenhado de cabeca para baixo, como numa carta real.
 */
export function pipLayout(rank: Rank): Array<[number, number]> {
  const left = 0.5 - 0.28;
  const right = 0.5 + 0.28;
  const middle = 0.5;

  switch (rank) {
    case "2":
      return [[middle, 0], [middle, 1]];
    case "3":
      return [[middle, 0], [middle, 0.5], [middle, 1]];
    case "4":
      return [[left, 0], [right, 0], [left, 1], [right, 1]];
    case "5":
      return [[left, 0], [right, 0], [middle, 0.5], [left, 1], [right, 1]];
    case "6":
      return [
        [left, 0], [right, 0],
        [left, 0.5], [right, 0.5],
        [left, 1], [right, 1],
      ];
    case "7":
      return [
        [left, 0], [right, 0],
        [middle, 0.25],
        [left, 0.5], [right, 0.5],
        [left, 1], [right, 1],
      ];
    case "8":
      return [
        [left, 0], [right, 0],
        [middle, 0.25],
        [left, 0.5], [right, 0.5],
        [middle, 0.75],
        [left, 1], [right, 1],
      ];
    case "9":
      return [
        [left, 0], [right, 0],
        [left, 0.33], [right, 0.33],
        [middle, 0.5],
        [left, 0.67], [right, 0.67],
        [left, 1], [right, 1],
      ];
    case "10":
      return [
        [left, 0], [right, 0],
        [middle, 0.17],
        [left, 0.33], [right, 0.33],
        [left, 0.67], [right, 0.67],
        [middle, 0.83],
        [left, 1], [right, 1],
      ];
    default:
      return [];
  }
}

const cache = new Map<string, HTMLCanvasElement>();

/**
 * Devolve o canvas da face da carta, 71x95.
 *
 * Canvas e nao THREE.Texture de proposito: a pagina de preview nao precisa
 * carregar three.js, e a cena 3D embrulha isto em CanvasTexture com
 * NearestFilter — que e o que preserva os pixels na mesa.
 */
export function cardFaceTexture(card: Card): HTMLCanvasElement {
  const key = cardId(card);
  const cached = cache.get(key);
  if (cached) return cached;

  const { canvas, context } = createPixelCanvas(CARD_WIDTH, CARD_HEIGHT);
  const color = RED_SUITS.has(card.suit) ? PALETTE.red : PALETTE.ink;

  drawCardBase(context);
  drawCorners(context, card, color);
  drawCenter(context, card, color);

  cache.set(key, canvas);
  return canvas;
}

let backCache: HTMLCanvasElement | null = null;

export function cardBackTexture(): HTMLCanvasElement {
  if (backCache) return backCache;

  const { canvas, context } = createPixelCanvas(CARD_WIDTH, CARD_HEIGHT);

  drawRoundedRect(context, 0, 0, CARD_WIDTH, CARD_HEIGHT, PALETTE.ink);
  drawRoundedRect(
    context, 1, 1, CARD_WIDTH - 2, CARD_HEIGHT - 2, PALETTE.backBorder,
  );
  drawRoundedRect(
    context, 4, 4, CARD_WIDTH - 8, CARD_HEIGHT - 8, PALETTE.backField,
  );

  // Losangos alternados: legivel de longe e nao deixa adivinhar a face.
  context.fillStyle = PALETTE.backPattern;
  for (let y = 8; y < CARD_HEIGHT - 8; y += 8) {
    for (let x = 8; x < CARD_WIDTH - 8; x += 8) {
      const offset = ((y / 8) % 2) * 4;
      context.fillRect(x + offset - 1, y + 3, 3, 1);
      context.fillRect(x + offset, y + 2, 1, 3);
    }
  }

  backCache = canvas;
  return canvas;
}

// --- partes -----------------------------------------------------------------

function drawCardBase(context: CanvasRenderingContext2D): void {
  drawRoundedRect(context, 0, 0, CARD_WIDTH, CARD_HEIGHT, PALETTE.ink);
  drawRoundedRect(context, 1, 1, CARD_WIDTH - 2, CARD_HEIGHT - 2, PALETTE.cardFace);
}

function drawCorners(
  context: CanvasRenderingContext2D,
  card: Card,
  color: string,
): void {
  const rank = RANK_GLYPH[card.rank];
  const suit = SUIT_SMALL[card.suit];

  drawBitmap(context, rank, MARGIN, MARGIN, color);
  drawBitmap(context, suit, MARGIN, MARGIN + 7, color);

  const rankFlipped = rotate180(rank);
  const suitFlipped = rotate180(suit);
  const rankWidth = Math.max(...rank.map((row) => row.length));

  drawBitmap(
    context, rankFlipped,
    CARD_WIDTH - MARGIN - rankWidth, CARD_HEIGHT - MARGIN - 5, color,
  );
  drawBitmap(
    context, suitFlipped,
    CARD_WIDTH - MARGIN - 5, CARD_HEIGHT - MARGIN - 12, color,
  );
}

function drawCenter(
  context: CanvasRenderingContext2D,
  card: Card,
  color: string,
): void {
  const figure = FACE_FIGURE[card.rank];

  if (figure) return drawFace(context, figure, card, color);
  if (card.rank === "A") return drawAce(context, card, color);

  drawPips(context, card, color);
}

function drawAce(
  context: CanvasRenderingContext2D,
  card: Card,
  color: string,
): void {
  drawBitmapCentered(
    context, SUIT_LARGE[card.suit],
    CARD_WIDTH / 2, CARD_HEIGHT / 2, color, 2,
  );
}

function drawFace(
  context: CanvasRenderingContext2D,
  figure: Bitmap,
  card: Card,
  color: string,
): void {
  // Moldura dourada: e o que separa figura de numero num relance.
  strokeRect(context, 13, 13, CARD_WIDTH - 26, CARD_HEIGHT - 26, PALETTE.gold);

  drawBitmapCentered(context, figure, CARD_WIDTH / 2, CARD_HEIGHT / 2 - 2, color, 2);
  drawBitmapCentered(
    context, SUIT_SMALL[card.suit], CARD_WIDTH / 2, CARD_HEIGHT - 22, color,
  );
}

function drawPips(
  context: CanvasRenderingContext2D,
  card: Card,
  color: string,
): void {
  const pip = SUIT_SMALL[card.suit];
  const flipped = rotate180(pip);

  for (const [fx, fy] of pipLayout(card.rank)) {
    const x = PIP_AREA.x + fx * PIP_AREA.width;
    const y = PIP_AREA.y + fy * PIP_AREA.height;

    drawBitmapCentered(context, fy > 0.5 ? flipped : pip, x, y, color, 1);
  }
}

// --- primitivas -------------------------------------------------------------

/** Cantos em degrau: pixel art nao tem curva, tem escada. */
function drawRoundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
): void {
  context.fillStyle = color;
  context.fillRect(x + CORNER_CUT, y, width - CORNER_CUT * 2, height);
  context.fillRect(x, y + CORNER_CUT, width, height - CORNER_CUT * 2);
  context.fillRect(x + 1, y + 1, width - 2, height - 2);
}

function strokeRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
): void {
  context.fillStyle = color;
  context.fillRect(x, y, width, 1);
  context.fillRect(x, y + height - 1, width, 1);
  context.fillRect(x, y, 1, height);
  context.fillRect(x + width - 1, y, 1, height);
}

export function clearTextureCache(): void {
  cache.clear();
  backCache = null;
}
