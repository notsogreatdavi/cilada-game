import type { Action } from "./actions";
import { hasCard, removeCard, shuffle, type Card } from "./cards";
import type { GameEvent } from "./events";
import { isLegal } from "./legal";
import { nextInt } from "./rng";
import {
  activePlayers,
  HAND_SIZE,
  nextTurn,
  playerById,
  playerToAct,
  type GameState,
  type Player,
  type PlayerId,
} from "./state";

export interface Result {
  state: GameState;
  events: GameEvent[];
}

export function applyAction(state: GameState, action: Action): Result {
  const actor = playerToAct(state);
  if (!actor) throw new Error("applyAction: a partida acabou");
  if (!isLegal(state, actor, action)) {
    throw new Error(`applyAction: ${action.type} e ilegal na fase ${state.phase.kind}`);
  }

  switch (action.type) {
    case "draw":
      return draw(state, actor);
    case "steal":
      return steal(state, actor, action.target, action.card);
    case "attack":
      return attack(state, actor, action.target, action.declared);
    case "acceptAttack":
      return acceptAttack(state, actor);
    case "challenge":
      return challenge(state, actor);
    case "defend":
      return defend(state, actor, action.card);
    case "trade":
      return offerTrade(state, actor, action.target, action.card);
    case "tradeBack":
      return completeTrade(state, actor, action.card);
    case "discard":
      return discard(state, actor, action.card);
  }
}

// --- fases do turno ---------------------------------------------------------

function draw(state: GameState, actor: PlayerId): Result {
  const [card, drawn, events] = drawCard(state);

  return {
    state: {
      ...updateHand(drawn, actor, (hand) => [...hand, card]),
      phase: { kind: "action" },
    },
    events: [...events, { type: "drew", player: actor, card }],
  };
}

function steal(
  state: GameState,
  actor: PlayerId,
  targetId: PlayerId,
  club: Card,
): Result {
  const target = playerById(state, targetId);
  if (target.hand.length === 0) {
    throw new Error("steal: alvo sem cartas");
  }

  const [index, rng] = nextInt(state.rng, target.hand.length);
  const stolen = target.hand[index] as Card;

  const withTransfer = updateHand(
    updateHand({ ...state, rng }, targetId, (hand) => removeCard(hand, stolen)),
    actor,
    (hand) => [...removeCard(hand, club), stolen],
  );

  const [replenished, drawEvents] = replenish(
    { ...withTransfer, discard: [...withTransfer.discard, club] },
    targetId,
  );

  return endAction(replenished, actor, [
    { type: "stole", thief: actor, target: targetId, card: stolen },
    ...drawEvents,
  ]);
}

/**
 * A troca e uma interacao de dois lados: cada um escolhe a carta que da.
 * A carta de ouros e a propria oferta — nao vai ao descarte, vai ao alvo.
 */
function offerTrade(
  state: GameState,
  actor: PlayerId,
  targetId: PlayerId,
  offered: Card,
): Result {
  return {
    state: {
      ...updateHand(state, actor, (hand) => removeCard(hand, offered)),
      phase: { kind: "awaitingTrade", initiator: actor, target: targetId, offered },
    },
    events: [],
  };
}

function completeTrade(state: GameState, target: PlayerId, given: Card): Result {
  if (state.phase.kind !== "awaitingTrade") {
    throw new Error("completeTrade: fase incorreta");
  }
  const { initiator, offered } = state.phase;

  const swapped = updateHand(
    updateHand(state, target, (hand) => [...removeCard(hand, given), offered]),
    initiator,
    (hand) => [...hand, given],
  );

  return endAction(swapped, initiator, [
    { type: "traded", initiator, target, given, received: offered },
  ]);
}

function discard(state: GameState, actor: PlayerId, card: Card): Result {
  const dropped = updateHand(state, actor, (hand) => removeCard(hand, card));

  return endTurn(
    { ...dropped, discard: [...dropped.discard, card] },
    [{ type: "discarded", player: actor, card }],
  );
}

// --- ataque, desafio e defesa ------------------------------------------------

/**
 * O atacante so declara a carta; o motor deduz a honestidade perguntando se
 * ela esta na mao. A carta declarada fica na mao ate a resolucao — ela pode
 * precisar ser revelada.
 */
function attack(
  state: GameState,
  attacker: PlayerId,
  target: PlayerId,
  declared: Card,
): Result {
  return {
    state: { ...state, phase: { kind: "awaitingDefense", attacker, target, declared } },
    events: [{ type: "attacked", attacker, target, declared }],
  };
}

function acceptAttack(state: GameState, target: PlayerId): Result {
  const { attacker, declared } = defensePhase(state);

  return resolveAttack(state, attacker, declared, target, [
    { type: "attackAccepted", target },
  ]);
}

function challenge(state: GameState, challenger: PlayerId): Result {
  const { attacker, declared } = defensePhase(state);
  const truthful = holdsDeclared(playerById(state, attacker), declared);
  const loser = truthful ? challenger : attacker;

  const events: GameEvent[] = [
    { type: "challenged", challenger },
    { type: "revealed", player: attacker, card: declared, truthful },
  ];

  return resolveAttack(state, attacker, declared, loser, events);
}

/** Copas anula o ataque. O motor exige a carta real, entao nao ha o que acusar. */
function defend(state: GameState, defender: PlayerId, heart: Card): Result {
  const { attacker, declared } = defensePhase(state);

  const spent = spendDeclared(
    updateHand(state, defender, (hand) => removeCard(hand, heart)),
    attacker,
    declared,
  );

  const [replenished, drawEvents] = replenish(
    { ...spent, burned: [...spent.burned, heart] },
    defender,
  );

  return endAction(replenished, attacker, [
    { type: "defended", player: defender, card: heart },
    ...drawEvents,
  ]);
}

function resolveAttack(
  state: GameState,
  attacker: PlayerId,
  declared: Card,
  loser: PlayerId,
  events: GameEvent[],
): Result {
  const spent = spendDeclared(state, attacker, declared);
  const [afterChip, chipEvents] = loseChip(spent, loser);

  return endAction(afterChip, attacker, [...events, ...chipEvents]);
}

/** Acao honesta gasta a carta; blefe nao gasta nada e cai na fase de descarte. */
function spendDeclared(state: GameState, attacker: PlayerId, declared: Card): GameState {
  if (!holdsDeclared(playerById(state, attacker), declared)) return state;

  return {
    ...updateHand(state, attacker, (hand) => removeCard(hand, declared)),
    discard: [...state.discard, declared],
  };
}

function loseChip(state: GameState, id: PlayerId): [GameState, GameEvent[]] {
  const chips = playerById(state, id).chips - 1;
  const eliminated = chips <= 0;

  const events: GameEvent[] = [{ type: "chipLost", player: id, remaining: chips }];
  if (eliminated) events.push({ type: "eliminated", player: id });

  return [
    {
      ...state,
      players: state.players.map((player) =>
        player.id === id
          ? { ...player, chips, eliminated, hand: eliminated ? [] : player.hand }
          : player,
      ),
      // A mao do eliminado volta ao descarte: as cartas seguem no jogo.
      discard: eliminated
        ? [...state.discard, ...playerById(state, id).hand]
        : state.discard,
    },
    events,
  ];
}

function defensePhase(state: GameState): { attacker: PlayerId; declared: Card } {
  if (state.phase.kind !== "awaitingDefense") {
    throw new Error("defensePhase: fase incorreta");
  }
  return { attacker: state.phase.attacker, declared: state.phase.declared };
}

// --- transicoes -------------------------------------------------------------

/**
 * Fim da acao. A mao precisa voltar a HAND_SIZE: quem gastou exatamente uma
 * carta ja esta no tamanho certo e passa a vez; quem blefou, roubou ou trocou
 * termina com uma a mais e precisa descartar.
 */
function endAction(state: GameState, actor: PlayerId, events: GameEvent[]): Result {
  const finished = checkVictory(state, events);
  if (finished) return finished;

  const player = playerById(state, actor);
  if (player.eliminated) return endTurn(state, events);

  if (player.hand.length > HAND_SIZE) {
    return { state: { ...state, phase: { kind: "discard" } }, events };
  }

  return endTurn(state, events);
}

function endTurn(state: GameState, events: GameEvent[]): Result {
  const finished = checkVictory(state, events);
  if (finished) return finished;

  const turn = nextTurn(state);

  return {
    state: { ...state, turn, phase: { kind: "draw" } },
    events: [...events, { type: "turnPassed", to: state.players[turn]?.id ?? "" }],
  };
}

/** Ultimo de pe vence. Checado apos toda perda de ficha. */
function checkVictory(state: GameState, events: GameEvent[]): Result | null {
  const survivors = activePlayers(state);
  if (survivors.length > 1) return null;

  const winner = survivors[0];
  if (!winner) throw new Error("checkVictory: mesa sem sobreviventes");

  return {
    state: { ...state, phase: { kind: "gameOver", winner: winner.id } },
    events: [...events, { type: "gameOver", winner: winner.id }],
  };
}

/**
 * Devolve a mao de um jogador que nao esta na vez ao tamanho cheio.
 *
 * Quem sofre um roubo ou gasta copas na defesa perde uma carta fora do
 * proprio turno. Sem reposicao imediata essa perda nunca seria recuperada —
 * a mao encolheria a cada ataque sofrido ate o jogador nao poder mais agir.
 */
function replenish(state: GameState, id: PlayerId): [GameState, GameEvent[]] {
  const player = playerById(state, id);
  if (player.eliminated || player.hand.length >= HAND_SIZE) return [state, []];

  const [card, drawn, events] = drawCard(state);

  return [
    updateHand(drawn, id, (hand) => [...hand, card]),
    [...events, { type: "drew", player: id, card }],
  ];
}

// --- baralho ----------------------------------------------------------------

/** O monte vazio nunca e visivel fora daqui: reembaralha antes de servir. */
function drawCard(state: GameState): [Card, GameState, GameEvent[]] {
  const replenished = state.deck.length > 0 ? state : reshuffle(state);
  const events: GameEvent[] =
    replenished === state ? [] : [{ type: "deckReshuffled", cards: replenished.deck.length }];

  const card = replenished.deck[0];
  if (!card) throw new Error("drawCard: sem cartas no monte nem no descarte");

  return [card, { ...replenished, deck: replenished.deck.slice(1) }, events];
}

function reshuffle(state: GameState): GameState {
  const recovered = [...state.discard, ...state.burned];
  if (recovered.length === 0) {
    throw new Error("reshuffle: descarte vazio");
  }
  const [deck, rng] = shuffle(recovered, state.rng);
  return { ...state, deck, discard: [], burned: [], rng };
}

// --- helpers ----------------------------------------------------------------

function updateHand(
  state: GameState,
  id: PlayerId,
  change: (hand: Card[]) => Card[],
): GameState {
  return {
    ...state,
    players: state.players.map((player) =>
      player.id === id ? { ...player, hand: change(player.hand) } : player,
    ),
  };
}

export function holdsDeclared(player: Player, declared: Card): boolean {
  return hasCard(player.hand, declared);
}
