import { cardLabel, type Card } from "../game/cards";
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

/**
 * Traduz cada evento numa animacao, num som e num aviso.
 *
 * Devolve quantos segundos segurar antes do proximo evento — e assim que o
 * director sabe dar peso a revelacao de um blefe e passar rapido por uma
 * compra de rotina.
 */

const CENTRE: Vec3 = { x: 0, y: 0.05, z: 0 };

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
        });
        return 0.35;

      case "attacked":
        this.deps.audio.play("card");
        this.deps.banner.show(
          `${this.deps.nameOf(event.attacker)} ataca ${this.deps.nameOf(event.target)}` +
            ` com ${cardLabel(event.declared)}`,
        );
        return 0.9;

      case "challenged":
        this.deps.audio.play("challenge");
        this.deps.banner.show(`${this.deps.nameOf(event.challenger)} grita BLEFE!`, "bluff", 1);
        return 0.7;

      case "revealed":
        return this.revealed(event.card, event.truthful);

      case "defended":
        this.deps.audio.play("card");
        this.deps.banner.show(`${this.deps.nameOf(event.player)} defendeu com copas`);
        this.deps.flights.fly({
          from: this.seatOf(event.player),
          to: above(CENTRE),
          card: null,
        });
        return 0.7;

      case "stole":
        this.deps.audio.play("card");
        this.deps.flights.fly({
          from: this.seatOf(event.target),
          to: this.seatOf(event.thief),
          card: event.card,
        });
        return 0.5;

      case "traded":
        this.deps.audio.play("card");
        this.deps.flights.fly({
          from: this.seatOf(event.initiator),
          to: this.seatOf(event.target),
          card: event.given,
        });
        this.deps.flights.fly({
          from: this.seatOf(event.target),
          to: this.seatOf(event.initiator),
          card: event.received,
        });
        return 0.55;

      case "chipLost":
        this.deps.audio.play("chip");
        this.deps.banner.show(
          `${this.deps.nameOf(event.player)} perde uma ficha`,
          "bluff",
          0.8,
        );
        return 0.6;

      case "eliminated":
        this.deps.audio.play("chip");
        this.deps.banner.show(`${this.deps.nameOf(event.player)} esta fora`, "bluff");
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
    });

    return 0.3;
  }

  /** O clima da partida: a carta sobe, gira e mostra quem estava mentindo. */
  private revealed(card: Card, truthful: boolean): number {
    this.deps.audio.play("reveal");
    this.deps.flights.reveal(CENTRE, card, 0.9);
    this.deps.banner.show(
      truthful ? `ERA VERDADE: ${cardLabel(card)}` : "ERA BLEFE",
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
