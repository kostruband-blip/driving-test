import { useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation, useNavigation } from "react-router";

import { scopeKey } from "@/domain/jurisdiction/schema";
import { Drawer } from "~/components/ui/Dialog";
import { useToast } from "~/components/ui/Toast";
import { useI18n } from "~/i18n/context";
import { MORE_ITEMS, activeNav, navItem } from "~/navigation/nav";
import { globalPath, parsePath } from "~/navigation/paths";
import { useAppState } from "~/state/app-state";
import { DEFAULT_SCOPE, type ScopeInfo, findScope, preferredScope } from "~/state/scope";
import { MobileBottomNavigation } from "./MobileBottomNavigation";
import { NavigationBar } from "./NavigationBar";
import { NavigationItem } from "./NavigationItem";
import { CategorySelector, CountrySelector, JurisdictionSelector, LanguageSelector } from "./selectors";
import { NavRail, Sidebar } from "./Sidebar";
import { useProgressSummary } from "./use-progress-summary";
import styles from "./AppShell.module.css";

const FOOTER_LINKS = ["about", "sources", "privacy", "terms"] as const;

export function AppShell() {
  const { locale, t } = useI18n();
  const location = useLocation();
  const navigation = useNavigation();
  const toast = useToast();
  const { preferences, corrupted } = useAppState();
  const [drawer, setDrawer] = useState<"more" | "context" | null>(null);

  const path = parsePath(location.pathname);
  const minimal = path.kind === "start" || path.kind === "country" || path.kind === "unknown";
  // The address decides the study context; other pages use what was chosen last.
  const fromUrl = path.kind === "context" ? findScope(path.jurisdictionId, path.categoryCode) : null;
  const preferred = preferredScope(preferences) ?? DEFAULT_SCOPE;
  const current = (fromUrl ?? findScope(preferred.jurisdictionId, preferred.categoryCode)) as ScopeInfo;
  const active = activeNav(location.pathname);
  const progress = useProgressSummary(current.scope);
  const section = active ? t.nav[active] : null;

  const key = scopeKey(current.scope);
  useEffect(() => setDrawer(null), [location.pathname, locale, key]);

  // Move focus to the new page so keyboard and screen reader users start there.
  const previousPath = useRef(location.pathname);
  useEffect(() => {
    if (previousPath.current === location.pathname) return;
    previousPath.current = location.pathname;
    document.getElementById("main")?.focus({ preventScroll: true });
  }, [location.pathname]);

  useEffect(() => {
    if (corrupted) toast(t.storage.corrupted);
  }, [corrupted, t, toast]);

  return (
    <div className={styles.app}>
      <a className="skip-link" href="#main">
        {t.common.skipToContent}
      </a>
      {navigation.state !== "idle" ? <div className={styles.progress} role="progressbar" aria-label={t.common.loading} /> : null}

      <NavigationBar current={current} section={section} minimal={minimal} onContext={() => setDrawer("context")} />

      <div className={styles.body}>
        {minimal ? null : (
          <>
            <Sidebar scope={current.scope} active={active} progress={progress} />
            <NavRail scope={current.scope} active={active} progress={progress} onMore={() => setDrawer("more")} />
          </>
        )}
        <div className={`${styles.column} ${minimal ? "" : styles.withBottomBar}`}>
          <main id="main" tabIndex={-1} className={styles.main}>
            <Outlet />
          </main>
          <footer className={styles.footer}>
            <p>{t.common.notOfficial}</p>
            <ul>
              {FOOTER_LINKS.map((link) => (
                <li key={link}>
                  <Link to={globalPath(locale, link)}>{t.help.links[link]}</Link>
                </li>
              ))}
            </ul>
          </footer>
        </div>
      </div>

      {minimal ? null : (
        <>
          <MobileBottomNavigation scope={current.scope} active={active} onMore={() => setDrawer("more")} />

          <Drawer open={drawer === "more"} onClose={() => setDrawer(null)} title={t.nav.moreTitle}>
            <nav aria-label={t.nav.moreTitle}>
              <ul className={styles.tiles}>
                {MORE_ITEMS.map((id) => (
                  <li key={id}>
                    <NavigationItem
                      item={navItem(id)}
                      scope={current.scope}
                      variant="tile"
                      active={active === id}
                      meta={id === "progress" ? progress : undefined}
                      onClick={() => setDrawer(null)}
                    />
                  </li>
                ))}
              </ul>
            </nav>
          </Drawer>

          <Drawer open={drawer === "context"} onClose={() => setDrawer(null)} title={t.context.title}>
            <div className={styles.fields}>
              <CountrySelector current={current} variant="field" />
              <JurisdictionSelector current={current} variant="field" />
              <CategorySelector current={current} variant="field" />
              <LanguageSelector current={current} variant="field" />
            </div>
          </Drawer>
        </>
      )}
    </div>
  );
}
