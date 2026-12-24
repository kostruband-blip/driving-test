import { Check } from "lucide-react";

import type { Question } from "@/domain/content/schema";
import { useI18n } from "~/i18n/context";
import styles from "./learning.module.css";

/** The options as plain text in their printed order: for reading, not for answering. */
export function PrintedOptions({ question, language, showAnswer, translations }: {
  question: Question;
  language: string;
  showAnswer: boolean;
  /** The options in the language of the interface. */
  translations?: readonly string[];
}) {
  const { t } = useI18n();
  return (
    <ol className={styles.printed}>
      {question.options.map((label, index) => {
        const right = showAnswer && index + 1 === question.answer;
        return (
          <li key={label} className={right ? styles.printedRight : undefined}>
            <span className={styles.optionNumber} aria-hidden>{index + 1}</span>
            <span className={styles.optionBody}>
              <span lang={language}>{label}</span>
              {translations?.[index] ? <span className={styles.translated}>{translations[index]}</span> : null}
              {right ? <span className={styles.verdict}><Check size={16} aria-hidden />{t.quiz.rightAnswer}</span> : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
