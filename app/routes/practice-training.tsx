import { Play, RotateCcw, SlidersHorizontal } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";

import {
  TRAINING_COUNTS, TRAINING_PRESETS, TRAINING_SOURCES, type TrainingConfig, type TrainingPreset, type TrainingSession,
  answeredCount, isTrainingFinished, matchingQuestions, selectTraining,
} from "@/domain/learning/training";
import { BankError } from "~/components/learning/BankError";
import { ChoiceGroup } from "~/components/learning/ChoiceGroup";
import { Quiz } from "~/components/learning/Quiz";
import styles from "~/components/learning/study.module.css";
import { Button, ButtonLink } from "~/components/ui/Button";
import { Card } from "~/components/ui/Card";
import { PageHeader } from "~/components/ui/PageHeader";
import { EmptyState, LoadingState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { repositories, useAppState, useFavorites, useQuestionProgress } from "~/state/app-state";
import { type QuestionBank, useQuestionBank } from "~/state/question-bank";
import { useScope, useScopeLinks } from "~/state/scope-context";
import { useHydrated } from "~/state/use-hydrated";

const DEFAULT_CONFIG: TrainingConfig = TRAINING_PRESETS.random;
const presetOf = (name: string | null): TrainingConfig | null =>
  name !== null && Object.hasOwn(TRAINING_PRESETS, name) ? TRAINING_PRESETS[name as TrainingPreset] : null;

/** Build a training from any topics and questions, then solve it; an unfinished one waits for the learner. */
export default function PracticeTraining() {
  const { t } = useI18n();
  const { scope, content, jurisdiction } = useScope();
  const { to, home } = useScopeLinks();
  const { jurisdictionId, categoryCode } = scope;
  const { saveTraining, recordQuestionAnswer } = useAppState();
  const { bank, failed, retry } = useQuestionBank();
  const hydrated = useHydrated();
  const [searchParams] = useSearchParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const preset = hydrated ? searchParams.get("preset") : null;

  /** undefined until the storage has been read. */
  const [session, setSession] = useState<TrainingSession | null | undefined>(undefined);
  const [running, setRunning] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    let active = true;
    void repositories.training.load({ jurisdictionId, categoryCode }).then(({ value }) => {
      if (!active) return;
      setSession(value);
      setRunning(value !== null && !isTrainingFinished(value));
    });
    return () => { active = false; };
  }, [jurisdictionId, categoryCode]);

  const header = (
    <PageHeader
      title={t.training.title}
      lead={t.training.lead}
      crumbs={[home, { label: t.practice.title, to: to("practice") }, { label: t.training.title }]}
    />
  );
  if (failed) return <BankError title={t.training.title} onRetry={retry} />;
  if (bank === null || session === undefined || !hydrated) return <div className="stack">{header}<LoadingState label={t.common.loading} /></div>;
  if (bank.pool.length === 0) {
    return <div className="stack">{header}<EmptyState icon={SlidersHorizontal} title={t.practiceTopics.emptyTitle} /></div>;
  }

  const save = async (next: TrainingSession) => {
    setSession(next);
    await saveTraining(scope, next);
  };
  const start = (config: TrainingConfig, questionIds: string[]) => {
    setRunning(true);
    // A new training starts at its first question, whatever the address said before.
    void navigate({ pathname, search: "", hash: "" }, { replace: true, preventScrollReset: true });
    save({ id: crypto.randomUUID(), config, questionIds, answers: {}, startedAt: new Date().toISOString() }).then(
      () => setSaveFailed(false),
      () => setSaveFailed(true),
    );
  };

  // A question can leave the bank between two visits.
  const questions = (session?.questionIds ?? []).flatMap((id) => bank.byId.get(id)?.question ?? []);
  const topics = new Map(content.topics.map((topic) => [topic.id, topic]));

  if (session && running && preset === null && questions.length > 0) {
    const missed = questions.filter((question) => session.answers[question.id] !== undefined && session.answers[question.id] !== question.answer);
    const finished = questions.every((question) => session.answers[question.id] !== undefined);
    return (
      <div className="stack">
        <PageHeader
          title={t.training.title}
          lead={t.training.summary(t.training.sources[session.config.source].label, questions.length)}
          crumbs={[home, { label: t.practice.title, to: to("practice") }, { label: t.training.title }]}
        />
        {saveFailed ? <p role="alert" className="error-text">{t.training.saveFailed}</p> : null}
        <Quiz
          key={session.id}
          questions={questions}
          language={jurisdiction.contentLanguage}
          explanations={bank.explanations}
          notes={bank.notes}
          topicOf={(question) => topics.get(bank.byId.get(question.id)?.topicId ?? "")}
          initialAnswers={session.answers}
          finished={t.training.finished}
          note={t.training.savedNote}
          onAnswer={async (questionId, choice, correct) => {
            const topicId = bank.byId.get(questionId)!.topicId;
            await Promise.all([
              save({ ...session, answers: { ...session.answers, [questionId]: choice } }),
              recordQuestionAnswer(scope, questionId, topicId, choice, correct),
            ]);
          }}
          onRestart={() => { save({ ...session, answers: {} }).catch(() => setSaveFailed(true)); }}
        />
        <div className="actions">
          {finished && missed.length > 0 ? (
            <Button icon={<RotateCcw size={18} aria-hidden />} onClick={() => start(session.config, missed.map((question) => question.id))}>
              {t.training.repeatMissed(missed.length)}
            </Button>
          ) : null}
          <Button variant="secondary" icon={<SlidersHorizontal size={18} aria-hidden />} onClick={() => setRunning(false)}>
            {t.training.another}
          </Button>
          <ButtonLink variant="ghost" to={to("practice")}>{t.training.toPractice}</ButtonLink>
        </div>
      </div>
    );
  }

  return (
    <div className="stack">
      {header}
      {session && !isTrainingFinished(session) && questions.length > 0 ? (
        <Card className="stack-s">
          <h2>{t.training.unfinishedTitle}</h2>
          <p>{t.training.unfinishedText(answeredCount(session), session.questionIds.length)}</p>
          <div className="actions">
            <Button
              onClick={() => {
                setRunning(true);
                void navigate({ pathname, search: "", hash: "" }, { replace: true });
              }}
            >
              {t.training.resume}
            </Button>
          </div>
        </Card>
      ) : null}
      <Builder key={preset ?? "custom"} bank={bank} initial={presetOf(preset) ?? session?.config ?? DEFAULT_CONFIG} onStart={start} />
    </div>
  );
}

function Builder({ bank, initial, onStart }: {
  bank: QuestionBank;
  initial: TrainingConfig;
  onStart: (config: TrainingConfig, questionIds: string[]) => void;
}) {
  const { locale, t } = useI18n();
  const { scope, content } = useScope();
  const progress = useQuestionProgress(scope);
  const favorites = useFavorites(scope);
  const [config, setConfig] = useState(initial);
  const countId = useId();
  if (progress === null || favorites === null) return <LoadingState label={t.common.loading} />;

  const history = { progress, favorites };
  const change = (changes: Partial<TrainingConfig>) => setConfig((current) => ({ ...current, ...changes }));
  const available = matchingQuestions(bank.pool, config, history).length;
  const size = Math.min(available, config.count ?? available);
  const topics = content.topics.filter((topic) => content.questions[topic.id]);

  return (
    <Card>
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          if (size > 0) onStart(config, selectTraining(bank.pool, config, history));
        }}
      >
        <ChoiceGroup
          legend={t.training.sourceTitle}
          value={config.source}
          onChange={(source) => change({ source })}
          choices={TRAINING_SOURCES.map((source) => ({
            id: source,
            label: `${t.training.sources[source].label} (${matchingQuestions(bank.pool, { ...config, source }, history).length})`,
            hint: t.training.sources[source].hint,
          }))}
        />
        <details className={styles.details}>
          <summary>{t.training.topicsTitle}: {config.topicIds.length === 0 ? t.training.allTopics : t.training.topicsChosen(config.topicIds.length)}</summary>
          <fieldset className={styles.group}>
            <legend className="visually-hidden">{t.training.topicsTitle}</legend>
            <div className={styles.choices}>
              {topics.map((topic) => (
                <label key={topic.id} className={styles.choice}>
                  <input
                    type="checkbox"
                    checked={config.topicIds.includes(topic.id)}
                    onChange={(event) => change({
                      topicIds: event.target.checked ? [...config.topicIds, topic.id] : config.topicIds.filter((id) => id !== topic.id),
                    })}
                  />
                  <span>{topic.title[locale]}</span>
                </label>
              ))}
            </div>
          </fieldset>
          {config.topicIds.length > 0 ? <Button variant="ghost" onClick={() => change({ topicIds: [] })}>{t.training.clearTopics}</Button> : null}
        </details>
        <ChoiceGroup
          legend={t.training.orderTitle}
          value={config.order}
          onChange={(order) => change({ order })}
          choices={[{ id: "random", label: t.training.random }, { id: "sequential", label: t.training.sequential }]}
        />
        <div>
          <label htmlFor={countId} className={styles.label}>{t.training.countTitle}</label>
          <select
            id={countId}
            className={styles.select}
            value={config.count ?? "all"}
            onChange={(event) => change({ count: event.target.value === "all" ? null : Number(event.target.value) })}
          >
            {TRAINING_COUNTS.map((count) => <option key={count} value={count}>{count}</option>)}
            <option value="all">{t.training.countAll}</option>
          </select>
        </div>
        <p role="status" className={styles.count}>{size === 0 ? t.training.nothing[config.source] : t.training.willBe(size, available)}</p>
        <div className="actions">
          <Button type="submit" size="lg" disabled={size === 0} icon={<Play size={18} aria-hidden />}>{t.training.start}</Button>
        </div>
      </form>
    </Card>
  );
}
