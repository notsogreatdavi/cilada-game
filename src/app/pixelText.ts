import { createPixelCanvas } from "../render/pixel";

/**
 * Texto em pixel art, a partir de qualquer string.
 *
 * Canvas 2D sempre suaviza texto, entao apenas escalar daria borrao. A saida
 * e limiarizar: desenha em resolucao baixa, le os pixels e converte todo
 * alpha acima de um limite em cor solida: o antialiasing some e sobra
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
  // +1: uma letra deslocada por ate 0.75px (ver choosePhase) passa da medida.
  const width = Math.max(1, Math.ceil(gaugeContext.measureText(text).width) + 1);
  const height = Math.ceil(size * 1.35);

  const { canvas, context } = createPixelCanvas(width, height);
  context.font = font;
  context.textBaseline = "middle";
  context.fillStyle = "#ffffff";

  // Letra a letra, cada uma na origem inteira da sua posicao. Desenhar a
  // string de uma vez deixa a fonte espalhar as letras em posicoes
  // fracionarias (avanco de 5.4px em 9px), e a mesma letra sai nitida numa
  // posicao e quebrada em outra.
  const middle = Math.floor(height / 2);
  let drawn = "";
  for (const char of text) {
    const origin = Math.round(gaugeContext.measureText(drawn).width);
    const shift = char.trim() === "" ? 0 : phaseFor(font, size, char);

    context.fillText(char, origin + shift, middle);
    drawn += char;
  }

  threshold(context, width, height, color);

  return canvas;
}

/** Deslocamentos de subpixel que uma letra pode receber, em pixels de origem. */
export const PHASES = [0, 0.25, 0.5, 0.75] as const;

/** Alpha entre estes limites e "no muro": o limiar decide no cara ou coroa. */
const AMBIGUOUS_MIN = 40;
const AMBIGUOUS_MAX = 215;

export interface GlyphScore {
  /** Pixels que sobrevivem ao limiar. */
  ink: number;
  /** Pixels no muro: uma haste que caiu entre dois pixels. */
  ambiguous: number;
}

/**
 * Escolhe o deslocamento mais nitido de uma letra, entre os de PHASES (a
 * lista de medidas vem na mesma ordem).
 *
 * A fonte e vetorial e o limiar de alpha decide, pixel a pixel, o que fica.
 * Quando uma haste cai entre dois pixels ela some ou engorda conforme a
 * posicao, e foi assim que o fim de "comum" saiu truncado no slogan.
 *
 * Fica em x inteiro (fase 0) salvo se outra fase reduzir a ambiguidade em
 * pelo menos um quarto, em 3 pixels ou mais, sem perder tinta. Sem essa
 * exigencia a escolha oscila por ruido e engrossa letras que ja estavam
 * boas. Em empate vence a fase mais proxima do pixel inteiro.
 */
export function choosePhase(scores: readonly GlyphScore[]): number {
  const base = scores[0];
  if (!base) return 0;

  let best = 0;
  let bestAmbiguous = base.ambiguous;

  scores.forEach((score, index) => {
    if (index === 0) return;

    const keepsInk = score.ink >= base.ink * 0.95;
    const clearlyBetter =
      score.ambiguous <= base.ambiguous * 0.75 &&
      base.ambiguous - score.ambiguous >= 3;

    if (keepsInk && clearlyBetter && score.ambiguous < bestAmbiguous) {
      best = index;
      bestAmbiguous = score.ambiguous;
    }
  });

  return PHASES[best] ?? 0;
}

/**
 * A escolha depende da fonte que a maquina resolveu, nao do codigo: por isso
 * se mede o desenho de verdade em vez de fixar uma tabela. Uma vez por letra,
 * tamanho e peso.
 */
const phaseCache = new Map<string, number>();

function phaseFor(font: string, size: number, char: string): number {
  const key = `${font}|${char}`;
  const cached = phaseCache.get(key);
  if (cached !== undefined) return cached;

  const phase = choosePhase(
    PHASES.map((offset) => scoreGlyph(font, size, char, offset)),
  );
  phaseCache.set(key, phase);
  return phase;
}

function scoreGlyph(
  font: string,
  size: number,
  char: string,
  offset: number,
): GlyphScore {
  const gaugeContext = measurer();
  gaugeContext.font = font;
  const width = Math.ceil(gaugeContext.measureText(char).width) + 4;
  const height = Math.ceil(size * 1.35);

  const { context } = createPixelCanvas(width, height);
  context.font = font;
  context.textBaseline = "middle";
  context.fillStyle = "#ffffff";
  context.fillText(char, 2 + offset, Math.floor(height / 2));

  const data = context.getImageData(0, 0, width, height).data;
  let ink = 0;
  let ambiguous = 0;

  for (let i = 3; i < data.length; i += 4) {
    const alpha = data[i] ?? 0;
    if (alpha >= ALPHA_THRESHOLD) ink++;
    if (alpha >= AMBIGUOUS_MIN && alpha < AMBIGUOUS_MAX) ambiguous++;
  }

  return { ink, ambiguous };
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

export interface Word {
  word: string;
  /** Havia espaco depois: separa esta palavra da seguinte. */
  spaceAfter: boolean;
}

/**
 * Divide em palavras, lembrando onde havia espaco. A pontuacao fica colada na
 * palavra e o espaco inicial nao vira palavra: quem junta pedacos (o aviso da
 * vez) trata a fronteira entre eles.
 */
export function splitWords(text: string): Word[] {
  return (text.match(/\S+\s*/g) ?? []).map((chunk) => {
    const word = chunk.trimEnd();
    return { word, spaceAfter: chunk.length > word.length };
  });
}

/**
 * Uma palavra por canvas. Um canvas por frase nao quebra linha: o slogan e o
 * aviso da vez passavam da tela do celular. Com as palavras soltas, o
 * flex-wrap do conteiner quebra entre elas.
 *
 * A palavra que tinha espaco depois recebe `.word-gap`, que repoe o espaco
 * que o canvas inteiro levava dentro de si.
 */
export function wordElements(
  text: string,
  options: PixelTextOptions & { scale?: number } = {},
): HTMLElement[] {
  return splitWords(text).map(({ word, spaceAfter }) => {
    const node = pixelTextElement(word, options);
    // O conteiner leva o texto inteiro no aria-label: a palavra solta e ruido.
    node.removeAttribute("role");
    node.removeAttribute("aria-label");
    node.setAttribute("aria-hidden", "true");
    if (spaceAfter) node.classList.add("word-gap");
    return node;
  });
}

/** Texto corrido que quebra linha por palavra, centralizado. */
export function pixelParagraphElement(
  text: string,
  options: PixelTextOptions & { scale?: number } = {},
): HTMLElement {
  const paragraph = document.createElement("div");
  paragraph.className = "pixel-paragraph";
  paragraph.setAttribute("role", "img");
  paragraph.setAttribute("aria-label", text);
  paragraph.append(...wordElements(text, options));
  return paragraph;
}

export function clearPixelTextCache(): void {
  cache.clear();
  phaseCache.clear();
}

export function pixelTextCacheSize(): number {
  return cache.size;
}
