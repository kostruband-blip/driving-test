import { ArrowRight, GraduationCap, Pause, Play } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  type ExamRun,
  answerExamRun,
  createExamRun,
  finishExamRun,
  flattenQuestionSets,
  nextUnanswered,
  pauseExamRun,
  remainingExamSeconds,
  resumeExamRun,
} from "@/domain/exam/run";
import { AnswerOption } from "~/components/learning/AnswerOption";
import { BankError } from "~/components/learning/BankError";
import { ExamTimer } from "~/components/learning/ExamTimer";
import { KeysHint } from "~/components/learning/KeysHint";
import { QuestionCard } from "~/components/learning/QuestionCard";
import { QuestionPictures } from "~/components/learning/QuestionPictures";
import { ResultCard } from "~/components/learning/ResultCard";
import play from "~/components/learning/play.module.css";
import quiz from "~/components/learning/Quiz.module.css";
import { useQuestionFocus } from "~/components/learning/use-question-focus";
import { Button, ButtonLink } from "~/components/ui/Button";
import { Card } from "~/components/ui/Card";
import { Modal } from "~/components/ui/Dialog";
import { ExternalLink } from "~/components/ui/ExternalLink";
import { APP_NAME, PageHeader } from "~/components/ui/PageHeader";
import { EmptyState, LoadingState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { formatDate } from "~/i18n/index";
import { repositories, useAppState } from "~/state/app-state";
import { useQuestionBank } from "~/state/question-bank";
import { useScope, useScopeLinks } from "~/state/scope-context";
import { useAnswerKeys } from "~/state/use-answer-keys";
import styles from "./exam.module.css";

/** The trial exam: its conditions, the questions against the clock, and the result. */
export default function Exam() {
  const { t } = useI18n();
  const { scope, content, jurisdiction } = useScope();
  const { to } = useScopeLinks();
  const { jurisdictionId, categoryCode } = scope;
  const profile = content.examProfile;
  const { bank, failed, retry } = useQuestionBank();
  const { saveExamRun } = useAppState();
  /** undefined until the storage has been read; an exam finished on an earlier visit is not shown again. */
  const [run, setRun] = useState<ExamRun | null | undefined>(undefined);
  const [position, setPosition] = useState(0);
  /** The option marked on the screen; it counts once the learner presses "Answer". */
  const [mark, setMark] = useState<number | null>(null);
  const [remaining, setRemaining] = useState(0);
  const [saveError, setSaveError] = useState(false);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const follow = useQuestionFocus(heading, position);

  useEffect(() => {
    let active = true;
    void repositories.examRuns.load({ jurisdictionId, categoryCode }).then(({ value }) => {
      if (!active) return;
      const open = value?.status === "active" ? value : null;
      setRun(open);
      if (open) {
        setPosition(Math.max(0, open.items.findIndex((item) => item.selectedOption === undefined)));
        setRemaining(remainingExamSeconds(open, new Date()));
      }
    });
    return () => { active = false; };
  }, [jurisdictionId, categoryCode]);

  const persist = useCallback(async (next: ExamRun) => {
    setRun(next);
    const answers = next.items.flatMap(({ questionId, selectedOption, isCorrect }) => {
      const item = bank?.byId.get(questionId);
      return item && selectedOption !== undefined
        ? [{ questionId, topicId: item.topicId, choice: selectedOption, correct: isCorrect === true }]
        : [];
    });
    try {
      await saveExamRun({ jurisdictionId, categoryCode }, next, answers);
      setSaveError(false);
    } catch {
      setSaveError(true);
    }
  }, [bank, saveExamRun, jurisdictionId, categoryCode]);

  useEffect(() => {
    if (!bank || run?.status !== "active" || run.pausedAt) return;
    const timer = window.setInterval(() => {
      const seconds = remainingExamSeconds(run, new Date());
      setRemaining(seconds);
      if (seconds === 0) void persist(finishExamRun(run, new Date(), "time"));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [bank, run, persist]);

  const start = async () => {
    if (!bank || !profile) return;
    const pool = flattenQuestionSets(bank.sets, jurisdictionId, categoryCode, content.topics);
    try {
      const next = createExamRun(pool, {
        id: crypto.randomUUID(),
        jurisdictionId,
        categoryCode,
        questionCount: profile.questionCount,
        timeLimitSec: profile.timeLimitSec,
        maxMistakes: profile.pass.kind === "maxMistakes" ? profile.pass.max : profile.questionCount - profile.pass.min,
        now: new Date(),
        ...(profile.composition ? { composition: profile.composition.groups } : {}),
      });
      setPosition(0);
      setMark(null);
      setRemaining(remainingExamSeconds(next, new Date()));
      window.scrollTo(0, 0);
      await persist(next);
    } catch {
      setSaveError(true);
    }
  };

  const active = run?.status === "active" ? run : null;
  const item = active?.items[position];
  const question = item ? bank?.byId.get(item.questionId)?.question : undefined;
  const given = item?.selectedOption === undefined ? null : item.optionOrder.indexOf(item.selectedOption) + 1;
  const marked = mark ?? given;
  /** The next question still to be answered; null on the last one. */
  const next = active ? nextUnanswered(active, position) : null;
  const paused = active?.pausedAt !== undefined;

  const goTo = (index: number) => {
    follow.current = true;
    setMark(null);
    setPosition(index);
  };
  const answer = () => {
    if (!active || !question || marked === null) return;
    const now = new Date();
    const answered = answerExamRun(active, question, marked, now);
    void persist(next === null ? finishExamRun(answered, now) : answered);
    if (next !== null) goTo(next);
  };

  const keys = useAnswerKeys({
    onNumber: (number) => { if (item && !paused && number <= item.optionOrder.length) setMark(number); },
    onEnter: active && !paused && marked !== null ? answer : undefined,
  });

  if (failed) return <BankError title={t.exam.title} onRetry={retry} />;
  const title = <><title>{`${t.exam.title} · ${APP_NAME}`}</title><h1 className="visually-hidden">{t.exam.title}</h1></>;
  if (bank === null || run === undefined) return <>{title}<LoadingState label={t.exam.loading} /></>;
  const saveAlert = saveError ? <p role="alert" className="error-text">{t.exam.saveError}</p> : null;

  if (run?.status === "completed" && run.result) {
    const { passed, correct, reason } = run.result;
    return (
      <>
        {title}
        {saveAlert}
        <ResultCard
          title={passed ? t.exam.passed : t.exam.failed}
          right={correct}
          total={run.items.length}
          passed={passed}
          advice={reason === "passed" ? t.exam.advicePassed : { title: t.results.reasons[reason], text: t.exam.adviceFailed(run.maxMistakes) }}
        >
          <Button onClick={() => { void start(); }}>{t.exam.newRun}</Button>
          <ButtonLink variant="secondary" to={to("learn")}>{t.exam.toLearning}</ButtonLink>
          <ButtonLink variant="secondary" to={to(`results?run=${run.id}`)}>{t.exam.reviewRun}</ButtonLink>
        </ResultCard>
      </>
    );
  }

  if (!active || !item || !question) return <>{saveAlert}<ExamStart onStart={() => { void start(); }} /></>;

  const total = active.items.length;
  const left = active.items.filter(({ selectedOption }) => selectedOption === undefined).length;
  return (
    <>
      {title}
      {saveAlert}
      <div className={play.play} data-play>
        <div className={styles.top}>
          <p className={styles.badge}>{t.exam.questionCounter(position + 1, total)}</p>
          <ExamTimer remainingSec={remaining} label={t.exam.timeRemaining} warningAtSec={300} />
          <button
            type="button"
            className={styles.pause}
            aria-label={paused ? t.exam.resume : t.exam.pause}
            onClick={() => { void persist(paused ? resumeExamRun(active, new Date()) : pauseExamRun(active, new Date())); }}
          >
            {paused ? <Play size={24} aria-hidden /> : <Pause size={24} aria-hidden />}
          </button>
        </div>
        {paused ? (
          <Card className={styles.paused}>
            <h2>{t.exam.pausedTitle}</h2>
            <p>{t.exam.pausedText}</p>
            <Button size="lg" icon={<Play size={20} aria-hidden />} onClick={() => { void persist(resumeExamRun(active, new Date())); }}>{t.exam.resume}</Button>
          </Card>
        ) : (
          <>
            <QuestionCard
              text={question.text}
              textLang={jurisdiction.contentLanguage}
              textRef={heading}
              optionsLabel={t.quiz.options}
              media={question.images.length > 0 ? <QuestionPictures question={question} /> : null}
            >
              {item.optionOrder.map((option, index) => (
                <AnswerOption
                  key={`${question.id}-${option}`}
                  number={index + 1}
                  label={question.options[option - 1]!}
                  lang={jurisdiction.contentLanguage}
                  state={marked === index + 1 ? "selected" : "idle"}
                  onSelect={() => setMark(index + 1)}
                />
              ))}
            </QuestionCard>
            <div className={play.bar}>
              <Button variant="secondary" className={play.side} disabled={next === null} onClick={() => { if (next !== null) goTo(next); }}>{t.exam.skip}</Button>
              <Button className={play.main} disabled={marked === null} onClick={answer}>
                {next === null ? t.exam.finish : t.exam.answer}
                <ArrowRight size={20} aria-hidden />
              </Button>
            </div>
          </>
        )}
      </div>

      {paused ? null : (
        <div className={play.more}>
          <details className={quiz.list}>
            <summary>{t.exam.questionList(left)}</summary>
            <ol>
              {active.items.map((entry, index) => {
                const done = entry.selectedOption !== undefined;
                return (
                  <li key={entry.questionId}>
                    <button
                      type="button"
                      className={done ? styles.done : undefined}
                      aria-current={index === position ? "step" : undefined}
                      aria-label={`${t.exam.questionCounter(index + 1, total)} · ${done ? t.exam.questionAnswered : t.exam.questionUnanswered}`}
                      onClick={() => goTo(index)}
                    >
                      {index + 1}
                    </button>
                  </li>
                );
              })}
            </ol>
          </details>
          <div className={play.pageActions}>
            <Button variant="ghost" onClick={() => setConfirmFinish(true)}>{t.exam.finishEarly}</Button>
          </div>
          <p className="muted small">{t.quiz.reference(question.section, question.number)}</p>
          {keys ? <KeysHint>{t.exam.keysHint}</KeysHint> : null}
        </div>
      )}

      <Modal
        open={confirmFinish}
        onClose={() => setConfirmFinish(false)}
        title={t.exam.finishConfirmTitle}
        actions={(
          <>
            <Button variant="secondary" onClick={() => setConfirmFinish(false)}>{t.exam.returnToQuestions}</Button>
            <Button variant="danger" onClick={() => { setConfirmFinish(false); void persist(finishExamRun(active, new Date())); }}>{t.exam.finish}</Button>
          </>
        )}
      >
        <p>{t.exam.finishConfirmText(left)}</p>
      </Modal>
    </>
  );
}

/** One button; the conditions and their sources are there for those who ask. */
function ExamStart({ onStart }: { onStart: () => void }) {
  const { locale, t } = useI18n();
  const { content, jurisdiction, category } = useScope();
  const { to, home } = useScopeLinks();
  const profile = content.examProfile;
  const crumbs = [home, { label: t.exam.title }];
  if (!profile) {
    return (
      <div className="stack">
        <PageHeader title={t.exam.title} crumbs={crumbs} />
        <EmptyState icon={GraduationCap} title={t.exam.noProfileTitle}><p>{t.exam.noProfileText}</p></EmptyState>
      </div>
    );
  }
  const minutes = Math.round(profile.timeLimitSec / 60);
  const rows: [string, string][] = [
    [t.exam.questions, String(profile.questionCount)],
    [t.exam.time, t.exam.minutes(minutes)],
    [t.exam.options, t.exam.optionsValue(profile.options.min, profile.options.max)],
  ];
  if (profile.pass.kind === "maxMistakes") rows.push([t.exam.mistakes, t.exam.mistakesValue(profile.pass.max)]);
  for (const { group, count } of profile.composition?.groups ?? []) rows.push([t.exam.groups[group], String(count)]);
  return (
    <div className={`stack ${styles.start}`}>
      <PageHeader title={t.exam.title} lead={`${jurisdiction.countryName[locale]} · ${t.context.categoryName(category.code)}`} crumbs={crumbs} />
      <Card className="stack-s">
        <ul className={styles.facts}>
          <li><strong>{profile.questionCount}</strong> {t.exam.facts.questions}</li>
          <li><strong>{minutes}</strong> {t.exam.facts.minutes}</li>
          {profile.pass.kind === "maxMistakes" ? <li><strong>{profile.pass.max}</strong> {t.exam.facts.mistakes}</li> : null}
        </ul>
        <p>{t.exam.lead}</p>
        <Button size="lg" className={styles.go} onClick={onStart}>{t.exam.start}<ArrowRight size={20} aria-hidden /></Button>
        <div><ButtonLink variant="ghost" to={to("results")}>{t.exam.history}</ButtonLink></div>
      </Card>
      <details className={styles.conditions}>
        <summary>{t.exam.params}</summary>
        <div className="stack-s">
          <dl className={styles.params}>{rows.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
          {profile.composition?.mappingStatus === "unverified" ? <p className="muted small">{t.exam.compositionUnverified}</p> : null}
          {profile.status !== "published" ? <p className="muted small">{t.exam.verified(formatDate(profile.verifiedAt ?? "2026-12-22"))}</p> : null}
          <h2 className={styles.heading}>{t.exam.sources}</h2>
          <ul className={styles.sources}>
            {content.sources.filter((source) => profile.sourceIds.includes(source.id)).map((source) => (
              <li key={source.id}><ExternalLink href={source.url} lang="uk">{source.title}</ExternalLink></li>
            ))}
          </ul>
        </div>
      </details>
    </div>
  );
}
