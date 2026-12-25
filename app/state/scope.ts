import { findJurisdiction } from "@/data/public-registry";
import { PUBLIC_SCOPE, type Category, type Jurisdiction, type Scope } from "@/domain/jurisdiction/schema";
import type { Preferences } from "@/domain/user/preferences";

const firstActive = <T extends { status: "active" | "planned" }>(items: readonly T[]): T => {
  const item = items.find((i) => i.status === "active") ?? items[0];
  if (!item) throw new Error("content/ must define at least one jurisdiction with a category");
  return item;
};

/** The only learning context offered by the current Ukraine-only interface. */
export const DEFAULT_SCOPE: Scope = PUBLIC_SCOPE;

export interface ScopeInfo {
  scope: Scope;
  jurisdiction: Jurisdiction;
  category: Category;
}

/** The scope with its data, or null when the public pair does not exist. */
export function findScope(jurisdictionId: string | undefined, categoryCode: string | undefined): ScopeInfo | null {
  const jurisdiction = findJurisdiction(jurisdictionId);
  const category = jurisdiction?.categories.find((c) => c.code === categoryCode?.toUpperCase());
  return jurisdiction && category
    ? { scope: { jurisdictionId: jurisdiction.id, categoryCode: category.code }, jurisdiction, category }
    : null;
}

/** Only the Ukraine/B context is public; other scopes are not part of this app. */
export function findPublicScope(jurisdictionId: string | undefined, categoryCode: string | undefined): ScopeInfo | null {
  const found = findScope(jurisdictionId, categoryCode);
  return found && found.scope.jurisdictionId === PUBLIC_SCOPE.jurisdictionId && found.scope.categoryCode === PUBLIC_SCOPE.categoryCode
    ? found
    : null;
}

export const preferredScope = (preferences: Preferences | null): Scope | null =>
  findPublicScope(preferences?.jurisdictionId, preferences?.categoryCode)?.scope ?? null;

/** Keeps the same category in another jurisdiction when it exists there. Used by internal tools. */
export function scopeInJurisdiction(jurisdiction: Jurisdiction, categoryCode: string): Scope {
  const category = jurisdiction.categories.find((c) => c.code === categoryCode) ?? firstActive(jurisdiction.categories);
  return { jurisdictionId: jurisdiction.id, categoryCode: category.code };
}

export const sameScope = (a: Scope, b: Scope): boolean =>
  a.jurisdictionId === b.jurisdictionId && a.categoryCode === b.categoryCode;
