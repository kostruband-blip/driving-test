import { Eye, Layers } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { type CardRating, type CardSet, CARD_RATINGS, CARD_SETS, buildCardQueue } from "@/domain/learning/cards";
import { AnswerExplanation } from "~/components/learning/AnswerExplanation";
import { BankError } from "~/components/learning/BankError";
import { ChoiceGroup } from "~/components/learning/ChoiceGroup";
import { FavoriteButton } from "~/components/learning/FavoriteButton";
import { KeysHint } from "~/components/learning/KeysHint";
import { PrintedOptions } from "~/components/learning/PrintedOptions";
import { QuestionCard } from "~/components/learning/QuestionCard";
import { QuestionTranslation, useTranslation } from "~/components/learning/QuestionTranslation";
import { ReportQuestion } from "~/components/learning/ReportQuestion";
import { QuestionPictures } from "~/components/learning/QuestionPictures";
import styles from "~/components/learning/study.module.css";
import { Button, ButtonLink } from "~/components/ui/Button";
import { Card } from "~/components/ui/Card";
import { PageHeader } from "~/components/ui/PageHeader";
import { EmptyState, LoadingState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { useAppState, useCardDeck, useFavorites } from "~/state/app-state";
import { useAnswerKeys } from "~/state/use-answer-keys";
import { type QuestionBank, useQuestionBank, useTopicTexts } from "~/state/question-bank";
import { useScope, useScopeLinks } from "~/state/scope-context";

/** Recall the answer, look at it, say how it went: the card comes back sooner or later accordingly. */
export default function Cards() {
  const { t } = useI18n();
  const { scope } = useScope();
  const { to, home } = useScopeLinks();
  const { bank, failed, retry } = useQuestionBank();
  const deck = useCardDeck(scope);
  const favorites = useFavorites(scope);
  const [sitting, setSitting] = useState<{ id: number; ids: string[] } | null>(null);

  if (failed) return <BankError title={t.cards.title} onRetry={retry} />;
  return (
    <div className="stack">
      <PageHeader
        title={t.cards.title}
        lead={t.cards.lead}
        crumbs={[home, { label: t.learn.title, to: to("learn") }, { label: t.cards.title }]}
      />
      {bank === null || deck === null || favorites === null ? (
        <LoadingState label={t.common.loading} />
      ) : bank.pool.length === 0 ? (
        <EmptyState icon={Layers} title={t.cards.emptyTitle}><p>{t.learn.emptyText}</p></EmptyState>
      ) : sitting ? (
        <Sitting key={sitting.id} ids={sitting.ids} bank={bank} onEnd={() => setSitting(null)} />
      ) : (
        <Setup
          queueFor={(set, topicId) => buildCardQueue(bank.pool, deck, { set, topicId, favoriteIds: new Set(Object.keys(favorites.questions)), now: new Date() })}
          onStart={(ids) => setSitting({ id: Date.now(), ids })}
        />
      )}
    </div>
  );
}

function Setup({ queueFor, onStart }: {
  queueFor: (set: CardSet, topicId: string | null) => ReturnType<typeof buildCardQueue>;
  onStart: (ids: string[]) => void;
}) {
  const { locale, t } = useI18n();
  const { content } = useScope();
  const [set, setSet] = useState<CardSet>("scheduled");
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

/** Enter shows the answer, 1–3 rate it: the same keys as the buttons in their order. */
function CardKeys({ open, onOpen, onRate }: { open: boolean; onOpen: () => void; onRate: (rating: CardRating) => void }) {
  const { t } = useI18n();
  const keys = useAnswerKeys({
    onNumber: open ? (number) => { const rating = CARD_RATINGS[number - 1]; if (rating) onRate(rating); } : undefined,
    onEnter: open ? undefined : onOpen,
  });
  return keys ? <KeysHint>{t.cards.keysHint}</KeysHint> : null;
}

function Sitting({ ids, bank, onEnd }: { ids: string[]; bank: QuestionBank; onEnd: () => void }) {
  const { t } = useI18n();
  const { scope, content, jurisdiction } = useScope();
  const { to } = useScopeLinks();
  const { rateCard } = useAppState();
  /** A forgotten card returns to the end of the same sitting. */
  const [queue, setQueue] = useState(ids);
  const [position, setPosition] = useState(0);
  const [open, setOpen] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [counts, setCounts] = useState<Record<CardRating, number>>({ again: 0, hard: 0, good: 0 });
  const heading = useRef<HTMLHeadingElement>(null);
  const answer = useRef<HTMLParagraphElement>(null);

  useEffect(() => heading.current?.focus({ preventScroll: position === 0 }), [position]);
  useEffect(() => { if (open) answer.current?.focus(); }, [open]);

  const item = bank.byId.get(queue[position] ?? "");
  useTopicTexts(item?.topicId);
  const translation = useTranslation(item?.question, item?.topicId);
  if (!item) {
    return (
      <Card className="stack-s">
        <h2 ref={heading} tabIndex={-1}>{t.cards.doneTitle}</h2>
        <p>{t.cards.doneText(counts.good, counts.hard, counts.again)}</p>
        {saveFailed ? <p role="alert" className="error-text">{t.cards.saveFailed}</p> : null}
        <div className="actions">
          <Button onClick={onEnd}>{t.cards.more}</Button>
          <ButtonLink variant="secondary" to={to("practice/training")}>{t.cards.toTraining}</ButtonLink>
        </div>
      </Card>
    );
  }

  const { question, topicId } = item;
  const topic = content.topics.find((candidate) => candidate.id === topicId);
  const rate = (rating: CardRating) => {
    rateCard(scope, question.id, topicId, rating).then(() => setSaveFailed(false), () => setSaveFailed(true));
    setCounts((current) => ({ ...current, [rating]: current[rating] + 1 }));
    if (rating === "again") setQueue((current) => [...current, question.id]);
    setOpen(false);
    setPosition((current) => current + 1);
  };

  return (
    <div className="stack-s">
      <CardKeys open={open} onOpen={() => setOpen(true)} onRate={rate} />
      <QuestionCard
        counter={t.cards.counter(position + 1, queue.length)}
        meta={t.quiz.reference(question.section, question.number)}
        text={question.text}
        textLang={jurisdiction.contentLanguage}
        textRef={heading}
        optionsLabel={t.quiz.options}
        translation={<QuestionTranslation translation={translation} />}
        media={<QuestionPictures question={question} />}
        action={<FavoriteButton questionId={question.id} topicId={topicId} />}
        after={open ? <AnswerExplanation question={question} topicId={topicId} officialRef={topic?.officialRef} /> : null}
        footer={open ? CARD_RATINGS.map((rating) => (
          <Button key={rating} variant={rating === "good" ? "primary" : "secondary"} onClick={() => rate(rating)}>{t.cards.ratings[rating]}</Button>
        )) : <Button icon={<Eye size={18} aria-hidden />} onClick={() => setOpen(true)}>{t.cards.show}</Button>}
      >
        {open ? <p ref={answer} tabIndex={-1} className="muted small">{t.cards.rate}</p> : null}
        <PrintedOptions question={question} language={jurisdiction.contentLanguage} showAnswer={open} translations={translation.shown?.options} />
      </QuestionCard>
      {saveFailed ? <p role="alert" className="error-text">{t.cards.saveFailed}</p> : null}
      <div className="actions">
        <Button variant="ghost" onClick={onEnd}>{t.cards.stop}</Button>
        <ReportQuestion question={question} />
      </div>
    </div>
  );
}
