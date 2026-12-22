import { Route as RouteIcon } from "lucide-react";

import { StatusBadge } from "~/components/ui/Badge";
import { ButtonLink } from "~/components/ui/Button";
import { FeatureCard } from "~/components/ui/FeatureCard";
import { PageHeader } from "~/components/ui/PageHeader";
import { EmptyState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { SCENARIO_KINDS, featureById } from "~/navigation/features";
import { useScopeLinks } from "~/state/scope-context";
import { useHashTarget } from "~/state/use-hydrated";

export default function Scenarios() {
  const { t } = useI18n();
  const { to, home } = useScopeLinks();
  const isTarget = useHashTarget();
  return (
    <div className="stack">
      <PageHeader title={t.scenarios.title} lead={t.scenarios.lead} crumbs={[home, { label: t.scenarios.title }]} />
      <EmptyState
        icon={RouteIcon}
        title={t.scenarios.emptyTitle}
        actions={
          <ButtonLink variant="secondary" to={to("learn/rules")}>
            {t.learn.sections.rules.title}
          </ButtonLink>
        }
      >
        <p>{t.scenarios.emptyText}</p>
      </EmptyState>
      <section aria-labelledby="kinds-title">
        <div className="section-head">
          <h2 id="kinds-title">{t.scenarios.kindsTitle}</h2>
        </div>
        <ul className="grid">
          {SCENARIO_KINDS.map((id) => (
            <li key={id}>
              <FeatureCard
                id={id}
                icon={featureById(id).icon}
                title={t.features[id].title}
                description={t.features[id].description}
                badge={<StatusBadge status="planned" />}
                highlighted={isTarget(id)}
              />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
