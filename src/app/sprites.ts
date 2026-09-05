import { PALETTE } from "../render/palette";
import { createPixelCanvas, drawBitmap, type Bitmap } from "../render/pixel";

/**
 * Sprites da interface, desenhados com o mesmo `drawBitmap` das cartas.
 *
 * As fichas sao a vida do jogador; `●○` em texto nao da esse peso.
 */

/**
 * `X` corpo · `#` brilho · `.` vazio · `o` sombra
 * Sete por sete: pequeno o bastante para caber lado a lado, grande o
 * bastante para o brilho aparecer.
 */
const CHIP_ALIVE: Bitmap = [
  "..XXX..",
  ".X###X.",
  "X##XXXo",
  "X#XXXXo",
  "X#XXXXo",
  ".XoooX.",
  "..ooo..",
];

/** Rachada e sem brilho: le-se como perdida mesmo em preto e branco. */
const CHIP_LOST: Bitmap = [
  "..XXX..",
  ".X...X.",
  "X..X..X",
  "X.X.X.X",
  "X..X..X",
  ".X...X.",
  "..XXX..",
];

const CHIP_SIZE = 7;

function drawLayer(
  context: CanvasRenderingContext2D,
  bitmap: Bitmap,
  chars: string,
  color: string,
): void {
  const filtered = bitmap.map((row) =>
    [...row].map((cell) => (chars.includes(cell) ? "X" : ".")).join(""),
  );

  drawBitmap(context, filtered, 0, 0, color);
}

function chipCanvas(bitmap: Bitmap, body: string, glow: string, shade: string) {
  const { canvas, context } = createPixelCanvas(CHIP_SIZE, CHIP_SIZE);

  drawLayer(context, bitmap, "X", body);
  drawLayer(context, bitmap, "o", shade);
  drawLayer(context, bitmap, "#", glow);

  return canvas;
}

let aliveCache: HTMLCanvasElement | null = null;
let lostCache: HTMLCanvasElement | null = null;

export function chipSprite(alive: boolean): HTMLCanvasElement {
  if (alive) {
    aliveCache ??= chipCanvas(CHIP_ALIVE, PALETTE.gold, "#fff3c4", "#8a6a1f");
    return aliveCache;
  }

  lostCache ??= chipCanvas(CHIP_LOST, "#4a4a55", "#4a4a55", "#3a3a45");
  return lostCache;
}

/** Elemento pronto para o layout, ja escalado. */
export function chipElement(alive: boolean, scale = 3): HTMLElement {
  const source = chipSprite(alive);

  const image = document.createElement("canvas");
  image.width = CHIP_SIZE;
  image.height = CHIP_SIZE;
  image.getContext("2d")?.drawImage(source, 0, 0);

  image.className = "chip-sprite";
  image.style.width = `${CHIP_SIZE * scale}px`;
  image.style.height = `${CHIP_SIZE * scale}px`;

  return image;
}

/**
 * Pilhas de monte e descarte.
 *
 * Os dois sao a mesma pilha de tres cartas; o que muda e a FACE da carta de
 * cima — fechada no monte, virada no descarte. E exatamente o que distingue
 * as duas na mesa, entao o icone nao precisa de legenda.
 */
const PILE_SIZE = 16;

export type PileKind = "deck" | "discard";

const pileCache = new Map<PileKind, HTMLCanvasElement>();

export function pileSprite(kind: PileKind): HTMLCanvasElement {
  const cached = pileCache.get(kind);
  if (cached) return cached;

  const { canvas, context } = createPixelCanvas(PILE_SIZE, PILE_SIZE);

  // As duas cartas de tras, deslocadas.
  context.fillStyle = "#5a5a68";
  context.fillRect(0, 2, 10, 12);
  context.fillStyle = "#7a7a88";
  context.fillRect(2, 1, 10, 12);

  // A carta de cima.
  context.fillStyle = PALETTE.ink;
  context.fillRect(4, 0, 10, 14);

  if (kind === "deck") {
    context.fillStyle = PALETTE.backField;
    context.fillRect(5, 1, 8, 12);

    // Duas laminas minusculas: o mesmo motivo do verso.
    context.fillStyle = PALETTE.backPattern;
    for (const [x, y] of [[7, 3], [10, 7]] as const) {
      context.fillRect(x, y, 1, 1);
      context.fillRect(x - 1, y + 1, 3, 1);
      context.fillRect(x, y + 2, 1, 2);
    }
  } else {
    context.fillStyle = PALETTE.cardFace;
    context.fillRect(5, 1, 8, 12);

    // Um naipe na face: a carta esta virada para cima.
    context.fillStyle = PALETTE.ink;
    context.fillRect(8, 3, 1, 1);
    context.fillRect(7, 4, 3, 1);
    context.fillRect(6, 5, 5, 2);
    context.fillRect(7, 7, 3, 1);
    context.fillRect(8, 8, 1, 1);
    context.fillRect(7, 9, 3, 1);
  }

  pileCache.set(kind, canvas);
  return canvas;
}

export function pileElement(kind: PileKind, scale = 2): HTMLElement {
  const source = pileSprite(kind);

  const image = document.createElement("canvas");
  image.width = PILE_SIZE;
  image.height = PILE_SIZE;
  const context = image.getContext("2d");
  if (context) {
    context.imageSmoothingEnabled = false;
    context.drawImage(source, 0, 0);
  }

  image.className = "pile-sprite";
  image.style.width = `${PILE_SIZE * scale}px`;
  image.style.height = `${PILE_SIZE * scale}px`;
  image.setAttribute("role", "img");
  image.setAttribute("aria-label", kind === "deck" ? "monte" : "descarte");

  return image;
}

/**
 * Ruido sutil de feltro, gerado uma vez e usado como background repetido.
 *
 * Deterministico de proposito: um padrao que muda a cada carga chamaria
 * atencao para si em vez de dar textura.
 */
let feltCache: string | null = null;

export function feltTextureUrl(): string {
  if (feltCache) return feltCache;

  const size = 24;
  const { canvas, context } = createPixelCanvas(size, size);

  context.fillStyle = PALETTE.feltShadow;
  context.fillRect(0, 0, size, size);

  let seed = 1;
  const next = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const value = next();
      if (value > 0.82) {
        context.fillStyle = "rgba(255,255,255,0.035)";
        context.fillRect(x, y, 1, 1);
      } else if (value < 0.12) {
        context.fillStyle = "rgba(0,0,0,0.06)";
        context.fillRect(x, y, 1, 1);
      }
    }
  }

  feltCache = canvas.toDataURL();
  return feltCache;
}
