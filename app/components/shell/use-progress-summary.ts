import { useRouteLoaderData } from "react-router";

import type { Scope } from "@/domain/jurisdiction/schema";
import { useI18n } from "~/i18n/context";
import type { loader } from "~/routes/scope";
import { useActivity } from "~/state/app-state";

/**
 * The learner's real progress for the navigation: topics opened out of all topics.
 * Known on study pages only, because other pages do not load the topic list.
 */
export function useProgressSummary(scope: Scope): { text: string; label: string } | undefined {
  const { t } = useI18n();
  const data = useRouteLoaderData<typeof loader>("routes/scope");
  const activity = useActivity(scope);
  const topics = data?.content.topics ?? [];
  if (!activity || topics.length === 0) return undefined;
  const opened = topics.filter((topic) => topic.id in activity.openedTopics).length;
  return {
    text: `${opened}/${topics.length}`,
    label: `${t.progress.openedTopics}: ${t.progress.ofTotal(opened, topics.length)}`,
  };
}
