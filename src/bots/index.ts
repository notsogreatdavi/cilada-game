import { cautiousBot } from "./cautious";
import { cunningBot } from "./cunning";
import { randomBot } from "./random";
import type { Bot, BotLevel } from "./types";

const REGISTRY: Record<BotLevel, Bot> = {
  aleatorio: randomBot,
  cauteloso: cautiousBot,
  ardiloso: cunningBot,
};

export function botFor(level: BotLevel): Bot {
  return REGISTRY[level];
}

export { BOT_LEVELS, LEVEL_LABEL, type Bot, type BotLevel } from "./types";
export { chooseActionFor, playBotMatch } from "./play";
