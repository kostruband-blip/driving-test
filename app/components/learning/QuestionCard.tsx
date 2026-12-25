import type { ReactNode, Ref } from "react";

import styles from "./learning.module.css";

/** Presentation of one question; what an answer does is up to the caller. */
export function QuestionCard({
  before,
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
  /** Above the question: whether the answer was right. */
  before?: ReactNode;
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
  /** A small control beside the question, such as the star. */
  action?: ReactNode;
  /** The question in the language of the interface, and the button that shows it. */
  translation?: ReactNode;
  children: ReactNode;
  /** What follows the answer. */
  after?: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <article className={styles.question}>
      {before}
      {counter || meta ? (
        <div className={styles.head}>
          {counter ? <p className={styles.counter}>{counter}</p> : null}
          {meta ? <p className={styles.meta}>{meta}</p> : null}
        </div>
      ) : null}
      <div className={styles.title}>
        <h2 className={styles.text} lang={textLang} ref={textRef} tabIndex={-1}>
          {text}
        </h2>
        {action}
      </div>
      {translation}
      <div className={media ? styles.withMedia : undefined}>
        {media}
        <fieldset className={styles.options}>
          <legend className="visually-hidden">{optionsLabel}</legend>
          {children}
        </fieldset>
      </div>
      {after}
      {footer ? <div className="actions">{footer}</div> : null}
    </article>
  );
}
