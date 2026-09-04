/**
 * Desenho pixel a pixel.
 *
 * Os glifos sao matrizes de string no codigo, e nao uma fonte: uma fonte web
 * desenhada num canvas de 71px sai com antialiasing, que e exatamente o que
 * mata a pixel art.
 */

/** Cada linha usa "." para vazio e qualquer outro caractere para pintado. */
export type Bitmap = readonly string[];

export interface BitmapSize {
  width: number;
  height: number;
}

export const EMPTY = ".";

export function bitmapSize(bitmap: Bitmap): BitmapSize {
  return {
    width: Math.max(0, ...bitmap.map((row) => row.length)),
    height: bitmap.length,
  };
}

/** Coordenadas dos pixels pintados, relativas ao canto superior esquerdo. */
export function parseBitmap(bitmap: Bitmap): Array<[number, number]> {
  const points: Array<[number, number]> = [];

  bitmap.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== EMPTY) points.push([x, y]);
    }
  });

  return points;
}

export function drawBitmap(
  context: CanvasRenderingContext2D,
  bitmap: Bitmap,
  originX: number,
  originY: number,
  color: string,
  scale = 1,
): void {
  context.fillStyle = color;

  for (const [x, y] of parseBitmap(bitmap)) {
    context.fillRect(originX + x * scale, originY + y * scale, scale, scale);
  }
}

/** Desenha centralizado numa caixa. Arredonda para baixo: pixel nao tem meio. */
export function drawBitmapCentered(
  context: CanvasRenderingContext2D,
  bitmap: Bitmap,
  centerX: number,
  centerY: number,
  color: string,
  scale = 1,
): void {
  const { width, height } = bitmapSize(bitmap);

  drawBitmap(
    context,
    bitmap,
    Math.floor(centerX - (width * scale) / 2),
    Math.floor(centerY - (height * scale) / 2),
    color,
    scale,
  );
}

export function flipVertical(bitmap: Bitmap): string[] {
  return [...bitmap].reverse();
}

export function rotate180(bitmap: Bitmap): string[] {
  return [...bitmap].reverse().map((row) => [...row].reverse().join(""));
}

/**
 * Cria um canvas com o alisamento desligado — pixel art precisa disso.
 *
 * `willReadFrequently` importa muito: sem ele o Chrome mantem o canvas na
 * GPU, e cada `getImageData` custa um readback. Medido em ~17ms por texto
 * contra ~0.3ms com a flag — a diferenca entre travar a cada jogada e nao.
 */
export function createPixelCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
} {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("createPixelCanvas: contexto 2d indisponivel");
  context.imageSmoothingEnabled = false;

  return { canvas, context };
}
