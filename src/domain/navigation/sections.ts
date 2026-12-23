/**
 * The address space of the app, shared by the router, the navigation and the
 * pre-renderer. Addresses are /:locale/:jurisdiction/:category/<section>.
 */

import { type Scope, scopeKey } from "../jurisdiction/schema.ts";

/** Pages that do not depend on the study country. */
export const GLOBAL_SECTIONS = ["profile", "settings", "help", "about", "sources", "privacy", "terms"] as const;
export type GlobalSection = (typeof GLOBAL_SECTIONS)[number];

/** Component library for developers; never part of a production build. */
export const DEV_SECTION = "ui-kit";

/** Pages of one jurisdiction and category that have no further parameters. */
export const CONTEXT_SECTIONS = [
  "",
  "tools",
  "learn",
  "learn/rules",
  "learn/topics",
  "learn/signs",
  "learn/markings",
  "learn/cards",
  "scenarios",
  "practice",
  "practice/topics",
  "practice/training",
  "exam",
  "results",
  "errors",
  "progress",
  "favorites",
] as const;
/** Static file with every question of one country and category: "ua-b.json". */
export const bankFile = (scope: Scope): string => `${scopeKey(scope).toLowerCase()}.json`;

export type ContextSection = (typeof CONTEXT_SECTIONS)[number];
