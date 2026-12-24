import { z } from "zod";

import { topicIdSchema } from "../content/common.ts";

/** Unfinished and finished passes through a topic: what was answered in the current pass. */
export const topicRunsSchema = z.object({
  topics: z.record(topicIdSchema, z.object({
    /** question id -> 1-based chosen option */
    answers: z.record(z.string(), z.number().int().positive()),
    updatedAt: z.iso.datetime(),
  }).strict()),
}).strict();
export type TopicRuns = z.infer<typeof topicRunsSchema>;

export const emptyTopicRuns = (): TopicRuns => ({ topics: {} });

export function answerInTopic(runs: TopicRuns, topicId: string, questionId: string, choice: number, at: Date): TopicRuns {
  const answers = { ...runs.topics[topicId]?.answers, [questionId]: choice };
  return { topics: { ...runs.topics, [topicId]: { answers, updatedAt: at.toISOString() } } };
}

export function restartTopic(runs: TopicRuns, topicId: string): TopicRuns {
  const { [topicId]: _finished, ...rest } = runs.topics;
  return { topics: rest };
}

/** The topic that was left half-way most recently. */
export function unfinishedTopic(runs: TopicRuns, counts: Readonly<Record<string, number>>): { topicId: string; done: number; total: number } | null {
  const open = Object.entries(runs.topics)
    .map(([topicId, run]) => ({ topicId, done: Object.keys(run.answers).length, total: counts[topicId] ?? 0, at: run.updatedAt }))
    .filter(({ done, total }) => done > 0 && done < total)
    .sort((a, b) => b.at.localeCompare(a.at));
  const [last] = open;
  return last ? { topicId: last.topicId, done: last.done, total: last.total } : null;
}
