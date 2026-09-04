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
