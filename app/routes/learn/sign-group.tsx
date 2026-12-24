import { GraduationCap, Target } from "lucide-react";
import { useParams } from "react-router";

import { staticContent } from "@/data/static-content";
import { slugOf } from "@/domain/content/common";
import { NotFound } from "~/components/NotFound";
import { RoadElements } from "~/components/learning/RoadElements";
import { ButtonLink } from "~/components/ui/Button";
import { ExternalLink } from "~/components/ui/ExternalLink";
import { PageHeader } from "~/components/ui/PageHeader";
import { useI18n } from "~/i18n/context";
import { useScope, useScopeLinks } from "~/state/scope-context";
import type { Route } from "./+types/sign-group";

/** Runs while the site is built: each page gets only its own signs. */
export async function loader({ params }: Route.LoaderArgs) {
  const elements = await staticContent.getRoadElements(params.jurisdiction);
  return { elements: elements.filter((element) => element.groupId === `${params.jurisdiction}:sg:${params.group}`) };
}

export default function SignGroup({ loaderData: { elements } }: Route.ComponentProps) {
  const { locale, t } = useI18n();
  const { group: slug } = useParams();
  const { content } = useScope();
  const { to, home } = useScopeLinks();

  const group = content.signGroups.find((item) => slugOf(item.id) === slug);
  if (!group) return <NotFound />;

  return (
    <div className="stack">
      <PageHeader
        title={group.title[locale]}
        lead={`${t.signs.groupNumber(group.code)}. ${t.signs.shown(elements.length)}`}
        crumbs={[
          home,
          { label: t.learn.title, to: to("learn") },
          { label: t.signs.title, to: to("learn/signs") },
          { label: group.title[locale] },
        ]}
      />
      <RoadElements elements={elements} />
      <p className="muted small">{t.signs.incomplete} {t.signs.unreviewed}</p>
      <div className="actions">
        <ButtonLink to={to("learn/signs/trainer")} icon={<GraduationCap size={18} aria-hidden />}>
          {t.signTrainer.title}
        </ButtonLink>
        <ButtonLink variant="secondary" to={to("practice#bySigns")} icon={<Target size={18} aria-hidden />}>
          {t.signs.practice}
        </ButtonLink>
        <ExternalLink href={group.officialRef.url}>{t.signs.official}</ExternalLink>
      </div>
    </div>
  );
}
