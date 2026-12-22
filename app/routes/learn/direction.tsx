import { useParams } from "react-router";

import { slugOf } from "@/domain/content/common";
import { NotFound } from "~/components/NotFound";
import { TopicList } from "~/components/learning/TopicList";
import { PageHeader } from "~/components/ui/PageHeader";
import { useI18n } from "~/i18n/context";
import { useActivity } from "~/state/app-state";
import { useScope, useScopeLinks } from "~/state/scope-context";

export default function DirectionPage() {
  const { locale, t } = useI18n();
  const { direction: slug } = useParams();
  const { scope, content } = useScope();
  const { to, home } = useScopeLinks();
  const activity = useActivity(scope);

  const direction = content.directions.find((item) => slugOf(item.id) === slug);
  if (!direction) return <NotFound />;
  const topics = content.topics.filter((topic) => direction.topicIds.includes(topic.id));

  return (
    <div className="stack">
      <PageHeader
        title={direction.title[locale]}
        lead={t.direction.lead}
        crumbs={[home, { label: t.learn.title, to: to("learn") }, { label: direction.title[locale] }]}
      />
      <TopicList topics={topics} opened={new Set(Object.keys(activity?.openedTopics ?? {}))} />
    </div>
  );
}
