import type { ReactNode, Ref } from "react";

import styles from "./learning.module.css";

/** Presentation of one question; what an answer does is up to the caller. */
export function QuestionCard({
  counter,
  meta,
  text,
  textLang,
  textRef,
  optionsLabel,
  media,
  children,
  footer,
}: {
  counter: string;
  /** A second, quieter line next to the counter: where the question comes from. */
  meta?: string;
  text: string;
  textLang?: string;
  /** Lets the caller move the focus to a new question. */
  textRef?: Ref<HTMLHeadingElement>;
  optionsLabel: string;
  media?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <article className={styles.question}>
      <div className={styles.head}>
        <p className={styles.counter}>{counter}</p>
        {meta ? <p className={styles.meta}>{meta}</p> : null}
      </div>
      <h2 className={styles.text} lang={textLang} ref={textRef} tabIndex={-1}>
        {text}
      </h2>
      {media}
      <fieldset className={styles.options}>
        <legend className="visually-hidden">{optionsLabel}</legend>
        {children}
      </fieldset>
      {footer ? <div className="actions">{footer}</div> : null}
    </article>
  );
}
