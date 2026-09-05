import type { Card } from "../game/cards";
import { CARD_HEIGHT, CARD_WIDTH, cardFaceTexture } from "../render/cardTexture";
import {
  LOGO_LETTERS,
  LOGO_LETTER_HEIGHT,
  LOGO_LETTER_WIDTH,
} from "../render/logoGlyphs";
import { PALETTE } from "../render/palette";
import { createPixelCanvas, drawBitmap } from "../render/pixel";
import { element } from "./dom";

/**
 * O letreiro do jogo e as cartas que o cercam.
 *
 * As cartas sao as mesmas do baralho — o logo e feito do proprio jogo, nao
 * de uma arte a parte que precisaria ser mantida em sincronia.
 */

const LETTER_GAP = 2;
const SPACE_WIDTH = 4;
const SHADOW_OFFSET = 2;

/** Cartas ao redor do painel: uma de cada naipe, para mostrar o baralho. */
const DECORATION: ReadonlyArray<{ card: Card; className: string }> = [
  { card: { suit: "spades", rank: "K" }, className: "logo-card top-left" },
  { card: { suit: "hearts", rank: "A" }, className: "logo-card top-right" },
  { card: { suit: "clubs", rank: "7" }, className: "logo-card bottom-left" },
  { card: { suit: "diamonds", rank: "10" }, className: "logo-card bottom-right" },
];

function wordCanvas(word: string, color: string, shadow: string): HTMLCanvasElement {
  const letters = [...word.toUpperCase()];
  const width =
    letters.reduce(
      (total, letter) =>
        total + (letter === " " ? SPACE_WIDTH : LOGO_LETTER_WIDTH) + LETTER_GAP,
      0,
    ) - LETTER_GAP + SHADOW_OFFSET;

  const { canvas, context } = createPixelCanvas(
    width, LOGO_LETTER_HEIGHT + SHADOW_OFFSET,
  );

  // Sombra solida primeiro, letra por cima: desfoque nao existe em pixel art.
  for (const pass of [
    { dx: SHADOW_OFFSET, dy: SHADOW_OFFSET, color: shadow },
    { dx: 0, dy: 0, color },
  ]) {
    let x = pass.dx;

    for (const letter of letters) {
      if (letter === " ") {
        x += SPACE_WIDTH + LETTER_GAP;
        continue;
      }

      const glyph = LOGO_LETTERS[letter];
      if (glyph) drawBitmap(context, glyph, x, pass.dy, pass.color);
      x += LOGO_LETTER_WIDTH + LETTER_GAP;
    }
  }

  return canvas;
}

function wordElement(word: string, scale: number, color: string, shadow: string) {
  const source = wordCanvas(word, color, shadow);

  const image = document.createElement("canvas");
  image.width = source.width;
  image.height = source.height;
  const context = image.getContext("2d");
  if (context) {
    context.imageSmoothingEnabled = false;
    context.drawImage(source, 0, 0);
  }

  image.className = "logo-word";
  image.style.width = `${source.width * scale}px`;
  image.style.height = `${source.height * scale}px`;
  image.setAttribute("role", "img");
  image.setAttribute("aria-label", word);

  return image;
}

export function titleSign(scale = 6): HTMLElement {
  const sign = element("div", "logo");
  sign.append(
    wordElement("CILADA", scale, PALETTE.gold, "#7a5c14"),
    wordElement("GAME", Math.max(2, Math.round(scale / 2)), PALETTE.cardFace, "#5a5348"),
  );

  return sign;
}

/** Cartas soltas ao redor do painel, posicionadas pelo CSS. */
export function decorationCards(): HTMLElement[] {
  return DECORATION.map(({ card, className }) => {
    const source = cardFaceTexture(card);

    const image = document.createElement("canvas");
    image.width = CARD_WIDTH;
    image.height = CARD_HEIGHT;
    const context = image.getContext("2d");
    if (context) {
      context.imageSmoothingEnabled = false;
      context.drawImage(source, 0, 0);
    }

    image.className = className;
    return image;
  });
}
