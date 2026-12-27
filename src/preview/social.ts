import { type Card } from "../game/cards";
import { CARD_HEIGHT, CARD_WIDTH, cardFaceTexture } from "../render/cardTexture";
import { PALETTE } from "../render/palette";
import { createPixelCanvas, drawBitmap, type Bitmap } from "../render/pixel";
import { TYPE } from "../app/hud";
import { titleSign } from "../app/logo";
import { markElement } from "../app/mark";
import { pixelTextElement } from "../app/pixelText";

/**
 * Gerador das imagens de compartilhamento: cartao social, icone de toque e
 * favicon.
 *
 * Tudo sai da propria arte do jogo, como a galeria de /cards.html: nenhuma
 * versao paralela da marca para manter em sincronia. A captura e um
 * chromium headless com o tamanho da janela igual ao da imagem:
 *
 *   chromium --headless=new --force-device-scale-factor=1 \
 *     --window-size=1200,630 --screenshot=public/og.png \
 *     "http://localhost:5173/social.html?card=og"
 *
 * Nao entra no build de producao: so o PNG gerado e commitado em public/.
 */

const CARD_IMAGE_SCALE = 2;

const DECORATION: ReadonlyArray<{ card: Card; corner: string }> = [
  { card: { suit: "spades", rank: "K" }, corner: "top-left" },
  { card: { suit: "hearts", rank: "A" }, corner: "top-right" },
  { card: { suit: "clubs", rank: "7" }, corner: "bottom-left" },
  { card: { suit: "diamonds", rank: "10" }, corner: "bottom-right" },
];

/** A lamina sozinha, 16x16: abaixo de ~24px a marca perde as cartas. */
const BLADE: Bitmap = [
  "................",
  ".......W........",
  ".......W........",
  ".......WW.......",
  ".......WW.......",
  ".......WW.......",
  ".......WW.......",
  ".......WW.......",
  ".......WW.......",
  ".......RR.......",
  ".......RR.......",
  ".....GGGGGG.....",
  ".......DD.......",
  "......GGGG......",
  "................",
  "................",
];

const BLADE_COLORS: ReadonlyArray<[string, string]> = [
  ["W", PALETTE.cardFace],
  ["R", PALETTE.red],
  ["G", PALETTE.gold],
  ["D", "#8a6a1f"],
];

const kind = new URLSearchParams(location.search).get("card") ?? "og";

if (kind === "favicon") faviconIcon();
else if (kind === "touch") touchIcon();
else socialCard();

/** O mesmo feltro da mesa 3D: verde solido, como o mesh da cena. */
function feltBackground(node: HTMLElement): void {
  node.style.backgroundColor = PALETTE.feltGreen;
}

function canvasElement(
  source: HTMLCanvasElement,
  width: number,
  height: number,
): HTMLCanvasElement {
  const image = document.createElement("canvas");
  image.width = source.width;
  image.height = source.height;

  const context = image.getContext("2d");
  if (context) {
    context.imageSmoothingEnabled = false;
    context.drawImage(source, 0, 0);
  }

  image.style.width = `${width}px`;
  image.style.height = `${height}px`;
  image.style.imageRendering = "pixelated";
  return image;
}

/** Cartao social 1200x630: a mesma cara da tela de atracao. */
function socialCard(): void {
  const stage = document.body;
  stage.style.margin = "0";
  stage.style.width = "1200px";
  stage.style.height = "630px";
  stage.style.overflow = "hidden";
  stage.style.position = "relative";
  feltBackground(stage);

  // As cartas nos cantos, uma de cada naipe: o baralho inteiro em volta.
  const MARGIN = "36px";
  const SIZE = CARD_IMAGE_SCALE;
  for (const { card, corner } of DECORATION) {
    const image = canvasElement(
      cardFaceTexture(card),
      CARD_WIDTH * SIZE,
      CARD_HEIGHT * SIZE,
    );

    image.style.position = "absolute";
    image.style.filter = "drop-shadow(6px 6px 0 rgba(0,0,0,.45))";
    if (corner === "top-left") {
      image.style.top = MARGIN;
      image.style.left = MARGIN;
    } else if (corner === "top-right") {
      image.style.top = MARGIN;
      image.style.right = MARGIN;
    } else if (corner === "bottom-left") {
      image.style.bottom = MARGIN;
      image.style.left = MARGIN;
    } else {
      image.style.bottom = MARGIN;
      image.style.right = MARGIN;
    }

    stage.append(image);
  }

  const column = document.createElement("div");
  column.style.position = "absolute";
  column.style.inset = "0";
  column.style.display = "flex";
  column.style.flexDirection = "column";
  column.style.alignItems = "center";
  column.style.justifyContent = "center";
  column.style.gap = "22px";

  column.append(markElement(5));

  // Letreiro com mais folga entre as palavras que no menu: aqui as sombras
  // coladas liam como uma palavra so.
  const sign = titleSign(9);
  sign.style.gap = "14px";
  column.append(sign);

  // Sem URL: o crawler mostra o dominio ao lado do card, e em 8px a
  // pixelizacao destroca i, / e g. O convite fica com o tagline.
  column.append(
    pixelTextElement("um jogo de blefe com baralho comum", {
      size: TYPE.loud, color: PALETTE.cardFace, scale: 3,
    }),
  );

  stage.append(column);
}

/** Apple touch 180x180: a marca centrada, sem texto nenhum. */
function touchIcon(): void {
  const stage = document.body;
  stage.style.margin = "0";
  stage.style.width = "180px";
  stage.style.height = "180px";
  stage.style.overflow = "hidden";
  feltBackground(stage);

  const holder = document.createElement("div");
  holder.style.width = "180px";
  holder.style.height = "180px";
  holder.style.display = "flex";
  holder.style.alignItems = "center";
  holder.style.justifyContent = "center";
  holder.append(markElement(3));

  stage.append(holder);
}

/** Favicon 32x32: so a lamina, em bitmap proprio de 16x16 dobrado. */
function faviconIcon(): void {
  const { canvas: blade, context } = createPixelCanvas(16, 16);

  for (const [chars, color] of BLADE_COLORS) {
    const filtered = bladeRows(chars);
    drawBitmap(context, filtered, 0, 0, color);
  }

  const stage = document.body;
  stage.style.margin = "0";

  // O canvas final e 32x32 de verdade: feltro por baixo, lamina dobrada
  // por cima. Escalar o elemento via CSS borra; aqui o pixel e nativo.
  const image = document.createElement("canvas");
  image.width = 32;
  image.height = 32;
  const target = image.getContext("2d");
  if (target) {
    target.imageSmoothingEnabled = false;
    target.fillStyle = PALETTE.feltGreen;
    target.fillRect(0, 0, 32, 32);
    target.drawImage(blade, 0, 0, 32, 32);
  }

  image.style.width = "32px";
  image.style.height = "32px";
  image.style.imageRendering = "pixelated";
  stage.append(image);
}

function bladeRows(chars: string): Bitmap {
  return BLADE.map((row) =>
    [...row].map((cell) => (chars.includes(cell) ? "X" : ".")).join(""),
  );
}
