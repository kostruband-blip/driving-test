import { z } from "zod";

import { jurisdictionIdSchema } from "../content/common.ts";
import { hasLinkedOptions } from "../content/linked-options.ts";
import type { Question, QuestionSet, Topic } from "../content/schema.ts";
import type { ExamGroup } from "./profile.ts";

export const examRunItemSchema = z.object({
  questionId: z.string().min(1),
  /** Original 1-based option indexes, in the display order for this exam run. */
  optionOrder: z.array(z.number().int().positive()).min(2).max(5),
  selectedOption: z.number().int().positive().optional(),
  isCorrect: z.boolean().optional(),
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
  deadlineAt: z.iso.datetime(),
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
  const items = selected.map(({ question }) => {
    const printed = question.options.map((_, index) => index + 1);
    return { questionId: question.id, optionOrder: hasLinkedOptions(question) ? printed : shuffle(printed, random) };
  });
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

export function answerExamRun(run: ExamRun, question: Question, displayedOption: number, now: Date): ExamRun {
  const expired = new Date(run.deadlineAt).getTime() <= now.getTime();
  if (run.status !== "active" || expired) return expired ? finishExamRun(run, now, "time") : run;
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

export function toggleExamReview(run: ExamRun, questionId: string): ExamRun {
  if (run.status !== "active") return run;
  const items = run.items.map((item) => item.questionId === questionId ? { ...item, markedForReview: !item.markedForReview } : item);
  return examRunSchema.parse({ ...run, items });
}

export function finishExamRun(run: ExamRun, now: Date, reason: "submitted" | "time" = "submitted"): ExamRun {
  if (run.status !== "active") return run;
  const correct = run.items.filter((item) => item.isCorrect === true).length;
  const mistakes = run.items.filter((item) => item.isCorrect === false).length;
  const unanswered = run.items.length - correct - mistakes;
  const timedOut = reason === "time" || new Date(run.deadlineAt).getTime() <= now.getTime();
  const passed = !timedOut && mistakes <= run.maxMistakes && unanswered === 0;
  const resultReason = passed ? "passed" : timedOut ? "time" : unanswered > 0 ? "unanswered" : "mistakes";
  return examRunSchema.parse({
    ...run,
    status: "completed",
    finishedAt: now.toISOString(),
    result: { passed, correct, mistakes, unanswered, reason: resultReason },
  });
}

/** How long the attempt took; an expired attempt never exceeds its limit. */
export function examDurationSeconds(run: ExamRun): number {
  const end = run.finishedAt ?? run.deadlineAt;
  return Math.min(run.timeLimitSec, Math.max(0, Math.round((new Date(end).getTime() - new Date(run.startedAt).getTime()) / 1000)));
}

export function remainingExamSeconds(run: ExamRun, now: Date): number {
  return Math.max(0, Math.ceil((new Date(run.deadlineAt).getTime() - now.getTime()) / 1000));
}

export function shuffle<T>(values: T[], random: () => number): T[] {
  for (let index = values.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [values[index], values[other]] = [values[other]!, values[index]!];
  }
  return values;
}

export function flattenQuestionSets(sets: readonly QuestionSet[], jurisdictionId: string, categoryCode: string, topics: readonly Topic[] = []): ExamQuestionPool {
  const groups = new Map(topics.map((topic) => [topic.id, topic.examGroup]));
  return sets.flatMap((set) => {
    const group = groups.get(set.topicId);
    return set.questions.map((question) => ({ question, jurisdictionId, categoryCode, ...(group ? { group } : {}) }));
  });
}
