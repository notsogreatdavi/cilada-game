import { element } from "./dom";

/**
 * Aviso central para os momentos que decidem a partida.
 *
 * A revelacao de um blefe era uma linha no canto do log; num jogo de blefe
 * ela e o clima. Aqui ela ocupa o centro da tela.
 */

export type BannerTone = "neutral" | "bluff" | "truth";

export class Banner {
  private readonly node = element("div", "banner");
  private timer: number | null = null;

  constructor(root: HTMLElement) {
    this.node.id = "banner";
    root.append(this.node);
  }

  show(text: string, tone: BannerTone = "neutral", duration = 1.2): void {
    if (this.timer !== null) window.clearTimeout(this.timer);

    this.node.textContent = text;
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
