import { Signpost, Target } from "lucide-react";
import { useParams } from "react-router";

import { slugOf } from "@/domain/content/common";
import { NotFound } from "~/components/NotFound";
import { ButtonLink } from "~/components/ui/Button";
import { ExternalLink } from "~/components/ui/ExternalLink";
import { PageHeader } from "~/components/ui/PageHeader";
import { EmptyState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { useScope, useScopeLinks } from "~/state/scope-context";

export default function SignGroup() {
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
        lead={t.signs.groupNumber(group.code)}
        crumbs={[
          home,
          { label: t.learn.title, to: to("learn") },
          { label: t.signs.title, to: to("learn/signs") },
          { label: group.title[locale] },
        ]}
      />
      <EmptyState
        icon={Signpost}
        title={t.signs.groupEmptyTitle}
        actions={
          <ButtonLink variant="secondary" to={to("practice#bySigns")} icon={<Target size={18} aria-hidden />}>
            {t.signs.practice}
          </ButtonLink>
        }
      >
        <p>{t.signs.groupEmptyText}</p>
        <p>
          <ExternalLink href={group.officialRef.url}>{t.signs.official}</ExternalLink>
        </p>
      </EmptyState>
    </div>
  );
}
