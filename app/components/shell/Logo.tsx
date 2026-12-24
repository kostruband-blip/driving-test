import { APP_NAME } from "~/components/ui/PageHeader";
import styles from "./Logo.module.css";

/** A car seen from the front, drawn inline so it needs no image request. */
export function LogoMark() {
  return (
    <svg className={styles.mark} viewBox="0 0 40 32" aria-hidden focusable="false">
      <path
        fill="var(--c-primary)"
        fillRule="evenodd"
        d="M10.6 1h18.8c2.2 0 4 1.3 4.8 3.3l2.3 6.4A5.6 5.6 0 0 1 40 16v11.5A3.5 3.5 0 0 1 36.5 31h-2.2a3.3 3.3 0 0 1-3.3-3.3V26H9v1.7A3.3 3.3 0 0 1 5.7 31H3.5A3.5 3.5 0 0 1 0 27.5V16c0-2.4 1.4-4.4 3.5-5.3l2.3-6.4C6.6 2.3 8.4 1 10.6 1Zm.5 3.6a1.6 1.6 0 0 0-1.5 1l-1.7 4.8h24.2l-1.7-4.8a1.6 1.6 0 0 0-1.5-1H11.1ZM7.3 15.2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm25.4 0a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z"
      />
    </svg>
  );
}

export function LogoName({ note }: { note?: string }) {
  return (
    <span className={styles.text}>
      <span className={styles.name}>{APP_NAME}</span>
      {note ? <span className={styles.note}>{note}</span> : null}
    </span>
  );
}
