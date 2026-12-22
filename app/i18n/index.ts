import { type UiLocale, UI_LOCALES } from "@/domain/content/common";
import { ru } from "./ru";
import { type Messages, uk } from "./uk";

export type { Messages };
export type Locale = UiLocale;

export const LOCALES = UI_LOCALES;
/** Ukrainian is the default interface language. */
export const DEFAULT_LOCALE: Locale = "uk";
/** Announced for the future; shown as unavailable in the language selector. */
export const PLANNED_LOCALES = [
  { code: "en", name: "English" },
  { code: "pt", name: "Português" },
] as const;

export const MESSAGES: Record<Locale, Messages> = { uk, ru };

export const isLocale = (value: unknown): value is Locale => (LOCALES as readonly unknown[]).includes(value);

/** "2026-12-22" or an ISO timestamp -> "22.12.2026" (identical at build time and in every browser). */
export function formatDate(iso: string): string {
  const [year, month, day] = iso.slice(0, 10).split("-");
  return `${day}.${month}.${year}`;
}
