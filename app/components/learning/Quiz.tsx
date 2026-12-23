import { ArrowLeft, ArrowRight, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";

import type { QuestionExplanation } from "@/domain/content/explanation";
import type { OfficialRef, Question } from "@/domain/content/schema";
import { Button } from "~/components/ui/Button";
import { useI18n } from "~/i18n/context";
import { useHydrated } from "~/state/use-hydrated";
import { AnswerOption, type AnswerState } from "./AnswerOption";
import { QuestionCard } from "./QuestionCard";
import { ExternalLink } from "~/components/ui/ExternalLink";
import styles from "./Quiz.module.css";

const assetUrl = (path: string) => `${import.meta.env.BASE_URL}${path}`;

/**
 * The questions of one topic, one at a time, graded as soon as an answer is
 * chosen. Answers live only as long as the page: nothing is saved yet. The
 * address ("#q-12") keeps the place across a reload.
 */
export function Quiz({ questions, language, explanations = {}, officialRef, onAnswer }: {
  questions: readonly Question[];
  language: string;
  explanations?: Readonly<Record<string, QuestionExplanation>>;
  officialRef?: OfficialRef;
  onAnswer?: (questionId: string, choice: number, correct: boolean) => Promise<void> | void;
}) {
  const { locale, t } = useI18n();
  const hydrated = useHydrated();
  const { hash, search } = useLocation();
  const navigate = useNavigate();
  const [answers, setAnswers] = useState<Readonly<Record<string, number>>>({});
  const [saveFailed, setSaveFailed] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);

  // Any other fragment (the "skip to content" link) keeps the current question.
  const named = hydrated ? Number(/^#q-(\d+)$/.exec(hash)?.[1] ?? 0) : 0;
  const [last, setLast] = useState(0);
  if (named >= 1 && named <= questions.length && named - 1 !== last) setLast(named - 1);
  const position = Math.min(last, questions.length - 1);

  const question = questions[position]!;
  const chosen = answers[question.id];
  const answered = chosen !== undefined;
  const done = questions.filter((q) => answers[q.id] !== undefined).length;
  const right = questions.filter((q) => answers[q.id] === q.answer).length;

  const choose = async (choice: number) => {
    if (answers[question.id] !== undefined) return;
    setAnswers((current) => ({ ...current, [question.id]: choice }));
    try {
      await onAnswer?.(question.id, choice, choice === question.answer);
      setSaveFailed(false);
    } catch {
      setSaveFailed(true);
    }
  };

  const goTo = (index: number) => {
    moveFocus.current = true;
    void navigate({ search, hash: `#q-${index + 1}` }, { replace: true, preventScrollReset: true });
  };

  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    // Scroll only when the start of the new question is hidden above.
    const card = heading.current?.closest("article");
    if (card && card.getBoundingClientRect().top < parseFloat(getComputedStyle(card).scrollMarginTop)) card.scrollIntoView();
    heading.current?.focus({ preventScroll: true });
  }, [position]);

  // The next pictures are fetched ahead, so that moving on does not wait for them.
  useEffect(() => {
    for (const image of questions[position + 1]?.images ?? []) new Image().src = assetUrl(image.src);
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

  return (
    <div className="stack-s">
      <QuestionCard
        counter={t.quiz.counter(position + 1, questions.length)}
        meta={t.quiz.reference(question.section, question.number)}
        text={question.text}
        textLang={language}
        textRef={heading}
        optionsLabel={t.quiz.options}
        media={
          question.images.length > 0 ? (
            <div className={styles.pictures}>
              {question.images.map((image) => (
                <img key={image.src} src={assetUrl(image.src)} width={image.width} height={image.height} alt={t.quiz.pictureAlt} />
              ))}
            </div>
          ) : null
        }
        footer={
          <>
            <Button variant="secondary" disabled={position === 0} onClick={() => goTo(position - 1)}>
              <ArrowLeft size={18} aria-hidden />
              {t.quiz.previous}
            </Button>
            <Button
              variant={answered ? "primary" : "secondary"}
              disabled={position === questions.length - 1}
              onClick={() => goTo(position + 1)}
            >
              {t.quiz.next}
              <ArrowRight size={18} aria-hidden />
            </Button>
          </>
        }
      >
        {question.options.map((label, index) => (
          <AnswerOption
            key={`${question.id}-${index}`}
            number={index + 1}
            label={label}
            lang={language}
            state={stateOf(index + 1)}
            stateLabel={labelOf(index + 1)}
            locked={answered}
            onSelect={() => choose(index + 1)}
          />
        ))}
      </QuestionCard>

      {answered ? (
        <section className={styles.explanation} aria-labelledby={`explanation-${question.id}`}>
          <h3 id={`explanation-${question.id}`}>{t.quiz.explanationTitle}</h3>
          {explanations[question.id] ? (
            <>
              <p>{explanations[question.id]!.explanation[locale]}</p>
              <p><strong>{t.quiz.selectedReason}:</strong> {explanations[question.id]!.optionReasons.find((item) => item.option === chosen)?.reason[locale]}</p>
              {chosen !== question.answer ? (
                <p><strong>{t.quiz.correctReason}:</strong> {explanations[question.id]!.optionReasons.find((item) => item.option === question.answer)?.reason[locale]}</p>
              ) : null}
              <ul>
                {explanations[question.id]!.references.map((reference) => (
                  <li key={`${reference.sourceId}:${reference.point}`}>
                    <ExternalLink href={reference.url}>{t.quiz.explanationSource}: {reference.point}</ExternalLink>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="muted">
              {t.quiz.explanationPending}{" "}
              {officialRef ? <ExternalLink href={officialRef.url}>{t.quiz.explanationSource}: {officialRef.point}</ExternalLink> : null}
            </p>
          )}
        </section>
      ) : null}

      {/* Present before an answer, so that its text is announced when it appears. */}
      <p role="status" className="visually-hidden">
        {answered ? (chosen === question.answer ? t.quiz.announceRight : t.quiz.announceWrong(question.answer)) : ""}
      </p>
      {saveFailed ? <p role="alert" className="error-text">{t.quiz.saveFailed}</p> : null}

      <div className={styles.summary}>
        <p>{done === questions.length ? t.quiz.finished(right, done) : t.quiz.score(right, done)}</p>
        {done > 0 ? (
          <Button
            variant="ghost"
            icon={<RotateCcw size={16} aria-hidden />}
            onClick={() => {
              setAnswers({});
              goTo(0);
            }}
          >
            {t.quiz.restart}
          </Button>
        ) : null}
      </div>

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
      <p className="muted small">{t.quiz.notSaved}</p>
    </div>
  );
}
