import {
  BookOpen,
  CalendarCheck,
  ChartColumn,
  CircleQuestionMark,
  CircleUser,
  GraduationCap,
  House,
  Layers,
  LayoutGrid,
  ListChecks,
  type LucideIcon,
  RotateCcw,
  Route,
  Scale,
  Search,
  Settings,
  Signpost,
  Star,
  Target,
} from "lucide-react";

import type { Scope } from "@/domain/jurisdiction/schema";
import type { Locale, Messages } from "~/i18n/index";
import { type ContextSection, type GlobalSection, contextPath, globalPath, parsePath } from "./paths";

export type NavId = Exclude<keyof Messages["nav"], "menu" | "main" | "bottom" | "groups" | "short">;
export type NavGroup = keyof Messages["nav"]["groups"];

export type NavItem = { id: NavId; icon: LucideIcon; group: NavGroup } & (
  | { global: false; section: ContextSection }
  | { global: true; section: GlobalSection }
);

const local = (id: NavId, icon: LucideIcon, group: NavGroup, section: ContextSection): NavItem => ({ id, icon, group, global: false, section });
const global = (id: NavId, icon: LucideIcon, group: NavGroup, section: GlobalSection): NavItem => ({ id, icon, group, global: true, section });

/** The single source for every navigation menu of the app, in the order of the menu. */
export const NAV_ITEMS: readonly NavItem[] = [
  local("home", House, "main", ""),
  local("cards", Layers, "main", "learn/cards"),
  local("training", ListChecks, "main", "practice/training"),
  local("exam", GraduationCap, "main", "exam"),
  local("learn", BookOpen, "learning", "learn"),
  local("rules", Scale, "learning", "learn/rules"),
  local("signs", Signpost, "learning", "learn/signs"),
  local("scenarios", Route, "learning", "scenarios"),
  local("practice", Target, "learning", "practice"),
  local("study", CalendarCheck, "learning", "study"),
  local("errors", RotateCcw, "mine", "errors"),
  local("favorites", Star, "mine", "favorites"),
  local("progress", ChartColumn, "mine", "progress"),
  global("profile", CircleUser, "mine", "profile"),
  local("search", Search, "system", "search"),
  local("tools", LayoutGrid, "system", "tools"),
  global("settings", Settings, "system", "settings"),
  global("help", CircleQuestionMark, "system", "help"),
];
export const NAV_GROUPS: readonly NavGroup[] = ["main", "learning", "mine", "system"];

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
  if (first === "practice" && second === "training") return "training";
  if (first === "results") return "exam";
  return NAV_ITEMS.some((item) => item.id === first) ? (first as NavId) : null;
}

/** Always in sight: at the bottom of a phone, in the header of a wider screen. Everything else is in the menu. */
export const BOTTOM_ITEMS = ["home", "progress", "settings", "help"] as const satisfies readonly NavId[];

const FOCUS_SECTIONS = ["learn/cards", "practice/training", "exam"];

/** Pages where the learner answers questions: nothing but the question and its buttons. */
export function isFocusPage(pathname: string): boolean {
  const path = parsePath(pathname);
  return path.kind === "context" && FOCUS_SECTIONS.includes(path.section);
}
