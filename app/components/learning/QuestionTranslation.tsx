import { Languages } from "lucide-react";
import { useState } from "react";

import type { QuestionTranslation as Translated } from "@/data/content-repository";
import type { Question } from "@/domain/content/schema";
import { Button } from "~/components/ui/Button";
import { useI18n } from "~/i18n/context";
import { useTopicTranslations } from "~/state/question-bank";
import { useScope } from "~/state/scope-context";
import styles from "./learning.module.css";

export interface TranslationState {
  /** There is something to show: the interface speaks another language than the questions. */
  available: boolean;
  wanted: boolean;
  failed: boolean;
  /** The current question, once it is wanted and loaded. */
  shown: Translated | undefined;
  toggle: () => void;
}

/** The choice to see translations holds for the questions that follow. */
export function useTranslation(question: Question | undefined, topicId: string | undefined): TranslationState {
  const { locale } = useI18n();
  const { content, jurisdiction } = useScope();
  const [wanted, setWanted] = useState(false);
  const available = locale !== jurisdiction.contentLanguage && content.translations.includes(locale);
  const { value, failed, retry } = useTopicTranslations(topicId, locale, available && wanted);
  return {
    available,
    wanted,
    failed,
    shown: wanted && question ? value?.[question.id] : undefined,
    toggle: () => {
      if (failed) retry();
      else setWanted((current) => !current);
    },
  };
}

/** The button and, under it, the text of the question. The options are translated in their places. */
export function QuestionTranslation({ translation: { available, wanted, failed, shown, toggle } }: { translation: TranslationState }) {
  const { t } = useI18n();
  if (!available) return null;
  return (
    <div className={styles.translation}>
      {shown ? <p>{shown.text}</p> : null}
      {failed ? <p role="alert">{t.quiz.translation.failed}</p> : null}
      {shown ? <p className="muted small">{t.quiz.translation.note}</p> : null}
      <Button variant="ghost" icon={<Languages size={18} aria-hidden />} onClick={toggle}>
        {failed ? t.bank.retry : wanted ? t.quiz.translation.hide : t.quiz.translation.show}
      </Button>
    </div>
  );
}
