import { Check, Info, Trophy, X } from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";

import { useI18n } from "~/i18n/context";
import styles from "./ResultCard.module.css";

/** The end of an exam, a training or a row of cards: how it went and what to do next. */
export function ResultCard({ title, right, total, passed, advice, children }: {
  title: string;
  right: number;
  total: number;
  /** Only an exam is passed or failed. */
  passed?: boolean;
  advice: { title: string; text: string };
  /** What to do next. */
  children: ReactNode;
}) {
  const { t } = useI18n();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const percent = Math.round((right / total) * 100);
  return (
    <section className={`${styles.card} ${passed === false ? styles.failed : ""}`} aria-labelledby="result-title">
      <span className={styles.mark} aria-hidden>{passed === false ? <X size={48} strokeWidth={3} /> : <Check size={48} strokeWidth={3} />}</span>
      <h2 id="result-title" ref={heading} tabIndex={-1}>{title}</h2>
      <p className={styles.count}>{t.play.rightOf} <strong>{t.progress.ofTotal(right, total)}</strong></p>
      <div className={styles.scale}>
        <div aria-hidden><span style={{ width: `${percent}%` }} /></div>
        <strong>{percent}%</strong>
      </div>
      <div className={styles.advice}>
        {passed === false ? <Info size={28} aria-hidden /> : <Trophy size={32} aria-hidden />}
        <p><strong>{advice.title}</strong> {advice.text}</p>
      </div>
      <div className={styles.actions}>{children}</div>
    </section>
  );
}
