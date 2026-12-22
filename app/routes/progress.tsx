import { ChartColumn } from "lucide-react";
import { Link } from "react-router";

import { slugOf } from "@/domain/content/common";
import { recentTopics } from "@/domain/progress/activity";
import { ButtonLink } from "~/components/ui/Button";
import { Card } from "~/components/ui/Card";
import { PageHeader } from "~/components/ui/PageHeader";
import { ProgressCard } from "~/components/ui/ProgressCard";
import { EmptyState, LoadingState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { formatDate } from "~/i18n/index";
import { useActivity } from "~/state/app-state";
import { useScope, useScopeLinks } from "~/state/scope-context";
import styles from "./progress.module.css";

/** Only what was really done on this device, for this country and category. */
export default function Progress() {
  const { locale, t } = useI18n();
  const { scope, content, jurisdiction, category } = useScope();
  const { to, home } = useScopeLinks();
  const activity = useActivity(scope);

  const byId = new Map(content.topics.map((topic) => [topic.id, topic]));
  const recent = (activity ? recentTopics(activity) : []).flatMap((id) => {
    const topic = byId.get(id);
    return topic ? [{ topic, at: activity!.openedTopics[id]! }] : [];
  });

  return (
    <div className="stack">
      <PageHeader
        title={t.progress.title}
        lead={`${t.progress.lead} ${jurisdiction.countryName[locale]} · ${t.context.categoryName(category.code)}.`}
        crumbs={[home, { label: t.progress.title }]}
      />
      {activity === null ? (
        <LoadingState label={t.common.loading} />
      ) : recent.length === 0 ? (
        <EmptyState
          icon={ChartColumn}
          title={t.progress.emptyTitle}
          actions={<ButtonLink to={to("learn/topics")}>{t.progress.toTopics}</ButtonLink>}
        >
          <p>{t.progress.emptyText}</p>
        </EmptyState>
      ) : (
        <>
          <ProgressCard
            label={t.progress.openedTopics}
            value={t.progress.ofTotal(recent.length, content.topics.length)}
            ratio={recent.length / content.topics.length}
          />
          <section aria-labelledby="recent-title">
            <div className="section-head">
              <h2 id="recent-title">{t.progress.recent}</h2>
            </div>
            <ul className={styles.recent}>
              {recent.slice(0, 10).map(({ topic, at }) => (
                <li key={topic.id}>
                  <Link to={to(`learn/topics/${slugOf(topic.id)}`)}>{topic.title[locale]}</Link>
                  <time dateTime={at}>{formatDate(at)}</time>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
      <Card>
        <h2 className={styles.heading}>{t.progress.answers}</h2>
        <p className="muted">{t.progress.answersEmpty}</p>
      </Card>
    </div>
  );
}
