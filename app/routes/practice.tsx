import { ListChecks, RotateCcw } from "lucide-react";

import { StatusBadge } from "~/components/ui/Badge";
import { ButtonLink } from "~/components/ui/Button";
import { FeatureCard } from "~/components/ui/FeatureCard";
import { PageHeader } from "~/components/ui/PageHeader";
import { useI18n } from "~/i18n/context";
import { PRACTICE_MODES, featureById } from "~/navigation/features";
import { useScopeLinks } from "~/state/scope-context";
import { useHashTarget } from "~/state/use-hydrated";

export default function Practice() {
  const { t } = useI18n();
  const { to, home } = useScopeLinks();
  const isTarget = useHashTarget();
  // Only modes that already have their own page are links.
  const pages = { byTopic: to("practice/topics"), repeatErrors: to("errors") } as const;

  return (
    <div className="stack">
      <PageHeader title={t.practice.title} lead={t.practice.lead} crumbs={[home, { label: t.practice.title }]} />
      <section aria-labelledby="modes-title">
        <div className="section-head">
          <h2 id="modes-title">{t.practice.modesTitle}</h2>
        </div>
        <ul className="grid">
          {PRACTICE_MODES.map((id) => (
            <li key={id}>
              <FeatureCard
                id={id}
                icon={featureById(id).icon}
                title={t.features[id].title}
                description={t.features[id].description}
                badge={<StatusBadge status={featureById(id).status} />}
                highlighted={isTarget(id)}
                to={id === "byTopic" || id === "repeatErrors" ? pages[id] : undefined}
              />
            </li>
          ))}
        </ul>
      </section>
      <div className="actions">
        <ButtonLink variant="secondary" to={to("practice/topics")} icon={<ListChecks size={18} aria-hidden />}>
          {t.practice.topicsLink}
        </ButtonLink>
        <ButtonLink variant="secondary" to={to("errors")} icon={<RotateCcw size={18} aria-hidden />}>
          {t.practice.errorsLink}
        </ButtonLink>
      </div>
    </div>
  );
}
