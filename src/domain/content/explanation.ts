import { z } from "zod";

import { isoDateSchema, localizedSchema } from "./common.ts";
import { officialRefSchema } from "./schema.ts";

const visualEvidenceSchema = z.object({
  sourceId: z.string().min(1),
  sourcePage: z.number().int().positive(),
  comparison: z.enum(["matched", "uncertain", "mismatch"]),
  rightsStatus: z.enum(["unresolved", "cleared", "not_applicable"]),
}).strict();

const claimReferenceSchema = z.object({
  claimId: z.string().regex(/^(shortConclusion|explanation|visualAnalysis|practicalExample|commonMistake|option-[1-5])$/),
  references: z.array(officialRefSchema).min(1),
}).strict();

export const questionExplanationSchema = z.object({
  questionId: z.string().regex(/^ua:q:\d+(?:\.\d+)?-\d+$/),
  state: z.enum(["draft", "fact_check_pending", "human_review_pending", "approved", "rejected"]),
  version: z.number().int().positive(),
  draftedAt: isoDateSchema,
  sourceEdition: isoDateSchema,
  shortConclusion: localizedSchema,
  explanation: localizedSchema,
  visualAnalysis: localizedSchema,
  practicalExample: localizedSchema,
  commonMistake: localizedSchema,
  visualEvidence: visualEvidenceSchema,
  /** Covers the correct option and explains why each distractor is not correct. */
  optionReasons: z.array(z.object({ option: z.number().int().positive(), reason: localizedSchema }).strict()).min(2).max(5),
  /** Citation map: every prose block and each answer-option rationale gets its own references. */
  claimReferences: z.array(claimReferenceSchema).min(6).max(10),
  references: z.array(officialRefSchema).min(1),
  reviewedBy: z.string().min(1).optional(),
  reviewedAt: isoDateSchema.optional(),
}).strict().superRefine((record, ctx) => {
  if (record.state === "approved" && (!record.reviewedBy || !record.reviewedAt)) {
    ctx.addIssue({ code: "custom", path: ["reviewedBy"], message: "approved explanation requires a named reviewer and date" });
  }
  if (record.state === "approved" && (record.visualEvidence.comparison !== "matched" || record.visualEvidence.rightsStatus === "unresolved")) {
    ctx.addIssue({ code: "custom", path: ["visualEvidence"], message: "approval requires a matched visual and a resolved rights status" });
  }
  const options = record.optionReasons.map((item) => item.option);
  if (new Set(options).size !== options.length) {
    ctx.addIssue({ code: "custom", path: ["optionReasons"], message: "duplicate option reason" });
  }
});

export const questionExplanationSetSchema = z.object({
  schemaVersion: z.literal(1),
  jurisdictionId: z.literal("ua"),
  explanations: z.array(questionExplanationSchema),
}).strict().superRefine((set, ctx) => {
  const ids = new Set<string>();
  for (const [index, explanation] of set.explanations.entries()) {
    if (ids.has(explanation.questionId)) ctx.addIssue({ code: "custom", path: ["explanations", index], message: "duplicate question explanation" });
    ids.add(explanation.questionId);
  }
});

export type QuestionExplanation = z.infer<typeof questionExplanationSchema>;
