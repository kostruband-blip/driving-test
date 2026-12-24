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
  action,
  translation,
  children,
  after,
  footer,
}: {
  /** Left out where the page already shows the number, as the exam does. */
  counter?: string;
  /** A second, quieter line next to the counter: where the question comes from. */
  meta?: string;
  text: string;
  textLang?: string;
  /** Lets the caller move the focus to a new question. */
  textRef?: Ref<HTMLHeadingElement>;
  optionsLabel: string;
  media?: ReactNode;
  /** A small control in the corner, such as the star. */
  action?: ReactNode;
  /** The question in the language of the interface, and the button that shows it. */
  translation?: ReactNode;
  children: ReactNode;
  /** What follows the answer. It stands before the footer, so that moving on does not mean passing it by. */
  after?: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <article className={styles.question}>
      <div className={styles.head}>
        {counter ? <p className={styles.counter}>{counter}</p> : null}
        {meta ? <p className={styles.meta}>{meta}</p> : null}
        {action ? <div className={styles.action}>{action}</div> : null}
      </div>
      <h2 className={styles.text} lang={textLang} ref={textRef} tabIndex={-1}>
        {text}
      </h2>
      {translation}
      {media}
      <fieldset className={styles.options}>
        <legend className="visually-hidden">{optionsLabel}</legend>
        {children}
      </fieldset>
      {after}
      {footer ? <div className="actions">{footer}</div> : null}
    </article>
  );
}
