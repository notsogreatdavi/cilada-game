import { PALETTE } from "../render/palette";
import { createPixelCanvas } from "../render/pixel";

/**
 * A marca do jogo: a espada descendo entre duas cartas em leque.
 *
 * E a mesma composicao do verso, isolada e ampliada. No verso a lamina se
 * repete pequena e vira textura; aqui ela aparece uma vez, com as cartas
 * que atravessa, e vira simbolo.
 *
 * As cartas sao desenhadas em escada de pixels em vez de rotacionadas: o
 * canvas nao rotaciona sem interpolar, e interpolar destroi a pixel art.
 */

const WIDTH = 46;
const HEIGHT = 49;

/** Uma carta inclinada, desenhada linha a linha. `lean` -1 tomba a esquerda. */
function drawLeaningCard(
  context: CanvasRenderingContext2D,
  x: number,
  top: number,
  width: number,
  height: number,
  lean: -1 | 1,
): void {
  const STEP = 3;

  for (let row = 0; row < height; row++) {
    const shift = lean * Math.floor(row / STEP);
    const left = x + shift;

    context.fillStyle = PALETTE.ink;
    context.fillRect(left, top + row, width, 1);

    if (row > 0 && row < height - 1) {
      context.fillStyle = PALETTE.backField;
      context.fillRect(left + 1, top + row, width - 2, 1);
    }
  }

  // Fio dourado em cima e embaixo: e o que separa as duas cartas no leque.
  context.fillStyle = PALETTE.gold;
  context.fillRect(x, top, width, 1);
  context.fillRect(x + lean * Math.floor((height - 1) / STEP), top + height - 1, width, 1);
}

let cache: HTMLCanvasElement | null = null;

export function markTexture(): HTMLCanvasElement {
  if (cache) return cache;

  const { canvas, context } = createPixelCanvas(WIDTH, HEIGHT);

  // Separadas o bastante para se lerem como DUAS cartas: coladas viram um
  // trapezio solido atras da lamina.
  drawLeaningCard(context, 7, 14, 15, 25, -1);
  drawLeaningCard(context, 24, 14, 15, 25, 1);

  // A lamina, por cima das duas.
  context.fillStyle = PALETTE.cardFace;
  context.fillRect(22, 2, 2, 2);
  context.fillRect(21, 4, 4, 30);

  context.fillStyle = PALETTE.cardEdge;
  context.fillRect(21, 4, 1, 30);

  context.fillStyle = PALETTE.gold;
  context.fillRect(15, 34, 16, 3);
  context.fillRect(21, 37, 4, 7);
  context.fillRect(19, 44, 8, 3);

  // A gota na base da guarda.
  context.fillStyle = PALETTE.red;
  context.fillRect(22, 5, 2, 5);

  cache = canvas;
  return canvas;
}

export const MARK_WIDTH = WIDTH;
export const MARK_HEIGHT = HEIGHT;

/**
 * Elemento pronto para o layout.
 *
 * Abaixo de ~24px as cartas viram uma mancha so: nesse tamanho o certo e
 * usar a lamina sozinha, sem elas.
 */
export function markElement(scale = 2): HTMLElement {
  const source = markTexture();

  const image = document.createElement("canvas");
  image.width = WIDTH;
  image.height = HEIGHT;
  const context = image.getContext("2d");
  if (context) {
    context.imageSmoothingEnabled = false;
    context.drawImage(source, 0, 0);
  }

  image.className = "mark";
  image.style.width = `${WIDTH * scale}px`;
  image.style.height = `${HEIGHT * scale}px`;
  image.setAttribute("role", "img");
  image.setAttribute("aria-label", "Cilada Game");

  return image;
}
