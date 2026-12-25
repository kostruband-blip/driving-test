import { Languages } from "lucide-react";
import { type ReactNode, useId } from "react";

import { Dropdown, OptionList } from "~/components/ui/Dropdown";
import { useI18n } from "~/i18n/context";
import { LOCALES, type Locale, MESSAGES, PLANNED_LOCALES } from "~/i18n/index";
import { useContextSwitch } from "~/state/context-switch";
import type { ScopeInfo } from "~/state/scope";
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
  label,
  value,
  choices,
  onChange,
  trigger,
  triggerText,
  note,
}: {
  label: string;
  value: string;
  choices: Choice[];
  onChange: (value: string) => void;
  /** What the compact form shows; without it the control is a full-width form field. */
  trigger?: ReactNode;
  /** Short visible text of the trigger when the accessible name would not contain it (WCAG 2.5.3). */
  triggerText?: string;
  note?: string;
}) {
  const id = useId();
  const current = choices.find((c) => c.value === value);

  if (!trigger) {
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

/** The interface language is independent of the fixed Ukrainian learning context. */
export function LanguageSelector({ current, variant = "menu" }: { current: ScopeInfo; variant?: SelectorVariant }) {
  const { locale, t } = useI18n();
  const switchContext = useContextSwitch();
  return (
    <Selector
      label={t.context.language}
      value={locale}
      choices={[
        ...LOCALES.map((l) => ({ value: l, label: MESSAGES[l].languageName })),
        ...PLANNED_LOCALES.map((l) => ({ value: l.code, label: l.name, hint: t.common.soon, disabled: true })),
      ]}
      onChange={(value) => switchContext(current.scope, { locale: value as Locale })}
      triggerText={t.languageShort}
      trigger={variant === "menu" ? (
        <>
          <Languages size={16} aria-hidden />
          {t.languageShort}
        </>
      ) : undefined}
    />
  );
}
