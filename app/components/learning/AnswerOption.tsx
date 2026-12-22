import { Check, X } from "lucide-react";

import styles from "./learning.module.css";

export type AnswerState = "idle" | "selected" | "correct" | "incorrect";

export function AnswerOption({
  name,
  value,
  label,
  state = "idle",
  stateLabel,
  disabled,
  onSelect,
}: {
  name: string;
  value: string;
  label: string;
  state?: AnswerState;
  /** Words that accompany the colour and icon of a graded answer. */
  stateLabel?: string;
  disabled?: boolean;
  onSelect?: (value: string) => void;
}) {
  return (
    <label className={`${styles.option} ${styles[state]}`}>
      <input
        type="radio"
        name={name}
        value={value}
        checked={state !== "idle"}
        disabled={disabled}
        onChange={() => onSelect?.(value)}
      />
      <span className={styles.optionLabel}>{label}</span>
      {state === "correct" || state === "incorrect" ? (
        <span className={styles.verdict}>
          {state === "correct" ? <Check size={16} aria-hidden /> : <X size={16} aria-hidden />}
          {stateLabel}
        </span>
      ) : null}
    </label>
  );
}
