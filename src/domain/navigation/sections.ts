/**
 * The address space of the app, shared by the router, the navigation and the
 * pre-renderer. Addresses are /:locale/:jurisdiction/:category/<section>.
 */

import { slugOf } from "../content/common.ts";
import { type Scope, scopeKey } from "../jurisdiction/schema.ts";

/** Pages that do not depend on the study country. */
export const GLOBAL_SECTIONS = ["profile", "settings", "help", "about", "sources", "privacy", "terms"] as const;
export type GlobalSection = (typeof GLOBAL_SECTIONS)[number];

/** Component library for developers; never part of a production build. */
export const DEV_SECTION = "ui-kit";

/** Pages of one jurisdiction and category that have no further parameters. */
export const CONTEXT_SECTIONS = [
  "",
  "study",
  "search",
  "tools",
  "learn",
  "learn/rules",
  "learn/topics",
  "learn/signs",
  "learn/signs/trainer",
  "learn/markings",
  "learn/cards",
  "scenarios",
  "scenarios/junctions",
  "practice",
  "practice/topics",
  "practice/training",
  "exam",
  "results",
  "errors",
  "progress",
  "favorites",
] as const;
const bankName = (scope: Scope) => scopeKey(scope).toLowerCase();
/** Static file with every question of one country and category, without the texts about them: "ua-b.json". */
export const bankFile = (scope: Scope): string => `${bankName(scope)}.json`;
/** Explanations and notes of one topic: "ua-b.pdr-16.json". */
export const textsFile = (scope: Scope, topicId: string): string => `${bankName(scope)}.${slugOf(topicId)}.json`;
/** Translation of the questions of one topic: "ua-b.pdr-16.ru.json". */
export const translationFile = (scope: Scope, topicId: string, language: string): string => `${bankName(scope)}.${slugOf(topicId)}.${language}.json`;

export type ContextSection = (typeof CONTEXT_SECTIONS)[number];
