import type { ExamRun } from "../exam/run.ts";
import type { CardDeck } from "../learning/cards.ts";
import { isCardDue, openMistakes } from "../learning/cards.ts";
import type { QuestionProgress } from "./questions.ts";
import { type TopicRuns, unfinishedTopic } from "./topic-runs.ts";

/** How many of the latest practice exams the estimate looks at, and how many it needs at least. */
export const EXAMS_CONSIDERED = 5;
export const EXAMS_NEEDED = 3;

export type ReadinessLevel = "unknown" | "notYet" | "close" | "ready";

export interface Readiness {
  level: ReadinessLevel;
  /** The latest finished practice exams that were counted. */
  exams: number;
  passed: number;
  /** Mistakes and unanswered questions per exam; null without exams. */
  averageMistakes: number | null;
  /** Of ten such exams, about how many would be passed; null until there are enough exams. */
  passOfTen: number | null;
}

/** The chance of at most `max` wrong answers out of `count`, when each one is right with probability `right`. */
export function passChance(right: number, count: number, max: number): number {
  let term = right ** count;
  let sum = term;
  for (let wrong = 1; wrong <= max; wrong += 1) {
    term *= ((count - wrong + 1) / wrong) * ((1 - right) / right);
    sum += term;
  }
  return Math.min(1, sum);
}

/**
 * An estimate from the learner's own practice exams, never a promise. "ready" asks for three
 * passed exams in a row: the last ones say more than the average of all.
 */
export function assessReadiness(history: readonly ExamRun[]): Readiness {
  const runs = history
    .filter((run) => run.status === "completed" && run.result)
    .sort((a, b) => (b.finishedAt ?? "").localeCompare(a.finishedAt ?? ""))
    .slice(0, EXAMS_CONSIDERED);
  const passed = runs.filter((run) => run.result!.passed).length;
  if (runs.length === 0) return { level: "unknown", exams: 0, passed: 0, averageMistakes: null, passOfTen: null };
  const questions = runs.reduce((sum, run) => sum + run.items.length, 0);
  const right = runs.reduce((sum, run) => sum + run.result!.correct, 0);
  const averageMistakes = (questions - right) / runs.length;
  if (runs.length < EXAMS_NEEDED) return { level: "unknown", exams: runs.length, passed, averageMistakes, passOfTen: null };
  const { questionCount, maxMistakes } = runs[0]!;
  // One imaginary right and one wrong answer keep a short perfect streak from promising certainty.
  const passOfTen = Math.round(passChance((right + 1) / (questions + 2), questionCount, maxMistakes) * 10);
  const lastPassed = runs.slice(0, EXAMS_NEEDED).every((run) => run.result!.passed);
  const level = lastPassed ? "ready" : passed > 0 || averageMistakes <= maxMistakes * 2 ? "close" : "notYet";
  return { level, exams: runs.length, passed, averageMistakes, passOfTen };
}

export interface WeakTopic {
  topicId: string;
  answered: number;
  wrong: number;
}

const ENOUGH_ANSWERS = 5;

/** Topics where the last answer to a question is wrong most often; a handful of answers proves nothing. */
export function weakTopics(progress: QuestionProgress, limit = 5): WeakTopic[] {
  const topics = new Map<string, WeakTopic>();
  for (const record of Object.values(progress.questions)) {
    const row = topics.get(record.topicId) ?? { topicId: record.topicId, answered: 0, wrong: 0 };
    topics.set(record.topicId, { ...row, answered: row.answered + 1, wrong: row.wrong + Number(record.lastWasCorrect === false) });
  }
  return [...topics.values()]
    .filter((topic) => topic.answered >= ENOUGH_ANSWERS && topic.wrong > 0)
    .sort((a, b) => b.wrong / b.answered - a.wrong / a.answered || b.wrong - a.wrong || a.topicId.localeCompare(b.topicId))
    .slice(0, limit);
}

export type StudyStep =
  | { kind: "errors"; count: number }
  | { kind: "resume"; topicId: string; done: number; total: number }
  | { kind: "weak"; topicId: string; wrong: number; answered: number }
  | { kind: "exam" };

export const STEPS_PER_DAY = 3;

/**
 * What else to do today besides the mixed lesson: only the mistakes, the topic left half-way, the
 * weakest topic. A practice exam comes last, or first once most of the bank has been seen;
 * one a day is enough.
 */
export function studyPlan({ progress, cards, runs, history, counts, now }: {
  progress: QuestionProgress;
  cards: CardDeck;
  runs: TopicRuns;
  history: readonly ExamRun[];
  /** topic id -> number of questions */
  counts: Readonly<Record<string, number>>;
  now: Date;
}): StudyStep[] {
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
  if (total === 0) return [];
  const steps: StudyStep[] = [];
  const errors = openMistakes(cards).filter((id) => isCardDue(cards.cards[id]!, now)).length;
  if (errors > 0) steps.push({ kind: "errors", count: errors });
  const open = unfinishedTopic(runs, counts);
  if (open) steps.push({ kind: "resume", ...open });
  const weak = weakTopics(progress).find((topic) => topic.topicId !== open?.topicId);
  if (weak) steps.push({ kind: "weak", topicId: weak.topicId, wrong: weak.wrong, answered: weak.answered });
  const examToday = history.some((run) => run.finishedAt !== undefined && new Date(run.finishedAt).toDateString() === now.toDateString());
  const exam: StudyStep[] = examToday ? [] : [{ kind: "exam" }];
  const ordered = Object.keys(cards.cards).length * 2 >= total ? [...exam, ...steps] : [...steps, ...exam];
  return ordered.slice(0, STEPS_PER_DAY);
}
