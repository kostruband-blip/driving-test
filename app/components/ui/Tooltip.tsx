import { type ReactNode, useId } from "react";

import styles from "./Tooltip.module.css";

/** A short hint shown on hover and keyboard focus, and announced as a description. */
export function Tooltip({ text, children }: { text: string; children: ReactNode }) {
  const id = useId();
  return (
    <span className={styles.wrap} tabIndex={0} aria-describedby={id}>
      {children}
      <span role="tooltip" id={id} className={styles.tip}>
        {text}
      </span>
    </span>
  );
}
