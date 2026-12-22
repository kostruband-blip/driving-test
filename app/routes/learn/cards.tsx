import { Layers } from "lucide-react";

import { ButtonLink } from "~/components/ui/Button";
import { PageHeader } from "~/components/ui/PageHeader";
import { EmptyState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { useScopeLinks } from "~/state/scope-context";

export default function Cards() {
  const { t } = useI18n();
  const { to, home } = useScopeLinks();
  return (
    <div className="stack">
      <PageHeader
        title={t.cards.title}
        lead={t.cards.lead}
        crumbs={[home, { label: t.learn.title, to: to("learn") }, { label: t.cards.title }]}
      />
      <EmptyState
        icon={Layers}
        title={t.cards.emptyTitle}
        actions={
          <ButtonLink variant="secondary" to={to("learn/topics")}>
            {t.progress.toTopics}
          </ButtonLink>
        }
      >
        <p>{t.cards.emptyText}</p>
      </EmptyState>
    </div>
  );
}
