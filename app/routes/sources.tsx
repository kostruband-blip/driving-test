import { staticContent } from "@/data/static-content";
import { JURISDICTIONS } from "@/data/public-registry";
import type { Source } from "@/domain/content/schema";
import { PUBLIC_SCOPE } from "@/domain/jurisdiction/schema";
import { ExternalLink } from "~/components/ui/ExternalLink";
import { PageHeader } from "~/components/ui/PageHeader";
import { useI18n } from "~/i18n/context";
import { formatDate } from "~/i18n/index";
import { contextPath, globalPath } from "~/navigation/paths";
import { useCurrentScope } from "~/state/app-state";
import type { Route } from "./+types/sources";
import styles from "./sources.module.css";

const publicJurisdictions = JURISDICTIONS.filter((jurisdiction) => jurisdiction.id === PUBLIC_SCOPE.jurisdictionId);

export async function loader() {
  const sources: Record<string, Source[]> = {};
  for (const jurisdiction of publicJurisdictions) sources[jurisdiction.id] = await staticContent.getSources(jurisdiction.id);
  return { sources };
}

export default function Sources({ loaderData }: Route.ComponentProps) {
  const { locale, t } = useI18n();
  const { scope } = useCurrentScope();
  return (
    <div className="stack">
      <PageHeader
        title={t.sources.title}
        lead={t.sources.lead}
        crumbs={[
          { label: t.nav.home, to: contextPath(locale, scope) },
          { label: t.help.title, to: globalPath(locale, "help") },
          { label: t.sources.title },
        ]}
      />
      <ul className={styles.method}>
        {t.sources.method.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {publicJurisdictions.map((jurisdiction) => (
        <section key={jurisdiction.id} aria-labelledby={`sources-${jurisdiction.id}`}>
          <div className="section-head">
            <h2 id={`sources-${jurisdiction.id}`}>{t.sources.listTitle(jurisdiction.countryName[locale])}</h2>
          </div>
          <ul className={styles.list}>
            {(loaderData.sources[jurisdiction.id] ?? []).map((source) => (
              <li key={source.id}>
                <ExternalLink href={source.url} lang={jurisdiction.contentLanguage}>
                  {source.title}
                </ExternalLink>
                <p className="muted small">
                  {[
                    source.publisher,
                    source.edition ? t.sources.edition(formatDate(source.edition)) : null,
                    source.publishedAt ? t.sources.published(formatDate(source.publishedAt)) : null,
                    t.sources.retrieved(formatDate(source.retrievedAt)),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
