import { z } from "zod";

/** What the learner has actually done. Nothing here is estimated or invented. */
export const activitySchema = z.object({
  /** topic id -> ISO time it was last opened */
  openedTopics: z.record(z.string(), z.iso.datetime()),
});
export type Activity = z.infer<typeof activitySchema>;

export const emptyActivity = (): Activity => ({ openedTopics: {} });

export function markTopicOpened(activity: Activity, topicId: string, at: Date): Activity {
  return { ...activity, openedTopics: { ...activity.openedTopics, [topicId]: at.toISOString() } };
}

/** Topic ids from the most recently opened to the oldest. */
export function recentTopics(activity: Activity): string[] {
  return Object.entries(activity.openedTopics)
    .sort(([, a], [, b]) => b.localeCompare(a))
    .map(([id]) => id);
}
