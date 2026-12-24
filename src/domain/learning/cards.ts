import { z } from "zod";

import { topicIdSchema } from "../content/common.ts";
import { dayStart } from "../progress/days.ts";
import type { QuestionProgress } from "../progress/questions.ts";
import type { PoolItem } from "./training.ts";

/** What the learner says after turning a card over. Not an answer: it never changes the accuracy statistics. */
export const CARD_RATINGS = ["again", "hard", "good"] as const;
export type CardRating = (typeof CARD_RATINGS)[number];

/** Days until the next repetition, by box. Box 0 is a mistake or a forgotten card: it returns the same day. */
export const BOX_DAYS = [0, 1, 3, 7, 14, 30] as const;
const TOP_BOX = BOX_DAYS.length - 1;
/** A question known from the start skips the steps after a mistake. */
const KNOWN_BOX = 3;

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
 * The one schedule of repetitions: an answer in practice or at the practice exam and a rated card
 * all move the question here. A mistake comes back today, then after 1, 3, 7, 14 and 30 days;
 * a right answer before its day is good practice but moves nothing. Repetitions fall on whole days.
 */
export function rateCard(deck: CardDeck, questionId: string, topicId: string, rating: CardRating, at: Date): CardDeck {
  const old = deck.cards[questionId];
  const early = rating === "good" && old !== undefined && !isCardDue(old, at);
  const box = old?.box ?? 0;
  const nextBox = rating === "again" ? 0
    : rating === "hard" ? Math.max(1, box - 1)
    : old === undefined ? KNOWN_BOX
    : early ? box
    : Math.min(TOP_BOX, box + 1);
  return {
    cards: {
      ...deck.cards,
      [questionId]: {
        topicId,
        box: nextBox,
        reviews: (old?.reviews ?? 0) + 1,
        lapses: (old?.lapses ?? 0) + Number(rating === "again"),
        lastReviewedAt: at.toISOString(),
        dueAt: early ? old.dueAt : dueAfter(nextBox, at),
      },
    },
  };
}

const dueAfter = (box: number, at: Date): string => (box === 0 ? at : dayStart(at, BOX_DAYS[box])).toISOString();

/**
 * Answers saved before the schedule was common to everything have no card. They get the one
 * they would have now, so that old mistakes are not lost.
 */
export function withAnswers(deck: CardDeck, progress: QuestionProgress): CardDeck {
  const missing = Object.entries(progress.questions).filter(([id]) => deck.cards[id] === undefined);
  if (missing.length === 0) return deck;
  const cards = { ...deck.cards };
  for (const [id, attempt] of missing) {
    if (attempt.attempts === 0) continue;
    const at = new Date(attempt.lastAnsweredAt ?? 0);
    const box = attempt.lastWasCorrect === false ? 0 : attempt.incorrectAttempts > 0 && attempt.consecutiveCorrect < 2 ? 1 : KNOWN_BOX;
    cards[id] = {
      topicId: attempt.topicId,
      box,
      reviews: attempt.attempts,
      lapses: attempt.incorrectAttempts,
      lastReviewedAt: at.toISOString(),
      dueAt: dueAfter(box, at),
    };
  }
  return { cards };
}

/** A mistake is put right by right answers on two different days, not by one lucky guess. */
export const isOpenMistake = (card: CardRecord | undefined): boolean => card !== undefined && card.lapses > 0 && card.box < 2;
/** Remembered after a week or longer. */
export const isMastered = (card: CardRecord | undefined): boolean => card !== undefined && card.box > KNOWN_BOX;

const oldestFirst = (deck: CardDeck) => (a: string, b: string) => (deck.cards[a]?.dueAt ?? "").localeCompare(deck.cards[b]?.dueAt ?? "") || a.localeCompare(b);

/** Questions whose time has come, the longest waiting first. */
export const dueQuestions = (deck: CardDeck, now: Date): string[] =>
  Object.keys(deck.cards).filter((id) => isCardDue(deck.cards[id]!, now)).sort(oldestFirst(deck));

/** Mistakes that are not put right yet, the oldest first; some of them wait for their day. */
export const openMistakes = (deck: CardDeck): string[] =>
  Object.keys(deck.cards).filter((id) => isOpenMistake(deck.cards[id])).sort(oldestFirst(deck));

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
  const byDue = oldestFirst(deck);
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
