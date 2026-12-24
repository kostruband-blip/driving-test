import { type DayRecord, isActiveDay, latestDays, studyStreak } from "@/domain/progress/days";
import { Card } from "~/components/ui/Card";
import { LoadingState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { formatDate } from "~/i18n/index";
import { useDayHistory } from "~/state/app-state";
import { useScope } from "~/state/scope-context";
import styles from "./DayHistory.module.css";

const DAYS = 14;

/** What was done on each of the latest days. The bars repeat the numbers of the table under them. */
export function DayHistoryCard() {
  const { t } = useI18n();
  const { scope } = useScope();
  const history = useDayHistory(scope);
  if (history === null) return <LoadingState label={t.common.loading} />;
  const now = new Date();
  const days = latestDays(history, now, DAYS);
  const active = days.filter(({ day }) => isActiveDay(day));
  const streak = studyStreak(history, now);
  const most = Math.max(1, ...days.map(({ day }) => amount(day)));
  return (
    <Card className="stack-s">
      <h2>{t.days.title}</h2>
      {active.length === 0 ? <p className="muted">{t.days.empty}</p> : (
        <>
          <p>{t.days.streak(streak)}</p>
          <div className={styles.chart} aria-hidden>
            {[...days].reverse().map(({ key, day }) => (
              <div key={key} className={styles.column}>
                <div className={styles.track}>
                  <div className={styles.bar} style={{ height: `${(amount(day) / most) * 100}%` }}>
                    <div className={styles.right} style={{ height: `${amount(day) === 0 ? 0 : (day.correct / amount(day)) * 100}%` }} />
                  </div>
                </div>
                <span>{Number(key.slice(8))}</span>
              </div>
            ))}
          </div>
          <p className="muted small">{t.days.legend}</p>
          <div className={styles.scroll} tabIndex={0} role="group" aria-label={t.days.title}>
            <table className={styles.table}>
              <thead>
                <tr><th scope="col">{t.days.day}</th><th scope="col">{t.days.answers}</th><th scope="col">{t.days.fresh}</th><th scope="col">{t.days.cards}</th><th scope="col">{t.days.exams}</th></tr>
              </thead>
              <tbody>
                {active.map(({ key, day }) => (
                  <tr key={key}>
                    <th scope="row"><time dateTime={key}>{formatDate(key)}</time></th>
                    <td>{t.days.right(day.correct, day.answers)}</td>
                    <td>{day.fresh}</td>
                    <td>{day.cards}</td>
                    <td>{day.exams === 0 ? 0 : t.days.passed(day.passed, day.exams)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Card>
  );
}

const amount = (day: DayRecord) => day.answers + day.cards;
