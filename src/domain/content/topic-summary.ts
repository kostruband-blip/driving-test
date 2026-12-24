import { z } from "zod";

import { isoDateSchema, localizedSchema, topicIdSchema } from "./common.ts";
import { officialRefSchema } from "./schema.ts";

const claimSchema = z.object({
  text: localizedSchema,
  references: z.array(officialRefSchema.extend({ edition: isoDateSchema }).strict()).min(1),
}).strict();

/**
 * One screen about a topic: what it is about, a few rules, the usual trap and five questions.
 * It is not the reviewed lesson of learning-material.ts. `published`: shown by a decision of the
 * project owner; the page says that no specialist has checked the text.
 */
export const topicSummarySchema = z.object({
  topicId: topicIdSchema,
  version: z.number().int().positive(),
  state: z.enum(["draft", "published", "rejected"]),
  publishedAt: isoDateSchema.optional(),
  essence: localizedSchema,
  points: z.array(claimSchema).min(1).max(5),
  traps: z.array(claimSchema).max(2),
  questionIds: z.array(z.string()).min(1).max(5),
}).strict().refine((summary) => summary.state !== "published" || summary.publishedAt, "a published summary requires a date");
export type TopicSummary = z.infer<typeof topicSummarySchema>;

export const topicSummarySetSchema = z.object({
  schemaVersion: z.literal(1),
  jurisdictionId: z.literal("ua"),
  summaries: z.array(topicSummarySchema),
}).strict();

export function validateTopicSummaries(
  value: unknown,
  /** topic id -> ids of its questions */
  questionsByTopic: ReadonlyMap<string, ReadonlySet<string>>,
  verifiedNorms: ReadonlyMap<string, { url: string }>,
): string[] {
  const parsed = topicSummarySetSchema.safeParse(value);
  if (!parsed.success) return parsed.error.issues.map((issue) => `topic summaries.${issue.path.join(".")}: ${issue.message}`);
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const summary of parsed.data.summaries) {
    if (seen.has(summary.topicId)) problems.push(`topic summaries: duplicate ${summary.topicId}`);
    seen.add(summary.topicId);
    const questions = questionsByTopic.get(summary.topicId);
    if (!questions) problems.push(`topic summaries: unknown topic ${summary.topicId}`);
    if (new Set(summary.questionIds).size !== summary.questionIds.length) problems.push(`${summary.topicId}: a question is listed twice`);
    for (const id of summary.questionIds) if (questions && !questions.has(id)) problems.push(`${summary.topicId}: ${id} is not a question of this topic`);
    for (const reference of [...summary.points, ...summary.traps].flatMap((claim) => claim.references)) {
      if (verifiedNorms.get(`${reference.sourceId}:${reference.point}:${reference.edition}`)?.url !== reference.url) {
        problems.push(`${summary.topicId}: ${reference.point} is not a verified norm`);
      }
    }
  }
  return problems;
}
