import styles from "./ProgressCard.module.css";

/** A single measured value. Pass only real numbers; use EmptyState when there are none. */
export function ProgressCard({ label, value, hint, ratio }: { label: string; value: string; hint?: string; ratio?: number }) {
  return (
    <div className={styles.card}>
      <p className={styles.label}>{label}</p>
      <p className={styles.value}>{value}</p>
      {ratio !== undefined ? (
        <div className={styles.bar} aria-hidden>
          <span style={{ width: `${Math.round(Math.min(1, Math.max(0, ratio)) * 100)}%` }} />
        </div>
      ) : null}
      {hint ? <p className={styles.hint}>{hint}</p> : null}
    </div>
  );
}
