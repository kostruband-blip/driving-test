import { LoaderCircle, TriangleAlert } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import styles from "./States.module.css";

export function EmptyState({
  icon: Icon,
  title,
  children,
  actions,
  heading: Heading = "h2",
}: {
  icon?: LucideIcon;
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
  heading?: "h2" | "h3";
}) {
  return (
    <div className={styles.state}>
      {Icon ? (
        <span className={styles.icon}>
          <Icon size={24} aria-hidden />
        </span>
      ) : null}
      <Heading className={styles.title}>{title}</Heading>
      {children ? <div className={styles.text}>{children}</div> : null}
      {actions ? <div className={styles.actions}>{actions}</div> : null}
    </div>
  );
}

export function LoadingState({ label }: { label: string }) {
  return (
    <div className={styles.loading} role="status">
      <LoaderCircle className={styles.spin} size={20} aria-hidden />
      <span>{label}</span>
    </div>
  );
}

export function ErrorState({ title, children, actions }: { title: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <div className={`${styles.state} ${styles.error}`} role="alert">
      <span className={styles.icon}>
        <TriangleAlert size={24} aria-hidden />
      </span>
      <h1 className={styles.title}>{title}</h1>
      {children ? <div className={styles.text}>{children}</div> : null}
      {actions ? <div className={styles.actions}>{actions}</div> : null}
    </div>
  );
}
