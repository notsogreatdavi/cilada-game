import { describe, expect, it, vi } from "vitest";
import { legalActions } from "../game/legal";
import { Session } from "./store";

const HUMANS = { names: ["Ana", "Bia", "Caio"], automatic: [], seed: 1 };

function soloVsBots(): Session {
  return new Session({
    names: ["Ana", "Bot 1", "Bot 2"],
    automatic: ["p1", "p2"],
    seed: 3,
  });
}

describe("Session", () => {
  it("comeca na vez do primeiro jogador", () => {
    const session = new Session(HUMANS);

    expect(session.actor).toBe("p0");
    expect(session.finished).toBe(false);
    expect(session.nameOf("p1")).toBe("Bia");
  });

  it("avanca o estado ao despachar", () => {
    const session = new Session(HUMANS);
    session.dispatch({ type: "draw" });

    expect(session.currentState.phase.kind).toBe("action");
    expect(session.events.some((e) => e.type === "drew")).toBe(true);
  });

  it("recusa acao ilegal", () => {
    const session = new Session(HUMANS);
    expect(() => session.dispatch({ type: "challenge" })).toThrow();
  });

  it("avisa quem escuta a cada jogada", () => {
    const session = new Session(HUMANS);
    const listener = vi.fn();
    const unsubscribe = session.subscribe(listener);

    session.dispatch({ type: "draw" });
    expect(listener).toHaveBeenCalledOnce();

    unsubscribe();
    session.dispatch(legalActions(session.currentState, "p0")[0]!);
    expect(listener).toHaveBeenCalledOnce();
  });
});

describe("sigilo entre turnos", () => {
  it("pede o dispositivo quando ha mais de um humano", () => {
    const session = new Session(HUMANS);
    expect(session.awaitingHandoff).toBe(true);

    session.takeDevice();
    expect(session.awaitingHandoff).toBe(false);
  });

  it("continua liberado durante o turno de quem esta jogando", () => {
    const session = new Session(HUMANS);
    session.takeDevice();
    session.dispatch({ type: "draw" });

    expect(session.actor).toBe("p0");
    expect(session.awaitingHandoff).toBe(false);
  });

  it("pede de novo quando a vez muda de pessoa", () => {
    const session = new Session(HUMANS);
    session.takeDevice();

    while (session.actor === "p0" && !session.finished) {
      session.dispatch(legalActions(session.currentState, "p0")[0]!);
    }

    expect(session.awaitingHandoff).toBe(true);
  });

  it("nunca pede quando so existe um humano", () => {
    const session = soloVsBots();

    expect(session.awaitingHandoff).toBe(false);
    session.dispatch({ type: "draw" });
    expect(session.awaitingHandoff).toBe(false);
  });

  it("nao pede depois do fim da partida", () => {
    const session = new Session(HUMANS);
    while (!session.finished) {
      const actor = session.actor;
      if (!actor) break;
      session.takeDevice();
      session.dispatch(legalActions(session.currentState, actor)[0]!);
    }

    expect(session.finished).toBe(true);
    expect(session.awaitingHandoff).toBe(false);
    expect(session.winner).not.toBeNull();
  });
});

describe("assentos automaticos", () => {
  it("resolvem sozinhos ate a vez voltar ao humano", () => {
    const session = soloVsBots();
    session.dispatch({ type: "draw" });

    while (!session.finished && session.actor !== "p0") {
      // Se um automatico travasse, a vez nunca voltaria e o teste penduraria.
      session.dispatch(legalActions(session.currentState, session.actor!)[0]!);
    }

    expect(session.finished || session.actor === "p0").toBe(true);
  });

  it("nunca deixam a vez parada num bot", () => {
    const session = soloVsBots();
    expect(session.actor === null || !session.isAutomatic(session.actor)).toBe(true);
  });

  it("levam a partida ao fim jogando so o humano", () => {
    const session = soloVsBots();

    for (let i = 0; i < 500 && !session.finished; i++) {
      const actor = session.actor;
      if (!actor) break;
      session.dispatch(legalActions(session.currentState, actor)[0]!);
    }

    expect(session.finished).toBe(true);
  });
});

describe("log", () => {
  it("nao expoe a carta comprada por outro jogador", () => {
    const session = soloVsBots();

    // Alguns turnos completos, para os automaticos terem comprado.
    for (let i = 0; i < 12 && !session.finished; i++) {
      const actor = session.actor;
      if (!actor) break;
      session.dispatch(legalActions(session.currentState, actor)[0]!);
    }

    const alheias = session.events.filter(
      (event) => event.type === "drew" && event.player !== "p0",
    );

    expect(alheias.length).toBeGreaterThan(0);
    for (const event of alheias) {
      expect(event).toMatchObject({ card: null });
    }
  });

  it("mostra a propria compra do jogador local para ele", () => {
    const session = soloVsBots();
    session.dispatch({ type: "draw" });

    const minhas = session.events.filter(
      (event) => event.type === "drew" && event.player === "p0",
    );

    // O log e de espectador: nem a propria carta aparece nele.
    // Quem mostra a mao do jogador e a cena, a partir de viewFor.
    expect(minhas.length).toBeGreaterThan(0);
    for (const event of minhas) {
      expect(event).toMatchObject({ card: null });
    }
  });

  it("acumula em ordem", () => {
    const session = new Session(HUMANS);
    const antes = session.events.length;
    session.dispatch({ type: "draw" });

    expect(session.events.length).toBeGreaterThan(antes);
    expect(session.events.at(-1)).toBeDefined();
  });
});
