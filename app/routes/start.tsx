import { ArrowRight } from "lucide-react";
import { type FormEvent, useState } from "react";

import { JURISDICTIONS, findJurisdiction } from "@/data/registry";
import type { Scope } from "@/domain/jurisdiction/schema";
import { Button } from "~/components/ui/Button";
import { PageHeader } from "~/components/ui/PageHeader";
import { useI18n } from "~/i18n/context";
import { contextPath } from "~/navigation/paths";
import { useAppState } from "~/state/app-state";
import { useContextSwitch } from "~/state/context-switch";
import { DEFAULT_SCOPE, preferredScope, scopeInJurisdiction } from "~/state/scope";
import styles from "./start.module.css";

/** First visit: the interface language (top bar), the country and the category. */
export default function Start() {
  const { locale, t } = useI18n();
  const { preferences } = useAppState();
  const switchContext = useContextSwitch();
  const [choice, setChoice] = useState<Scope | null>(null);

  const saved = preferredScope(preferences) ?? DEFAULT_SCOPE;
  const selected = choice ?? saved;
  const jurisdiction = findJurisdiction(selected.jurisdictionId) ?? JURISDICTIONS[0]!;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    switchContext(saved, { scope: selected, to: contextPath(locale, selected) });
  };

  return (
    <div className={`stack ${styles.page}`}>
      <PageHeader title={t.start.title} lead={t.start.lead} />
      <form className="stack" onSubmit={submit}>
        <fieldset className={styles.group}>
          <legend>{t.context.country}</legend>
          <div className={styles.choices}>
            {JURISDICTIONS.map((item) => (
              <label key={item.id} className={styles.choice}>
                <input
                  type="radio"
                  name="jurisdiction"
                  value={item.id}
                  checked={selected.jurisdictionId === item.id}
                  onChange={() => setChoice(scopeInJurisdiction(item, selected.categoryCode))}
                />
                <span className={styles.name}>{item.countryName[locale]}</span>
                <span className={styles.hint}>
                  {item.status === "planned" ? t.context.preparing : item.regionName[locale]}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className={styles.group}>
          <legend>{t.start.category}</legend>
          <div className={styles.choices}>
            {jurisdiction.categories.map((category) => (
              <label key={category.code} className={styles.choice}>
                <input
                  type="radio"
                  name="category"
                  value={category.code}
                  checked={selected.categoryCode === category.code}
                  onChange={() => setChoice({ jurisdictionId: jurisdiction.id, categoryCode: category.code })}
                />
                <span className={styles.name}>{t.context.categoryName(category.code)}</span>
                <span className={styles.hint}>{category.name[locale]}</span>
              </label>
            ))}
          </div>
          <p className="muted small">{t.context.moreCategories}</p>
        </fieldset>

        <div aria-live="polite">
          {jurisdiction.status === "planned" ? <p className={styles.notice}>{t.start.plannedNote}</p> : null}
        </div>

        <div>
          <Button type="submit" size="lg">
            {t.start.submit}
            <ArrowRight size={18} aria-hidden />
          </Button>
        </div>
      </form>
    </div>
  );
}
