import { createContext, useContext } from "react";

import type { ScopeContent } from "@/data/content-repository";
import { useI18n } from "~/i18n/context";
import { contextPath } from "~/navigation/paths";
import type { ContextSection } from "@/domain/navigation/sections";
import type { ScopeInfo } from "./scope";

export interface ScopeValue extends ScopeInfo {
  content: ScopeContent;
}

export const ScopeContext = createContext<ScopeValue | null>(null);

/** The country, category and content of the current page. */
export function useScope(): ScopeValue {
  const value = useContext(ScopeContext);
  if (!value) throw new Error("useScope must be used inside a jurisdiction and category page");
  return value;
}

/** Links that stay inside the current study context. */
export function useScopeLinks() {
  const { locale, t } = useI18n();
  const { scope } = useScope();
  const to = (section: ContextSection | `learn/${string}` | `practice/topics/${string}` | `practice/training?${string}` | `learn/cards?${string}` | `search?${string}` | `results?${string}` | `practice#${string}` | `scenarios#${string}` = "") =>
    contextPath(locale, scope, section);
  return { to, home: { label: t.nav.home, to: to() } };
}
