import { BookOpenCheck, FileText, Info, ShieldCheck } from "lucide-react";

import { Accordion } from "~/components/ui/Accordion";
import { FeatureCard } from "~/components/ui/FeatureCard";
import { PageHeader } from "~/components/ui/PageHeader";
import { useI18n } from "~/i18n/context";
import { contextPath, globalPath } from "~/navigation/paths";
import { useCurrentScope } from "~/state/app-state";

export default function Help() {
  const { locale, t } = useI18n();
  const { scope } = useCurrentScope();
  const links = [
    { id: "about", icon: Info },
    { id: "sources", icon: BookOpenCheck },
    { id: "privacy", icon: ShieldCheck },
    { id: "terms", icon: FileText },
  ] as const;

  return (
    <div className="stack">
      <PageHeader
        title={t.help.title}
        lead={t.help.lead}
        crumbs={[{ label: t.nav.home, to: contextPath(locale, scope) }, { label: t.help.title }]}
      />
      <section aria-labelledby="faq-title">
        <div className="section-head">
          <h2 id="faq-title">{t.help.faqTitle}</h2>
        </div>
        <Accordion items={t.help.faq.map(({ q, a }) => ({ title: q, content: <p>{a}</p> }))} />
      </section>
      <section aria-labelledby="more-title">
        <div className="section-head">
          <h2 id="more-title">{t.help.moreTitle}</h2>
        </div>
        <ul className="grid grid-compact">
          {links.map(({ id, icon }) => (
            <li key={id}>
              <FeatureCard icon={icon} title={t.help.links[id]} to={globalPath(locale, id)} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
