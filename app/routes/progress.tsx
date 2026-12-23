import { ChartColumn } from "lucide-react";
import { Link } from "react-router";

import { slugOf } from "@/domain/content/common";
import { recentTopics } from "@/domain/progress/activity";
import { isQuestionMastered } from "@/domain/progress/questions";
import { ButtonLink } from "~/components/ui/Button";
import { Card } from "~/components/ui/Card";
import { PageHeader } from "~/components/ui/PageHeader";
import { ProgressCard } from "~/components/ui/ProgressCard";
import { EmptyState, LoadingState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { formatDate } from "~/i18n/index";
import { useActivity, useQuestionProgress } from "~/state/app-state";
import { useScope, useScopeLinks } from "~/state/scope-context";
import styles from "./progress.module.css";

/** Only what was really done on this device, for this country and category. */
export default function Progress() {
  const { locale, t } = useI18n();
  const { scope, content, jurisdiction, category } = useScope();
  const { to, home } = useScopeLinks();
  const activity = useActivity(scope);
  const questionProgress = useQuestionProgress(scope);

  const byId = new Map(content.topics.map((topic) => [topic.id, topic]));
  const recent = (activity ? recentTopics(activity) : []).flatMap((id) => {
    const topic = byId.get(id);
    return topic ? [{ topic, at: activity!.openedTopics[id]! }] : [];
  });
  const records = questionProgress ? Object.values(questionProgress.questions) : [];
  const attempts = records.reduce((sum, record) => sum + record.attempts, 0);
  const correct = records.reduce((sum, record) => sum + record.correctAttempts, 0);
  const masteredQuestions = records.filter(isQuestionMastered).length;
  const reviewQuestions = records.filter((record) => record.incorrectAttempts > 0 && !isQuestionMastered(record)).length;
  const masteredByTopic = new Map<string, number>();
  const reviewByTopic = new Map<string, number>();
  for (const record of records) {
    if (isQuestionMastered(record)) masteredByTopic.set(record.topicId, (masteredByTopic.get(record.topicId) ?? 0) + 1);
    if (record.incorrectAttempts > 0 && !isQuestionMastered(record)) reviewByTopic.set(record.topicId, (reviewByTopic.get(record.topicId) ?? 0) + 1);
  }
  const masteredTopics = Object.entries(content.questions).filter(([topicId, questionSet]) =>
    masteredByTopic.get(topicId) === questionSet.count,
  ).length;
  const weakTopics = [...reviewByTopic.entries()]
    .map(([topicId, count]) => ({ topic: byId.get(topicId), count }))
    .filter((item): item is { topic: NonNullable<typeof item.topic>; count: number } => Boolean(item.topic))
    .sort((a, b) => b.count - a.count || a.topic.order - b.topic.order)
    .slice(0, 5);

  return (
    <div className="stack">
      <PageHeader
        title={t.progress.title}
        lead={`${t.progress.lead} ${jurisdiction.countryName[locale]} · ${t.context.categoryName(category.code)}.`}
        crumbs={[home, { label: t.progress.title }]}
      />
      {activity === null || questionProgress === null ? (
        <LoadingState label={t.common.loading} />
      ) : recent.length === 0 ? (
        <EmptyState
          icon={ChartColumn}
          title={t.progress.emptyTitle}
          actions={<ButtonLink to={to("learn/topics")}>{t.progress.toTopics}</ButtonLink>}
        >
          <p>{t.progress.emptyText}</p>
        </EmptyState>
      ) : (
        <>
          <ProgressCard
            label={t.progress.openedTopics}
            value={t.progress.ofTotal(recent.length, content.topics.length)}
            ratio={recent.length / content.topics.length}
          />
          <section aria-labelledby="recent-title">
            <div className="section-head">
              <h2 id="recent-title">{t.progress.recent}</h2>
            </div>
            <ul className={styles.recent}>
              {recent.slice(0, 10).map(({ topic, at }) => (
                <li key={topic.id}>
                  <Link to={to(`learn/topics/${slugOf(topic.id)}`)}>{topic.title[locale]}</Link>
                  <time dateTime={at}>{formatDate(at)}</time>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
      <Card>
        <h2 className={styles.heading}>{t.progress.answers}</h2>
        {attempts === 0 ? (
          <p className="muted">{t.progress.answersEmpty}</p>
        ) : (
          <div className="stack-s">
            <p>{t.progress.attempts(attempts)} · {t.progress.accuracy(correct, attempts)}</p>
            <p>{t.progress.mastered(masteredQuestions)} · {t.progress.reviewQueue(reviewQuestions)}</p>
            <p>{t.progress.masteredTopics(masteredTopics, content.topics.length)}</p>
            {weakTopics.length > 0 ? (
              <section aria-labelledby="weak-topics-title">
                <h3 id="weak-topics-title">{t.progress.reviewWeakest}</h3>
                <ul>
                  {weakTopics.map(({ topic, count }) => <li key={topic.id}>{topic.title[locale]} — {t.errorsPage.reviewCount(count)}</li>)}
                </ul>
              </section>
            ) : null}
            {reviewQuestions > 0 ? <ButtonLink variant="secondary" to={to("errors")}>{t.progress.toErrors}</ButtonLink> : null}
          </div>
        )}
      </Card>
    </div>
  );
}
