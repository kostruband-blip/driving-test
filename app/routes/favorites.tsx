import { Star } from "lucide-react";

import { ButtonLink } from "~/components/ui/Button";
import { PageHeader } from "~/components/ui/PageHeader";
import { EmptyState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { useScopeLinks } from "~/state/scope-context";

export default function Favorites() {
  const { t } = useI18n();
  const { to, home } = useScopeLinks();
  return (
    <div className="stack">
      <PageHeader title={t.favorites.title} crumbs={[home, { label: t.favorites.title }]} />
      <EmptyState
        icon={Star}
        title={t.favorites.emptyTitle}
        actions={
          <ButtonLink variant="secondary" to={to("learn/topics")}>
            {t.progress.toTopics}
          </ButtonLink>
        }
      >
        <p>{t.favorites.emptyText}</p>
      </EmptyState>
    </div>
  );
}
