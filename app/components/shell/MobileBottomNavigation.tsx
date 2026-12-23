import { Ellipsis } from "lucide-react";

import type { Scope } from "@/domain/jurisdiction/schema";
import { useI18n } from "~/i18n/context";
import { BOTTOM_ITEMS, type NavId, bottomSlot, navItem } from "~/navigation/nav";
import { NavigationItem } from "./NavigationItem";
import styles from "./MobileBottomNavigation.module.css";

export function MobileBottomNavigation({
  scope,
  active,
  onMore,
}: {
  scope: Scope;
  active: NavId | null;
  onMore: () => void;
}) {
  const { t } = useI18n();
  const slot = bottomSlot(active);
  return (
    <nav className={styles.bar} aria-label={t.nav.bottom}>
      {BOTTOM_ITEMS.map((id) => (
        <NavigationItem key={id} item={navItem(id)} scope={scope} variant="bottom" active={slot === id} />
      ))}
      <button type="button" className={`${styles.more} ${slot === "more" ? styles.moreActive : ""}`} onClick={onMore} aria-haspopup="dialog">
        <Ellipsis size={22} aria-hidden />
        <span>{t.nav.more}</span>
      </button>
    </nav>
  );
}
