import { ClipboardCheck, History, Info, ShieldAlert } from "lucide-react";

import { Button, ButtonLink } from "~/components/ui/Button";
import { Card } from "~/components/ui/Card";
import { ExternalLink } from "~/components/ui/ExternalLink";
import { PageHeader } from "~/components/ui/PageHeader";
import { EmptyState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { formatDate } from "~/i18n/index";
import { useScope, useScopeLinks } from "~/state/scope-context";
import styles from "./exam.module.css";

/** Exam conditions come only from the sourced profile of the jurisdiction. */
export default function Exam() {
  const { locale, t } = useI18n();
  const { content, jurisdiction, category } = useScope();
  const { to, home } = useScopeLinks();
  const profile = content.examProfile;

  const rows: [string, string][] = [];
  if (profile) {
    rows.push([t.exam.questions, String(profile.questionCount)]);
    rows.push([t.exam.time, t.exam.minutes(Math.round(profile.timeLimitSec / 60))]);
    rows.push([t.exam.options, t.exam.optionsValue(profile.options.min, profile.options.max)]);
    if (profile.pass.kind === "maxMistakes") {
      rows.push([t.exam.mistakes, t.exam.mistakesValue(profile.pass.max)]);
      if (profile.pass.unansweredAtTimeout === "fail") rows.push([t.exam.unanswered, t.exam.unansweredFail]);
    }
    if (profile.options.shuffle) rows.push([t.exam.order, t.exam.orderRandom]);
    if (profile.retakeAfterDays) rows.push([t.exam.retake, t.exam.retakeValue(profile.retakeAfterDays)]);
  }
  const sources = content.sources.filter((source) => profile?.sourceIds.includes(source.id));

  return (
    <div className="stack">
      <PageHeader
        title={t.exam.title}
        lead={`${jurisdiction.countryName[locale]} · ${t.context.categoryName(category.code)}`}
        crumbs={[home, { label: t.exam.title }]}
      />
      <div className={styles.banner}>
        <ShieldAlert size={22} aria-hidden />
        <p>{t.exam.lead}</p>
      </div>

      {!profile ? (
        <EmptyState icon={ClipboardCheck} title={t.exam.noProfileTitle}>
          <p>{t.exam.noProfileText}</p>
        </EmptyState>
      ) : (
        <>
          <div className={styles.columns}>
            <Card>
              <h2 className={styles.heading}>{t.exam.params}</h2>
              <dl className={styles.params}>
                {rows.map(([name, value]) => (
                  <div key={name}>
                    <dt>{name}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </Card>
            <Card>
              {profile.composition ? (
                <>
                  <h2 className={styles.heading}>{t.exam.composition}</h2>
                  <ul className={styles.composition}>
                    {profile.composition.groups.map(({ group, count }) => (
                      <li key={group}>
                        <span className={styles.count}>{count}</span>
                        {t.exam.groups[group]}
                      </li>
                    ))}
                  </ul>
                  {profile.composition.mappingStatus === "unverified" ? (
                    <p className="muted small">{t.exam.mappingNote}</p>
                  ) : null}
                </>
              ) : null}
              <h3 className={styles.sourcesTitle}>{t.exam.sources}</h3>
              <ul className={styles.sources}>
                {sources.map((source) => (
                  <li key={source.id}>
                    <ExternalLink href={source.url} lang="uk">
                      {source.title}
                    </ExternalLink>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
          {profile.status !== "published" ? (
            <p className={styles.verification}>
              <Info size={18} aria-hidden />
              {t.exam.verified(formatDate(profile.verifiedAt))}
            </p>
          ) : null}
        </>
      )}

      <div className={styles.start}>
        {profile ? (
          <>
            {/* The exam engine is stage D: the button is visibly unavailable and says why. */}
            <Button size="lg" disabled aria-describedby="exam-start-note">
              {t.exam.start}
            </Button>
            <p id="exam-start-note" className="muted small">
              {t.exam.startUnavailable}
            </p>
          </>
        ) : null}
        <ButtonLink variant="ghost" to={to("results")} icon={<History size={18} aria-hidden />}>
          {t.exam.history}
        </ButtonLink>
      </div>
    </div>
  );
}
