import { staticContent } from "@/data/static-content";
import { slugOf } from "@/domain/content/common";
import { RoadElements } from "~/components/learning/RoadElements";
import { ButtonLink } from "~/components/ui/Button";
import { ExternalLink } from "~/components/ui/ExternalLink";
import { PageHeader } from "~/components/ui/PageHeader";
import { EmptyState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { useScope, useScopeLinks } from "~/state/scope-context";
import type { Route } from "./+types/markings";

/** Runs while the site is built. */
export async function loader({ params }: Route.LoaderArgs) {
  return { elements: (await staticContent.getRoadElements(params.jurisdiction)).filter((element) => element.id.includes(":marking:")) };
}

export default function Markings({ loaderData: { elements } }: Route.ComponentProps) {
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
        content.markingGroups.map((group) => (
          <section key={group.id} aria-labelledby={slugOf(group.id)} className="stack-s">
            <h2 id={slugOf(group.id)}>{group.title[locale]}</h2>
            <p><ExternalLink href={group.officialRef.url}>{t.markings.official}</ExternalLink></p>
            <RoadElements elements={elements.filter((element) => element.groupId === group.id)} heading="h3" />
          </section>
        ))
      )}
      {content.markingGroups.length > 0 ? <p className="muted small">{t.markings.schemes} {t.signs.unreviewed}</p> : null}
      {content.markingGroups.length > 0 ? (
        <div className="actions">
          <ButtonLink to={to("practice/topics/pdr-34")}>{t.markings.practice}</ButtonLink>
        </div>
      ) : null}
    </div>
  );
}
