import { ChartColumn } from "lucide-react";
import { Link } from "react-router";

import { slugOf } from "@/domain/content/common";
import { recentTopics } from "@/domain/progress/activity";
import { isMastered, openMistakes } from "@/domain/learning/cards";
import { DayHistoryCard } from "~/components/learning/DayHistory";
import { ExamPlanCard } from "~/components/learning/ExamPlanCard";
import { ReadinessCard, TodayPlan } from "~/components/learning/StudyPlan";
import { ButtonLink } from "~/components/ui/Button";
import { Card } from "~/components/ui/Card";
import { PageHeader } from "~/components/ui/PageHeader";
import { ProgressCard } from "~/components/ui/ProgressCard";
import { EmptyState, LoadingState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { formatDate } from "~/i18n/index";
import { useActivity, useCardDeck, useQuestionProgress } from "~/state/app-state";
import { useScope, useScopeLinks } from "~/state/scope-context";
import styles from "./progress.module.css";

/** Only what was really done on this device, for this country and category. */
export default function Progress() {
  const { locale, t } = useI18n();
  const { scope, content, jurisdiction, category } = useScope();
  const { to, home } = useScopeLinks();
  const activity = useActivity(scope);
  const questionProgress = useQuestionProgress(scope);

  const deck = useCardDeck(scope);

  const byId = new Map(content.topics.map((topic) => [topic.id, topic]));
  const recent = (activity ? recentTopics(activity) : []).flatMap((id) => {
    const topic = byId.get(id);
    return topic ? [{ topic, at: activity!.openedTopics[id]! }] : [];
  });
  const records = questionProgress ? Object.values(questionProgress.questions) : [];
  const attempts = records.reduce((sum, record) => sum + record.attempts, 0);
  const correct = records.reduce((sum, record) => sum + record.correctAttempts, 0);
  const mastered = Object.entries(deck?.cards ?? {}).filter(([, card]) => isMastered(card));
  const masteredQuestions = mastered.length;
  const reviewQuestions = deck ? openMistakes(deck).length : 0;
  const masteredByTopic = new Map<string, number>();
  for (const [questionId] of mastered) {
    const topicId = questionProgress?.questions[questionId]?.topicId;
    if (topicId) masteredByTopic.set(topicId, (masteredByTopic.get(topicId) ?? 0) + 1);
  }
  const masteredTopics = Object.entries(content.questions).filter(([topicId, questionSet]) =>
    masteredByTopic.get(topicId) === questionSet.count,
  ).length;

  return (
    <div className="stack">
      <PageHeader
        title={t.progress.title}
        lead={`${t.progress.lead} ${jurisdiction.countryName[locale]} · ${t.context.categoryName(category.code)}.`}
        crumbs={[home, { label: t.progress.title }]}
      />
      <Card>
        <h2 className={styles.heading}>{t.progress.answers}</h2>
        {attempts === 0 ? (
          <p className="muted">{t.progress.answersEmpty}</p>
        ) : (
          <div className="stack-s">
            <p>{t.progress.attempts(attempts)} · {t.progress.accuracy(correct, attempts)}</p>
            <p>{t.progress.mastered(masteredQuestions)} · {t.progress.reviewQueue(reviewQuestions)}</p>
            <p>{t.progress.masteredTopics(masteredTopics, content.topics.length)}</p>
            {reviewQuestions > 0 ? <div className="actions"><ButtonLink variant="secondary" to={to("errors")}>{t.progress.toErrors}</ButtonLink></div> : null}
          </div>
        )}
      </Card>
      <ReadinessCard />
      {content.topics.length > 0 ? <TodayPlan /> : null}
      <ExamPlanCard />
      <DayHistoryCard />
      {activity === null || questionProgress === null ? (
        <LoadingState label={t.common.loading} />
      ) : recent.length === 0 ? attempts > 0 ? null : (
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
    </div>
  );
}
