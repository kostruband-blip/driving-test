import type { QuestionProgress } from "../progress/questions.ts";
import { weakTopics } from "../progress/readiness.ts";
import { shuffle } from "../random.ts";
import { type CardDeck, dueQuestions, isMastered } from "./cards.ts";
import type { PoolItem } from "./training.ts";

export const LESSON_SIZE = 20;
/** Repetitions do not crowd out everything new, unless there is nothing new. */
const MOST_DUE = 12;
const FROM_WEAK = 3;

export interface Lesson {
  /** Question ids in the order to ask them. */
  ids: string[];
  due: number;
  weak: number;
  fresh: number;
}

/**
 * One lesson of the "just study" button: questions whose time has come, a few from the topics
 * where the learner is mistaken most often, and new ones in the order of the topics.
 */
export function buildLesson(
  pool: readonly PoolItem[],
  deck: CardDeck,
  progress: QuestionProgress,
  now: Date,
  random: () => number = Math.random,
): Lesson {
  const inBank = new Set(pool.map((item) => item.question.id));
  const due = dueQuestions(deck, now).filter((id) => inBank.has(id));
  const waiting = new Set(due);
  const weakIds = new Set(weakTopics(progress).map((topic) => topic.topicId));
  const isFresh = (item: PoolItem) => deck.cards[item.question.id] === undefined;
  const weak = pool.filter((item) => weakIds.has(item.topicId) && !waiting.has(item.question.id) && !isMastered(deck.cards[item.question.id]));
  // A new question of a weak topic teaches more than one that was right yesterday.
  const weakOrder = [...shuffle(weak.filter(isFresh), random), ...shuffle(weak.filter((item) => !isFresh(item)), random)].map((item) => item.question.id);
  const chosenWeak = weakOrder.slice(0, FROM_WEAK);
  const taken = new Set(chosenWeak);
  const fresh = pool.filter((item) => isFresh(item) && !taken.has(item.question.id)).map((item) => item.question.id);

  const dueCount = Math.min(due.length, Math.max(MOST_DUE, LESSON_SIZE - chosenWeak.length - fresh.length));
  const freshCount = Math.min(fresh.length, LESSON_SIZE - chosenWeak.length - dueCount);
  const ids = [...due.slice(0, dueCount), ...chosenWeak, ...fresh.slice(0, freshCount)];
  return { ids: shuffle(ids, random), due: dueCount, weak: chosenWeak.length, fresh: freshCount };
}
