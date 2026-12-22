import type { Topic } from "@/domain/content/schema";
import { TopicList } from "~/components/learning/TopicList";
import { PageHeader } from "~/components/ui/PageHeader";
import { EmptyState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { useScope, useScopeLinks } from "~/state/scope-context";

export default function PracticeTopics() {
  const { t } = useI18n();
  const { content } = useScope();
  const { to, home } = useScopeLinks();
  // Only topics that have questions lead to a quiz.
  const withQuestions = content.topics.filter((topic) => content.questions[topic.id]);
  const chapters = withQuestions.filter((topic) => topic.kind === "rules_chapter");
  const blocks = withQuestions.filter((topic) => topic.kind === "exam_block");
  const total = withQuestions.reduce((sum, topic) => sum + content.questions[topic.id]!.count, 0);
  const count = (topic: Topic) => t.practiceTopics.published(content.questions[topic.id]!.count);
  return (
    <div className="stack">
      <PageHeader
        title={t.practiceTopics.title}
        lead={withQuestions.length > 0 ? t.practiceTopics.lead(total) : undefined}
        crumbs={[home, { label: t.practice.title, to: to("practice") }, { label: t.practiceTopics.title }]}
      />
      {withQuestions.length === 0 ? (
        <EmptyState title={t.practiceTopics.emptyTitle}>
          <p>{t.learn.emptyText}</p>
        </EmptyState>
      ) : (
        <>
          {chapters.length > 0 ? (
            <section aria-labelledby="chapters-title">
              <div className="section-head">
                <h2 id="chapters-title">{t.topics.chapters}</h2>
              </div>
              <TopicList topics={chapters} section="practice/topics" note={count} />
            </section>
          ) : null}
          {blocks.length > 0 ? (
            <section aria-labelledby="blocks-title">
              <div className="section-head">
                <h2 id="blocks-title">{t.topics.blocks}</h2>
              </div>
              <TopicList topics={blocks} section="practice/topics" note={count} />
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
