import { CalendarDays } from "lucide-react";
import { useId } from "react";

import { type ExamPlan, examPlan, todayCounts } from "@/domain/progress/exam-plan";
import { dayKey } from "@/domain/progress/days";
import { Button } from "~/components/ui/Button";
import { Card } from "~/components/ui/Card";
import { LoadingState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { useAppState, useCardDeck, useDayHistory } from "~/state/app-state";
import { useScope } from "~/state/scope-context";
import styles from "./StudyPlan.module.css";

/** How many new questions a day are left until the exam, and whether the learner keeps that pace. */
export function ExamPlanCard() {
  const { t } = useI18n();
  const { scope, content } = useScope();
  const { preferences, savePreferences } = useAppState();
  const deck = useCardDeck(scope);
  const history = useDayHistory(scope);
  const input = useId();
  const total = Object.values(content.questions).reduce((sum, { count }) => sum + count, 0);
  if (total === 0) return null;
  if (preferences === null || deck === null || history === null) return <LoadingState label={t.common.loading} />;

  const now = new Date();
  const date = preferences.examDate ?? null;
  const counts = todayCounts(deck, history, total, now);
  const plan = date === null ? null : examPlan(counts, history, date, now);
  return (
    <Card className="stack-s">
      <h2 className={styles.cardTitle}><CalendarDays size={20} aria-hidden />{t.examPlan.title}</h2>
      <div className={styles.date}>
        <label htmlFor={input}>{t.examPlan.date}</label>
        <input
          id={input}
          type="date"
          value={date ?? ""}
          min={dayKey(now)}
          max="2100-12-31"
          onChange={(event) => {
            // While a year is being typed the field already holds dates such as 0002-01-15.
            const value = event.target.value;
            if (value === "") savePreferences({ examDate: null });
            else if (value >= "2020-01-01") savePreferences({ examDate: value });
          }}
        />
        {date !== null ? <Button variant="ghost" onClick={() => savePreferences({ examDate: null })}>{t.examPlan.remove}</Button> : null}
      </div>
      {plan === null ? <p className="muted">{t.examPlan.empty}</p> : <Verdict plan={plan} unseen={counts.unseen} />}
      <p className="muted small">{t.examPlan.seen(counts.seen, total)}</p>
    </Card>
  );
}

const TONE: Partial<Record<ExamPlan["verdict"], string>> = { onTime: "ready", allSeen: "ready", behind: "close", tooMuch: "notYet" };

function Verdict({ plan, unseen }: { plan: ExamPlan; unseen: number }) {
  const { t } = useI18n();
  const { verdict, daysLeft, newPerDay, newToday, pace } = plan;
  const text = t.examPlan.verdicts[verdict];
  const counted = verdict === "start" || verdict === "onTime" || verdict === "behind" || verdict === "tooMuch";
  return (
    <div className="stack-s" role="status">
      <p className={styles.level} data-level={TONE[verdict]}>{text.title}</p>
      {daysLeft > 0 ? <p>{t.examPlan.left(daysLeft, unseen)}</p> : null}
      {counted ? <p><strong>{t.examPlan.perDay(newPerDay, newToday)}</strong></p> : null}
      {verdict === "onTime" || verdict === "behind" ? <p>{t.examPlan.pace(pace)}</p> : null}
      <p>{text.text}</p>
    </div>
  );
}
