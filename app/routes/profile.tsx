import {
  Bell,
  ChartColumn,
  CircleUser,
  ClipboardCheck,
  Cloud,
  Globe,
  History,
  Layers,
  Lightbulb,
  type LucideIcon,
  RotateCcw,
  Settings,
  Star,
  User,
} from "lucide-react";

import { StatusBadge } from "~/components/ui/Badge";
import { Button } from "~/components/ui/Button";
import { Card } from "~/components/ui/Card";
import { FeatureCard } from "~/components/ui/FeatureCard";
import { PageHeader } from "~/components/ui/PageHeader";
import { useI18n } from "~/i18n/context";
import type { Messages } from "~/i18n/index";
import { contextPath, globalPath } from "~/navigation/paths";
import { useCurrentScope } from "~/state/app-state";
import styles from "./profile.module.css";

type SectionId = keyof Messages["profile"]["sections"];

/** The cabinet without accounts: what works locally, and where extensions will plug in. */
export default function Profile() {
  const { locale, t } = useI18n();
  const { scope } = useCurrentScope();
  const local = (section: Parameters<typeof contextPath>[2]) => contextPath(locale, scope, section);
  const settings = globalPath(locale, "settings");

  const sections: { id: SectionId; icon: LucideIcon; to?: string; planned?: boolean }[] = [
    { id: "profile", icon: User, planned: true },
    { id: "settings", icon: Settings, to: settings },
    { id: "study", icon: Globe, to: `${settings}#study` },
    { id: "history", icon: History, to: local("progress") },
    { id: "progress", icon: ChartColumn, to: local("progress") },
    { id: "exams", icon: ClipboardCheck, to: local("results"), planned: true },
    { id: "favorites", icon: Star, to: local("favorites"), planned: true },
    { id: "cards", icon: Layers, to: local("learn/cards"), planned: true },
    { id: "errors", icon: RotateCcw, to: local("errors"), planned: true },
    { id: "recommendations", icon: Lightbulb, planned: true },
    { id: "notifications", icon: Bell, planned: true },
    { id: "sync", icon: Cloud, planned: true },
  ];

  return (
    <div className="stack">
      <PageHeader
        title={t.profile.title}
        crumbs={[{ label: t.nav.home, to: contextPath(locale, scope) }, { label: t.profile.title }]}
      />
      <Card className={styles.notice}>
        <CircleUser size={28} aria-hidden />
        <div>
          <h2 className={styles.title}>{t.profile.noticeTitle}</h2>
          <p className="muted">{t.profile.noticeText}</p>
        </div>
        <div className={styles.signIn}>
          <Button disabled aria-describedby="sign-in-note">
            {t.profile.signIn}
          </Button>
          <span id="sign-in-note" className="muted small">
            {t.profile.signInSoon}
          </span>
        </div>
      </Card>
      <section aria-labelledby="sections-title">
        <div className="section-head">
          <h2 id="sections-title">{t.profile.sectionsTitle}</h2>
        </div>
        <ul className="grid">
          {sections.map(({ id, icon, to, planned }) => (
            <li key={id}>
              <FeatureCard
                icon={icon}
                title={t.profile.sections[id].title}
                description={t.profile.sections[id].description}
                badge={planned ? <StatusBadge status="planned" /> : null}
                to={to}
              />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
