import type { ReactNode } from "react";

import styles from "./learning.module.css";

/** Presentation of one question; behaviour arrives with the learning engine (stage C). */
export function QuestionCard({
  counter,
  text,
  optionsLabel,
  media,
  children,
  footer,
}: {
  counter: string;
  text: string;
  optionsLabel: string;
  media?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <article className={styles.question}>
      <p className={styles.counter}>{counter}</p>
      <h2 className={styles.text}>{text}</h2>
      {media}
      <fieldset className={styles.options}>
        <legend className="visually-hidden">{optionsLabel}</legend>
        {children}
      </fieldset>
      {footer ? <div className="actions">{footer}</div> : null}
    </article>
  );
}
