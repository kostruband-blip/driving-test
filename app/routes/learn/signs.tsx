import { GraduationCap, Signpost, Target } from "lucide-react";

import { slugOf } from "@/domain/content/common";
import { ButtonLink } from "~/components/ui/Button";
import { ExternalLink } from "~/components/ui/ExternalLink";
import { FeatureCard } from "~/components/ui/FeatureCard";
import { PageHeader } from "~/components/ui/PageHeader";
import { EmptyState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { useScope, useScopeLinks } from "~/state/scope-context";

export default function Signs() {
  const { locale, t } = useI18n();
  const { content } = useScope();
  const { to, home } = useScopeLinks();
  const official = content.signGroups[0]?.officialRef.url;

  return (
    <div className="stack">
      <PageHeader
        title={t.signs.title}
        lead={content.signGroups.length > 0 ? t.signs.lead : undefined}
        crumbs={[home, { label: t.learn.title, to: to("learn") }, { label: t.signs.title }]}
      />
      {content.signGroups.length === 0 ? (
        <EmptyState title={t.learn.emptyTitle}>
          <p>{t.learn.emptyText}</p>
        </EmptyState>
      ) : (
        <>
          <ul className="grid">
            {content.signGroups.map((group) => (
              <li key={group.id}>
                <FeatureCard
                  heading="h2"
                  icon={Signpost}
                  eyebrow={t.signs.groupNumber(group.code)}
                  title={group.title[locale]}
                  to={to(`learn/signs/${slugOf(group.id)}`)}
                />
              </li>
            ))}
          </ul>
          <div className="actions">
            <ButtonLink to={to("learn/signs/trainer")} icon={<GraduationCap size={18} aria-hidden />}>
              {t.signTrainer.title}
            </ButtonLink>
            <ButtonLink variant="secondary" to={to("practice/topics/pdr-33")} icon={<Target size={18} aria-hidden />}>
              {t.signs.practice}
            </ButtonLink>
            {official ? <ExternalLink href={official}>{t.signs.official}</ExternalLink> : null}
          </div>
        </>
      )}
    </div>
  );
}
