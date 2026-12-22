import { ChartColumn } from "lucide-react";

import { ButtonLink } from "~/components/ui/Button";
import { PageHeader } from "~/components/ui/PageHeader";
import { EmptyState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { useScope, useScopeLinks } from "~/state/scope-context";

export default function Results() {
  const { locale, t } = useI18n();
  const { jurisdiction, category } = useScope();
  const { to, home } = useScopeLinks();
  return (
    <div className="stack">
      <PageHeader
        title={t.results.title}
        lead={`${jurisdiction.countryName[locale]} · ${t.context.categoryName(category.code)}. ${t.results.notOfficial}`}
        crumbs={[home, { label: t.exam.title, to: to("exam") }, { label: t.results.title }]}
      />
      <EmptyState
        icon={ChartColumn}
        title={t.results.emptyTitle}
        actions={
          <>
            <ButtonLink to={to("exam")}>{t.results.toExam}</ButtonLink>
            <ButtonLink variant="secondary" to={to("learn")}>
              {t.results.continueLearning}
            </ButtonLink>
          </>
        }
      >
        <p>{t.results.emptyText}</p>
        <ul style={{ display: "inline-block", textAlign: "left", paddingLeft: "1.25rem", marginTop: "0.5rem" }}>
          {t.results.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </EmptyState>
    </div>
  );
}
