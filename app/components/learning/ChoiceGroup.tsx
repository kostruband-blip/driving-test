import { useId } from "react";

import styles from "./study.module.css";

export interface Choice<Id extends string> {
  id: Id;
  label: string;
  hint?: string;
}

/** Native radio buttons with an optional second line. */
export function ChoiceGroup<Id extends string>({ legend, choices, value, onChange }: {
  legend: string;
  choices: readonly Choice<Id>[];
  value: Id;
  onChange: (id: Id) => void;
}) {
  const name = useId();
  return (
    <fieldset className={styles.group}>
      <legend>{legend}</legend>
      <div className={styles.choices}>
        {choices.map(({ id, label, hint }) => (
          <label key={id} className={styles.choice}>
            <input type="radio" name={name} value={id} checked={id === value} onChange={() => onChange(id)} />
            <span>
              {label}
              {hint ? <span className={styles.hint}>{hint}</span> : null}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
