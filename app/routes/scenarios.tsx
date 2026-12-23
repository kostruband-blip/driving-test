import { StatusBadge } from "~/components/ui/Badge";
import { FeatureCard } from "~/components/ui/FeatureCard";
import { PageHeader } from "~/components/ui/PageHeader";
import { useI18n } from "~/i18n/context";
import { SCENARIO_KINDS, featureById } from "~/navigation/features";
import { useScope, useScopeLinks } from "~/state/scope-context";
import { useHashTarget } from "~/state/use-hydrated";

export default function Scenarios() {
  const { t } = useI18n();
  const { to, home } = useScopeLinks();
  const { content } = useScope();
  const isTarget = useHashTarget();
  const destinations = {
    intersections: "pdr-16",
    priorityCases: "pdr-16",
    overtakingCases: "pdr-14",
    hazards: "pdr-35",
    diagrams: "pdr-33",
    walkthroughs: "pdr-16",
  } as const;
  return (
    <div className="stack">
      <PageHeader title={t.scenarios.title} lead={t.scenarios.lead} crumbs={[home, { label: t.scenarios.title }]} />
      <p className="muted">{t.scenarios.bankNotice}</p>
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
                badge={<StatusBadge status={featureById(id).status} />}
                highlighted={isTarget(id)}
                to={content.questions[`ua:t:${destinations[id]}`] ? to(`practice/topics/${destinations[id]}`) : undefined}
              />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
