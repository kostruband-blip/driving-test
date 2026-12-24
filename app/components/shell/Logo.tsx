import { APP_NAME } from "~/components/ui/PageHeader";
import styles from "./Logo.module.css";

/** A road-junction mark, drawn inline so it needs no image request. */
export function LogoMark() {
  return (
    <svg className={styles.mark} viewBox="0 0 32 32" aria-hidden focusable="false">
      <rect width="32" height="32" rx="8" fill="var(--c-primary-fill)" />
      <path d="M16 27V5M16 17h9" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" fill="none" />
      <path d="M16 17 8 9" stroke="var(--c-accent)" strokeWidth="3.4" strokeLinecap="round" />
    </svg>
  );
}

export function LogoName() {
  return <span className={styles.name}>{APP_NAME}</span>;
}
