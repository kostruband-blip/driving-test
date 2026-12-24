import type { Scope } from "@/domain/jurisdiction/schema";
import { useI18n } from "~/i18n/context";
import { BOTTOM_ITEMS, type NavId, navItem } from "~/navigation/nav";
import { NavigationItem } from "./NavigationItem";
import styles from "./MobileBottomNavigation.module.css";

export function MobileBottomNavigation({ scope, active }: { scope: Scope; active: NavId | null }) {
  const { t } = useI18n();
  return (
    <nav className={styles.bar} aria-label={t.nav.bottom}>
      {BOTTOM_ITEMS.map((id) => (
        <NavigationItem key={id} item={navItem(id)} scope={scope} variant="bottom" active={active === id} />
      ))}
    </nav>
  );
}
