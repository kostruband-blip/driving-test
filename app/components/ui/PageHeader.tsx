import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";

import { useI18n } from "~/i18n/context";
import { Breadcrumbs, type Crumb } from "./Breadcrumbs";
import styles from "./PageHeader.module.css";

export const APP_NAME = "Global Driving Test";

/**
 * Title of a screen with its breadcrumbs, a predictable "back to parent" link
 * and the document title. The last crumb is the current page.
 */
export function PageHeader({
  title,
  lead,
  crumbs,
  badge,
  actions,
}: {
  title: string;
  lead?: ReactNode;
  crumbs?: Crumb[];
  badge?: ReactNode;
  actions?: ReactNode;
}) {
  const { t } = useI18n();
  const parent = crumbs?.at(-2);
  return (
    <header className={styles.header}>
      <title>{`${title} · ${APP_NAME}`}</title>
      {crumbs ? <Breadcrumbs items={crumbs} /> : null}
      {parent?.to ? (
        <Link to={parent.to} className={styles.back}>
          <ArrowLeft size={16} aria-hidden />
          {t.common.backTo(parent.label)}
        </Link>
      ) : null}
      <div className={styles.row}>
        <h1>{title}</h1>
        {badge}
      </div>
      {lead ? <p className={styles.lead}>{lead}</p> : null}
      {actions ? <div className="actions">{actions}</div> : null}
    </header>
  );
}
