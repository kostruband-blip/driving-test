import { StatusBadge } from "~/components/ui/Badge";
import { FeatureCard } from "~/components/ui/FeatureCard";
import { PageHeader } from "~/components/ui/PageHeader";
import { useI18n } from "~/i18n/context";
import { type FeatureId, SCENARIO_KINDS, featureById } from "~/navigation/features";
import { useScope, useScopeLinks } from "~/state/scope-context";
import { useHashTarget } from "~/state/use-hydrated";

export default function Scenarios() {
  const { t } = useI18n();
  const { to, home } = useScopeLinks();
  const { content } = useScope();
  const isTarget = useHashTarget();
  /** Situations without schemes yet lead to the questions of a topic. */
  const destinations: Partial<Record<FeatureId, string>> = {
    priorityCases: "pdr-16",
    overtakingCases: "pdr-14",
    hazards: "pdr-35",
  };
  const targetOf = (id: FeatureId) => {
    const topic = destinations[id];
    if (topic === undefined) return content.topics.length > 0 ? to("scenarios/junctions") : undefined;
    return content.questions[`ua:t:${topic}`] ? to(`practice/topics/${topic}`) : undefined;
  };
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
                to={targetOf(id)}
              />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
