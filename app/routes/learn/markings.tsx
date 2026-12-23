import { Card } from "~/components/ui/Card";
import { ButtonLink } from "~/components/ui/Button";
import { ExternalLink } from "~/components/ui/ExternalLink";
import { PageHeader } from "~/components/ui/PageHeader";
import { EmptyState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { useScope, useScopeLinks } from "~/state/scope-context";

export default function Markings() {
  const { locale, t } = useI18n();
  const { content } = useScope();
  const { to, home } = useScopeLinks();

  return (
    <div className="stack">
      <PageHeader
        title={t.markings.title}
        lead={content.markingGroups.length > 0 ? t.markings.lead : undefined}
        crumbs={[home, { label: t.learn.title, to: to("learn") }, { label: t.markings.title }]}
      />
      {content.markingGroups.length === 0 ? (
        <EmptyState title={t.learn.emptyTitle}>
          <p>{t.learn.emptyText}</p>
        </EmptyState>
      ) : (
        <ul className="grid">
          {content.markingGroups.map((group) => (
            <li key={group.id}>
              <Card>
                <h2 style={{ fontSize: "var(--fs-l)", marginBottom: "var(--s-2)" }}>{group.title[locale]}</h2>
                <ExternalLink href={group.officialRef.url}>{t.markings.official}</ExternalLink>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {content.markingGroups.length > 0 ? (
        <div className="actions">
          <ButtonLink to={to("practice/topics/pdr-34")}>{t.markings.practice}</ButtonLink>
        </div>
      ) : null}
    </div>
  );
}
