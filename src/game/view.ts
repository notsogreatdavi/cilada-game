import type { Card } from "./cards";
import type { GameEvent } from "./events";
import type { GameState, Phase, PlayerId } from "./state";

/**
 * O que um jogador pode ver. Existe desde o inicio por dois motivos: e o que
 * permite ao hotseat esconder maos, e na etapa online e a barreira que impede
 * a mao alheia de sequer trafegar.
 */
export interface OpponentView {
  id: PlayerId;
  name: string;
  handSize: number;
  chips: number;
  eliminated: boolean;
}

export interface PlayerView {
  you: {
    id: PlayerId;
    name: string;
    hand: Card[];
    chips: number;
    eliminated: boolean;
  };
  opponents: OpponentView[];
  phase: Phase;
  deckSize: number;
  discard: Card[];
  burnedSize: number;
  turn: PlayerId;
}

export function viewFor(state: GameState, playerId: PlayerId): PlayerView {
  const you = state.players.find((player) => player.id === playerId);
  if (!you) throw new Error(`viewFor: jogador ${playerId} nao existe`);

  const turn = state.players[state.turn];
  if (!turn) throw new Error("viewFor: assento da vez invalido");

  return {
    you: {
      id: you.id,
      name: you.name,
      hand: you.hand,
      chips: you.chips,
      eliminated: you.eliminated,
    },
    opponents: state.players
      .filter((player) => player.id !== playerId)
      .map((player) => ({
        id: player.id,
        name: player.name,
        handSize: player.hand.length,
        chips: player.chips,
        eliminated: player.eliminated,
      })),
    phase: state.phase,
    deckSize: state.deck.length,
    discard: state.discard,
    burnedSize: state.burned.length,
    turn: turn.id,
  };
}

/**
 * Eventos redigidos. Carta oculta e `null`, nao uma carta inventada: quem
 * consome e obrigado pelo compilador a tratar o caso em vez de renderizar
 * lixo achando que recebeu uma carta de verdade.
 */
export type RedactedEvent =
  | Exclude<GameEvent, { type: "drew" | "stole" | "traded" | "defended" }>
  | { type: "drew"; player: PlayerId; card: Card | null }
  | { type: "stole"; thief: PlayerId; target: PlayerId; card: Card | null }
  | {
      type: "traded";
      initiator: PlayerId;
      target: PlayerId;
      given: Card | null;
      received: Card | null;
    }
  | { type: "defended"; player: PlayerId; card: Card | null };

export function redactEvents(
  events: readonly GameEvent[],
  viewer: PlayerId,
): RedactedEvent[] {
  return events.map((event) => redactEvent(event, viewer));
}

function redactEvent(event: GameEvent, viewer: PlayerId): RedactedEvent {
  switch (event.type) {
    // So quem comprou ve a carta que veio.
    case "drew":
      return event.player === viewer ? event : { ...event, card: null };

    // O ladrao ve o que pegou e o roubado ve o que perdeu; a mesa nao.
    case "stole":
      return event.thief === viewer || event.target === viewer
        ? event
        : { ...event, card: null };

    // Cada lado da troca ve apenas o que passou por ele.
    case "traded":
      return event.initiator === viewer || event.target === viewer
        ? event
        : { ...event, given: null, received: null };

    // A copas e gasta virada para baixo: so o defensor sabe qual foi.
    case "defended":
      return event.player === viewer ? event : { ...event, card: null };

    // Revelacao, descarte, fichas e turno sao publicos por definicao.
    default:
      return event;
  }
}
