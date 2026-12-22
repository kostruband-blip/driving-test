import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link, type LinkProps } from "react-router";

import styles from "./Button.module.css";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "onDark";

interface Look {
  variant?: ButtonVariant;
  size?: "md" | "lg";
  icon?: ReactNode;
}

const className = ({ variant = "primary", size = "md" }: Look, extra?: string) =>
  [styles.button, styles[variant], size === "lg" ? styles.lg : undefined, extra].filter(Boolean).join(" ");

export function Button({ variant, size, icon, children, type = "button", ...rest }: Look & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...rest} type={type} className={className({ variant, size }, rest.className)}>
      {icon}
      {children}
    </button>
  );
}

export function ButtonLink({ variant, size, icon, children, ...rest }: Look & LinkProps) {
  return (
    <Link {...rest} className={className({ variant, size }, rest.className)}>
      {icon}
      {children}
    </Link>
  );
}
