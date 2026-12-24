import { Link, useLocation } from "react-router";

import type { Scope } from "@/domain/jurisdiction/schema";
import { useI18n } from "~/i18n/context";
import { type NavItem, navHref } from "~/navigation/nav";
import styles from "./NavigationItem.module.css";

export type NavVariant = "top" | "bottom" | "tile";

export function NavigationItem({
  item,
  scope,
  variant,
  active,
  meta,
  onClick,
}: {
  item: NavItem;
  scope: Scope;
  variant: NavVariant;
  active: boolean;
  /** A short real number shown next to the label, with its full wording for screen readers. */
  meta?: { text: string; label: string } | undefined;
  onClick?: () => void;
}) {
  const { locale, t } = useI18n();
  const { pathname } = useLocation();
  const href = navHref(item, locale, scope);
  const Icon = item.icon;
  return (
    <Link
      to={href}
      className={`${styles.item} ${styles[variant]} ${active ? styles.active : ""}`}
      // "page" for the page itself, "true" while the learner is deeper inside the section.
      aria-current={active ? (pathname.replace(/\/$/, "") === href ? "page" : "true") : undefined}
      onClick={onClick}
      prefetch="intent"
    >
      <Icon size={variant === "top" ? 20 : 24} aria-hidden />
      <span className={styles.label}>{variant === "tile" ? t.nav[item.id] : t.nav.short[item.id as keyof typeof t.nav.short] ?? t.nav[item.id]}</span>
      {meta ? (
        <>
          <span className={styles.meta} aria-hidden>
            {meta.text}
          </span>
          <span className="visually-hidden">. {meta.label}</span>
        </>
      ) : null}
    </Link>
  );
}
