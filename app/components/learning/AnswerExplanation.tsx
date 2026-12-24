import { TriangleAlert } from "lucide-react";

import type { LearnerNote } from "@/data/content-repository";
import type { LearnerExplanation } from "@/domain/content/explanation";
import type { OfficialRef, Question } from "@/domain/content/schema";
import { ExternalLink } from "~/components/ui/ExternalLink";
import { useI18n } from "~/i18n/context";
import styles from "./learning.module.css";

/**
 * Shown only once the question is answered: the explanation of the official answer, or an honest
 * line that there is none yet, and then a note when that answer is inexact or the law has changed.
 * The answer for the exam comes first: the learner is graded by the official key.
 */
export function AnswerExplanation({ question, chosen, explanation, note, officialRef, heading: Heading = "h3" }: {
  question: Question;
  /** 1-based chosen option; nothing when the learner only looked at the answer. */
  chosen?: number;
  explanation?: LearnerExplanation;
  note?: LearnerNote;
  officialRef?: OfficialRef;
  heading?: "h3" | "h4";
}) {
  const { locale, t } = useI18n();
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
        {explanation ? (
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
