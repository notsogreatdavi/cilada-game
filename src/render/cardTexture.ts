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
const MARGIN = 5;
const INDEX_SCALE = 2;
// Pips em escala 1: a escala 2 os pips do 9 e do 10 se sobrepoem, e nao ha
// area util suficiente numa carta de 71x95 para dez pips grandes. A hierarquia
// visual fica por conta do indice, que e grande.
const PIP_SCALE = 1;
const PIP_AREA = { x: 16, y: 28, width: 40, height: 54 };

/**
 * Posicoes dos pips em fracoes da area central, no arranjo classico de
 * baralho. Funcao pura para poder ser testada sem canvas.
 *
 * Um pip com y > 0.5 e desenhado de cabeca para baixo, como numa carta real.
 */
export function pipLayout(rank: Rank): Array<[number, number]> {
  const left = 0.5 - 0.32;
  const right = 0.5 + 0.32;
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

/**
 * Uma lamina de 5x10, o elemento que se repete no verso.
 *
 * Uma cruz com a haste mais longa e a ponta afiada ja e um punhal: o padrao
 * mantem a densidade de um verso de baralho classico e, de perto, cada marca
 * tem punho, guarda e ponta.
 */
const BLADE: Bitmap = [
  "..X..",
  "..X..",
  ".XXX.",
  ".XXX.",
  "XXXXX",
  "..X..",
  ".XXX.",
];

const BLADE_STEP_X = 13;
const BLADE_STEP_Y = 13;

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

  // Fileiras alternadas, como o padrao anterior de cruzes — o que mudou e a
  // forma do elemento, nao a trama.
  //
  // A guarda fica a dois tercos da altura, nao no topo: guarda alta le como
  // cruz crista, guarda baixa com pomo le como punhal.
  for (let row = 0, y = 8; y < CARD_HEIGHT - 12; y += BLADE_STEP_Y, row++) {
    const offset = row % 2 === 0 ? 0 : Math.floor(BLADE_STEP_X / 2);

    for (let x = 8 + offset; x < CARD_WIDTH - 11; x += BLADE_STEP_X) {
      drawBitmap(context, BLADE, x, y, PALETTE.backPattern);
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

/**
 * Indice no canto superior esquerdo, e so ali.
 *
 * A carta de baralho repete o indice rotacionado no canto oposto, mas numa
 * fonte de 3x5 pixels a rotacao nao e reconhecivel: o 3 vira E, o 4 vira h,
 * o J vira um gancho. Um indice grande e legivel num canto so vale mais que
 * dois ilegiveis — ainda mais numa mesa 3D, onde a carta aparece pequena.
 */
function drawCorners(
  context: CanvasRenderingContext2D,
  card: Card,
  color: string,
): void {
  const rank = RANK_GLYPH[card.rank];
  const suit = SUIT_SMALL[card.suit];

  drawBitmap(context, rank, MARGIN, MARGIN, color, INDEX_SCALE);
  drawBitmap(
    context, suit, MARGIN, MARGIN + 5 * INDEX_SCALE + 2, color, INDEX_SCALE,
  );
}

function drawCenter(
  context: CanvasRenderingContext2D,
  card: Card,
  color: string,
): void {
  const figure = FACE_FIGURE[card.rank];

  if (figure) return drawFace(context, figure, color);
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
    CARD_WIDTH / 2, CARD_HEIGHT / 2 + 6, color, 3,
  );
}

function drawFace(
  context: CanvasRenderingContext2D,
  figure: Bitmap,
  color: string,
): void {
  // Moldura dourada: e o que separa figura de numero num relance.
  const frame = { x: 14, y: 26, width: CARD_WIDTH - 28, height: CARD_HEIGHT - 40 };
  strokeRect(context, frame.x, frame.y, frame.width, frame.height, PALETTE.gold);

  drawBitmapCentered(
    context, figure,
    frame.x + frame.width / 2, frame.y + frame.height / 2, color, 2,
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

    drawBitmapCentered(context, fy > 0.5 ? flipped : pip, x, y, color, PIP_SCALE);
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
