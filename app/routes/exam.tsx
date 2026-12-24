import { type CSSProperties, useCallback, useEffect, useRef, useState } from "react";
import { Clock3, Info, ShieldAlert } from "lucide-react";

import type { Question } from "@/domain/content/schema";
import { answerExamRun, createExamRun, finishExamRun, remainingExamSeconds, toggleExamReview, type ExamRun, flattenQuestionSets } from "@/domain/exam/run";
import { Button, ButtonLink } from "~/components/ui/Button";
import { Card } from "~/components/ui/Card";
import { Modal } from "~/components/ui/Dialog";
import { ExternalLink } from "~/components/ui/ExternalLink";
import { APP_NAME, PageHeader } from "~/components/ui/PageHeader";
import { LoadingState } from "~/components/ui/States";
import { AnswerOption } from "~/components/learning/AnswerOption";
import { BankError } from "~/components/learning/BankError";
import { ZoomablePicture } from "~/components/learning/PictureViewer";
import { QuestionCard } from "~/components/learning/QuestionCard";
import { pictureUrl } from "~/components/learning/pictures";
import { useI18n } from "~/i18n/context";
import { formatDate } from "~/i18n/index";
import { repositories, useAppState } from "~/state/app-state";
import { useQuestionBank } from "~/state/question-bank";
import { useAnswerKeys } from "~/state/use-answer-keys";
import { useScope, useScopeLinks } from "~/state/scope-context";
import styles from "./exam.module.css";

export default function Exam() {
  const { locale, t } = useI18n();
  const { scope, content, jurisdiction, category } = useScope();
  const { to, home } = useScopeLinks();
  const profile = content.examProfile;
  const { bank, failed, retry } = useQuestionBank();
  const { saveExamRun } = useAppState();
  const [loaded, setLoaded] = useState(false);
  const [run, setRun] = useState<ExamRun | null>(null);
  const [position, setPosition] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const [saveError, setSaveError] = useState(false);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const monitor = useRef<HTMLDivElement>(null);
  const palette = useRef<HTMLElement>(null);

  useEffect(() => {
    let active = true;
    void repositories.examRuns.load(scope).then((saved) => {
      if (!active) return;
      setLoaded(true);
      setRun(saved.value);
      if (saved.value) {
        setPosition(Math.max(0, saved.value.items.findIndex((item) => item.selectedOption === undefined)));
        setRemaining(remainingExamSeconds(saved.value, new Date()));
      }
    });
    return () => { active = false; };
  }, [scope.jurisdictionId, scope.categoryCode]);

  const sources = content.sources.filter((source) => profile?.sourceIds.includes(source.id));
  const currentItem = run?.status === "active" ? run.items[position] : undefined;
  const currentQuestion: Question | undefined = currentItem ? bank?.byId.get(currentItem.questionId)?.question : undefined;

  const persist = useCallback(async (next: ExamRun) => {
    setRun(next);
    const answers = next.items.flatMap(({ questionId, selectedOption, isCorrect }) => {
      const item = bank?.byId.get(questionId);
      return item && selectedOption !== undefined
        ? [{ questionId, topicId: item.topicId, choice: selectedOption, correct: isCorrect === true }]
        : [];
    });
    try {
      await saveExamRun(scope, next, answers);
      setSaveError(false);
    } catch {
      setSaveError(true);
    }
  }, [bank, saveExamRun, scope.jurisdictionId, scope.categoryCode]);

  useEffect(() => {
    if (!bank || !run || run.status !== "active") return;
    const timer = window.setInterval(() => {
      const seconds = remainingExamSeconds(run, new Date());
      setRemaining(seconds);
      if (seconds === 0) {
        void persist(finishExamRun(run, new Date(), "time"));
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [bank, run, persist]);

  // The monitor fits between the header and the bottom bar, so bring all of it into view.
  const activeRun = bank && run?.status === "active" ? run.id : null;
  useEffect(() => {
    if (activeRun) monitor.current?.scrollIntoView({ block: "start" });
  }, [activeRun]);

  // On a phone the row of numbers is wider than the screen: keep the current one visible.
  useEffect(() => {
    const row = palette.current;
    const current = row?.querySelector<HTMLElement>("[aria-current]");
    if (row && current) row.scrollLeft = current.offsetLeft - row.offsetLeft - (row.clientWidth - current.offsetWidth) / 2;
  }, [activeRun, position]);

  const start = async () => {
    if (!bank || !profile) return;
    const pool = flattenQuestionSets(bank.sets, scope.jurisdictionId, scope.categoryCode, content.topics);
    try {
      const next = createExamRun(pool, {
        id: crypto.randomUUID(),
        jurisdictionId: scope.jurisdictionId,
        categoryCode: scope.categoryCode,
        questionCount: profile.questionCount,
        timeLimitSec: profile.timeLimitSec,
        maxMistakes: profile.pass.kind === "maxMistakes" ? profile.pass.max : profile.questionCount - profile.pass.min,
        now: new Date(),
        ...(profile.composition ? { composition: profile.composition.groups } : {}),
      });
      setPosition(0);
      setRemaining(remainingExamSeconds(next, new Date()));
      await persist(next);
    } catch {
      setSaveError(true);
    }
  };

  const choose = async (displayOption: number) => {
    if (!run || !currentQuestion || !currentItem) return;
    if (!currentItem.optionOrder[displayOption - 1]) return;
    await persist(answerExamRun(run, currentQuestion, displayOption, new Date()));
  };

  const finish = async (ignoreUnanswered = false) => {
    if (!run) return;
    const unanswered = run.items.filter((item) => item.selectedOption === undefined).length;
    if (unanswered > 0 && !ignoreUnanswered) {
      setConfirmFinish(true);
      return;
    }
    setConfirmFinish(false);
    await persist(finishExamRun(run, new Date()));
  };

  const toggleReview = async () => {
    if (!run || !currentItem) return;
    await persist(toggleExamReview(run, currentItem.questionId));
  };

  useAnswerKeys({
    onNumber: (number) => { void choose(number); },
    onEnter: run && currentItem?.selectedOption !== undefined && position < run.items.length - 1 ? () => setPosition(position + 1) : undefined,
  });

  if (failed) return <BankError title={t.exam.title} onRetry={retry} />;
  if (bank === null || !loaded) {
    return <LoadingState label={t.exam.loading} />;
  }

  const rows: [string, string][] = [];
  if (profile) {
    rows.push([t.exam.questions, String(profile.questionCount)]);
    rows.push([t.exam.time, t.exam.minutes(Math.round(profile.timeLimitSec / 60))]);
    rows.push([t.exam.options, t.exam.optionsValue(profile.options.min, profile.options.max)]);
    if (profile.pass.kind === "maxMistakes") rows.push([t.exam.mistakes, t.exam.mistakesValue(profile.pass.max)]);
    if (profile.composition?.groups) {
      rows.push(...profile.composition.groups.map(({ group, count }) => [t.exam.groups[group], String(count)] as [string, string]));
    }
  }

  return (
    <div className="stack">
      <PageHeader
        title={t.exam.title}
        lead={`${jurisdiction.countryName[locale]} · ${t.context.categoryName(category.code)}`}
        crumbs={[home, { label: t.exam.title }]}
      />
      <div className={styles.banner}>
        <ShieldAlert size={22} aria-hidden />
        <p>{t.exam.lead}</p>
      </div>
      {profile?.composition?.mappingStatus === "unverified" ? <p className="muted">{t.exam.compositionUnverified}</p> : null}
      {profile?.status !== "published" ? (
        <p className={styles.verification}><Info size={18} aria-hidden />{t.exam.verified(formatDate(profile?.verifiedAt ?? "2026-12-22"))}</p>
      ) : null}
      {saveError ? <p role="alert" className="error-text">{t.exam.saveError}</p> : null}

      {run?.status === "completed" ? (
        <Card className="stack-s">
          <h2>{run.result?.passed ? t.exam.passed : t.exam.failed}</h2>
          <p>{t.exam.resultCorrect(run.result?.correct ?? 0)}</p>
          <p>{t.exam.resultMistakes(run.result?.mistakes ?? 0)}</p>
          <p>{t.exam.resultUnanswered(run.result?.unanswered ?? 0)}</p>
          <p className="muted small">{t.exam.counted}</p>
          <div className="actions">
            <ButtonLink to={to(`results?run=${run.id}`)}>{t.exam.reviewRun}</ButtonLink>
            <Button variant="secondary" onClick={() => { void start(); }}>{t.exam.newRun}</Button>
            <ButtonLink variant="ghost" to={to("results")}>{t.exam.history}</ButtonLink>
          </div>
        </Card>
      ) : run?.status === "active" && currentItem && currentQuestion ? (
        <div className={styles.monitorStage}>
          <div ref={monitor} className={styles.monitorBezel} role="group" aria-label={t.exam.monitorFrameLabel}>
            <span className={styles.monitorCamera} aria-hidden="true" />
            <section className={styles.examConsole} aria-label={t.exam.questionList}>
          <header className={styles.examConsoleHeader}>
            <div>
              <p className={styles.consoleEyebrow}>{t.exam.questionCounter(position + 1, run.items.length)}</p>
              <p className={styles.unanswered}>{t.exam.unansweredCount(run.items.filter((item) => item.selectedOption === undefined).length)}</p>
            </div>
            <div className={`${styles.timer} ${remaining <= 300 ? styles.timerWarning : ""}`}>
              <Clock3 size={18} aria-hidden />
              <span>{remaining > 0 && remaining <= 300 ? t.exam.timeWarning : t.exam.timeRemaining}</span>
              <strong aria-label={`${Math.floor(remaining / 60)} ${t.exam.minutes(1)} ${remaining % 60} ${t.exam.seconds}`}>{Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")}</strong>
            </div>
          </header>
          <div className={styles.examLayout}>
            <section className={`${styles.examQuestionPanel} ${currentQuestion.images.length ? styles.withPicture : ""}`} aria-label={t.exam.questionCounter(position + 1, run.items.length)}>
              {/* The key starts every question from its top, however far the last one was scrolled. */}
              <QuestionCard
                key={currentQuestion.id}
                meta={t.quiz.reference(currentQuestion.section, currentQuestion.number)}
                text={currentQuestion.text}
                textLang={jurisdiction.contentLanguage}
                optionsLabel={t.quiz.options}
                media={currentQuestion.images.length ? <div className={styles.pictures}>{currentQuestion.images.map((image) => (
                  <ZoomablePicture key={image.src} image={image} style={{ "--w": `${image.width}px`, "--ratio": image.width / image.height } as CSSProperties}>
                    <img src={pictureUrl(image)} width={image.width} height={image.height} alt={t.quiz.pictureAlt} />
                  </ZoomablePicture>
                ))}</div> : null}
              >
                {currentItem.optionOrder.map((sourceOption, displayIndex) => (
                  <AnswerOption
                    key={`${currentQuestion.id}-exam-${displayIndex}`}
                    number={displayIndex + 1}
                    label={currentQuestion.options[sourceOption - 1]!}
                    lang={jurisdiction.contentLanguage}
                    state={currentItem.selectedOption === sourceOption ? "selected" : "idle"}
                    onSelect={() => { void choose(displayIndex + 1); }}
                  />
                ))}
              </QuestionCard>
              <footer className={styles.examControls}>
                <Button variant="secondary" disabled={position === 0} onClick={() => setPosition((value) => Math.max(0, value - 1))}>{t.exam.previous}</Button>
                <Button variant="secondary" onClick={() => { void toggleReview(); }}>{currentItem.markedForReview ? t.exam.unmarkForReview : t.exam.markForReview}</Button>
                <Button variant="secondary" disabled={position === run.items.length - 1} onClick={() => setPosition((value) => Math.min(run.items.length - 1, value + 1))}>{t.exam.next}</Button>
                <Button onClick={() => { void finish(); }}>{t.exam.finish}</Button>
              </footer>
            </section>
            <div className={styles.examPaletteBottom}>
              <h2 className={styles.paletteTitle}>{t.exam.questionPalette}</h2>
              <nav ref={palette} className={styles.questionNav} aria-label={t.exam.questionList}>
                {run.items.map((item, index) => {
                  const state = item.markedForReview ? t.exam.marked : item.selectedOption === undefined ? t.exam.questionUnanswered : t.exam.questionAnswered;
                  return (
                    <button
                      key={item.questionId}
                      type="button"
                      className={`${styles.questionNumber} ${item.selectedOption !== undefined ? styles.numberAnswered : ""} ${item.markedForReview ? styles.numberMarked : ""}`}
                      onClick={() => setPosition(index)}
                      aria-current={index === position ? "step" : undefined}
                      aria-label={`${t.exam.questionCounter(index + 1, run.items.length)} · ${state}`}
                    >
                      {index + 1}
                    </button>
                  );
                })}
              </nav>
              <ul className={styles.legend}>
                <li><span className={styles.legendUnanswered} />{t.exam.questionUnanswered}</li>
                <li><span className={styles.legendAnswered} />{t.exam.questionAnswered}</li>
                <li><span className={styles.legendMarked} />{t.exam.marked}</li>
              </ul>
            </div>
          </div>
          </section>
          <div className={styles.monitorLowerBezel} aria-hidden="true">
            <span>{APP_NAME}</span>
            <span className={styles.monitorPower} />
          </div>
        </div>
        <div className={styles.monitorStand} aria-hidden="true">
          <div className={styles.monitorNeck} />
          <div className={styles.monitorFoot} />
        </div>
        <ButtonLink variant="ghost" to={to("results")}>{t.exam.history}</ButtonLink>
      </div>
      ) : (
        <>
          <div className={styles.columns}>
            <Card>
              <h2 className={styles.heading}>{t.exam.params}</h2>
              <dl className={styles.params}>{rows.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
            </Card>
            <Card>
              <h2 className={styles.heading}>{t.exam.sources}</h2>
              <ul className={styles.sources}>{sources.map((source) => <li key={source.id}><ExternalLink href={source.url} lang="uk">{source.title}</ExternalLink></li>)}</ul>
            </Card>
          </div>
          <div className={styles.start}>
            {profile ? <Button size="lg" onClick={() => { void start(); }}>{t.exam.startSimulation}</Button> : null}
            <ButtonLink variant="ghost" to={to("results")}>{t.exam.history}</ButtonLink>
          </div>
        </>
      )}
      <Modal
        open={confirmFinish}
        onClose={() => setConfirmFinish(false)}
        title={t.exam.finishConfirmTitle}
        actions={(
          <>
            <Button variant="secondary" onClick={() => setConfirmFinish(false)}>{t.exam.returnToQuestions}</Button>
            <Button variant="danger" onClick={() => { void finish(true); }}>{t.exam.finishAnyway}</Button>
          </>
        )}
      >
        <p>{t.exam.finishConfirmText(run?.status === "active" ? run.items.filter((item) => item.selectedOption === undefined).length : 0)}</p>
      </Modal>
    </div>
  );
}
