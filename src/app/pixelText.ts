import { createPixelCanvas } from "../render/pixel";

/**
 * Texto em pixel art, a partir de qualquer string.
 *
 * Canvas 2D sempre suaviza texto, entao apenas escalar daria borrao. A saida
 * e limiarizar: desenha em resolucao baixa, le os pixels e converte todo
 * alpha acima de um limite em cor solida — o antialiasing some e sobra
 * bitmap limpo.
 *
 * Resolve acentos e texto dinamico de graca, que era o que inviabilizava
 * desenhar um alfabeto a mao para um jogo em portugues.
 */

/** Abaixo disto o pixel some; acima, vira cor cheia. */
const ALPHA_THRESHOLD = 128;

const cache = new Map<string, HTMLCanvasElement>();

export interface PixelTextOptions {
  /** Altura da fonte em pixels de origem, antes da escala. */
  size?: number;
  color?: string;
  bold?: boolean;
}

export function cacheKey(text: string, options: PixelTextOptions): string {
  const { size = 9, color = "#ffffff", bold = false } = options;
  return `${text}|${size}|${color}|${bold ? "b" : "n"}`;
}

export function pixelText(
  text: string,
  options: PixelTextOptions = {},
): HTMLCanvasElement {
  const key = cacheKey(text, options);
  const cached = cache.get(key);
  if (cached) return cached;

  const canvas = render(text, options);
  cache.set(key, canvas);
  return canvas;
}

/** Um unico canvas de medicao para todos os textos: criar canvas custa. */
let gauge: CanvasRenderingContext2D | null = null;

function measurer(): CanvasRenderingContext2D {
  gauge ??= createPixelCanvas(1, 1).context;
  return gauge;
}

function render(text: string, options: PixelTextOptions): HTMLCanvasElement {
  const size = options.size ?? 9;
  const color = options.color ?? "#ffffff";
  const font = `${options.bold ? "bold " : ""}${size}px ui-monospace, monospace`;

  const gaugeContext = measurer();
  gaugeContext.font = font;
  const width = Math.max(1, Math.ceil(gaugeContext.measureText(text).width));
  const height = Math.ceil(size * 1.35);

  const { canvas, context } = createPixelCanvas(width, height);
  context.font = font;
  context.textBaseline = "middle";
  context.fillStyle = "#ffffff";
  context.fillText(text, 0, Math.floor(height / 2));

  threshold(context, width, height, color);

  return canvas;
}

/** Corta o antialiasing: cada pixel fica cheio ou vazio, nunca no meio. */
function threshold(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  color: string,
): void {
  const image = context.getImageData(0, 0, width, height);
  const { r, g, b } = parseColor(color);
  const data = image.data;

  for (let i = 0; i < data.length; i += 4) {
    const on = (data[i + 3] ?? 0) >= ALPHA_THRESHOLD;

    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
    data[i + 3] = on ? 255 : 0;
  }

  context.putImageData(image, 0, 0);
}

export function parseColor(color: string): { r: number; g: number; b: number } {
  const hex = color.replace("#", "");
  const full =
    hex.length === 3
      ? hex.split("").map((c) => c + c).join("")
      : hex.padEnd(6, "0").slice(0, 6);

  return {
    r: Number.parseInt(full.slice(0, 2), 16) || 0,
    g: Number.parseInt(full.slice(2, 4), 16) || 0,
    b: Number.parseInt(full.slice(4, 6), 16) || 0,
  };
}

/** Envolve o canvas num elemento pronto para o layout, ja escalado. */
export function pixelTextElement(
  text: string,
  options: PixelTextOptions & { scale?: number } = {},
): HTMLElement {
  const scale = options.scale ?? 2;
  const source = pixelText(text, options);

  const image = document.createElement("canvas");
  image.width = source.width;
  image.height = source.height;
  const context = image.getContext("2d");
  if (context) {
    context.imageSmoothingEnabled = false;
    context.drawImage(source, 0, 0);
  }

  image.className = "pixel-text";
  image.style.width = `${source.width * scale}px`;
  image.style.height = `${source.height * scale}px`;
  image.setAttribute("role", "img");
  image.setAttribute("aria-label", text);

  return image;
}

export function clearPixelTextCache(): void {
  cache.clear();
}

export function pixelTextCacheSize(): number {
  return cache.size;
}
