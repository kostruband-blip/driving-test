import { Link } from "react-router";

import { slugOf } from "@/domain/content/common";
import { ExternalLink } from "~/components/ui/ExternalLink";
import { PageHeader } from "~/components/ui/PageHeader";
import { EmptyState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { formatDate } from "~/i18n/index";
import { useScope, useScopeLinks } from "~/state/scope-context";
import styles from "./rules.module.css";

/** Chapters of the traffic rules, each with a link to the official text. */
export default function Rules() {
  const { locale, t } = useI18n();
  const { content } = useScope();
  const { to, home } = useScopeLinks();

  const chapters = content.topics.filter((topic) => topic.kind === "rules_chapter" && topic.officialRef);
  const source = content.sources.find((s) => s.id === chapters[0]?.officialRef?.sourceId);

  return (
    <div className="stack">
      <PageHeader
        title={t.rules.title}
        lead={source?.edition ? t.rules.lead(formatDate(source.edition)) : undefined}
        crumbs={[home, { label: t.learn.title, to: to("learn") }, { label: t.rules.title }]}
      />
      {chapters.length === 0 ? (
        <EmptyState title={t.rules.emptyTitle}>
          <p>{t.rules.emptyText}</p>
        </EmptyState>
      ) : (
        <ol className={styles.list}>
          {chapters.map((topic) => (
            <li key={topic.id} id={`chapter-${topic.number}`} className={styles.row}>
              <span className={styles.number}>{topic.number}</span>
              <div className={styles.body}>
                <h2 className={styles.title}>{topic.title[locale]}</h2>
                <div className={styles.links}>
                  <ExternalLink href={topic.officialRef!.url}>{t.rules.readOfficial}</ExternalLink>
                  <Link to={to(`learn/topics/${slugOf(topic.id)}`)} aria-label={t.rules.openTopic(topic.title[locale])}>
                    {t.rules.topic}
                  </Link>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
