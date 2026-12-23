import { type ReactNode, createContext, useContext } from "react";

import { DEFAULT_LOCALE, type Locale, MESSAGES, type Messages } from "./index";

const I18nContext = createContext<{ locale: Locale; t: Messages }>({ locale: DEFAULT_LOCALE, t: MESSAGES[DEFAULT_LOCALE] });

export function I18nProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <I18nContext value={{ locale, t: MESSAGES[locale] }}>{children}</I18nContext>;
}

export const useI18n = () => useContext(I18nContext);
