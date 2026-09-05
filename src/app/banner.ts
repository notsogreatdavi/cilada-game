import { cardBadgeElement } from "./cardBadge";
import { element } from "./dom";
import { pixelTextElement } from "./pixelText";
import { TYPE } from "./hud";
import { promptToText, type PromptPart } from "./prompt";
import { PALETTE } from "../render/palette";

/**
 * Aviso central para os momentos que decidem a partida.
 *
 * A revelacao de um blefe era uma linha no canto do log; num jogo de blefe
 * ela e o clima. Aqui ela ocupa o centro da tela.
 */

export type BannerTone = "neutral" | "bluff" | "truth" | "defence";

export class Banner {
  private readonly node = element("div", "banner");
  private timer: number | null = null;

  constructor(root: HTMLElement) {
    this.node.id = "banner";
    root.append(this.node);
  }

  show(
    parts: readonly PromptPart[],
    tone: BannerTone = "neutral",
    duration = 1.2,
  ): void {
    if (this.timer !== null) window.clearTimeout(this.timer);

    this.node.replaceChildren();
    this.node.setAttribute("aria-label", promptToText(parts));

    for (const part of parts) {
      this.node.append(
        part.kind === "card"
          ? cardBadgeElement(part.card, 3)
          : pixelTextElement(part.text, {
              size: TYPE.loud,
              color: part.kind === "highlight" ? PALETTE.gold : PALETTE.cardFace,
              bold: part.kind === "highlight",
            }),
      );
    }

    this.node.className = `banner visible ${tone}`;

    this.timer = window.setTimeout(() => {
      this.node.classList.remove("visible");
      this.timer = null;
    }, duration * 1000);
  }

  hide(): void {
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = null;
    this.node.classList.remove("visible");
  }
}
