import { ArrowLeftRight, ArrowRight, BookOpen, Layers, Route as RouteIcon, Scale, Signpost } from "lucide-react";

import { recentTopics } from "@/domain/progress/activity";
import { slugOf } from "@/domain/content/common";
import { StatusBadge } from "~/components/ui/Badge";
import { ButtonLink } from "~/components/ui/Button";
import { FeatureCard } from "~/components/ui/FeatureCard";
import { PageHeader } from "~/components/ui/PageHeader";
import { EmptyState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { directionIcon, directionSection } from "~/navigation/directions";
import { useActivity } from "~/state/app-state";
import { useScope, useScopeLinks } from "~/state/scope-context";

export default function Learn() {
  const { locale, t } = useI18n();
  const { scope, content } = useScope();
  const activity = useActivity(scope);
  const [latest] = activity ? recentTopics(activity) : [];
  const last = content.topics.find((topic) => topic.id === latest);
  const { to, home } = useScopeLinks();

  const sections = [
    { id: "rules", icon: Scale, section: "learn/rules", status: "ready" },
    { id: "topics", icon: BookOpen, section: "learn/topics", status: "ready" },
    { id: "signs", icon: Signpost, section: "learn/signs", status: "ready" },
    { id: "markings", icon: ArrowLeftRight, section: "learn/markings", status: "ready" },
    { id: "cards", icon: Layers, section: "learn/cards", status: "ready" },
    { id: "scenarios", icon: RouteIcon, section: "scenarios", status: "preparing" },
  ] as const;

  return (
    <div className="stack">
      <PageHeader title={t.learn.title} lead={t.learn.lead} crumbs={[home, { label: t.learn.title }]} />
      {content.topics.length === 0 ? (
        <EmptyState title={t.learn.emptyTitle}>
          <p>{t.learn.emptyText}</p>
        </EmptyState>
      ) : (
        <>
          {last ? (
            <div className="actions">
              <ButtonLink size="lg" to={to(`learn/topics/${slugOf(last.id)}`)}>
                {t.learn.goOn(last.title[locale])}
                <ArrowRight size={18} aria-hidden />
              </ButtonLink>
            </div>
          ) : null}
          <ul className="grid">
            {sections.map(({ id, icon, section, status }) => (
              <li key={id}>
                <FeatureCard
                  heading="h2"
                  icon={icon}
                  title={t.learn.sections[id].title}
                  description={t.learn.sections[id].description}
                  badge={<StatusBadge status={status} />}
                  to={to(section)}
                />
              </li>
            ))}
          </ul>
          <section aria-labelledby="directions-title">
            <div className="section-head">
              <h2 id="directions-title">{t.learn.directionsTitle}</h2>
              <p className="muted small">{t.learn.directionsLead}</p>
            </div>
            <ul className="grid grid-compact">
              {content.directions.map((direction) => (
                <li key={direction.id}>
                  <FeatureCard
                    icon={directionIcon(direction)}
                    title={direction.title[locale]}
                    description={t.learn.topicsCount(direction.topicIds.length)}
                    to={to(directionSection(direction))}
                  />
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
