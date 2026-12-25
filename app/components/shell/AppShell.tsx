import { useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation, useNavigation } from "react-router";

import { scopeKey } from "@/domain/jurisdiction/schema";
import { Drawer } from "~/components/ui/Dialog";
import { useToast } from "~/components/ui/Toast";
import { useI18n } from "~/i18n/context";
import { NAV_GROUPS, NAV_ITEMS, activeNav, isFocusPage } from "~/navigation/nav";
import { globalPath, parsePath } from "~/navigation/paths";
import { useAppState } from "~/state/app-state";
import { DEFAULT_SCOPE, type ScopeInfo, findPublicScope } from "~/state/scope";
import { MobileBottomNavigation } from "./MobileBottomNavigation";
import { NavigationBar } from "./NavigationBar";
import { NavigationItem } from "./NavigationItem";
import { useProgressSummary } from "./use-progress-summary";
import styles from "./AppShell.module.css";

const FOOTER_LINKS = ["about", "sources", "privacy", "terms"] as const;

export function AppShell() {
  const { locale, t } = useI18n();
  const location = useLocation();
  const navigation = useNavigation();
  const toast = useToast();
  const { corrupted } = useAppState();
  const [drawer, setDrawer] = useState<"menu" | null>(null);

  const path = parsePath(location.pathname);
  const minimal = path.kind === "start" || path.kind === "country" || path.kind === "unknown";
  // The address decides the study context; other pages use the fixed Ukraine context.
  const fromUrl = path.kind === "context" ? findPublicScope(path.jurisdictionId, path.categoryCode) : null;
  const current = (fromUrl ?? findPublicScope(DEFAULT_SCOPE.jurisdictionId, DEFAULT_SCOPE.categoryCode)) as ScopeInfo;
  const active = activeNav(location.pathname);
  const progress = useProgressSummary(current.scope);
  /** The picture of the home page reaches up to the top of the screen. */
  const overlay = active === "home";
  const focus = isFocusPage(location.pathname);
  const bottomBar = !minimal && !focus;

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

      <NavigationBar
        current={current}
        active={active}
        minimal={minimal}
        overlay={overlay}
        homeButton={focus}
        onMenu={() => setDrawer("menu")}
      />

      <div className={`${styles.column} ${bottomBar ? styles.withBottomBar : ""}`}>
        <main id="main" tabIndex={-1} className={`${styles.main} ${focus ? styles.focus : overlay ? styles.bare : ""}`}>
          <Outlet />
        </main>
        {focus ? null : (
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
        )}
      </div>

      {minimal ? null : (
        <>
          {bottomBar ? <MobileBottomNavigation scope={current.scope} active={active} /> : null}

          <Drawer open={drawer === "menu"} onClose={() => setDrawer(null)} title={t.nav.menu}>
            <nav aria-label={t.nav.menu} className={styles.menu}>
              {NAV_GROUPS.map((group) => (
                <section key={group} aria-labelledby={`menu-${group}`}>
                  <h3 id={`menu-${group}`}>{t.nav.groups[group]}</h3>
                  <ul className={styles.tiles}>
                    {NAV_ITEMS.filter((item) => item.group === group).map((item) => (
                      <li key={item.id}>
                        <NavigationItem
                          item={item}
                          scope={current.scope}
                          variant="tile"
                          active={active === item.id}
                          meta={item.id === "progress" ? progress : undefined}
                          onClick={() => setDrawer(null)}
                        />
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </nav>
          </Drawer>
        </>
      )}
    </div>
  );
}
