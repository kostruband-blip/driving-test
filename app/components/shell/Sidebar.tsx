import { Ellipsis } from "lucide-react";

import type { Scope } from "@/domain/jurisdiction/schema";
import { useI18n } from "~/i18n/context";
import { NAV_ITEMS, type NavGroup, type NavId, RAIL_ITEMS, navItem } from "~/navigation/nav";
import { NavigationItem } from "./NavigationItem";
import styles from "./Sidebar.module.css";

const GROUPS: NavGroup[] = ["main", "learning", "training", "mine", "system"];

type Meta = { text: string; label: string } | undefined;

/** Desktop: every section, grouped. */
export function Sidebar({ scope, active, progress }: { scope: Scope; active: NavId | null; progress: Meta }) {
  const { t } = useI18n();
  return (
    <nav className={styles.sidebar} aria-label={t.nav.main}>
      {GROUPS.map((group) => (
        <div key={group} className={styles.group}>
          {group === "main" ? null : (
            <p className={styles.heading} id={`nav-${group}`}>
              {t.nav.groups[group]}
            </p>
          )}
          <ul aria-labelledby={group === "main" ? undefined : `nav-${group}`}>
            {NAV_ITEMS.filter((item) => item.group === group).map((item) => (
              <li key={item.id}>
                <NavigationItem
                  item={item}
                  scope={scope}
                  variant="sidebar"
                  active={active === item.id}
                  meta={item.id === "progress" ? progress : undefined}
                />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** Tablet: the most used sections; everything else is one tap away in "More". */
export function NavRail({
  scope,
  active,
  progress,
  onMore,
}: {
  scope: Scope;
  active: NavId | null;
  progress: Meta;
  onMore: () => void;
}) {
  const { t } = useI18n();
  const inRail = active !== null && (RAIL_ITEMS as readonly NavId[]).includes(active);
  return (
    <nav className={styles.rail} aria-label={t.nav.main}>
      <ul>
        {RAIL_ITEMS.map((id) => (
          <li key={id}>
            <NavigationItem
              item={navItem(id)}
              scope={scope}
              variant="rail"
              active={active === id}
              meta={id === "progress" ? progress : undefined}
            />
          </li>
        ))}
        <li>
          <button type="button" className={`${styles.more} ${active !== null && !inRail ? styles.moreActive : ""}`} onClick={onMore} aria-haspopup="dialog">
            <Ellipsis size={22} aria-hidden />
            <span>{t.nav.more}</span>
          </button>
        </li>
      </ul>
    </nav>
  );
}
