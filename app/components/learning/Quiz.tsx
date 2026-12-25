import { ArrowLeft, ArrowRight, Check, Eye, Info, RotateCcw, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";

import { optionOrder } from "@/domain/content/option-order";
import type { Question, Topic } from "@/domain/content/schema";
import { seededRandom } from "@/domain/random";
import { Button } from "~/components/ui/Button";
import { useI18n } from "~/i18n/context";
import { useTopicTexts } from "~/state/question-bank";
import { useAnswerKeys } from "~/state/use-answer-keys";
import { useHydrated } from "~/state/use-hydrated";
import { AnswerExplanation } from "./AnswerExplanation";
import { AnswerOption, type AnswerState } from "./AnswerOption";
import { FavoriteButton } from "./FavoriteButton";
import { KeysHint } from "./KeysHint";
import { QuestionCard } from "./QuestionCard";
import { QuestionProgress } from "./QuestionProgress";
import { QuestionPictures } from "./QuestionPictures";
import { QuestionTranslation, useTranslation } from "./QuestionTranslation";
import { ReportQuestion } from "./ReportQuestion";
import { pictureUrl } from "./pictures";
import play from "./play.module.css";
import { useQuestionFocus } from "./use-question-focus";
import styles from "./Quiz.module.css";

const newSeed = () => String(Math.random());

/**
 * Questions one at a time, graded as soon as an answer is chosen. Every answer goes to
 * `onAnswer`; whether an unfinished pass comes back after a reload is up to the caller
 * (`initialAnswers`). The address ("#q-12") keeps the place.
 *
 * With `onReveal` the questions are cards: the answer can be looked at without choosing, and the
 * explanation waits behind a button.
 */
export function Quiz({ questions, language, topicOf, initialAnswers = {}, initialRevealed = [], finished, note, onAnswer, onReveal, onRestart, onFinish }: {
  questions: readonly Question[];
  language: string;
  topicOf: (question: Question) => Topic | undefined;
  initialAnswers?: Readonly<Record<string, number>>;
  /** Questions whose answer was looked at without choosing one. */
  initialRevealed?: readonly string[];
  /** Said when every question is answered. */
  finished: (right: number, total: number) => string;
  /** What is and is not saved. */
  note: string;
  onAnswer?: (questionId: string, choice: number, correct: boolean) => Promise<void> | void;
  onReveal?: (questionId: string) => Promise<void> | void;
  onRestart?: () => void;
  /** The way to the result, offered after the last answer. */
  onFinish?: () => void;
}) {
  const { t } = useI18n();
  const hydrated = useHydrated();
  const { hash, search } = useLocation();
  const navigate = useNavigate();
  const [answers, setAnswers] = useState(initialAnswers);
  const [revealed, setRevealed] = useState<ReadonlySet<string>>(() => new Set(initialRevealed));
  /** The card whose explanation was asked for. */
  const [explained, setExplained] = useState<string | null>(null);
  const after = useRef<HTMLDivElement>(null);
  /** Another order of the options on every visit and every new start, the same while one goes back and forth. */
  const [seed, setSeed] = useState(newSeed);
  const [saveFailed, setSaveFailed] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

  // Any other fragment (the "skip to content" link) keeps the current question.
  const named = hydrated ? Number(/^#q-(\d+)$/.exec(hash)?.[1] ?? 0) : 0;
  const [last, setLast] = useState(() => Math.max(0, questions.findIndex((q) => initialAnswers[q.id] === undefined && !initialRevealed.includes(q.id))));
  if (named >= 1 && named <= questions.length && named - 1 !== last) setLast(named - 1);
  const position = Math.min(last, questions.length - 1);

  const question = questions[position]!;
  const chosen = answers[question.id];
  const isDone = (q: Question) => answers[q.id] !== undefined || revealed.has(q.id);
  const answered = isDone(question);
  const follow = useQuestionFocus(heading, position);
  // The pre-rendered page keeps the printed order: the build and the browser would shuffle differently.
  const order = useMemo(
    () => (hydrated ? optionOrder(question, seededRandom(`${seed}:${question.id}`)) : question.options.map((_, index) => index + 1)),
    [hydrated, question, seed],
  );
  const done = questions.filter(isDone).length;
  const right = questions.filter((q) => answers[q.id] === q.answer).length;

  const report = async (saved: Promise<void> | void) => {
    try {
      await saved;
      setSaveFailed(false);
    } catch {
      setSaveFailed(true);
    }
  };
  const choose = (choice: number) => {
    if (answered) return;
    setAnswers((current) => ({ ...current, [question.id]: choice }));
    void report(onAnswer?.(question.id, choice, choice === question.answer));
  };
  const reveal = () => {
    setRevealed((current) => new Set(current).add(question.id));
    void report(onReveal?.(question.id));
  };

  const goTo = (index: number) => {
    follow.current = true;
    void navigate({ search, hash: `#q-${index + 1}` }, { replace: true, preventScrollReset: true });
  };

  // After the last question come those that were passed over.
  const open = questions.findIndex((q) => !isDone(q));
  const nextIndex = position < questions.length - 1 ? position + 1 : onFinish && open >= 0 && open !== position ? open : null;
  const goOn = onFinish && done === questions.length ? onFinish : nextIndex === null ? undefined : () => goTo(nextIndex);

  const keys = useAnswerKeys({
    onNumber: (number) => { const option = order[number - 1]; if (option !== undefined) choose(option); },
    onEnter: answered ? goOn : undefined,
  });

  // The texts are on their way before the answer, those of the next question too.
  const topic = topicOf(question);
  const following = questions[position + 1];
  useTopicTexts(topic?.id);
  useTopicTexts(following ? topicOf(following)?.id : undefined);
  const translation = useTranslation(question, topic?.id);

  // The explanation that was asked for may open below the edge of a small screen.
  useEffect(() => {
    if (explained) after.current?.scrollIntoView({ block: "nearest" });
  }, [explained]);

  // The next pictures are fetched ahead, so that moving on does not wait for them.
  useEffect(() => {
    for (const image of questions[position + 1]?.images ?? []) new Image().src = pictureUrl(image);
  }, [questions, position]);

  const stateOf = (option: number): AnswerState => {
    if (!answered) return "idle";
    if (option === question.answer) return "correct";
    return option === chosen ? "incorrect" : "idle";
  };
  const labelOf = (option: number) => {
    if (!answered) return undefined;
    if (option === question.answer) return option === chosen ? t.quiz.yourRight : t.quiz.rightAnswer;
    return option === chosen ? t.quiz.yourWrong : undefined;
  };
  const resultOf = (q: Question) =>
    answers[q.id] === undefined ? "open" : answers[q.id] === q.answer ? "right" : "wrong";

  const verdict = !answered ? "waiting" : chosen === undefined ? "shown" : chosen === question.answer ? "right" : "wrong";
  const rightNumber = order.indexOf(question.answer) + 1;

  return (
    <>
      <div className={play.play} data-play>
        <QuestionProgress counter={onReveal ? t.cards.counter(position + 1, questions.length) : t.quiz.counter(position + 1, questions.length)} done={done} total={questions.length}>
          <p>{t.quiz.score(right)}</p>
        </QuestionProgress>
        <QuestionCard
          before={
            <p role="status" className={`${play.verdict} ${play[verdict] ?? ""}`}>
              {verdict === "right" ? <Check size={22} strokeWidth={3} aria-hidden /> : verdict === "wrong" ? <X size={22} strokeWidth={3} aria-hidden /> : null}
              {verdict === "waiting" ? t.play.choose : verdict === "right" ? t.quiz.announceRight : verdict === "wrong" ? t.quiz.announceWrong(rightNumber) : t.play.answerIs(rightNumber)}
            </p>
          }
          text={question.text}
          textLang={language}
          textRef={heading}
          optionsLabel={t.quiz.options}
          translation={<QuestionTranslation translation={translation} />}
          media={question.images.length > 0 ? <QuestionPictures question={question} /> : null}
          action={topic ? <FavoriteButton questionId={question.id} topicId={topic.id} /> : null}
          after={answered && topic ? (
            <div ref={after} className={play.after}>
              <AnswerExplanation
                key={question.id}
                question={question}
                chosen={chosen}
                order={order}
                topicId={topic.id}
                officialRef={topic.officialRef}
                noteOnly={onReveal !== undefined && explained !== question.id}
              />
            </div>
          ) : null}
        >
          {order.map((option, index) => (
            <AnswerOption
              key={`${question.id}-${option}`}
              number={index + 1}
              label={question.options[option - 1]!}
              lang={language}
              translation={translation.shown?.options[option - 1]}
              state={stateOf(option)}
              stateLabel={labelOf(option)}
              locked={answered}
              onSelect={() => choose(option)}
            />
          ))}
        </QuestionCard>
        {saveFailed ? <p role="alert" className="error-text">{t.quiz.saveFailed}</p> : null}

        <div className={play.bar}>
          <Button variant="secondary" className={play.back} disabled={position === 0} onClick={() => goTo(position - 1)} aria-label={t.quiz.previous} title={t.quiz.previous}>
            <ArrowLeft size={22} aria-hidden />
          </Button>
          {onReveal ? answered ? (
            <Button
              variant="secondary"
              className={play.side}
              icon={<Info size={20} aria-hidden />}
              aria-expanded={explained === question.id}
              onClick={() => setExplained((current) => (current === question.id ? null : question.id))}
            >
              {t.play.explanation}
            </Button>
          ) : (
            <Button variant="secondary" className={play.side} icon={<Eye size={20} aria-hidden />} onClick={reveal}>{t.cards.show}</Button>
          ) : null}
          <Button variant={answered ? "primary" : "secondary"} className={play.main} disabled={!goOn} onClick={goOn}>
            {onFinish && done === questions.length ? t.play.toResult : onReveal ? t.play.next : t.quiz.next}
            <ArrowRight size={20} aria-hidden />
          </Button>
        </div>
      </div>

      <div className={play.more}>
        {done === questions.length ? <p><strong>{finished(right, done)}</strong></p> : null}
        <details className={styles.list} onToggle={(event) => setListOpen(event.currentTarget.open)}>
          <summary>{t.quiz.all(questions.length)}</summary>
          {listOpen ? (
            <ol>
              {questions.map((q, index) => (
                <li key={q.id}>
                  <button
                    type="button"
                    className={styles[resultOf(q)]}
                    aria-current={index === position ? "step" : undefined}
                    aria-label={t.quiz.jump[resultOf(q)](index + 1)}
                    onClick={() => goTo(index)}
                  >
                    {index + 1}
                  </button>
                </li>
              ))}
            </ol>
          ) : null}
        </details>
        <div className={play.pageActions}>
          {done > 0 ? (
            <Button
              variant="ghost"
              icon={<RotateCcw size={18} aria-hidden />}
              onClick={() => {
                setAnswers({});
                setRevealed(new Set());
                setSeed(newSeed());
                onRestart?.();
                goTo(0);
              }}
            >
              {t.quiz.restart}
            </Button>
          ) : null}
          <ReportQuestion question={question} />
        </div>
        <p className="muted small">{t.quiz.reference(question.section, question.number)}. {note}</p>
        {keys ? <KeysHint>{t.quiz.keysHint}</KeysHint> : null}
      </div>
    </>
  );
}
