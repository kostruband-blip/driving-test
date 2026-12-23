import { z } from "zod";

import { topicIdSchema } from "../content/common.ts";
import type { PoolItem } from "./training.ts";

/** What the learner says after turning a card over. Not an answer: it never changes the accuracy statistics. */
export const CARD_RATINGS = ["again", "hard", "good"] as const;
export type CardRating = (typeof CARD_RATINGS)[number];

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** Days until the next repetition, by box. Box 0 is "not remembered" and returns in minutes. */
const BOX_DAYS = [0, 1, 3, 7, 14, 30] as const;
const TOP_BOX = BOX_DAYS.length - 1;
const AGAIN_DELAY = 10 * MINUTE;

const cardRecordSchema = z.object({
  topicId: topicIdSchema,
  box: z.number().int().min(0).max(TOP_BOX),
  reviews: z.number().int().positive(),
  /** How many times the card was not remembered. */
  lapses: z.number().int().nonnegative(),
  lastReviewedAt: z.iso.datetime(),
  dueAt: z.iso.datetime(),
}).strict();
export type CardRecord = z.infer<typeof cardRecordSchema>;

export const cardDeckSchema = z.object({ cards: z.record(z.string(), cardRecordSchema) }).strict();
export type CardDeck = z.infer<typeof cardDeckSchema>;

export const emptyCardDeck = (): CardDeck => ({ cards: {} });

/**
 * Leitner boxes: a forgotten card starts over, a hard one steps back and a remembered
 * one waits longer. Simple enough to explain to the learner in one sentence.
 */
export function rateCard(deck: CardDeck, questionId: string, topicId: string, rating: CardRating, at: Date): CardDeck {
  const old = deck.cards[questionId];
  const box = old?.box ?? 0;
  const nextBox = rating === "again" ? 0 : rating === "hard" ? Math.max(1, box - 1) : Math.min(TOP_BOX, box + 1);
  const delay = nextBox === 0 ? AGAIN_DELAY : BOX_DAYS[nextBox]! * DAY;
  return {
    cards: {
      ...deck.cards,
      [questionId]: {
        topicId,
        box: nextBox,
        reviews: (old?.reviews ?? 0) + 1,
        lapses: (old?.lapses ?? 0) + Number(rating === "again"),
        lastReviewedAt: at.toISOString(),
        dueAt: new Date(at.getTime() + delay).toISOString(),
      },
    },
  };
}

export const isCardDue = (card: CardRecord, now: Date): boolean => new Date(card.dueAt).getTime() <= now.getTime();
export const isDifficultCard = (card: CardRecord): boolean => card.lapses >= 2;

export const CARD_SETS = ["scheduled", "difficult", "favorites"] as const;
export type CardSet = (typeof CARD_SETS)[number];

/** A sitting stays short on purpose; the rest waits for the next one. */
export const CARDS_PER_SITTING = 20;
export const NEW_CARDS_PER_SITTING = 10;

export interface CardQueue {
  /** Question ids in the order to show them. */
  ids: string[];
  due: number;
  fresh: number;
}

/**
 * "scheduled": cards whose time has come (oldest first), then a few new ones.
 * "difficult" and "favorites": those cards at any time, regardless of the schedule.
 */
export function buildCardQueue(
  pool: readonly PoolItem[],
  deck: CardDeck,
  options: { set: CardSet; topicId: string | null; favoriteIds: ReadonlySet<string>; now: Date },
): CardQueue {
  const items = options.topicId === null ? pool : pool.filter((item) => item.topicId === options.topicId);
  const ids = items.map((item) => item.question.id);
  const byDue = (a: string, b: string) => (deck.cards[a]?.dueAt ?? "").localeCompare(deck.cards[b]?.dueAt ?? "");
  const known = ids.filter((id) => deck.cards[id] !== undefined).sort(byDue);
  if (options.set === "difficult") {
    return { ids: known.filter((id) => isDifficultCard(deck.cards[id]!)).slice(0, CARDS_PER_SITTING), due: 0, fresh: 0 };
  }
  if (options.set === "favorites") {
    return { ids: ids.filter((id) => options.favoriteIds.has(id)).sort(byDue).slice(0, CARDS_PER_SITTING), due: 0, fresh: 0 };
  }
  const due = known.filter((id) => isCardDue(deck.cards[id]!, options.now)).slice(0, CARDS_PER_SITTING);
  const fresh = ids
    .filter((id) => deck.cards[id] === undefined)
    .slice(0, Math.min(NEW_CARDS_PER_SITTING, CARDS_PER_SITTING - due.length));
  return { ids: [...due, ...fresh], due: due.length, fresh: fresh.length };
}
