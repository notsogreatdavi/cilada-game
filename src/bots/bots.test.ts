import { describe, expect, it } from "vitest";
import { hasCard, type Card } from "../game/cards";
import { legalActions, isLegal } from "../game/legal";
import { seedRng } from "../game/rng";
import { playerToAct, setupGame, type GameState } from "../game/state";
import { viewFor } from "../game/view";
import { botFor, BOT_LEVELS, type BotLevel } from "./index";
import { chooseActionFor, playBotMatch } from "./play";

const SPADE_10: Card = { suit: "spades", rank: "10" };
const SPADE_A: Card = { suit: "spades", rank: "A" };
const HEART: Card = { suit: "hearts", rank: "7" };
const CLUB: Card = { suit: "clubs", rank: "4" };
const DIAMOND: Card = { suit: "diamonds", rank: "9" };

const THINKERS: BotLevel[] = ["cauteloso", "ardiloso"];

function table(options: {
  hand: Card[];
  phase?: GameState["phase"];
  discard?: Card[];
  chips?: number;
}): GameState {
  const base = setupGame(["Ana", "Bia", "Caio"], 1);

  return {
    ...base,
    phase: options.phase ?? { kind: "action" },
    discard: options.discard ?? [],
    players: base.players.map((player) =>
      player.id === "p0"
        ? { ...player, hand: options.hand, chips: options.chips ?? 3 }
        : player,
    ),
  };
}

const attackedWith = (declared: Card): GameState["phase"] => ({
  kind: "awaitingDefense",
  attacker: "p1",
  target: "p0",
  declared,
});

describe("todos os bots respeitam o motor", () => {
  it("nunca escolhem acao fora de legal", () => {
    for (const level of BOT_LEVELS) {
      const state = setupGame(["Ana", "Bia", "Caio"], 9);
      let rng = seedRng(9);

      for (let i = 0; i < 30; i++) {
        const [action, next] = chooseActionFor(botFor(level), state, "p0", rng);
        rng = next;
        expect(isLegal(state, "p0", action), level).toBe(true);
      }
    }
  });

  it("sao deterministicos por rng", () => {
    for (const level of BOT_LEVELS) {
      const state = setupGame(["Ana", "Bia", "Caio"], 4);
      const a = chooseActionFor(botFor(level), state, "p0", seedRng(2));
      const b = chooseActionFor(botFor(level), state, "p0", seedRng(2));

      expect(a, level).toEqual(b);
    }
  });
});

describe("honestidade do cauteloso", () => {
  it("nunca declara uma espada que nao tem, tendo alternativa", () => {
    // Com paus e ouros na mao ele pode roubar ou trocar: mentir e escolha.
    const semEspadas = [CLUB, CLUB, DIAMOND, HEART, HEART, DIAMOND];

    for (let seed = 0; seed < 20; seed++) {
      const state = table({ hand: [...semEspadas] });
      const [action] = chooseActionFor(botFor("cauteloso"), state, "p0", seedRng(seed));

      if (action.type === "attack") {
        expect(
          hasCard(semEspadas, action.declared),
          `seed ${seed} declarou ${action.declared.rank}`,
        ).toBe(true);
      }
    }
  });

  it("ataca com a espada que tem", () => {
    const state = table({ hand: [SPADE_10, CLUB, HEART, DIAMOND, CLUB, DIAMOND] });
    const [action] = chooseActionFor(botFor("cauteloso"), state, "p0", seedRng(1));

    expect(action.type).toBe("attack");
    if (action.type === "attack") {
      expect(hasCard(state.players[0]!.hand, action.declared)).toBe(true);
    }
  });
});

describe("honestidade forcada", () => {
  it("o cauteloso so mente quando o motor nao deixa outra saida", () => {
    // So copas na mao: nao ha roubo nem troca possivel, e agir e obrigatorio.
    const state = table({ hand: [HEART, HEART, HEART, HEART, HEART, HEART] });
    const legal = legalActions(state, "p0");

    expect(legal.every((action) => action.type === "attack")).toBe(true);

    const [action] = chooseActionFor(botFor("cauteloso"), state, "p0", seedRng(1));
    expect(action.type).toBe("attack");
  });
});

describe("blefe do ardiloso", () => {
  it("prefere roubar ou trocar a blefar sem necessidade", () => {
    // Sem espada, mas com paus e ouros: mentir exporia a ficha de graca.
    // Foi o torneio que mostrou isso — a primeira versao blefava aqui e
    // perdia para o cauteloso.
    const state = table({ hand: [CLUB, CLUB, DIAMOND, HEART, HEART, DIAMOND] });
    const [action] = chooseActionFor(botFor("ardiloso"), state, "p0", seedRng(1));

    expect(["steal", "trade"]).toContain(action.type);
  });

  it("blefa para dar o golpe final em quem esta na ultima ficha", () => {
    const base = table({ hand: [CLUB, CLUB, DIAMOND, HEART, HEART, DIAMOND] });
    const state: GameState = {
      ...base,
      players: base.players.map((player) =>
        player.id === "p1" ? { ...player, chips: 1 } : player,
      ),
    };

    const [action] = chooseActionFor(botFor("ardiloso"), state, "p0", seedRng(1));

    expect(action.type).toBe("attack");
    if (action.type === "attack") {
      expect(action.target).toBe("p1");
      expect(hasCard(state.players[0]!.hand, action.declared)).toBe(false);
    }
  });

  it("blefa quando o motor nao deixa outra saida", () => {
    const state = table({ hand: [HEART, HEART, HEART, HEART, HEART, HEART] });
    const [action] = chooseActionFor(botFor("ardiloso"), state, "p0", seedRng(1));

    expect(action.type).toBe("attack");
  });

  it("nao declara carta que ja esta no descarte publico", () => {
    const state = table({
      hand: [CLUB, CLUB, DIAMOND, HEART, HEART, DIAMOND],
      discard: [SPADE_A],
    });
    const [action] = chooseActionFor(botFor("ardiloso"), state, "p0", seedRng(1));

    if (action.type === "attack") {
      // Declarar uma carta visivel no descarte entrega a mentira na hora.
      expect(action.declared.rank).not.toBe("A");
    }
  });
});

describe("desafio com prova certa", () => {
  it("acusa quando a carta declarada esta na propria mao", () => {
    for (const level of THINKERS) {
      const state = table({
        hand: [SPADE_10, CLUB, DIAMOND, CLUB, DIAMOND],
        phase: attackedWith(SPADE_10),
      });
      const [action] = chooseActionFor(botFor(level), state, "p0", seedRng(1));

      expect(action.type, level).toBe("challenge");
    }
  });

  it("acusa quando a carta declarada ja esta no descarte", () => {
    for (const level of THINKERS) {
      const state = table({
        hand: [CLUB, DIAMOND, CLUB, DIAMOND, CLUB],
        phase: attackedWith(SPADE_10),
        discard: [SPADE_10],
      });
      const [action] = chooseActionFor(botFor(level), state, "p0", seedRng(1));

      expect(action.type, level).toBe("challenge");
    }
  });

  it("o cauteloso nao acusa sem prova", () => {
    const state = table({
      hand: [CLUB, DIAMOND, CLUB, DIAMOND, CLUB],
      phase: attackedWith(SPADE_10),
    });
    const [action] = chooseActionFor(botFor("cauteloso"), state, "p0", seedRng(1));

    expect(action.type).not.toBe("challenge");
  });
});

describe("risco do ardiloso", () => {
  it("na ultima ficha nao acusa sem prova", () => {
    for (let seed = 0; seed < 15; seed++) {
      const state = table({
        hand: [CLUB, DIAMOND, CLUB, DIAMOND, CLUB],
        phase: attackedWith(SPADE_10),
        chips: 1,
      });
      const [action] = chooseActionFor(botFor("ardiloso"), state, "p0", seedRng(seed));

      expect(action.type, `seed ${seed}`).not.toBe("challenge");
    }
  });

  it("gasta copas sempre que tem, em vez de aceitar o golpe", () => {
    const state = table({
      hand: [HEART, CLUB, DIAMOND, CLUB, DIAMOND],
      phase: attackedWith(SPADE_10),
      chips: 1,
    });
    const [action] = chooseActionFor(botFor("ardiloso"), state, "p0", seedRng(1));

    expect(action.type).toBe("defend");
  });
});

describe("descarte com criterio", () => {
  it("o cauteloso guarda copas", () => {
    const state = table({
      hand: [HEART, CLUB, CLUB, DIAMOND, CLUB, DIAMOND],
      phase: { kind: "discard" },
    });
    const [action] = chooseActionFor(botFor("cauteloso"), state, "p0", seedRng(1));

    expect(action.type).toBe("discard");
    if (action.type === "discard") expect(action.card.suit).not.toBe("hearts");
  });

  it("o ardiloso guarda copas e espadas", () => {
    const state = table({
      hand: [HEART, SPADE_10, CLUB, CLUB, DIAMOND, CLUB],
      phase: { kind: "discard" },
    });
    const [action] = chooseActionFor(botFor("ardiloso"), state, "p0", seedRng(1));

    if (action.type === "discard") {
      expect(["hearts", "spades"]).not.toContain(action.card.suit);
    }
  });
});

describe("partidas entre bots", () => {
  it("terminam em varias seeds", () => {
    for (const level of BOT_LEVELS) {
      for (const seed of [1, 2, 3, 4, 5]) {
        const { state } = playBotMatch(
          setupGame(["A", "B", "C"], seed),
          () => botFor(level),
          seedRng(seed),
        );

        expect(state.phase.kind, `${level} seed ${seed}`).toBe("gameOver");
      }
    }
  });

  it("terminam com mesas mistas", () => {
    const levels: BotLevel[] = ["aleatorio", "cauteloso", "ardiloso"];

    for (const seed of [11, 12, 13]) {
      const { state } = playBotMatch(
        setupGame(["A", "B", "C"], seed),
        (id) => botFor(levels[Number(id.slice(1))] ?? "aleatorio"),
        seedRng(seed),
      );

      expect(state.phase.kind, `seed ${seed}`).toBe("gameOver");
      expect(playerToAct(state)).toBeNull();
    }
  });
});

describe("barreira anti-trapaca", () => {
  it("o bot so recebe a view, sem as maos alheias", () => {
    const state = setupGame(["Ana", "Bia", "Caio"], 7);
    const view = viewFor(state, "p0");
    const serializado = JSON.stringify(view);

    for (const card of state.players[1]?.hand ?? []) {
      expect(serializado).not.toContain(JSON.stringify(card));
    }

    // E o que o bot de fato consome.
    const legal = legalActions(state, "p0");
    expect(() => botFor("ardiloso").chooseAction(view, legal, seedRng(1))).not.toThrow();
  });
});
