import { z } from "zod";

import { topicIdSchema } from "../content/common.ts";
import type { Question } from "../content/schema.ts";
import type { Favorites } from "../progress/favorites.ts";
import type { QuestionAttempt, QuestionProgress } from "../progress/questions.ts";
import { shuffle } from "../random.ts";
import { type CardDeck, isOpenMistake } from "./cards.ts";

export const TRAINING_SOURCES = ["all", "unseen", "errors", "hard", "favorites"] as const;
export type TrainingSource = (typeof TRAINING_SOURCES)[number];

export const TRAINING_COUNTS = [10, 20, 50, 100] as const;

export const trainingConfigSchema = z.object({
  /** Empty: every topic. */
  topicIds: z.array(topicIdSchema),
  source: z.enum(TRAINING_SOURCES),
  order: z.enum(["random", "sequential"]),
  /** null: every matching question. */
  count: z.number().int().positive().nullable(),
}).strict();
export type TrainingConfig = z.infer<typeof trainingConfigSchema>;

export const TRAINING_PRESETS = {
  random: { topicIds: [], source: "all", order: "random", count: 20 },
  unseen: { topicIds: [], source: "unseen", order: "sequential", count: 20 },
  hard: { topicIds: [], source: "hard", order: "random", count: 20 },
  intensive: { topicIds: [], source: "all", order: "random", count: 100 },
  errors: { topicIds: [], source: "errors", order: "random", count: 20 },
  favorites: { topicIds: [], source: "favorites", order: "sequential", count: null },
} as const satisfies Record<string, TrainingConfig>;
export type TrainingPreset = keyof typeof TRAINING_PRESETS;

/** One unfinished or finished training; the questions stay fixed after the start. */
export const trainingSessionSchema = z.object({
  id: z.string().min(1),
  config: trainingConfigSchema,
  questionIds: z.array(z.string().min(1)).min(1),
  /** question id -> 1-based chosen option */
  answers: z.record(z.string(), z.number().int().positive()),
  /** Cards whose answer was looked at without choosing one. */
  revealed: z.array(z.string()).optional(),
  startedAt: z.iso.datetime(),
}).strict().refine((session) => [...Object.keys(session.answers), ...(session.revealed ?? [])].every((id) => session.questionIds.includes(id)), {
  message: "an answer belongs to a question outside this training",
});
export type TrainingSession = z.infer<typeof trainingSessionSchema>;

export const answeredCount = (session: TrainingSession): number =>
  new Set([...Object.keys(session.answers), ...(session.revealed ?? [])]).size;
export const isTrainingFinished = (session: TrainingSession): boolean => answeredCount(session) === session.questionIds.length;

export interface PoolItem {
  question: Question;
  topicId: string;
}

interface History {
  progress: QuestionProgress;
  /** The schedule of repetitions: it knows which mistakes are still open. */
  deck: CardDeck;
  favorites: Favorites;
}

/** Missed at least twice: more than one slip, whether or not it was corrected later. */
export const isHardQuestion = (attempt: QuestionAttempt | undefined): boolean => (attempt?.incorrectAttempts ?? 0) >= 2;

const errorRate = (attempt: QuestionAttempt | undefined) => (attempt ? attempt.incorrectAttempts / attempt.attempts : 0);

/** Every question the settings allow, in bank order. */
export function matchingQuestions(pool: readonly PoolItem[], config: Pick<TrainingConfig, "topicIds" | "source">, { progress, deck, favorites }: History): PoolItem[] {
  const topics = new Set(config.topicIds);
  return pool.filter(({ question, topicId }) => {
    if (topics.size > 0 && !topics.has(topicId)) return false;
    const attempt = progress.questions[question.id];
    switch (config.source) {
      case "all":
        return true;
      case "unseen":
        return attempt === undefined && deck.cards[question.id] === undefined;
      case "errors":
        return isOpenMistake(deck.cards[question.id]);
      case "hard":
        return isHardQuestion(attempt);
      case "favorites":
        return question.id in favorites.questions;
    }
  });
}

/** The questions of a new training. Asking for more than there are returns what there is. */
export function selectTraining(pool: readonly PoolItem[], config: TrainingConfig, history: History, random: () => number = Math.random): string[] {
  const matching = matchingQuestions(pool, config, history);
  const limit = config.count ?? matching.length;
  // The hardest questions must not lose their place to chance.
  const candidates = config.source === "hard"
    ? [...matching].sort((a, b) => errorRate(history.progress.questions[b.question.id]) - errorRate(history.progress.questions[a.question.id])).slice(0, limit)
    : matching;
  if (config.order === "random") return shuffle([...candidates], random).slice(0, limit).map((item) => item.question.id);
  const chosen = new Set(candidates.slice(0, limit));
  return matching.filter((item) => chosen.has(item)).map((item) => item.question.id);
}
