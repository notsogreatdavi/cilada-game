import { BOT_LEVELS, type BotLevel } from "../bots";
import { RANKS, type Card } from "../game/cards";
import { MAX_PLAYERS, MIN_PLAYERS } from "../game/state";
import { button, element } from "./dom";
import { cardBadgeElement } from "./cardBadge";
import { decorationCards, titleSign } from "./logo";
import { markElement } from "./mark";
import { pixelParagraphElement, pixelTextElement } from "./pixelText";
import { RULES, type RulePage } from "./rules";
import { TYPE } from "./hud";
import { PALETTE } from "../render/palette";

const title = (text: string) =>
  pixelTextElement(text, { size: TYPE.loud, color: PALETTE.gold, bold: true, scale: 2 });
/** Texto corrido: quebra linha por palavra, para nao passar da tela do celular. */
const body = (text: string) =>
  pixelParagraphElement(text, { size: TYPE.body, color: "#9a9aa8" });
const label = (text: string) =>
  pixelTextElement(text, { size: TYPE.body, color: PALETTE.cardFace });

function pixelButton(text: string, onClick: () => void, className = "") {
  const node = button("", onClick, className);
  node.append(pixelTextElement(text, { size: TYPE.body, color: PALETTE.cardFace }));
  return node;
}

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

  /**
   * Tela de atracao: so o letreiro e o convite.
   *
   * Uma tecla ou clique passa adiante, e a convencao que a propria frase
   * promete. O mesmo gesto destrava o audio, que a politica de autoplay
   * exige.
   *
   * Avanca no click, NAO no pointerdown: o clique do proprio toque iria
   * cair no menu que abre em cima, e um toque so no PRESS START podia
   * apertar o JOGAR sozinho. Um gesto, um evento.
   */
  attract(onStart: () => void): void {
    const stage = element("div", "menu-stage");
    stage.append(...decorationCards());

    const screen = element("div", "screen menu attract");
    screen.append(markElement(2));
    screen.append(titleSign(6));
    screen.append(body("um jogo de blefe com baralho comum"));

    const press = element("div", "press-start");
    press.append(pixelTextElement("PRESS START", {
      size: TYPE.loud, color: PALETTE.gold, bold: true,
    }));
    screen.append(press);

    // Escuta uma vez so: o listener se remove ao disparar.
    const trigger = () => {
      window.removeEventListener("keydown", trigger);
      window.removeEventListener("click", trigger);
      onStart();
    };

    // O listener so entra DEPOIS do clique corrente propagar por inteiro:
    // registrado no ato, o clique que abriu a atracao (voltar do menu, nova
    // partida do fim de jogo) a fecharia no mesmo evento.
    setTimeout(() => {
      window.addEventListener("keydown", trigger);
      window.addEventListener("click", trigger);
    }, 0);

    stage.append(screen);
    this.show(stage);
  }

  options(
    onStart: (choice: SetupChoice) => void,
    onBack: () => void,
    onRules: () => void,
  ): void {
    // As cartas ficam FORA do painel: o clip-path do canto em degrau corta
    // tudo que e filho, e elas precisam transbordar para os lados.
    const stage = element("div", "menu-stage");
    stage.append(...decorationCards());

    const screen = element("div", "screen menu");
    screen.append(titleSign(3));

    const players = numberField("jogadores", MIN_PLAYERS, MAX_PLAYERS, 3);
    const automatic = numberField("automaticos", 0, MAX_PLAYERS - 1, 2);
    const level = levelField();
    const seed = numberField("seed", 1, 99999, 1);

    const fields = element("div", "menu-fields");
    fields.append(players.label, automatic.label, level.label, seed.label);
    screen.append(fields);

    screen.append(
      pixelButton("JOGAR", () => {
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

    screen.append(pixelButton("como jogar", onRules));
    screen.append(pixelButton("voltar", onBack));

    stage.append(screen);
    this.show(stage);
  }

  /**
   * As regras em quatro paginas curtas, no ritmo arcade.
   *
   * O texto pixelizado e imagem: nao quebra sozinho, e uma unica pagina
   * longa estouraria qualquer tela. Cada pagina cabe inteira ate em
   * 360px, e o overlay rola se ainda faltar espaco.
   */
  howToPlay(onBack: () => void): void {
    const screen = element("div", "screen rules");
    let page = 0;

    const render = (): void => {
      const current = RULES[page] as RulePage;

      screen.replaceChildren(
        title(current.title),
        ...current.lines.map((line) => {
          if (!line.card) return body(line.text);

          const row = element("div", "rule-row");
          row.append(cardBadgeElement(line.card, 3), body(line.text));
          return row;
        }),
        navigation(),
      );
    };

    const navigation = (): HTMLElement => {
      const nav = element("div", "rule-nav");
      const last = page === RULES.length - 1;

      nav.append(
        pixelButton("voltar", page === 0 ? onBack : () => {
          page--;
          render();
        }),
        pixelButton(last ? "entendi" : "continuar", () => {
          if (last) onBack();
          else {
            page++;
            render();
          }
        }, "primary"),
      );

      return nav;
    };

    render();
    this.show(screen);
  }

  /** Sem esta tela nao existe hotseat: todos veriam a mao de todos. */
  handoff(name: string, onReady: () => void): void {
    const screen = element("div", "screen");
    screen.append(
      title(`passe o dispositivo para ${name}`),
      body("a mesa so aparece depois da confirmacao"),
      pixelButton(`sou ${name}, pode mostrar`, onReady, "primary"),
    );

    this.show(screen);
  }

  /**
   * As 13 espadas. As que o jogador nao tem ficam apagadas mas continuam
   * clicaveis: declarar uma delas e exatamente o blefe.
   */
  declareAttack(
    targetName: string,
    hand: readonly Card[],
    onDeclare: (declared: Card) => void,
    onCancel: () => void,
  ): void {
    const screen = element("div", "screen");
    screen.append(title(`atacar ${targetName}`), body("qual espada voce declara?"));

    const row = element("div", "");
    row.id = "spades";

    for (const rank of RANKS) {
      const declared: Card = { suit: "spades", rank };
      const held = hand.some((card) => card.suit === "spades" && card.rank === rank);

      const node = element("div", `spade ${held ? "" : "missing"}`);
      node.append(
        pixelTextElement(`${rank}♠`, {
          size: TYPE.body,
          color: held ? PALETTE.ink : "#5a5a63",
          bold: held,
        }),
      );
      node.title = held ? "voce tem essa carta" : "voce nao tem: seria blefe";
      node.addEventListener("click", () => onDeclare(declared));
      row.append(node);
    }

    screen.append(row);
    screen.append(
      body("as apagadas voce nao tem: declarar uma e blefar"),
      pixelButton("voltar", onCancel),
    );

    this.show(screen);
  }

  gameOver(winnerName: string, onRestart: () => void): void {
    const screen = element("div", "screen");
    screen.append(
      markElement(1),
      title(`${winnerName} venceu`),
      body("ultimo de pe leva a mesa"),
      pixelButton("nova partida", onRestart, "primary"),
    );

    this.show(screen);
  }
}

function levelField(): { label: HTMLElement; value: () => BotLevel } {
  const wrapper = element("label");
  wrapper.append(label("nivel dos bots"));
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
  text: string,
  min: number,
  max: number,
  initial: number,
): { label: HTMLElement; value: () => number } {
  const wrapper = element("label");
  wrapper.append(label(text));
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
