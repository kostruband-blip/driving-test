import { CircleUser, LogIn, Settings } from "lucide-react";
import { Link } from "react-router";

import { Dropdown } from "~/components/ui/Dropdown";
import { useI18n } from "~/i18n/context";
import { globalPath } from "~/navigation/paths";
import styles from "./UserMenu.module.css";

export function UserMenu() {
  const { locale, t } = useI18n();
  return (
    <Dropdown label={t.userMenu.label} chevron={false} trigger={<CircleUser size={20} aria-hidden />}>
      {(close) => (
        <ul className={styles.list}>
          <li>
            <Link to={globalPath(locale, "profile")} className={styles.item} onClick={close}>
              <CircleUser size={18} aria-hidden />
              {t.nav.profile}
            </Link>
          </li>
          <li>
            <Link to={globalPath(locale, "settings")} className={styles.item} onClick={close}>
              <Settings size={18} aria-hidden />
              {t.nav.settings}
            </Link>
          </li>
          <li className={`${styles.item} ${styles.unavailable}`}>
            <LogIn size={18} aria-hidden />
            {t.userMenu.signInSoon}
          </li>
        </ul>
      )}
    </Dropdown>
  );
}
