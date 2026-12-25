import { z } from "zod";

import { jurisdictionIdSchema } from "../content/common.ts";
import { optionOrder } from "../content/option-order.ts";
import type { Question, QuestionSet, Topic } from "../content/schema.ts";
import { shuffle } from "../random.ts";
import type { ExamGroup } from "./profile.ts";

export const examRunItemSchema = z.object({
  questionId: z.string().min(1),
  /** Original 1-based option indexes, in the display order for this exam run. */
  optionOrder: z.array(z.number().int().positive()).min(2).max(5),
  selectedOption: z.number().int().positive().optional(),
  isCorrect: z.boolean().optional(),
  /** Written by earlier versions; kept so that their saved runs stay readable. */
  markedForReview: z.boolean().default(false),
}).strict().superRefine((item, ctx) => {
  if (new Set(item.optionOrder).size !== item.optionOrder.length) {
    ctx.addIssue({ code: "custom", path: ["optionOrder"], message: "option order must not contain duplicates" });
  }
  if (item.selectedOption !== undefined && !item.optionOrder.includes(item.selectedOption)) {
    ctx.addIssue({ code: "custom", path: ["selectedOption"], message: "selected option is not in the exam order" });
  }
  if ((item.selectedOption === undefined) !== (item.isCorrect === undefined)) {
    ctx.addIssue({ code: "custom", path: ["isCorrect"], message: "answer and grading state must be stored together" });
  }
});

export const examRunSchema = z.object({
  id: z.string().min(1),
  jurisdictionId: jurisdictionIdSchema,
  categoryCode: z.string().min(1),
  questionCount: z.number().int().positive(),
  timeLimitSec: z.number().int().positive(),
  maxMistakes: z.number().int().nonnegative(),
  startedAt: z.iso.datetime(),
  /** Moves forward by the length of every pause. */
  deadlineAt: z.iso.datetime(),
  /** Set while the clock stands still. */
  pausedAt: z.iso.datetime().optional(),
  status: z.enum(["active", "completed"]),
  items: z.array(examRunItemSchema).min(1),
  finishedAt: z.iso.datetime().optional(),
  result: z.object({
    passed: z.boolean(),
    correct: z.number().int().nonnegative(),
    mistakes: z.number().int().nonnegative(),
    unanswered: z.number().int().nonnegative(),
    reason: z.enum(["passed", "mistakes", "unanswered", "time"]),
  }).strict().optional(),
}).strict().superRefine((run, ctx) => {
  if (run.items.length !== run.questionCount) ctx.addIssue({ code: "custom", path: ["items"], message: "run item count differs from questionCount" });
  if (new Set(run.items.map((item) => item.questionId)).size !== run.items.length) {
    ctx.addIssue({ code: "custom", path: ["items"], message: "question IDs must be unique in a run" });
  }
  if (run.status === "completed" && (!run.finishedAt || !run.result)) {
    ctx.addIssue({ code: "custom", path: ["result"], message: "completed run requires a result and finish time" });
  }
  if (run.status === "completed" && run.pausedAt) {
    ctx.addIssue({ code: "custom", path: ["pausedAt"], message: "completed run cannot be paused" });
  }
  if (run.status === "active" && (run.finishedAt || run.result)) {
    ctx.addIssue({ code: "custom", path: ["result"], message: "active run cannot have a final result" });
  }
});

export type ExamRun = z.infer<typeof examRunSchema>;
export type ExamRunItem = z.infer<typeof examRunItemSchema>;
export type ExamQuestionPool = readonly { question: Question; jurisdictionId: string; categoryCode: string; group?: ExamGroup }[];
export type ExamComposition = readonly { group: ExamGroup; count: number }[];

export function createExamRun(
  pool: ExamQuestionPool,
  args: { id: string; jurisdictionId: string; categoryCode: string; questionCount: number; timeLimitSec: number; maxMistakes: number; now: Date; random?: () => number; composition?: ExamComposition },
): ExamRun {
  if (args.jurisdictionId.length === 0) throw new Error("An exam requires a jurisdiction.");
  const eligible = pool.filter((entry) => entry.jurisdictionId === args.jurisdictionId && entry.categoryCode === args.categoryCode);
  if (eligible.length < args.questionCount) throw new Error(`Need ${args.questionCount} questions; only ${eligible.length} are eligible.`);
  const random = args.random ?? Math.random;
  const selected = args.composition
    ? shuffle(args.composition.flatMap(({ group, count }) => {
        const block = eligible.filter((entry) => entry.group === group);
        if (block.length < count) throw new Error(`Need ${count} questions of block "${group}"; only ${block.length} are eligible.`);
        return shuffle(block, random).slice(0, count);
      }), random)
    : shuffle([...eligible], random).slice(0, args.questionCount);
  const items = selected.map(({ question }) => ({ questionId: question.id, optionOrder: optionOrder(question, random) }));
  const startedAt = args.now.toISOString();
  return examRunSchema.parse({
    id: args.id,
    jurisdictionId: args.jurisdictionId,
    categoryCode: args.categoryCode,
    questionCount: args.questionCount,
    timeLimitSec: args.timeLimitSec,
    maxMistakes: args.maxMistakes,
    startedAt,
    deadlineAt: new Date(args.now.getTime() + args.timeLimitSec * 1000).toISOString(),
    status: "active",
    items,
  });
}

/** The clock of a paused run stands at the moment of the pause. */
const clockOf = (run: ExamRun, now: Date): number => (run.pausedAt ? new Date(run.pausedAt) : now).getTime();
const isExpired = (run: ExamRun, now: Date): boolean => new Date(run.deadlineAt).getTime() <= clockOf(run, now);

export function pauseExamRun(run: ExamRun, now: Date): ExamRun {
  if (run.status !== "active" || run.pausedAt || isExpired(run, now)) return run;
  return examRunSchema.parse({ ...run, pausedAt: now.toISOString() });
}

export function resumeExamRun(run: ExamRun, now: Date): ExamRun {
  if (!run.pausedAt) return run;
  const { pausedAt, ...rest } = run;
  const paused = Math.max(0, now.getTime() - new Date(pausedAt).getTime());
  return examRunSchema.parse({ ...rest, deadlineAt: new Date(new Date(run.deadlineAt).getTime() + paused).toISOString() });
}

/** The next question without an answer, going round from the last to the first; null when no other is left. */
export function nextUnanswered(run: ExamRun, from: number): number | null {
  const { length } = run.items;
  for (let step = 1; step < length; step += 1) {
    const index = (from + step) % length;
    if (run.items[index]!.selectedOption === undefined) return index;
  }
  return null;
}

export function answerExamRun(run: ExamRun, question: Question, displayedOption: number, now: Date): ExamRun {
  if (isExpired(run, now)) return finishExamRun(run, now, "time");
  if (run.status !== "active" || run.pausedAt) return run;
  const item = run.items.find((candidate) => candidate.questionId === question.id);
  if (!item) return run;
  if (item.selectedOption === item.optionOrder[displayedOption - 1]) return run;
  const sourceOption = item.optionOrder[displayedOption - 1];
  if (sourceOption === undefined) throw new Error("Displayed option is outside this exam run's order.");
  const items = run.items.map((candidate) => candidate.questionId === question.id
    ? { ...candidate, selectedOption: sourceOption, isCorrect: sourceOption === question.answer }
    : candidate);
  return examRunSchema.parse({ ...run, items });
}

export function finishExamRun(current: ExamRun, now: Date, reason: "submitted" | "time" = "submitted"): ExamRun {
  if (current.status !== "active") return current;
  const run = resumeExamRun(current, now);
  const correct = run.items.filter((item) => item.isCorrect === true).length;
  const mistakes = run.items.filter((item) => item.isCorrect === false).length;
  const unanswered = run.items.length - correct - mistakes;
  const timedOut = reason === "time" || isExpired(run, now);
  const passed = !timedOut && mistakes <= run.maxMistakes && unanswered === 0;
  const resultReason = passed ? "passed" : timedOut ? "time" : unanswered > 0 ? "unanswered" : "mistakes";
  return examRunSchema.parse({
    ...run,
    status: "completed",
    finishedAt: now.toISOString(),
    result: { passed, correct, mistakes, unanswered, reason: resultReason },
  });
}

/** How long the attempt took without its pauses; an expired attempt never exceeds its limit. */
export function examDurationSeconds(run: ExamRun): number {
  const end = run.finishedAt ?? run.deadlineAt;
  const unused = Math.round((new Date(run.deadlineAt).getTime() - new Date(end).getTime()) / 1000);
  return Math.min(run.timeLimitSec, Math.max(0, run.timeLimitSec - unused));
}

export function remainingExamSeconds(run: ExamRun, now: Date): number {
  return Math.max(0, Math.ceil((new Date(run.deadlineAt).getTime() - clockOf(run, now)) / 1000));
}

export function flattenQuestionSets(sets: readonly QuestionSet[], jurisdictionId: string, categoryCode: string, topics: readonly Topic[] = []): ExamQuestionPool {
  const groups = new Map(topics.map((topic) => [topic.id, topic.examGroup]));
  return sets.flatMap((set) => {
    const group = groups.get(set.topicId);
    return set.questions.map((question) => ({ question, jurisdictionId, categoryCode, ...(group ? { group } : {}) }));
  });
}
