import { RotateCcw } from "lucide-react";

import { ButtonLink } from "~/components/ui/Button";
import { PageHeader } from "~/components/ui/PageHeader";
import { EmptyState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { useScopeLinks } from "~/state/scope-context";

export default function Errors() {
  const { t } = useI18n();
  const { to, home } = useScopeLinks();
  return (
    <div className="stack">
      <PageHeader title={t.errorsPage.title} crumbs={[home, { label: t.errorsPage.title }]} />
      <EmptyState
        icon={RotateCcw}
        title={t.errorsPage.emptyTitle}
        actions={<ButtonLink to={to("learn")}>{t.errorsPage.learn}</ButtonLink>}
      >
        <p>{t.errorsPage.emptyText}</p>
      </EmptyState>
    </div>
  );
}
