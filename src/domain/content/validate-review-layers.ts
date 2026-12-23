import type { z } from "zod";

import {
  correctionsLayerSchema,
  languageLayerSchema,
  reviewLayerSchema,
  type QuestionCorrection,
} from "./review-layers.ts";

export type ReviewLayersInput = {
  reviewStatus: unknown;
  corrections: unknown;
  languages: unknown;
  questionIds: ReadonlySet<string>;
  optionCounts?: ReadonlyMap<string, number>;
  sourceIds: ReadonlySet<string>;
};

export function validateReviewLayers(input: ReviewLayersInput): string[] {
  const issues: string[] = [];
  const reviews = reviewLayerSchema.safeParse(input.reviewStatus);
  const corrections = correctionsLayerSchema.safeParse(input.corrections);
  const languages = languageLayerSchema.safeParse(input.languages);
  if (!reviews.success) issues.push(...formatZodIssues("review status", reviews.error));
  if (!corrections.success) issues.push(...formatZodIssues("corrections", corrections.error));
  if (!languages.success) issues.push(...formatZodIssues("language versions", languages.error));
  if (!reviews.success || !corrections.success || !languages.success) return issues;

  for (const record of reviews.data.records) {
    if (!input.questionIds.has(record.questionId)) issues.push(`review status: unknown question ${record.questionId}`);
    for (const id of record.sourceIds) if (!input.sourceIds.has(id)) issues.push(`${record.questionId}: unknown source ${id}`);
  }
  const correctionRecords: QuestionCorrection[] = corrections.data.corrections;
  const activeByQuestion = new Map<string, QuestionCorrection[]>();
  for (const correction of correctionRecords) {
    if (!input.questionIds.has(correction.questionId)) issues.push(`corrections: unknown question ${correction.questionId}`);
    for (const id of correction.sourceIds) if (!input.sourceIds.has(id)) issues.push(`${correction.id}: unknown source ${id}`);
    const list = activeByQuestion.get(correction.questionId) ?? [];
    list.push(correction);
    activeByQuestion.set(correction.questionId, list);
  }
  for (const [questionId, records] of activeByQuestion) {
    const byField = new Map<string, QuestionCorrection[]>();
    for (const record of records) {
      const list = byField.get(record.field) ?? [];
      list.push(record);
      byField.set(record.field, list);
    }
    for (const [field, fieldRecords] of byField) {
      for (let i = 0; i < fieldRecords.length; i++) for (let j = i + 1; j < fieldRecords.length; j++) {
        const a = fieldRecords[i]!;
        const b = fieldRecords[j]!;
        const aEnd = a.validUntil ?? "9999-12-31";
        const bEnd = b.validUntil ?? "9999-12-31";
        if (a.validFrom <= bEnd && b.validFrom <= aEnd) {
          issues.push(`${questionId}: overlapping versioned corrections for ${field} (${a.id}, ${b.id})`);
        }
      }
    }
  }
  for (const record of languages.data.records) {
    if (!input.questionIds.has(record.questionId)) issues.push(`language versions: unknown question ${record.questionId}`);
    const expectedOptions = input.optionCounts?.get(record.questionId);
    if (expectedOptions !== undefined && record.translatedOptions.length !== expectedOptions) {
      issues.push(`${record.questionId}: translation has ${record.translatedOptions.length} options, original has ${expectedOptions}`);
    }
    for (const id of record.sourceIds) if (!input.sourceIds.has(id)) issues.push(`${record.questionId}: unknown translation source ${id}`);
  }
  return issues;
}

function formatZodIssues(name: string, error: z.ZodError): string[] {
  return error.issues.map((issue) => `${name}${issue.path.length ? `.${issue.path.join(".")}` : ""}: ${issue.message}`);
}
