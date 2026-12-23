import { useEffect, useState } from "react";
import { ChartColumn } from "lucide-react";

import type { ExamRun } from "@/domain/exam/run";
import { ButtonLink } from "~/components/ui/Button";
import { Card } from "~/components/ui/Card";
import { PageHeader } from "~/components/ui/PageHeader";
import { EmptyState, LoadingState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { formatDate } from "~/i18n/index";
import { repositories } from "~/state/app-state";
import { useScope, useScopeLinks } from "~/state/scope-context";

export default function Results() {
  const { locale, t } = useI18n();
  const { scope, jurisdiction, category } = useScope();
  const { to, home } = useScopeLinks();
  const [history, setHistory] = useState<ExamRun[] | null>(null);

  useEffect(() => {
    let active = true;
    void repositories.examRuns.history(scope).then((runs) => { if (active) setHistory(runs); });
    return () => { active = false; };
  }, [scope.jurisdictionId, scope.categoryCode]);

  return (
    <div className="stack">
      <PageHeader
        title={t.results.title}
        lead={`${jurisdiction.countryName[locale]} · ${t.context.categoryName(category.code)}. ${t.results.notOfficial}`}
        crumbs={[home, { label: t.exam.title, to: to("exam") }, { label: t.results.title }]}
      />
      {history === null ? <LoadingState label={t.common.loading} /> : history.length === 0 ? (
        <EmptyState icon={ChartColumn} title={t.results.emptyTitle} actions={<ButtonLink to={to("exam")}>{t.results.toExam}</ButtonLink>}>
          <p>{t.results.emptyText}</p>
        </EmptyState>
      ) : (
        <section aria-labelledby="exam-history-title" className="stack-s">
          <h2 id="exam-history-title">{t.results.historyTitle}</h2>
          {history.map((run) => (
            <Card key={run.id}>
              <h3>{run.result?.passed ? t.results.resultPassed : t.results.resultFailed}</h3>
              <p>{t.results.runSummary(formatDate(run.finishedAt ?? run.startedAt), run.result?.correct ?? 0, run.result?.mistakes ?? 0, run.result?.unanswered ?? 0)}</p>
            </Card>
          ))}
        </section>
      )}
      <div className="actions">
        <ButtonLink to={to("exam")}>{t.results.toExam}</ButtonLink>
        <ButtonLink variant="secondary" to={to("learn")}>{t.results.continueLearning}</ButtonLink>
      </div>
    </div>
  );
}
