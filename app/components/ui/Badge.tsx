import { CircleCheck, Clock, Hourglass } from "lucide-react";
import type { ReactNode } from "react";

import { useI18n } from "~/i18n/context";
import styles from "./Badge.module.css";

export type Availability = "ready" | "preparing" | "planned";

const icons = { ready: CircleCheck, preparing: Hourglass, planned: Clock };

export function Badge({ tone = "neutral", icon, children }: { tone?: "neutral" | "success" | "warning" | "info"; icon?: ReactNode; children: ReactNode }) {
  return (
    <span className={`${styles.badge} ${styles[tone]}`}>
      {icon}
      {children}
    </span>
  );
}

/** Availability is always shown as icon + words, never colour alone. */
export function StatusBadge({ status }: { status: Availability }) {
  const { t } = useI18n();
  const Icon = icons[status];
  const tone = status === "ready" ? "success" : status === "preparing" ? "warning" : "neutral";
  return (
    <Badge tone={tone} icon={<Icon size={14} aria-hidden />}>
      {t.status[status]}
    </Badge>
  );
}
