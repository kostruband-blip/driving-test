import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ChartColumn, Check, RotateCcw, X } from "lucide-react";
import { useSearchParams } from "react-router";

import { type ExamRun, examDurationSeconds } from "@/domain/exam/run";
import { AnswerExplanation } from "~/components/learning/AnswerExplanation";
import { BankError } from "~/components/learning/BankError";
import { ChoiceGroup } from "~/components/learning/ChoiceGroup";
import { FavoriteButton } from "~/components/learning/FavoriteButton";
import { QuestionPictures } from "~/components/learning/QuestionPictures";
import styles from "~/components/learning/study.module.css";
import { ButtonLink } from "~/components/ui/Button";
import { Card } from "~/components/ui/Card";
import { PageHeader } from "~/components/ui/PageHeader";
import { EmptyState, LoadingState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { formatDate } from "~/i18n/index";
import { repositories, useAppState } from "~/state/app-state";
import { useQuestionBank } from "~/state/question-bank";
import { useScope, useScopeLinks } from "~/state/scope-context";
import { useHydrated } from "~/state/use-hydrated";

export default function Results() {
  const { locale, t } = useI18n();
  const { scope, jurisdiction, category } = useScope();
  const { to, home } = useScopeLinks();
  const { revision } = useAppState();
  const hydrated = useHydrated();
  const [searchParams] = useSearchParams();
  const [history, setHistory] = useState<ExamRun[] | null>(null);
  const { jurisdictionId, categoryCode } = scope;

  useEffect(() => {
    let active = true;
    void repositories.examRuns.history({ jurisdictionId, categoryCode }).then((runs) => { if (active) setHistory(runs); });
    return () => { active = false; };
  }, [jurisdictionId, categoryCode, revision]);

  const runId = hydrated ? searchParams.get("run") : null;
  const chosen = history?.find((run) => run.id === runId);
  if (chosen) return <RunDetails key={chosen.id} run={chosen} />;

  return (
    <div className="stack">
      <PageHeader
        title={t.results.title}
        lead={`${jurisdiction.countryName[locale]} · ${t.context.categoryName(category.code)}. ${t.results.notOfficial}`}
        crumbs={[home, { label: t.exam.title, to: to("exam") }, { label: t.results.title }]}
      />
      {history === null ? <LoadingState label={t.common.loading} /> : history.length === 0 ? (
        <EmptyState icon={ChartColumn} title={t.results.emptyTitle} actions={<ButtonLink to={to("exam")}>{t.results.toExam}</ButtonLink>}>
          <p>{t.results.emptyText}</p>
        </EmptyState>
      ) : (
        <section aria-labelledby="exam-history-title" className="stack-s">
          <h2 id="exam-history-title">{t.results.historyTitle}</h2>
          {history.map((run) => (
            <Card key={run.id} className="stack-s">
              <h3>{run.result?.passed ? t.results.resultPassed : t.results.resultFailed}</h3>
              <p>{t.results.runSummary(formatDate(run.finishedAt ?? run.startedAt), run.result?.correct ?? 0, run.result?.mistakes ?? 0, run.result?.unanswered ?? 0)}</p>
              <div className="actions">
                <ButtonLink variant="secondary" to={to(`results?run=${run.id}`)}>
                  {t.results.details}
                  <span className="visually-hidden">: {t.results.attemptOf(startedLabel(run))}</span>
                </ButtonLink>
              </div>
            </Card>
          ))}
          <p className="muted small">{t.results.historyLimit}</p>
        </section>
      )}
      <div className="actions">
        <ButtonLink to={to("exam")}>{t.results.toExam}</ButtonLink>
        <ButtonLink variant="secondary" to={to("learn")}>{t.results.continueLearning}</ButtonLink>
      </div>
    </div>
  );
}

/** Date and local time: two attempts of one day must be told apart. Only used after the storage is read. */
function startedLabel(run: ExamRun): string {
  const at = new Date(run.startedAt);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(at.getDate())}.${two(at.getMonth() + 1)}.${at.getFullYear()} ${two(at.getHours())}:${two(at.getMinutes())}`;
}

type Filter = "wrong" | "all";

function RunDetails({ run }: { run: ExamRun }) {
  const { locale, t } = useI18n();
  const { content, jurisdiction } = useScope();
  const { to, home } = useScopeLinks();
  const { bank, failed, retry } = useQuestionBank();
  const result = run.result;
  const troubled = run.items.filter((item) => item.isCorrect !== true);
  const [filter, setFilter] = useState<Filter>(troubled.length > 0 ? "wrong" : "all");
  const topics = useMemo(() => new Map(content.topics.map((topic) => [topic.id, topic])), [content]);

  if (failed) return <BankError title={t.results.reviewTitle} onRetry={retry} />;

  const seconds = examDurationSeconds(run);
  const byTopic = new Map<string, { right: number; total: number }>();
  for (const item of run.items) {
    const topicId = bank?.byId.get(item.questionId)?.topicId;
    if (!topicId) continue;
    const row = byTopic.get(topicId) ?? { right: 0, total: 0 };
    byTopic.set(topicId, { right: row.right + Number(item.isCorrect === true), total: row.total + 1 });
  }
  const topicRows = [...byTopic.entries()]
    .flatMap(([id, row]) => { const topic = topics.get(id); return topic ? [{ topic, ...row }] : []; })
    .sort((a, b) => (b.total - b.right) - (a.total - a.right) || a.topic.order - b.topic.order);
  const shown = run.items.map((item, index) => ({ item, index })).filter(({ item }) => filter === "all" || item.isCorrect !== true);

  return (
    <div className="stack">
      <PageHeader
        title={t.results.reviewTitle}
        lead={`${t.results.attemptOf(startedLabel(run))}. ${t.results.notOfficial}`}
        crumbs={[home, { label: t.exam.title, to: to("exam") }, { label: t.results.title, to: to("results") }, { label: t.results.reviewTitle }]}
      />
      <Card className="stack-s">
        <h2>{result?.passed ? t.results.resultPassed : t.results.resultFailed}</h2>
        {result && !result.passed ? <p>{t.results.reasons[result.reason as Exclude<typeof result.reason, "passed">]}</p> : null}
        <dl className={styles.stats}>
          <div><dt>{t.results.correct}</dt><dd>{t.results.share(result?.correct ?? 0, run.items.length)}</dd></div>
          <div><dt>{t.results.mistakes}</dt><dd>{result?.mistakes ?? 0}</dd></div>
          <div><dt>{t.results.unanswered}</dt><dd>{result?.unanswered ?? 0}</dd></div>
          <div><dt>{t.results.duration}</dt><dd>{t.results.durationValue(Math.floor(seconds / 60), seconds % 60)}</dd></div>
        </dl>
      </Card>
      {bank === null ? <LoadingState label={t.common.loading} /> : (
        <>
          <Card>
            <h2>{t.results.byTopic}</h2>
            <ul className={styles.topicResults}>
              {topicRows.map(({ topic, right, total }) => (
                <li key={topic.id}><span>{topic.title[locale]}</span><span>{t.progress.ofTotal(right, total)}</span></li>
              ))}
            </ul>
          </Card>
          <section aria-labelledby="answers-title" className="stack-s">
            <h2 id="answers-title">{t.results.answersTitle}</h2>
            {troubled.length > 0 ? (
              <ChoiceGroup
                legend={t.results.show}
                value={filter}
                onChange={setFilter}
                choices={[
                  { id: "wrong", label: `${t.results.showWrong} (${troubled.length})` },
                  { id: "all", label: `${t.results.showAll} (${run.items.length})` },
                ]}
              />
            ) : null}
            <ol className={styles.items}>
              {shown.map(({ item, index }) => {
                const found = bank.byId.get(item.questionId);
                if (!found) return <li key={item.questionId} className={styles.item}><p className="muted">{t.results.questionGone(index + 1)}</p></li>;
                const { question, topicId } = found;
                const lang = jurisdiction.contentLanguage;
                return (
                  <li key={item.questionId} className={styles.item}>
                    <div className={styles.itemHead}>
                      <h3><span className="muted">{index + 1}. </span><span lang={lang}>{question.text}</span></h3>
                      <FavoriteButton questionId={question.id} topicId={topicId} />
                    </div>
                    <QuestionPictures question={question} />
                    <dl className={styles.answers}>
                      {item.isCorrect === true ? null : (
                        <div className={item.selectedOption === undefined ? undefined : styles.wrong}>
                          <dt>{item.selectedOption === undefined ? null : <X size={16} aria-hidden />}{t.results.yourAnswer}</dt>
                          {item.selectedOption === undefined ? <dd>{t.exam.questionUnanswered}</dd> : <dd lang={lang}>{question.options[item.selectedOption - 1]}</dd>}
                        </div>
                      )}
                      <div className={styles.right}>
                        <dt><Check size={16} aria-hidden />{item.isCorrect === true ? t.quiz.yourRight : t.quiz.rightAnswer}</dt>
                        <dd lang={lang}>{question.options[question.answer - 1]}</dd>
                      </div>
                    </dl>
                    {/* A right answer gets its explanation too, but not a line saying there is none. */}
                    {item.isCorrect === true && !bank.explanations[question.id] && !bank.notes[question.id] ? null : (
                      <AnswerExplanation
                        question={question}
                        chosen={item.selectedOption}
                        explanation={bank.explanations[question.id]}
                        note={bank.notes[question.id]}
                        officialRef={topics.get(topicId)?.officialRef}
                        heading="h4"
                      />
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        </>
      )}
      <div className="actions">
        {(result?.mistakes ?? 0) > 0 ? (
          <ButtonLink to={to("practice/training?preset=errors")} icon={<RotateCcw size={18} aria-hidden />}>{t.results.trainErrors}</ButtonLink>
        ) : null}
        <ButtonLink variant="secondary" to={to("results")} icon={<ArrowLeft size={18} aria-hidden />}>{t.results.allAttempts}</ButtonLink>
      </div>
    </div>
  );
}
