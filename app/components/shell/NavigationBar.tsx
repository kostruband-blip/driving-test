import { House, Menu } from "lucide-react";
import { Link } from "react-router";

import { useI18n } from "~/i18n/context";
import { BOTTOM_ITEMS, type NavId, navItem } from "~/navigation/nav";
import { contextPath, startPath } from "~/navigation/paths";
import type { ScopeInfo } from "~/state/scope";
import { LogoMark, LogoName } from "./Logo";
import { NavigationItem } from "./NavigationItem";
import { LanguageSelector } from "./selectors";
import styles from "./NavigationBar.module.css";

/**
 * The top bar: the name, interface language and menu. Wide screens also show here what a phone
 * keeps at its bottom. `minimal` is the page where the learner starts.
 * Country and category are fixed: there is no country/category selector in this app.
 */
export function NavigationBar({
  current,
  active,
  minimal,
  overlay,
  homeButton,
  onMenu,
}: {
  current: ScopeInfo;
  active: NavId | null;
  minimal: boolean;
  /** Lies over the picture of the home page. */
  overlay: boolean;
  /** A way home for a phone page without the bottom bar. */
  homeButton: boolean;
  onMenu: () => void;
}) {
  const { locale, t } = useI18n();
  const { countryName } = current.jurisdiction;
  const home = contextPath(locale, current.scope);
  return (
    <header className={`${styles.bar} ${overlay ? styles.overlay : ""}`}>
      <Link to={minimal ? startPath(locale) : home} className={`${styles.logo} ${homeButton ? styles.short : ""}`}>
        <LogoMark />
        <LogoName note={minimal ? undefined : t.context.subject[current.jurisdiction.id as keyof typeof t.context.subject] ?? countryName[locale]} />
        {minimal ? null : <span className="visually-hidden">. {t.common.home}</span>}
      </Link>
      {minimal ? (
        <LanguageSelector current={current} />
      ) : (
        <>
          <nav className={styles.links} aria-label={t.nav.main}>
            {BOTTOM_ITEMS.map((id) => (
              <NavigationItem key={id} item={navItem(id)} scope={current.scope} variant="top" active={active === id} />
            ))}
          </nav>
          <div className={styles.tools}>
            <LanguageSelector current={current} />
            {homeButton ? (
              <Link to={home} className={`${styles.icon} ${styles.homeButton}`} aria-label={t.common.home}>
                <House size={24} aria-hidden />
              </Link>
            ) : null}
            <button type="button" className={styles.icon} onClick={onMenu} aria-haspopup="dialog" aria-label={t.nav.menu}>
              <Menu size={28} aria-hidden />
            </button>
          </div>
        </>
      )}
    </header>
  );
}
