import { ArrowLeft, ArrowRight, ListChecks, Target } from "lucide-react";
import { useEffect } from "react";
import { useParams } from "react-router";

import { slugOf } from "@/domain/content/common";
import { NotFound } from "~/components/NotFound";
import { TopicList } from "~/components/learning/TopicList";
import { ButtonLink } from "~/components/ui/Button";
import { Card } from "~/components/ui/Card";
import { ExternalLink } from "~/components/ui/ExternalLink";
import { PageHeader } from "~/components/ui/PageHeader";
import { useI18n } from "~/i18n/context";
import { useAppState } from "~/state/app-state";
import { useScope, useScopeLinks } from "~/state/scope-context";
import styles from "./topic.module.css";

export default function TopicPage() {
  const { locale, t } = useI18n();
  const { topic: slug } = useParams();
  const { scope, content, jurisdiction } = useScope();
  const { to, home } = useScopeLinks();

  const index = content.topics.findIndex((item) => slugOf(item.id) === slug);
  const topic = content.topics[index];
  const topicId = topic?.id;
  const { jurisdictionId, categoryCode } = scope;
  const { recordTopicOpened } = useAppState();

  useEffect(() => {
    if (topicId) recordTopicOpened({ jurisdictionId, categoryCode }, topicId);
  }, [jurisdictionId, categoryCode, topicId, recordTopicOpened]);

  if (!topic) return <NotFound />;

  const questions = content.questions[topic.id];

  const relatedIds = new Set(
    content.directions.filter((d) => d.topicIds.includes(topic.id)).flatMap((d) => d.topicIds),
  );
  relatedIds.delete(topic.id);
  const related = content.topics.filter((item) => relatedIds.has(item.id)).slice(0, 6);
  const previous = content.topics[index - 1];
  const next = content.topics[index + 1];
  const showOfficialTitle = locale !== jurisdiction.contentLanguage && jurisdiction.contentLanguage === "uk";

  return (
    <div className="stack">
      <PageHeader
        title={topic.title[locale]}
        lead={
          showOfficialTitle ? (
            <>
              {t.topic.officialTitle}: <span lang="uk">{topic.title.uk}</span>
            </>
          ) : undefined
        }
        crumbs={[
          home,
          { label: t.learn.title, to: to("learn") },
          { label: t.topics.title, to: to("learn/topics") },
          { label: topic.title[locale] },
        ]}
      />

      <div className={styles.columns}>
        <Card>
          <h2 className={styles.heading}>{t.topic.explanationTitle}</h2>
          <p className="muted">{t.topic.explanationEmpty}</p>
        </Card>
        <Card>
          <h2 className={styles.heading}>{t.topic.sourceTitle}</h2>
          {topic.officialRef ? (
            <p>
              <ExternalLink href={topic.officialRef.url}>{t.topic.sourceRules(topic.officialRef.point)}</ExternalLink>
            </p>
          ) : (
            <p className="muted">{t.topic.sourceEmpty}</p>
          )}
        </Card>
        <Card>
          <h2 className={styles.heading}>{t.topic.questionsTitle}</h2>
          {questions ? (
            <div className="stack-s">
              <p>{t.topic.questionsCount(questions.count)}</p>
              <div className="actions">
                <ButtonLink to={to(`practice/topics/${slugOf(topic.id)}`)} icon={<ListChecks size={18} aria-hidden />}>
                  {t.topic.solve}
                </ButtonLink>
              </div>
            </div>
          ) : (
            <p className="muted">{t.topic.questionsEmpty}</p>
          )}
        </Card>
      </div>

      <div className="actions">
        <ButtonLink to={to("practice")} variant="secondary" icon={<Target size={18} aria-hidden />}>
          {t.topic.toPractice}
        </ButtonLink>
      </div>

      {related.length > 0 ? (
        <section aria-labelledby="related-title">
          <div className="section-head">
            <h2 id="related-title">{t.topic.related}</h2>
          </div>
          <TopicList topics={related} />
        </section>
      ) : null}

      <nav aria-label={t.topic.pager} className={styles.pager}>
        {previous ? (
          <ButtonLink variant="ghost" to={to(`learn/topics/${slugOf(previous.id)}`)} rel="prev">
            <ArrowLeft size={18} aria-hidden />
            <span>
              <span className={styles.pagerLabel}>{t.topic.previous}</span>
              {previous.title[locale]}
            </span>
          </ButtonLink>
        ) : (
          <span />
        )}
        {next ? (
          <ButtonLink variant="ghost" to={to(`learn/topics/${slugOf(next.id)}`)} rel="next">
            <span>
              <span className={styles.pagerLabel}>{t.topic.next}</span>
              {next.title[locale]}
            </span>
            <ArrowRight size={18} aria-hidden />
          </ButtonLink>
        ) : null}
      </nav>
    </div>
  );
}
