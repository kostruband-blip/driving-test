import { z } from "zod";

import { isoDateSchema, jurisdictionIdSchema, statusSchema } from "../content/common.ts";

export const examGroupSchema = z.enum(["rules", "safety", "vehicle", "firstAid"]);
export type ExamGroup = z.infer<typeof examGroupSchema>;

/** Exam parameters are data with a source and a verification date, never constants in code. */
export const examProfileSchema = z
  .object({
    id: z.string(),
    version: z.number().int().positive(),
    jurisdictionId: jurisdictionIdSchema,
    categoryId: z.string(),
    questionCount: z.number().int().positive(),
    timeLimitSec: z.number().int().positive(),
    pass: z.discriminatedUnion("kind", [
      z.object({
        kind: z.literal("maxMistakes"),
        max: z.number().int().nonnegative(),
        unansweredAtTimeout: z.enum(["fail", "countAsMistake"]),
      }),
      z.object({ kind: z.literal("minCorrect"), min: z.number().int().positive() }),
    ]),
    composition: z
      .object({
        groups: z.array(z.object({ group: examGroupSchema, count: z.number().int().positive() })),
        /** Whether it is known which bank sections feed each group. */
        mappingStatus: z.enum(["verified", "unverified"]),
      })
      .optional(),
    options: z.object({
      min: z.number().int().min(2),
      max: z.number().int().min(2),
      correct: z.literal(1),
      shuffle: z.boolean(),
    }),
    retakeAfterDays: z.number().int().positive().optional(),
    sourceIds: z.array(z.string()).min(1),
    verifiedAt: isoDateSchema,
    status: statusSchema,
  })
  .refine(
    (p) => !p.composition || p.composition.groups.reduce((n, g) => n + g.count, 0) === p.questionCount,
    { error: "composition counts must add up to questionCount" },
  );

export type ExamProfile = z.infer<typeof examProfileSchema>;
