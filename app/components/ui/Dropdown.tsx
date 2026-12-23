import { Check, ChevronDown } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";

import styles from "./Dropdown.module.css";

/** Disclosure menu: a button that opens a panel; Escape or an outside click closes it. */
export function Dropdown({
  label,
  trigger,
  children,
  chevron = true,
}: {
  label: string;
  trigger: ReactNode;
  children: (close: () => void) => ReactNode;
  chevron?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div
      ref={rootRef}
      className={styles.root}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        className={styles.trigger}
        aria-label={label}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        {trigger}
        {chevron ? <ChevronDown size={14} aria-hidden /> : null}
      </button>
      <div id={panelId} className={styles.panel} hidden={!open}>
        {open ? children(() => setOpen(false)) : null}
      </div>
    </div>
  );
}

export interface Option {
  key: string;
  label: string;
  hint?: string;
  selected?: boolean;
  disabled?: boolean;
}

export function OptionList({ title, options, onSelect }: { title: string; options: Option[]; onSelect: (key: string) => void }) {
  return (
    <>
      <p className={styles.heading}>{title}</p>
      <ul className={styles.list}>
        {options.map((option) => (
          <li key={option.key}>
            <button
              type="button"
              className={styles.item}
              aria-current={option.selected ? "true" : undefined}
              disabled={option.disabled}
              onClick={() => onSelect(option.key)}
            >
              <span>{option.label}</span>
              {option.hint ? <span className={styles.hint}>{option.hint}</span> : null}
              {option.selected ? <Check className={styles.check} size={16} aria-hidden /> : null}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
