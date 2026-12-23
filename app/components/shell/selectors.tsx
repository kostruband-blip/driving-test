import { Globe, Languages, MapPin } from "lucide-react";
import { type ReactNode, useId } from "react";

import { JURISDICTIONS } from "@/data/registry";
import type { Jurisdiction } from "@/domain/jurisdiction/schema";
import { Dropdown, OptionList } from "~/components/ui/Dropdown";
import { useI18n } from "~/i18n/context";
import { LOCALES, type Locale, MESSAGES, PLANNED_LOCALES } from "~/i18n/index";
import { useContextSwitch } from "~/state/context-switch";
import { type ScopeInfo, scopeInJurisdiction } from "~/state/scope";
import styles from "./selectors.module.css";

/** "menu" is the compact header form, "field" a full-width form control. */
export type SelectorVariant = "menu" | "field";

interface Choice {
  value: string;
  label: string;
  hint?: string;
  disabled?: boolean;
}

function Selector({
  variant,
  label,
  value,
  choices,
  onChange,
  trigger,
  triggerText,
  note,
}: {
  variant: SelectorVariant;
  label: string;
  value: string;
  choices: Choice[];
  onChange: (value: string) => void;
  trigger: ReactNode;
  /** Short visible text of the trigger when the accessible name would not contain it (WCAG 2.5.3). */
  triggerText?: string;
  note?: string;
}) {
  const id = useId();
  const current = choices.find((c) => c.value === value);

  if (variant === "field") {
    return (
      <div className={styles.field}>
        <label htmlFor={id}>{label}</label>
        <select id={id} value={value} onChange={(event) => onChange(event.target.value)} aria-describedby={note ? `${id}-note` : undefined}>
          {choices.map((choice) => (
            <option key={choice.value} value={choice.value} disabled={choice.disabled}>
              {choice.hint ? `${choice.label} (${choice.hint})` : choice.label}
            </option>
          ))}
        </select>
        {note ? (
          <p id={`${id}-note`} className={styles.note}>
            {note}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <Dropdown label={`${label}: ${current?.label ?? value}${triggerText ? `, ${triggerText}` : ""}`} trigger={trigger}>
      {(close) => (
        <>
          <OptionList
            title={label}
            options={choices.map((c) => ({
              key: c.value,
              label: c.label,
              hint: c.hint,
              disabled: c.disabled,
              selected: c.value === value,
            }))}
            onSelect={(key) => {
              close();
              onChange(key);
            }}
          />
          {note ? <p className={styles.menuNote}>{note}</p> : null}
        </>
      )}
    </Dropdown>
  );
}

/** One entry per country; its jurisdictions are chosen with JurisdictionSelector. */
const countries = JURISDICTIONS.filter((j, i) => JURISDICTIONS.findIndex((o) => o.countryCode === j.countryCode) === i);

export function CountrySelector({ current, variant = "menu" }: { current: ScopeInfo; variant?: SelectorVariant }) {
  const { locale, t } = useI18n();
  const switchContext = useContextSwitch();
  const choose = (countryCode: string) => {
    const jurisdiction = JURISDICTIONS.find((j) => j.countryCode === countryCode);
    if (!jurisdiction || jurisdiction.countryCode === current.jurisdiction.countryCode) return;
    switchContext(current.scope, { scope: scopeInJurisdiction(jurisdiction, current.scope.categoryCode) });
  };
  return (
    <Selector
      variant={variant}
      label={t.context.country}
      value={current.jurisdiction.countryCode}
      choices={countries.map((j) => ({
        value: j.countryCode,
        label: j.countryName[locale],
        hint: j.status === "planned" ? t.context.preparing : undefined,
      }))}
      onChange={choose}
      trigger={
        <>
          <Globe size={16} aria-hidden />
          {current.jurisdiction.countryName[locale]}
        </>
      }
    />
  );
}

export function JurisdictionSelector({ current, variant = "menu" }: { current: ScopeInfo; variant?: SelectorVariant }) {
  const { locale, t } = useI18n();
  const switchContext = useContextSwitch();
  const regions: Jurisdiction[] = JURISDICTIONS.filter((j) => j.countryCode === current.jurisdiction.countryCode);

  // A single jurisdiction is a fact, not a choice: show it without a control.
  if (regions.length === 1) {
    return (
      <p className={variant === "field" ? styles.staticField : styles.staticChip} title={t.context.singleJurisdiction}>
        {variant === "field" ? (
          <span className={styles.staticLabel}>{t.context.jurisdiction}</span>
        ) : (
          <span className="visually-hidden">{t.context.jurisdiction}: </span>
        )}
        <MapPin size={16} aria-hidden />
        {current.jurisdiction.regionName[locale]}
      </p>
    );
  }

  return (
    <Selector
      variant={variant}
      label={t.context.jurisdiction}
      value={current.jurisdiction.id}
      choices={regions.map((j) => ({ value: j.id, label: j.regionName[locale] }))}
      onChange={(id) => {
        const jurisdiction = regions.find((j) => j.id === id);
        if (jurisdiction) switchContext(current.scope, { scope: scopeInJurisdiction(jurisdiction, current.scope.categoryCode) });
      }}
      trigger={
        <>
          <MapPin size={16} aria-hidden />
          {current.jurisdiction.regionName[locale]}
        </>
      }
    />
  );
}

export function CategorySelector({ current, variant = "menu" }: { current: ScopeInfo; variant?: SelectorVariant }) {
  const { locale, t } = useI18n();
  const switchContext = useContextSwitch();
  const categories = current.jurisdiction.categories;
  return (
    <Selector
      variant={variant}
      label={t.context.category}
      value={current.category.code}
      note={categories.length === 1 ? t.context.moreCategories : undefined}
      choices={categories.map((c) => ({
        value: c.code,
        label: `${c.code} · ${c.name[locale]}`,
        hint: c.status === "planned" ? t.context.preparing : undefined,
      }))}
      onChange={(categoryCode) =>
        switchContext(current.scope, { scope: { jurisdictionId: current.jurisdiction.id, categoryCode } })
      }
      trigger={<>{t.context.categoryName(current.category.code)}</>}
    />
  );
}

export function LanguageSelector({ current, variant = "menu" }: { current: ScopeInfo; variant?: SelectorVariant }) {
  const { locale, t } = useI18n();
  const switchContext = useContextSwitch();
  return (
    <Selector
      variant={variant}
      label={t.context.language}
      value={locale}
      choices={[
        ...LOCALES.map((l) => ({ value: l, label: MESSAGES[l].languageName })),
        ...PLANNED_LOCALES.map((l) => ({ value: l.code, label: l.name, hint: t.common.soon, disabled: true })),
      ]}
      onChange={(value) => switchContext(current.scope, { locale: value as Locale })}
      triggerText={t.languageShort}
      trigger={
        <>
          <Languages size={16} aria-hidden />
          {t.languageShort}
        </>
      }
    />
  );
}
