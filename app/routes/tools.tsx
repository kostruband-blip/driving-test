import { useSearchParams } from "react-router";

import { StatusBadge } from "~/components/ui/Badge";
import { FeatureCard } from "~/components/ui/FeatureCard";
import { PageHeader } from "~/components/ui/PageHeader";
import { Tabs } from "~/components/ui/Tabs";
import { useI18n } from "~/i18n/context";
import { FEATURES, FEATURE_GROUPS, type Feature, type FeatureGroup } from "~/navigation/features";
import { globalPath } from "~/navigation/paths";
import { useScopeLinks } from "~/state/scope-context";
import { useHashTarget, useHydrated } from "~/state/use-hydrated";

type Filter = FeatureGroup | "all";

/** Every function of the app in one place, with its honest availability. */
export default function Tools() {
  const { locale, t } = useI18n();
  const { to, home } = useScopeLinks();
  const [params, setParams] = useSearchParams();
  const isTarget = useHashTarget();
  const hydrated = useHydrated();

  const requested = hydrated ? params.get("group") : null;
  const active: Filter = FEATURE_GROUPS.includes(requested as FeatureGroup) ? (requested as FeatureGroup) : "all";
  const groups = active === "all" ? FEATURE_GROUPS : [active];

  const href = (feature: Feature) =>
    (feature.global ? globalPath(locale, feature.section) : to(feature.section)) + (feature.anchor ? `#${feature.anchor}` : "");

  return (
    <div className="stack">
      <PageHeader title={t.tools.title} lead={t.tools.lead} crumbs={[home, { label: t.tools.title }]} />

      <Tabs<Filter>
        label={t.tools.filter}
        panelId="tools-panel"
        active={active}
        onChange={(id) => setParams(id === "all" ? {} : { group: id }, { replace: true, preventScrollReset: true })}
        tabs={[{ id: "all", label: t.tools.all }, ...FEATURE_GROUPS.map((id) => ({ id, label: t.tools.groups[id] }))]}
      />

      <div id="tools-panel" role="tabpanel" aria-labelledby={`tools-panel-tab-${active}`} className="stack">
        {groups.map((group) => (
          <section key={group} aria-labelledby={`group-${group}`}>
            <div className="section-head">
              <h2 id={`group-${group}`}>{t.tools.groups[group]}</h2>
            </div>
            <ul className="grid">
              {FEATURES.filter((feature) => feature.group === group).map((feature) => (
                <li key={feature.id}>
                  <FeatureCard
                    id={`feature-${feature.id}`}
                    icon={feature.icon}
                    eyebrow={t.tools.groups[group]}
                    title={t.features[feature.id].title}
                    description={t.features[feature.id].description}
                    badge={<StatusBadge status={feature.status} />}
                    highlighted={isTarget(`feature-${feature.id}`)}
                    to={href(feature)}
                  />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
