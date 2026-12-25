import type { ReactNode } from "react";

import styles from "./play.module.css";

/** Where the learner is in the row of questions. */
export function QuestionProgress({ counter, done, total, children }: { counter: string; done: number; total: number; children?: ReactNode }) {
  return (
    <div className={styles.top}>
      <p>{counter}</p>
      {/* The words beside it say the same. */}
      <div className={styles.track} aria-hidden>
        <span style={{ width: `${(done / total) * 100}%` }} />
      </div>
      {children}
    </div>
  );
}
