import { Layers, SlidersHorizontal } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { useSearchParams } from "react-router";

import { type CardSet, CARD_SETS, buildCardQueue } from "@/domain/learning/cards";
import { type TrainingSession, isTrainingFinished } from "@/domain/learning/training";
import { BankError } from "~/components/learning/BankError";
import { ChoiceGroup } from "~/components/learning/ChoiceGroup";
import { Quiz } from "~/components/learning/Quiz";
import { ResultCard } from "~/components/learning/ResultCard";
import play from "~/components/learning/play.module.css";
import styles from "~/components/learning/study.module.css";
import { useFreshAddress } from "~/components/learning/use-fresh-address";
import { Button, ButtonLink } from "~/components/ui/Button";
import { Card } from "~/components/ui/Card";
import { APP_NAME, PageHeader } from "~/components/ui/PageHeader";
import { EmptyState, LoadingState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { repositories, useAppState, useCardDeck, useFavorites } from "~/state/app-state";
import { useQuestionBank } from "~/state/question-bank";
import { useScope, useScopeLinks } from "~/state/scope-context";
import { useHydrated } from "~/state/use-hydrated";

/**
 * Cards start at once: those whose day has come, then new ones. An answer decides by itself when
 * the card returns, so the learner is not asked how well they remember.
 */
export default function Cards() {
  const { t } = useI18n();
  const { scope, content, jurisdiction } = useScope();
  const { to, home } = useScopeLinks();
  const { jurisdictionId, categoryCode } = scope;
  const { recordQuestionAnswer, rateCard, saveCardSitting } = useAppState();
  const { bank, failed, retry } = useQuestionBank();
  const deck = useCardDeck(scope);
  const favorites = useFavorites(scope);
  const hydrated = useHydrated();
  const [searchParams] = useSearchParams();
  const { clearing, clear } = useFreshAddress();
  const asked = CARD_SETS.find((set) => set === searchParams.get("set"));

  /** undefined until the storage has been read. */
  const [sitting, setSitting] = useState<TrainingSession | null | undefined>(undefined);
  const [view, setView] = useState<"cards" | "result" | "setup">("cards");

  useEffect(() => {
    let active = true;
    void repositories.cardSitting.load({ jurisdictionId, categoryCode }).then(({ value }) => {
      if (active) setSitting(value && !isTrainingFinished(value) ? value : null);
    });
    return () => { active = false; };
  }, [jurisdictionId, categoryCode]);

  const save = async (next: TrainingSession) => {
    setSitting(next);
    await saveCardSitting(scope, next);
  };
  const queueFor = (set: CardSet, topicId: string | null) =>
    buildCardQueue(bank!.pool, deck!, { set, topicId, favoriteIds: new Set(Object.keys(favorites!.questions)), now: new Date() });
  const start = (questionIds: string[]) => {
    setView("cards");
    clear();
    // Without storage the cards still work; what fails is said at the first answer.
    save({
      id: crypto.randomUUID(),
      config: { topicIds: [], source: "all", order: "sequential", count: null },
      questionIds,
      answers: {},
      startedAt: new Date().toISOString(),
    }).catch(() => undefined);
  };

  const ready = hydrated && sitting !== undefined && bank !== null && bank.pool.length > 0 && deck !== null && favorites !== null;
  const mustStart = ready && view === "cards" && (sitting === null || asked !== undefined);
  useEffect(() => {
    if (!mustStart) return;
    const { ids } = queueFor(asked ?? "scheduled", null);
    if (ids.length > 0) start(ids);
    else setView("setup");
    // Runs once for every time cards are wanted and there are none; what it reads is then ready.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mustStart]);

  if (failed) return <BankError title={t.cards.title} onRetry={retry} />;
  const title = <><title>{`${t.cards.title} · ${APP_NAME}`}</title><h1 className="visually-hidden">{t.cards.title}</h1></>;
  if (bank?.pool.length === 0) {
    return (
      <div className="stack">
        <PageHeader title={t.cards.title} crumbs={[home, { label: t.cards.title }]} />
        <EmptyState icon={Layers} title={t.cards.emptyTitle}><p>{t.learn.emptyText}</p></EmptyState>
      </div>
    );
  }
  if (!ready || clearing || (view !== "setup" && (!sitting || mustStart))) return <>{title}<LoadingState label={t.common.loading} /></>;

  if (view === "setup" || !sitting) {
    return (
      <div className="stack">
        <PageHeader title={t.cards.title} lead={t.cards.lead} crumbs={[home, { label: t.cards.title }]} />
        <Setup queueFor={queueFor} initial={asked ?? "scheduled"} onStart={start} />
      </div>
    );
  }

  // A question can leave the bank between two visits.
  const questions = sitting.questionIds.flatMap((id) => bank.byId.get(id)?.question ?? []);
  const topics = new Map(content.topics.map((topic) => [topic.id, topic]));
  const right = questions.filter((question) => sitting.answers[question.id] === question.answer).length;
  if (view === "result") {
    const again = questions.filter((question) => sitting.answers[question.id] !== question.answer);
    return (
      <>
        {title}
        <ResultCard title={t.cards.doneTitle} right={right} total={questions.length} advice={again.length > 0 ? t.play.adviceRepeat : t.play.adviceClean}>
          <Button onClick={() => {
            const { ids } = queueFor("scheduled", null);
            if (ids.length > 0) start(ids);
            else setView("setup");
          }}>{t.cards.more}</Button>
          {again.length > 0 ? <Button variant="secondary" onClick={() => start(again.map((question) => question.id))}>{t.training.repeatMissed(again.length)}</Button> : null}
          <ButtonLink variant="secondary" to={to("practice/training")}>{t.cards.toTraining}</ButtonLink>
        </ResultCard>
      </>
    );
  }
  return (
    <>
      {title}
      <Quiz
        key={sitting.id}
        questions={questions}
        language={jurisdiction.contentLanguage}
        topicOf={(question) => topics.get(bank.byId.get(question.id)?.topicId ?? "")}
        initialAnswers={sitting.answers}
        initialRevealed={sitting.revealed}
        finished={t.cards.finished}
        note={t.cards.note}
        onAnswer={async (questionId, choice, correct) => {
          await Promise.all([
            save({ ...sitting, answers: { ...sitting.answers, [questionId]: choice } }),
            recordQuestionAnswer(scope, questionId, bank.byId.get(questionId)!.topicId, choice, correct),
          ]);
        }}
        onReveal={async (questionId) => {
          await Promise.all([
            save({ ...sitting, revealed: [...(sitting.revealed ?? []), questionId] }),
            // Read, not recalled: it comes back tomorrow.
            rateCard(scope, questionId, bank.byId.get(questionId)!.topicId, "hard"),
          ]);
        }}
        onRestart={() => { save({ ...sitting, answers: {}, revealed: [] }).catch(() => undefined); }}
        onFinish={() => setView("result")}
      />
      <div className={play.more}>
        <div className={play.pageActions}>
          <Button variant="ghost" icon={<SlidersHorizontal size={18} aria-hidden />} onClick={() => setView("setup")}>{t.cards.settings}</Button>
        </div>
      </div>
    </>
  );
}

function Setup({ queueFor, initial, onStart }: {
  queueFor: (set: CardSet, topicId: string | null) => ReturnType<typeof buildCardQueue>;
  initial: CardSet;
  onStart: (ids: string[]) => void;
}) {
  const { locale, t } = useI18n();
  const { content } = useScope();
  const [set, setSet] = useState<CardSet>(initial);
  const [topicId, setTopicId] = useState("");
  const topicSelect = useId();
  const queue = queueFor(set, topicId || null);
  return (
    <Card>
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          if (queue.ids.length > 0) onStart(queue.ids);
        }}
      >
        <ChoiceGroup
          legend={t.cards.setTitle}
          value={set}
          onChange={setSet}
          choices={CARD_SETS.map((id) => ({ id, label: t.cards.sets[id].label, hint: t.cards.sets[id].hint }))}
        />
        <div>
          <label htmlFor={topicSelect} className={styles.label}>{t.cards.topic}</label>
          <select id={topicSelect} className={styles.select} value={topicId} onChange={(event) => setTopicId(event.target.value)}>
            <option value="">{t.training.allTopics}</option>
            {content.topics.filter((topic) => content.questions[topic.id]).map((topic) => (
              <option key={topic.id} value={topic.id}>{topic.title[locale]}</option>
            ))}
          </select>
        </div>
        <p role="status" className={styles.count}>
          {queue.ids.length === 0 ? t.cards.nothing[set] : set === "scheduled" ? t.cards.scheduled(queue.due, queue.fresh) : t.cards.inSitting(queue.ids.length)}
        </p>
        <div className="actions">
          <Button type="submit" size="lg" disabled={queue.ids.length === 0} icon={<Layers size={18} aria-hidden />}>{t.cards.start}</Button>
        </div>
        <p className="muted small">{t.cards.how}</p>
      </form>
    </Card>
  );
}
