import { z } from "zod";

import { topicIdSchema } from "../content/common.ts";

export const questionAttemptSchema = z.object({
  topicId: topicIdSchema,
  attempts: z.number().int().nonnegative(),
  correctAttempts: z.number().int().nonnegative(),
  incorrectAttempts: z.number().int().nonnegative(),
  consecutiveCorrect: z.number().int().nonnegative(),
  lastChoice: z.number().int().positive().optional(),
  lastAnsweredAt: z.iso.datetime().optional(),
  lastWasCorrect: z.boolean().optional(),
}).strict().refine((record) => record.correctAttempts + record.incorrectAttempts === record.attempts, {
  message: "attempt totals must equal correct plus incorrect",
});

export const questionProgressSchema = z.object({
  questions: z.record(z.string(), questionAttemptSchema),
}).strict();

export type QuestionAttempt = z.infer<typeof questionAttemptSchema>;
export type QuestionProgress = z.infer<typeof questionProgressSchema>;

export const emptyQuestionProgress = (): QuestionProgress => ({ questions: {} });

export function recordQuestionAttempt(
  progress: QuestionProgress,
  questionId: string,
  topicId: string,
  choice: number,
  correct: boolean,
  at: Date,
): QuestionProgress {
  const old = progress.questions[questionId] ?? {
    topicId,
    attempts: 0,
    correctAttempts: 0,
    incorrectAttempts: 0,
    consecutiveCorrect: 0,
  };
  return {
    questions: {
      ...progress.questions,
      [questionId]: {
        topicId,
        attempts: old.attempts + 1,
        correctAttempts: old.correctAttempts + Number(correct),
        incorrectAttempts: old.incorrectAttempts + Number(!correct),
        consecutiveCorrect: correct ? old.consecutiveCorrect + 1 : 0,
        lastChoice: choice,
        lastAnsweredAt: at.toISOString(),
        lastWasCorrect: correct,
      },
    },
  };
}

/** The errors list clears after two consecutive correct answers, not one lucky guess. */
export function isQuestionMastered(attempt: QuestionAttempt | undefined): boolean {
  return (attempt?.consecutiveCorrect ?? 0) >= 2;
}

export function questionsToReview(progress: QuestionProgress): string[] {
  return Object.entries(progress.questions)
    .filter(([, attempt]) => attempt.incorrectAttempts > 0 && !isQuestionMastered(attempt))
    .sort(([, a], [, b]) => (a.lastAnsweredAt ?? "").localeCompare(b.lastAnsweredAt ?? ""))
    .map(([questionId]) => questionId);
}
