import { useEffect } from "react";
import { useParams } from "react-router";

import { NotFound } from "~/components/NotFound";
import { AppShell } from "~/components/shell/AppShell";
import { ToastProvider } from "~/components/ui/Toast";
import { I18nProvider } from "~/i18n/context";
import { MESSAGES, isLocale } from "~/i18n/index";
import { useAppState } from "~/state/app-state";
import { ContextSwitchProvider } from "~/state/context-switch";

export default function LocaleLayout() {
  const { locale } = useParams();
  const { savePreferences } = useAppState();
  const valid = isLocale(locale) ? locale : null;

  useEffect(() => {
    if (valid) savePreferences({ locale: valid });
  }, [valid, savePreferences]);

  if (!valid) {
    return (
      <main>
        <NotFound />
      </main>
    );
  }
  const t = MESSAGES[valid];
  return (
    <I18nProvider locale={valid}>
      <meta name="description" content={t.appDescription} />
      <ToastProvider closeLabel={t.common.close}>
        <ContextSwitchProvider>
          <AppShell />
        </ContextSwitchProvider>
      </ToastProvider>
    </I18nProvider>
  );
}
