import type { Card } from "../game/cards";
import type { PlayerId } from "../game/state";
import type { RedactedEvent } from "../game/view";
import {
  DECK_POSITION,
  DISCARD_POSITION,
  seatPositions,
  type Vec3,
} from "../render/layout";
import { CardFlights } from "../render/flyingCard";
import type { Audio } from "./audio";
import type { Banner } from "./banner";
import { card as cardPart, text } from "./prompt";

/**
 * Traduz cada evento numa animacao, num som e num aviso.
 *
 * Devolve quantos segundos segurar antes do proximo evento — e assim que o
 * director sabe dar peso a revelacao de um blefe e passar rapido por uma
 * compra de rotina.
 */

const CENTRE: Vec3 = { x: 0, y: 0.05, z: 0 };

/** Folga apos o voo, para a carta assentar antes do proximo evento. */
const SETTLE = 0.12;

const DISCARD_FLIGHT = 0.5;
const DRAW_FLIGHT = 0.4;
const CROSS_FLIGHT = 0.5;

export interface PresenterDeps {
  flights: CardFlights;
  banner: Banner;
  audio: Audio;
  seatCount: () => number;
  seatIndexOf: (id: PlayerId) => number;
  nameOf: (id: PlayerId) => string;
}

export class Presenter {
  constructor(private readonly deps: PresenterDeps) {}

  present(event: RedactedEvent): number {
    switch (event.type) {
      case "drew":
        return this.drew(event.player);

      case "discarded":
        this.deps.audio.play("card");
        this.deps.flights.fly({
          from: this.seatOf(event.player),
          to: above(DISCARD_POSITION),
          card: event.card,
          duration: DISCARD_FLIGHT,
          arc: 1.3,
          spin: 0.5,
        });
        // Reservar menos que a duracao cortaria o voo pela metade.
        return DISCARD_FLIGHT + SETTLE;

      case "attacked":
        this.deps.audio.play("card");
        this.deps.banner.show([
          text(`${this.deps.nameOf(event.attacker)} ataca `),
          text(`${this.deps.nameOf(event.target)} com `),
          cardPart(event.declared),
        ]);
        return 0.9;

      case "challenged":
        this.deps.audio.play("challenge");
        this.deps.banner.show(
          [text(`${this.deps.nameOf(event.challenger)} grita BLEFE!`)], "bluff", 1,
        );
        return 0.7;

      case "revealed":
        return this.revealed(event.card, event.truthful);

      case "defended":
        this.deps.audio.play("card");
        this.deps.banner.show(
          [text(`${this.deps.nameOf(event.player)} defendeu com copas`)],
          "defence",
        );
        this.deps.flights.fly({
          from: this.seatOf(event.player),
          to: above(CENTRE),
          card: null,
          duration: CROSS_FLIGHT,
        });
        return CROSS_FLIGHT + 0.3;

      case "stole":
        this.deps.audio.play("card");
        this.deps.flights.fly({
          from: this.seatOf(event.target),
          to: this.seatOf(event.thief),
          card: event.card,
          duration: CROSS_FLIGHT,
        });
        return CROSS_FLIGHT + SETTLE;

      case "traded":
        this.deps.audio.play("card");
        this.deps.flights.fly({
          from: this.seatOf(event.initiator),
          to: this.seatOf(event.target),
          card: event.given,
          duration: CROSS_FLIGHT,
        });
        this.deps.flights.fly({
          from: this.seatOf(event.target),
          to: this.seatOf(event.initiator),
          card: event.received,
          duration: CROSS_FLIGHT,
        });
        return CROSS_FLIGHT + SETTLE;

      case "chipLost":
        this.deps.audio.play("chip");
        this.deps.banner.show(
          [text(`${this.deps.nameOf(event.player)} perde uma ficha`)], "bluff", 0.8,
        );
        return 0.6;

      case "eliminated":
        this.deps.audio.play("chip");
        this.deps.banner.show(
          [text(`${this.deps.nameOf(event.player)} esta fora`)], "bluff",
        );
        return 0.9;

      case "gameOver":
        this.deps.audio.play("win");
        return 0.2;

      case "deckReshuffled":
      case "attackAccepted":
      case "turnPassed":
        return 0.15;
    }
  }

  private drew(player: PlayerId): number {
    this.deps.audio.play("card");
    this.deps.flights.fly({
      from: above(DECK_POSITION),
      // A carta comprada e sempre secreta em voo: o log e de espectador.
      to: this.seatOf(player),
      card: null,
      arc: 0.6,
      duration: DRAW_FLIGHT,
    });

    return DRAW_FLIGHT + SETTLE;
  }

  /** O clima da partida: a carta sobe, gira e mostra quem estava mentindo. */
  private revealed(card: Card, truthful: boolean): number {
    this.deps.audio.play("reveal");
    this.deps.flights.reveal(CENTRE, card, 0.9);
    this.deps.banner.show(
      truthful ? [text("ERA VERDADE: "), cardPart(card)] : [text("ERA BLEFE")],
      truthful ? "truth" : "bluff",
      1.6,
    );

    return 1.7;
  }

  private seatOf(id: PlayerId): Vec3 {
    const seats = seatPositions(this.deps.seatCount());
    const seat = seats[this.deps.seatIndexOf(id)];
    if (!seat) return CENTRE;

    return above(seat.position, 0.3);
  }
}

function above(position: Vec3, height = 0.12): Vec3 {
  return { x: position.x, y: position.y + height, z: position.z };
}
