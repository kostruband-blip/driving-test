import { Check, X } from "lucide-react";

import styles from "./learning.module.css";

export type AnswerState = "idle" | "selected" | "correct" | "incorrect";

/**
 * One answer of a question. A button, not a radio: arrow keys move through a
 * radio group by selecting, which would answer the question by accident.
 */
export function AnswerOption({
  number,
  label,
  lang,
  translation,
  state = "idle",
  stateLabel,
  locked,
  onSelect,
}: {
  /** Printed with the text: some answers refer to others by number. */
  number: number;
  label: string;
  /** Language of the label when it differs from the interface. */
  lang?: string;
  /** The label in the language of the interface, shown under it. */
  translation?: string;
  state?: AnswerState;
  /** Words that accompany the colour and icon of a graded answer. */
  stateLabel?: string;
  /** Already graded: stays focusable and readable, but no longer reacts. */
  locked?: boolean;
  onSelect?: () => void;
}) {
  return (
    <button
      type="button"
      data-answer
      className={`${styles.option} ${styles[state]}`}
      aria-pressed={state === "selected" || undefined}
      aria-disabled={locked || undefined}
      onClick={() => (locked ? undefined : onSelect?.())}
    >
      <span className={styles.optionNumber}>{number}</span>
      <span className={styles.optionBody}>
        <span lang={lang}>{label}</span>
        {translation ? <span className={styles.translated}>{translation}</span> : null}
        {stateLabel ? (
          <span className={styles.verdict}>
            {state === "correct" ? <Check size={16} aria-hidden /> : null}
            {state === "incorrect" ? <X size={16} aria-hidden /> : null}
            {stateLabel}
          </span>
        ) : null}
      </span>
    </button>
  );
}
