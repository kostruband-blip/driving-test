import { Search, SlidersHorizontal } from "lucide-react";
import { Link } from "react-router";

import { useI18n } from "~/i18n/context";
import { contextPath, startPath } from "~/navigation/paths";
import type { ScopeInfo } from "~/state/scope";
import { APP_NAME } from "~/components/ui/PageHeader";
import { LogoMark, LogoName } from "./Logo";
import { CategorySelector, CountrySelector, JurisdictionSelector, LanguageSelector } from "./selectors";
import { UserMenu } from "./UserMenu";
import styles from "./NavigationBar.module.css";

/**
 * The top bar. Wide screens show every selector; narrow ones show one chip that
 * opens the same selectors in a drawer. `minimal` is the first-visit chooser.
 */
export function NavigationBar({
  current,
  section,
  minimal,
  onContext,
}: {
  current: ScopeInfo;
  section: string | null;
  minimal: boolean;
  onContext: () => void;
}) {
  const { locale, t } = useI18n();
  const summary = `${current.jurisdiction.countryCode} · ${current.category.code}`;
  return (
    <header className={styles.bar}>
      <Link
        to={minimal ? startPath(locale) : contextPath(locale, current.scope)}
        className={styles.logo}
        aria-label={minimal ? APP_NAME : `${APP_NAME}. ${t.common.home}`}
      >
        <LogoMark />
        <span className={minimal ? undefined : styles.logoName}>
          <LogoName />
        </span>
      </Link>
      {section && !minimal ? <p className={styles.section}>{section}</p> : <span className={styles.spacer} />}
      <div className={styles.tools}>
        {minimal ? (
          <LanguageSelector current={current} />
        ) : (
          <>
            <div className={styles.selectors}>
              <CountrySelector current={current} />
              <JurisdictionSelector current={current} />
              <CategorySelector current={current} />
              <LanguageSelector current={current} />
            </div>
            <button
              type="button"
              className={styles.chip}
              onClick={onContext}
              aria-haspopup="dialog"
              // Starts with the visible text so that voice control can use it (WCAG 2.5.3).
              aria-label={`${summary} · ${t.languageShort}: ${t.context.change} (${current.jurisdiction.countryName[locale]}, ${t.context.categoryName(current.category.code)}, ${t.languageName})`}
            >
              <SlidersHorizontal size={16} aria-hidden />
              {summary}
              <span className={styles.chipLanguage}>· {t.languageShort}</span>
            </button>
            <Link to={contextPath(locale, current.scope, "search")} className={styles.search} aria-label={t.nav.search}>
              <Search size={20} aria-hidden />
            </Link>
            <UserMenu />
          </>
        )}
      </div>
    </header>
  );
}
