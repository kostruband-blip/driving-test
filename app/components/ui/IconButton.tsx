import type { ButtonHTMLAttributes, ReactNode } from "react";

import styles from "./IconButton.module.css";

/** A button with only an icon; `label` is its accessible name and tooltip. */
export function IconButton({
  label,
  children,
  ...rest
}: { label: string; children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...rest} type="button" className={[styles.button, rest.className].filter(Boolean).join(" ")} aria-label={label} title={label}>
      {children}
    </button>
  );
}
