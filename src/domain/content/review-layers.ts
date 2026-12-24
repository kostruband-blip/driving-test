import { z } from "zod";

import { isoDateSchema } from "./common.ts";

/** Human-owned review state for an imported source question. Missing records are unreviewed. */
export const reviewStateSchema = z.enum([
  "unreviewed",
  "review_pending",
  "reviewed_current",
  "outdated",
  "withdrawn",
]);

export const questionReviewSchema = z.object({
  questionId: z.string().regex(/^ua:q:\d+(?:\.\d+)?-\d+$/),
  state: reviewStateSchema,
  reviewedAt: isoDateSchema.optional(),
  reviewer: z.string().min(1).optional(),
  pdrEdition: isoDateSchema.optional(),
  sourceIds: z.array(z.string()).default([]),
  note: z.string().optional(),
}).strict().superRefine((record, ctx) => {
  if (record.state === "reviewed_current" && (!record.reviewedAt || !record.reviewer || !record.pdrEdition)) {
    ctx.addIssue({ code: "custom", message: "reviewed_current requires reviewedAt, reviewer and pdrEdition" });
  }
});

export const reviewLayerSchema = z.object({
  schemaVersion: z.literal(1),
  jurisdictionId: z.literal("ua"),
  records: z.array(questionReviewSchema),
}).strict().superRefine((layer, ctx) => {
  const ids = new Set<string>();
  for (const [index, record] of layer.records.entries()) {
    if (ids.has(record.questionId)) ctx.addIssue({ code: "custom", path: ["records", index, "questionId"], message: "duplicate question review" });
    ids.add(record.questionId);
  }
});

export const correctionSchema = z.object({
  id: z.string().min(1),
  questionId: z.string().regex(/^ua:q:\d+(?:\.\d+)?-\d+$/),
  field: z.enum(["text", "option", "answer", "image", "explanation"]),
  /** SHA-256 of the untouched imported question snapshot to which this patch applies. */
  baseContentHash: z.string().regex(/^[a-f0-9]{64}$/),
  validFrom: isoDateSchema,
  validUntil: isoDateSchema.optional(),
  patch: z.record(z.string(), z.unknown()),
  reason: z.string().min(1),
  sourceIds: z.array(z.string()).min(1),
  reviewedBy: z.string().min(1),
  reviewedAt: isoDateSchema,
}).strict().superRefine((record, ctx) => {
  if (record.validUntil && record.validUntil < record.validFrom) {
    ctx.addIssue({ code: "custom", path: ["validUntil"], message: "validUntil precedes validFrom" });
  }
});

export const correctionsLayerSchema = z.object({
  schemaVersion: z.literal(1),
  jurisdictionId: z.literal("ua"),
  corrections: z.array(correctionSchema),
}).strict().superRefine((layer, ctx) => {
  const ids = new Set<string>();
  for (const [index, correction] of layer.corrections.entries()) {
    if (ids.has(correction.id)) ctx.addIssue({ code: "custom", path: ["corrections", index, "id"], message: "duplicate correction id" });
    ids.add(correction.id);
  }
});

export const languageVersionSchema = z.object({
  questionId: z.string().regex(/^ua:q:\d+(?:\.\d+)?-\d+$/),
  language: z.string().regex(/^[a-z]{2,3}(?:-[A-Z]{2})?$/),
  version: z.number().int().positive(),
  translatedAt: isoDateSchema,
  translator: z.string().min(1),
  /** `published`: shown by a decision of the project owner; it does not claim a translator's or specialist's review. */
  reviewState: z.enum(["draft", "review_pending", "published", "approved", "rejected"]),
  translatedText: z.string().min(1),
  translatedOptions: z.array(z.string().min(1)).min(2).max(5),
  sourceIds: z.array(z.string()).min(1),
}).strict();

export const languageLayerSchema = z.object({
  schemaVersion: z.literal(1),
  jurisdictionId: z.literal("ua"),
  records: z.array(languageVersionSchema),
}).strict().superRefine((layer, ctx) => {
  const keys = new Set<string>();
  for (const [index, record] of layer.records.entries()) {
    const key = `${record.questionId}:${record.language}:${record.version}`;
    if (keys.has(key)) ctx.addIssue({ code: "custom", path: ["records", index], message: "duplicate language version" });
    keys.add(key);
  }
});

export type ReviewState = z.infer<typeof reviewStateSchema>;
export type QuestionReview = z.infer<typeof questionReviewSchema>;
export type QuestionCorrection = z.infer<typeof correctionSchema>;
export type QuestionLanguageVersion = z.infer<typeof languageVersionSchema>;

/** Automated checks can flag or clear a pending/outdated state, never assert human verification. */
export function automatedReviewTransition(state: ReviewState): Exclude<ReviewState, "reviewed_current"> {
  if (state === "reviewed_current") throw new Error("Automation cannot assign reviewed_current; a named human reviewer is required.");
  return state;
}

/** Legacy/import metadata must never silently confer verification. */
export function assertNotAutomatedVerifiedCurrent(value: unknown): void {
  if (value === "verified_current") throw new Error('"verified_current" is not a valid review state.');
}
