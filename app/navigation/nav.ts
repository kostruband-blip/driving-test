import {
  BookOpen,
  ChartColumn,
  CircleQuestionMark,
  CircleUser,
  ClipboardCheck,
  GraduationCap,
  House,
  Layers,
  LayoutGrid,
  type LucideIcon,
  RotateCcw,
  Route,
  Scale,
  Settings,
  Signpost,
  Star,
  Target,
} from "lucide-react";

import type { Scope } from "@/domain/jurisdiction/schema";
import type { Locale, Messages } from "~/i18n/index";
import { type ContextSection, type GlobalSection, contextPath, globalPath, parsePath } from "./paths";

export type NavId = Exclude<keyof Messages["nav"], "search" | "more" | "main" | "bottom" | "moreTitle" | "groups">;
export type NavGroup = keyof Messages["nav"]["groups"];

export type NavItem = { id: NavId; icon: LucideIcon; group: NavGroup } & (
  | { global: false; section: ContextSection }
  | { global: true; section: GlobalSection }
);

const local = (id: NavId, icon: LucideIcon, group: NavGroup, section: ContextSection): NavItem => ({ id, icon, group, global: false, section });
const global = (id: NavId, icon: LucideIcon, group: NavGroup, section: GlobalSection): NavItem => ({ id, icon, group, global: true, section });

/** The single source for every navigation menu of the app. */
export const NAV_ITEMS: readonly NavItem[] = [
  local("home", House, "main", ""),
  local("study", GraduationCap, "main", "study"),
  local("tools", LayoutGrid, "main", "tools"),
  local("learn", BookOpen, "learning", "learn"),
  local("rules", Scale, "learning", "learn/rules"),
  local("signs", Signpost, "learning", "learn/signs"),
  local("cards", Layers, "learning", "learn/cards"),
  local("scenarios", Route, "learning", "scenarios"),
  local("practice", Target, "training", "practice"),
  local("exam", ClipboardCheck, "training", "exam"),
  local("errors", RotateCcw, "training", "errors"),
  local("progress", ChartColumn, "mine", "progress"),
  local("favorites", Star, "mine", "favorites"),
  global("profile", CircleUser, "mine", "profile"),
  global("settings", Settings, "system", "settings"),
  global("help", CircleQuestionMark, "system", "help"),
];

export const navItem = (id: NavId): NavItem => {
  const item = NAV_ITEMS.find((i) => i.id === id);
  if (!item) throw new Error(`Unknown navigation item: ${id}`);
  return item;
};

export const navHref = (item: NavItem, locale: Locale, scope: Scope): string =>
  item.global ? globalPath(locale, item.section) : contextPath(locale, scope, item.section);

/** The item that represents the current page, or null (start and country pages). */
export function activeNav(pathname: string): NavId | null {
  const path = parsePath(pathname);
  if (path.kind === "global") {
    if (path.section === "profile" || path.section === "settings") return path.section;
    return path.section === "ui-kit" ? null : "help";
  }
  if (path.kind !== "context") return null;
  const [first = "", second = ""] = path.section.split("/");
  if (first === "") return "home";
  if (first === "learn") return second === "rules" || second === "signs" || second === "cards" ? second : "learn";
  if (first === "results") return "exam";
  return NAV_ITEMS.some((item) => item.id === first) ? (first as NavId) : null;
}

/** Phones: four destinations plus "More". */
export const BOTTOM_ITEMS = ["home", "learn", "practice", "exam"] as const satisfies readonly NavId[];
export type BottomSlot = (typeof BOTTOM_ITEMS)[number] | "more";

export function bottomSlot(active: NavId | null): BottomSlot | null {
  if (active === null) return null;
  if (active === "home" || active === "study") return "home";
  if (active === "learn" || active === "rules" || active === "cards") return "learn";
  if (active === "practice" || active === "errors") return "practice";
  if (active === "exam") return "exam";
  return "more";
}

/** Tablets: a narrow rail with the most used destinations plus "More". */
export const RAIL_ITEMS = ["home", "learn", "signs", "practice", "exam", "progress"] as const satisfies readonly NavId[];

/** Everything the phone's "More" panel offers beyond the bottom bar. */
export const MORE_ITEMS = [
  "study",
  "tools",
  "signs",
  "scenarios",
  "rules",
  "cards",
  "errors",
  "progress",
  "favorites",
  "profile",
  "settings",
  "help",
] as const satisfies readonly NavId[];
