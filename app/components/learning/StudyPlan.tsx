import { useMemo } from "react";
import { Link } from "react-router";

import { slugOf } from "@/domain/content/common";
import { type StudyStep, assessReadiness, studyPlan, weakTopics } from "@/domain/progress/readiness";
import { ButtonLink } from "~/components/ui/Button";
import { Card } from "~/components/ui/Card";
import { LoadingState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { useCardDeck, useExamHistory, useQuestionProgress, useTopicRuns } from "~/state/app-state";
import { useScope, useScopeLinks } from "~/state/scope-context";
import styles from "./StudyPlan.module.css";

const useTopicTitle = () => {
  const { locale } = useI18n();
  const { content } = useScope();
  return (topicId: string) => content.topics.find((topic) => topic.id === topicId)?.title[locale] ?? "";
};

/** What to do today: at most three steps drawn from the learner's own answers. */
export function TodayPlan() {
  const { t } = useI18n();
  const { scope, content } = useScope();
  const { to } = useScopeLinks();
  const progress = useQuestionProgress(scope);
  const cards = useCardDeck(scope);
  const runs = useTopicRuns(scope);
  const history = useExamHistory(scope);
  const titleOf = useTopicTitle();

  const steps = useMemo(() => {
    if (!progress || !cards || !runs || !history) return null;
    const counts = Object.fromEntries(Object.entries(content.questions).map(([topicId, { count }]) => [topicId, count]));
    return studyPlan({ progress, cards, runs, history, counts, now: new Date() });
  }, [progress, cards, runs, history, content]);

  const show = (step: StudyStep): { to: string; title: string; hint: string } => {
    const text = t.today.steps;
    switch (step.kind) {
      case "errors": return { to: to("practice/training?preset=errors"), title: text.errors.title, hint: text.errors.hint(step.count) };
      case "cards": return { to: to("learn/cards"), title: text.cards.title, hint: text.cards.hint(step.count) };
      case "resume": return { to: to(`practice/topics/${slugOf(step.topicId)}`), title: text.resume.title(titleOf(step.topicId)), hint: text.resume.hint(step.done, step.total) };
      case "weak": return { to: to(`learn/topics/${slugOf(step.topicId)}`), title: text.weak.title(titleOf(step.topicId)), hint: text.weak.hint(step.wrong, step.answered) };
      case "unseen": return { to: to("practice/training?preset=unseen"), title: text.unseen.title, hint: text.unseen.hint(step.count) };
      case "exam": return { to: to("exam"), title: text.exam.title, hint: text.exam.hint };
    }
  };

  if (steps?.length === 0) return null;
  return (
    <section aria-labelledby="today-title">
      <div className="section-head"><h2 id="today-title">{t.today.title}</h2></div>
      {steps === null ? <LoadingState label={t.common.loading} /> : (
        <ol className={styles.steps}>
          {steps.map((step) => {
            const { to: target, title, hint } = show(step);
            return (
              <li key={step.kind}>
                <Link to={target} className={styles.step}>
                  <span className={styles.stepTitle}>{title}</span>
                  <span className="muted small">{hint}</span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

/** Whether the learner looks ready, from the latest practice exams, and the topics that hold them back. */
export function ReadinessCard() {
  const { t } = useI18n();
  const { scope } = useScope();
  const { to } = useScopeLinks();
  const progress = useQuestionProgress(scope);
  const history = useExamHistory(scope);
  const titleOf = useTopicTitle();
  if (!progress || !history) return <LoadingState label={t.common.loading} />;
  const { level, exams, passed, averageMistakes, passOfTen } = assessReadiness(history);
  const weak = weakTopics(progress);
  return (
    <Card className="stack-s">
      <h2>{t.readiness.title}</h2>
      <p className={styles.level} data-level={level}>{t.readiness.levels[level].title}</p>
      <p>{t.readiness.levels[level].text}</p>
      {averageMistakes !== null ? (
        <ul>
          <li>{t.readiness.passed(passed, exams)}</li>
          <li>{t.readiness.average(averageMistakes.toLocaleString("uk", { maximumFractionDigits: 1 }))}</li>
          {passOfTen !== null ? <li>{t.readiness.forecast(passOfTen)}</li> : null}
        </ul>
      ) : null}
      {weak.length > 0 ? (
        <>
          <h3>{t.readiness.weakTitle}</h3>
          <ul>
            {weak.map(({ topicId, wrong, answered }) => (
              <li key={topicId}>
                <Link to={to(`learn/topics/${slugOf(topicId)}`)}>{titleOf(topicId)}</Link>: {t.readiness.weak(wrong, answered)}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <p className="muted small">{t.readiness.basis}</p>
      <div className="actions"><ButtonLink variant="secondary" to={to("exam")}>{t.readiness.toExam}</ButtonLink></div>
    </Card>
  );
}
