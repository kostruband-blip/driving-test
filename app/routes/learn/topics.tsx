import { TopicList } from "~/components/learning/TopicList";
import { PageHeader } from "~/components/ui/PageHeader";
import { EmptyState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { useActivity } from "~/state/app-state";
import { useScope, useScopeLinks } from "~/state/scope-context";

export default function Topics() {
  const { t } = useI18n();
  const { scope, content } = useScope();
  const { to, home } = useScopeLinks();
  const activity = useActivity(scope);
  const opened = new Set(Object.keys(activity?.openedTopics ?? {}));

  const chapters = content.topics.filter((topic) => topic.kind === "rules_chapter");
  const blocks = content.topics.filter((topic) => topic.kind === "exam_block");

  return (
    <div className="stack">
      <PageHeader
        title={t.topics.title}
        lead={t.topics.lead}
        crumbs={[home, { label: t.learn.title, to: to("learn") }, { label: t.topics.title }]}
      />
      {content.topics.length === 0 ? (
        <EmptyState title={t.learn.emptyTitle}>
          <p>{t.learn.emptyText}</p>
        </EmptyState>
      ) : null}
      {chapters.length > 0 ? (
        <section aria-labelledby="chapters-title">
          <div className="section-head">
            <h2 id="chapters-title">{t.topics.chapters}</h2>
          </div>
          <TopicList topics={chapters} opened={opened} />
        </section>
      ) : null}
      {blocks.length > 0 ? (
        <section aria-labelledby="blocks-title">
          <div className="section-head">
            <h2 id="blocks-title">{t.topics.blocks}</h2>
          </div>
          <TopicList topics={blocks} opened={opened} />
        </section>
      ) : null}
    </div>
  );
}
