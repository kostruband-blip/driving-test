import { ListChecks, SlidersHorizontal } from "lucide-react";

import { StatusBadge } from "~/components/ui/Badge";
import { ButtonLink } from "~/components/ui/Button";
import { FeatureCard } from "~/components/ui/FeatureCard";
import { PageHeader } from "~/components/ui/PageHeader";
import { useI18n } from "~/i18n/context";
import { PRACTICE_MODES, featureById } from "~/navigation/features";
import { useScope, useScopeLinks } from "~/state/scope-context";
import { useHashTarget } from "~/state/use-hydrated";

export default function Practice() {
  const { t } = useI18n();
  const { to, home } = useScopeLinks();
  const { content } = useScope();
  const isTarget = useHashTarget();
  const pages: Partial<Record<(typeof PRACTICE_MODES)[number], string>> = {
    custom: to("practice/training?setup=1"),
    random: to("practice/training?preset=random"),
    hard: to("practice/training?preset=hard"),
    intensive: to("practice/training?preset=intensive"),
    byTopic: to("practice/topics"),
    ...(content.questions["ua:t:pdr-33"] ? { bySigns: to("practice/topics/pdr-33") } : {}),
    repeatErrors: to("errors"),
  };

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
                to={pages[id]}
              />
            </li>
          ))}
        </ul>
      </section>
      <div className="actions">
        <ButtonLink to={to("practice/training?setup=1")} icon={<SlidersHorizontal size={18} aria-hidden />}>
          {t.practice.trainingLink}
        </ButtonLink>
        <ButtonLink variant="secondary" to={to("practice/topics")} icon={<ListChecks size={18} aria-hidden />}>
          {t.practice.topicsLink}
        </ButtonLink>
      </div>
    </div>
  );
}
