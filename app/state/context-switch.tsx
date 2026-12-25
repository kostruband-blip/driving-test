import { type ReactNode, createContext, useCallback, useContext, useState } from "react";
import { useLocation, useNavigate } from "react-router";

import { findJurisdiction } from "@/data/public-registry";
import type { Scope } from "@/domain/jurisdiction/schema";
import { Button } from "~/components/ui/Button";
import { Modal } from "~/components/ui/Dialog";
import { useToast } from "~/components/ui/Toast";
import { useI18n } from "~/i18n/context";
import { type Locale, MESSAGES } from "~/i18n/index";
import { switchPath } from "~/navigation/paths";
import { repositories, useAppState } from "./app-state";
import { sameScope } from "./scope";

export interface ContextChange {
  locale?: Locale;
  scope?: Scope;
  /** Where to go instead of the same section in the new context. */
  to?: string;
}

/** Changes the interface language or the study context from anywhere in the app. */
const ContextSwitchContext = createContext<(current: Scope, change: ContextChange) => void>(() => undefined);

export const useContextSwitch = () => useContext(ContextSwitchContext);

export function ContextSwitchProvider({ children }: { children: ReactNode }) {
  const { locale, t } = useI18n();
  const { savePreferences } = useAppState();
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const [pending, setPending] = useState<{ current: Scope; change: ContextChange } | null>(null);

  const apply = useCallback(
    (current: Scope, change: ContextChange) => {
      const nextLocale = change.locale ?? locale;
      const messages = MESSAGES[nextLocale];
      savePreferences({
        locale: nextLocale,
        ...(change.scope ?? {}),
      });

      const path = change.to ?? switchPath(location.pathname, change);
      if (change.to) void navigate(change.to);
      else if (path !== location.pathname) void navigate(path + location.search + location.hash);

      if (change.scope && change.scope.jurisdictionId !== current.jurisdictionId) {
        const jurisdiction = findJurisdiction(change.scope.jurisdictionId);
        if (jurisdiction) toast(messages.context.switchedCountry(jurisdiction.countryName[nextLocale]));
      } else if (change.scope && change.scope.categoryCode !== current.categoryCode) {
        toast(messages.context.switchedCategory(change.scope.categoryCode));
      } else if (change.locale && change.locale !== locale) {
        toast(messages.context.switchedLanguage);
      }
    },
    [locale, location, navigate, savePreferences, toast],
  );

  const request = useCallback(
    (current: Scope, change: ContextChange) => {
      const leavesScope = change.scope !== undefined && !sameScope(current, change.scope);
      if (!leavesScope) {
        apply(current, change);
        return;
      }
      void repositories.exams.getActive(current, new Date()).then((exam) => {
        if (exam) setPending({ current, change });
        else apply(current, change);
      });
    },
    [apply],
  );

  return (
    <ContextSwitchContext value={request}>
      {children}
      <Modal
        open={pending !== null}
        onClose={() => setPending(null)}
        title={t.context.examWarningTitle}
        actions={
          <>
            <Button variant="secondary" onClick={() => setPending(null)}>
              {t.context.stay}
            </Button>
            <Button
              onClick={() => {
                if (pending) apply(pending.current, pending.change);
                setPending(null);
              }}
            >
              {t.context.switchAnyway}
            </Button>
          </>
        }
      >
        <p>{t.context.examWarningText}</p>
      </Modal>
    </ContextSwitchContext>
  );
}
