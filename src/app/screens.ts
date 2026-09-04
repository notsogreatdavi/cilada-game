import { BOT_LEVELS, type BotLevel } from "../bots";
import { RANKS, type Card } from "../game/cards";
import { MAX_PLAYERS, MIN_PLAYERS } from "../game/state";
import { button, element } from "./dom";

/** Telas cheias: setup, passe o dispositivo, declaracao de ataque e fim. */

export interface SetupChoice {
  players: number;
  automatic: number;
  seed: number;
  level: BotLevel;
}

export class Overlay {
  constructor(private readonly root: HTMLElement) {}

  close(): void {
    this.root.classList.remove("open");
    this.root.replaceChildren();
  }

  private show(screen: HTMLElement): void {
    this.root.replaceChildren(screen);
    this.root.classList.add("open");
  }

  setup(onStart: (choice: SetupChoice) => void): void {
    const screen = element("div", "screen");
    screen.append(
      element("h1", "", "Card Game"),
      element("p", "", "jogo de blefe com baralho comum"),
    );

    const players = numberField("jogadores", MIN_PLAYERS, MAX_PLAYERS, 3);
    const automatic = numberField("automaticos", 0, MAX_PLAYERS - 1, 2);
    const level = levelField();
    const seed = numberField("seed", 1, 99999, 1);

    screen.append(players.label, automatic.label, level.label, seed.label);
    screen.append(
      button("comecar", () => {
        const count = players.value();
        onStart({
          players: count,
          // Ao menos um humano: uma mesa so de bots nao seria jogavel.
          automatic: Math.min(automatic.value(), count - 1),
          seed: seed.value(),
          level: level.value(),
        });
      }, "primary"),
    );

    this.show(screen);
  }

  /** Sem esta tela nao existe hotseat: todos veriam a mao de todos. */
  handoff(name: string, onReady: () => void): void {
    const screen = element("div", "screen");
    screen.append(
      element("h1", "", `passe o dispositivo para ${name}`),
      element("p", "", "a mesa so aparece depois da confirmacao"),
      button(`sou ${name}, pode mostrar`, onReady, "primary"),
    );

    this.show(screen);
  }

  /**
   * As 13 espadas. As que o jogador nao tem ficam apagadas mas continuam
   * clicaveis — declarar uma delas e exatamente o blefe.
   */
  declareAttack(
    targetName: string,
    hand: readonly Card[],
    onDeclare: (declared: Card) => void,
    onCancel: () => void,
  ): void {
    const screen = element("div", "screen");
    screen.append(
      element("h1", "", `atacar ${targetName}`),
      element("p", "", "qual espada voce declara?"),
    );

    const row = element("div", "");
    row.id = "spades";

    for (const rank of RANKS) {
      const declared: Card = { suit: "spades", rank };
      const held = hand.some((card) => card.suit === "spades" && card.rank === rank);

      const node = element("div", `spade ${held ? "" : "missing"}`, `${rank}♠`);
      node.title = held ? "voce tem essa carta" : "voce nao tem: seria blefe";
      node.addEventListener("click", () => onDeclare(declared));
      row.append(node);
    }

    screen.append(row);
    screen.append(
      element("p", "hint", "as apagadas voce nao tem — declarar uma e blefar"),
      button("voltar", onCancel),
    );

    this.show(screen);
  }

  gameOver(winnerName: string, onRestart: () => void): void {
    const screen = element("div", "screen");
    screen.append(
      element("h1", "", `${winnerName} venceu`),
      element("p", "", "ultimo de pe leva a mesa"),
      button("nova partida", onRestart, "primary"),
    );

    this.show(screen);
  }
}

function levelField(): { label: HTMLElement; value: () => BotLevel } {
  const wrapper = element("label", "", "nivel dos bots");
  const select = element("select");

  for (const level of BOT_LEVELS) {
    const option = element("option", "", level);
    option.value = level;
    select.append(option);
  }
  select.value = "ardiloso";
  wrapper.append(select);

  return { label: wrapper, value: () => select.value as BotLevel };
}

function numberField(
  label: string,
  min: number,
  max: number,
  initial: number,
): { label: HTMLElement; value: () => number } {
  const wrapper = element("label", "", label);
  const input = element("input");
  input.type = "number";
  input.min = String(min);
  input.max = String(max);
  input.value = String(initial);
  wrapper.append(input);

  return {
    label: wrapper,
    value: () => {
      const parsed = Number(input.value);
      if (!Number.isFinite(parsed)) return initial;
      return Math.min(max, Math.max(min, Math.round(parsed)));
    },
  };
}
