import { Clock } from "lucide-react";

import { formatDuration } from "@/domain/exam/format";
import styles from "./learning.module.css";

/** Shows the remaining time; the exam engine owns the deadline. */
export function ExamTimer({ remainingSec, label, warningAtSec = 120 }: { remainingSec: number; label: string; warningAtSec?: number }) {
  return (
    <div className={`${styles.timer} ${remainingSec <= warningAtSec ? styles.timerWarning : ""}`} role="timer" aria-label={label}>
      <Clock size={18} aria-hidden />
      <span>{formatDuration(remainingSec)}</span>
    </div>
  );
}
