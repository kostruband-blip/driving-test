import { Globe } from "lucide-react";

import styles from "./Flag.module.css";

/** Drawn inline: emoji flags are missing on Windows. */
export function Flag({ countryCode }: { countryCode: string }) {
  switch (countryCode) {
    case "UA":
      return (
        <svg className={styles.flag} viewBox="0 0 24 16" aria-hidden focusable="false">
          <path fill="#0057b7" d="M0 0h24v8H0z" />
          <path fill="#ffd700" d="M0 8h24v8H0z" />
        </svg>
      );
    case "BR":
      return (
        <svg className={styles.flag} viewBox="0 0 24 16" aria-hidden focusable="false">
          <path fill="#009b3a" d="M0 0h24v16H0z" />
          <path fill="#fedf00" d="m12 2 9 6-9 6-9-6z" />
          <circle cx="12" cy="8" r="3.4" fill="#002776" />
        </svg>
      );
    default:
      return <Globe size={18} aria-hidden />;
  }
}
