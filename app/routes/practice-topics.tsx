import { TopicList } from "~/components/learning/TopicList";
import { PageHeader } from "~/components/ui/PageHeader";
import { EmptyState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { useScope, useScopeLinks } from "~/state/scope-context";

export default function PracticeTopics() {
  const { t } = useI18n();
  const { content } = useScope();
  const { to, home } = useScopeLinks();
  return (
    <div className="stack">
      <PageHeader
        title={t.practiceTopics.title}
        lead={t.practiceTopics.lead}
        crumbs={[home, { label: t.practice.title, to: to("practice") }, { label: t.practiceTopics.title }]}
      />
      {content.topics.length === 0 ? (
        <EmptyState title={t.practiceTopics.emptyTitle}>
          <p>{t.learn.emptyText}</p>
        </EmptyState>
      ) : (
        // No question bank is published yet, so every count is a true zero.
        <TopicList topics={content.topics} note={() => t.practiceTopics.published(0)} />
      )}
    </div>
  );
}
