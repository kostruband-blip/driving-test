import { TriangleAlert } from "lucide-react";

import type { OfficialRef, Question } from "@/domain/content/schema";
import { Button } from "~/components/ui/Button";
import { ExternalLink } from "~/components/ui/ExternalLink";
import { useI18n } from "~/i18n/context";
import { useTopicTexts } from "~/state/question-bank";
import styles from "./learning.module.css";

/**
 * Shown only once the question is answered: the explanation of the official answer, or an honest
 * line that there is none yet, and then a note when that answer is inexact or the law has changed.
 * The answer for the exam comes first: the learner is graded by the official key.
 */
export function AnswerExplanation({ question, chosen, topicId, officialRef, heading: Heading = "h3" }: {
  question: Question;
  /** 1-based chosen option; nothing when the learner only looked at the answer. */
  chosen?: number;
  /** The texts are kept in one file per topic. */
  topicId: string;
  officialRef?: OfficialRef;
  heading?: "h3" | "h4";
}) {
  const { locale, t } = useI18n();
  const { value: texts, failed, retry } = useTopicTexts(topicId);
  const explanation = texts?.explanations[question.id];
  const note = texts?.notes[question.id];
  const id = `explanation-${question.id}`;
  const reasonOf = (option: number) => explanation?.optionReasons.find((item) => item.option === option)?.reason[locale];
  const others = explanation?.optionReasons.filter((item) => item.option !== chosen && item.option !== question.answer) ?? [];
  // A note says that the official key differs from the law or is disputed, so the key is not called correct.
  const keyLabel = note ? t.quiz.examReason : t.quiz.correctReason;
  // The public build carries no drafts; the label is for the private build with drafts.
  const draft = <p className={styles.draft}>{t.quiz.draftLabel}</p>;
  return (
    <>
      <section className={styles.explanation} aria-labelledby={id}>
        <Heading id={id}>{t.quiz.explanationTitle}</Heading>
        {failed ? (
          <div role="alert" className="stack-s">
            <p>{t.quiz.explanationFailed}</p>
            <div className="actions"><Button variant="secondary" onClick={retry}>{t.bank.retry}</Button></div>
          </div>
        ) : texts === null ? <p className="muted">{t.common.loading}</p> : explanation ? (
          <>
            {explanation.state === "published" ? <p className={styles.draft}>{t.quiz.publishedLabel}</p> : null}
            {explanation.state === "published" || explanation.state === "approved" ? null : draft}
            <p><strong>{explanation.shortConclusion[locale]}</strong></p>
            {chosen !== undefined && chosen !== question.answer ? <p><strong>{t.quiz.selectedReason} ({chosen}):</strong> {reasonOf(chosen)}</p> : null}
            <p><strong>{keyLabel} ({question.answer}):</strong> {reasonOf(question.answer)}</p>
            <p>{explanation.explanation[locale]}</p>
            <p><strong>{t.quiz.commonMistake}:</strong> {explanation.commonMistake[locale]}</p>
            <p><strong>{t.quiz.practicalExample}:</strong> {explanation.practicalExample[locale]}</p>
            {others.length > 0 ? (
              <details>
                <summary>{t.quiz.otherOptions}</summary>
                <dl>
                  {others.map((item) => (
                    <div key={item.option}><dt>{item.option}.</dt><dd>{item.reason[locale]}</dd></div>
                  ))}
                </dl>
              </details>
            ) : null}
            <References references={explanation.references} />
          </>
        ) : (
          <p className="muted">
            {t.quiz.explanationPending}{" "}
            {officialRef ? <ExternalLink href={officialRef.url}>{t.quiz.explanationSource}: {officialRef.point}</ExternalLink> : null}
          </p>
        )}
      </section>
      {note ? (
        <section className={styles.lawNote} aria-labelledby={`note-${question.id}`}>
          <Heading id={`note-${question.id}`}><TriangleAlert size={18} aria-hidden />{t.quiz.noteTitle[note.kind]}</Heading>
          {note.state === "approved" || note.state === "published" ? null : draft}
          <p>{note.text[locale]}</p>
          <References references={note.references} />
        </section>
      ) : null}
    </>
  );
}

function References({ references }: { references: readonly OfficialRef[] }) {
  const { t } = useI18n();
  return (
    <ul>
      {references.map((reference) => (
        <li key={`${reference.sourceId}:${reference.point}`}>
          <ExternalLink href={reference.url}>{t.quiz.explanationSource}: {reference.point}</ExternalLink>
        </li>
      ))}
    </ul>
  );
}
