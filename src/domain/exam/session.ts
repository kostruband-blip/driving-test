import { z } from "zod";

import { jurisdictionIdSchema } from "../content/common.ts";

/**
 * The part of an exam session needed to warn before leaving it.
 * The exam engine (stage D) extends this with questions and answers.
 */
export const examSessionSchema = z.object({
  id: z.string(),
  jurisdictionId: jurisdictionIdSchema,
  categoryCode: z.string(),
  startedAt: z.iso.datetime(),
  deadlineAt: z.iso.datetime(),
  /** The clock stands still, so the deadline does not count. */
  pausedAt: z.iso.datetime().optional(),
  finishedAt: z.iso.datetime().optional(),
});
export type ExamSession = z.infer<typeof examSessionSchema>;

export const isActiveExam = (session: ExamSession, now: Date): boolean =>
  session.finishedAt === undefined && (session.pausedAt !== undefined || new Date(session.deadlineAt).getTime() > now.getTime());
