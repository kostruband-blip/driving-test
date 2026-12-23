import { JURISDICTIONS, findJurisdiction } from "@/data/registry";
import type { Category, Jurisdiction, Scope } from "@/domain/jurisdiction/schema";
import type { Preferences } from "@/domain/user/preferences";

const firstActive = <T extends { status: "active" | "planned" }>(items: readonly T[]): T => {
  const item = items.find((i) => i.status === "active") ?? items[0];
  if (!item) throw new Error("content/ must define at least one jurisdiction with a category");
  return item;
};

const defaultJurisdiction = firstActive(JURISDICTIONS);

/** Used before the learner has chosen anything (and on pages without a country). */
export const DEFAULT_SCOPE: Scope = {
  jurisdictionId: defaultJurisdiction.id,
  categoryCode: firstActive(defaultJurisdiction.categories).code,
};

export interface ScopeInfo {
  scope: Scope;
  jurisdiction: Jurisdiction;
  category: Category;
}

/** The scope with its data, or null when the pair does not exist. */
export function findScope(jurisdictionId: string | undefined, categoryCode: string | undefined): ScopeInfo | null {
  const jurisdiction = findJurisdiction(jurisdictionId);
  const category = jurisdiction?.categories.find((c) => c.code === categoryCode?.toUpperCase());
  return jurisdiction && category
    ? { scope: { jurisdictionId: jurisdiction.id, categoryCode: category.code }, jurisdiction, category }
    : null;
}

export const preferredScope = (preferences: Preferences | null): Scope | null =>
  findScope(preferences?.jurisdictionId, preferences?.categoryCode)?.scope ?? null;

/** Keeps the same category in another jurisdiction when it exists there. */
export function scopeInJurisdiction(jurisdiction: Jurisdiction, categoryCode: string): Scope {
  const category = jurisdiction.categories.find((c) => c.code === categoryCode) ?? firstActive(jurisdiction.categories);
  return { jurisdictionId: jurisdiction.id, categoryCode: category.code };
}

export const sameScope = (a: Scope, b: Scope): boolean =>
  a.jurisdictionId === b.jurisdictionId && a.categoryCode === b.categoryCode;
