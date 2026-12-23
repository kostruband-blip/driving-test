import type { Scope } from "@/domain/jurisdiction/schema";
import { CONTEXT_SECTIONS, type ContextSection, DEV_SECTION, GLOBAL_SECTIONS, type GlobalSection } from "@/domain/navigation/sections";
import { DEFAULT_LOCALE, type Locale, isLocale } from "~/i18n/index";

export type { ContextSection, GlobalSection };

export type ParsedPath =
  | { kind: "entry" }
  | { kind: "start"; locale: Locale }
  | { kind: "global"; locale: Locale; section: GlobalSection | typeof DEV_SECTION }
  | { kind: "country"; locale: Locale; jurisdictionId: string }
  | { kind: "context"; locale: Locale; jurisdictionId: string; categoryCode: string; section: string }
  | { kind: "unknown" };

export function parsePath(pathname: string): ParsedPath {
  const [locale, second, third, ...rest] = pathname.split("/").filter(Boolean);
  if (locale === undefined) return { kind: "entry" };
  if (!isLocale(locale)) return { kind: "unknown" };
  if (second === undefined) return { kind: "start", locale };
  if ((GLOBAL_SECTIONS as readonly string[]).includes(second) || second === DEV_SECTION) {
    return third === undefined ? { kind: "global", locale, section: second as GlobalSection } : { kind: "unknown" };
  }
  if (third === undefined) return { kind: "country", locale, jurisdictionId: second };
  return { kind: "context", locale, jurisdictionId: second, categoryCode: third.toUpperCase(), section: rest.join("/") };
}

const join = (...parts: string[]) => `/${parts.filter(Boolean).join("/")}`;

export const startPath = (locale: Locale) => join(locale);
export const globalPath = (locale: Locale, section: GlobalSection | typeof DEV_SECTION) => join(locale, section);
export const countryPath = (locale: Locale, jurisdictionId: string) => join(locale, jurisdictionId);
export const contextPath = (locale: Locale, scope: Scope, section = "") =>
  join(locale, scope.jurisdictionId, scope.categoryCode.toLowerCase(), section);

/** The longest parameter-free section a path belongs to ("learn/signs/warning" -> "learn/signs"). */
export function baseSection(section: string): ContextSection {
  const parts = section.split("/").filter(Boolean);
  while (parts.length > 0) {
    const candidate = parts.join("/");
    if ((CONTEXT_SECTIONS as readonly string[]).includes(candidate)) return candidate as ContextSection;
    parts.pop();
  }
  return "";
}

/**
 * Where to go when the interface language or the study context changes.
 * Language keeps the exact page; a new country or category keeps the section and
 * drops item ids, because a topic or sign group does not exist elsewhere.
 */
export function switchPath(pathname: string, change: { locale?: Locale; scope?: Scope }): string {
  const current = parsePath(pathname);
  const locale = change.locale ?? (current.kind === "entry" || current.kind === "unknown" ? DEFAULT_LOCALE : current.locale);
  const scope = change.scope;

  switch (current.kind) {
    case "entry":
    case "unknown":
    case "start":
      return startPath(locale);
    case "global":
      return globalPath(locale, current.section);
    case "country":
      return countryPath(locale, scope?.jurisdictionId ?? current.jurisdictionId);
    case "context": {
      const before = { jurisdictionId: current.jurisdictionId, categoryCode: current.categoryCode };
      const changedContext =
        scope !== undefined && (scope.jurisdictionId !== before.jurisdictionId || scope.categoryCode !== before.categoryCode);
      return changedContext
        ? contextPath(locale, scope, baseSection(current.section))
        : contextPath(locale, before, current.section);
    }
  }
}
