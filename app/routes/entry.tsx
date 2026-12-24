import { useEffect } from "react";
import { Link, useNavigate } from "react-router";

import { LogoMark } from "~/components/shell/Logo";
import { APP_NAME } from "~/components/ui/PageHeader";
import { LOCALES, MESSAGES } from "~/i18n/index";
import { contextPath } from "~/navigation/paths";
import { useAppState } from "~/state/app-state";
import { DEFAULT_SCOPE, preferredScope } from "~/state/scope";
import styles from "./entry.module.css";

/** "/": the home page of what the learner studies; on a first visit that is Ukraine, and the header offers other countries. */
export default function Entry() {
  const navigate = useNavigate();
  const { preferences } = useAppState();

  useEffect(() => {
    if (!preferences) return;
    const locale = preferences.locale ?? (navigator.language.toLowerCase().startsWith("ru") ? "ru" : "uk");
    void navigate(contextPath(locale, preferredScope(preferences) ?? DEFAULT_SCOPE), { replace: true });
  }, [preferences, navigate]);

  return (
    <main className={styles.page}>
      <title>{APP_NAME}</title>
      <LogoMark />
      <h1>{APP_NAME}</h1>
      <ul className={styles.languages}>
        {LOCALES.map((locale) => (
          <li key={locale} lang={locale}>
            <Link to={contextPath(locale, DEFAULT_SCOPE)}>
              <strong>{MESSAGES[locale].languageName}</strong>
              <span>{MESSAGES[locale].entry.choose}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
