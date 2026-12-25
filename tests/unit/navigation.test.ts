import { describe, expect, it } from "vitest";

import { CONTEXT_SECTIONS, GLOBAL_SECTIONS } from "@/domain/navigation/sections";
import { uk } from "~/i18n/uk";
import { FEATURES, FEATURE_GROUPS, PRACTICE_MODES, SCENARIO_KINDS } from "~/navigation/features";
import { BOTTOM_ITEMS, NAV_GROUPS, NAV_ITEMS, activeNav, isFocusPage, navHref } from "~/navigation/nav";

const SCOPE = { jurisdictionId: "ua", categoryCode: "B" };
const REQUIRED = [
  "home",
  "learn",
  "rules",
  "signs",
  "cards",
  "practice",
  "scenarios",
  "exam",
  "errors",
  "progress",
  "favorites",
  "profile",
  "settings",
  "help",
];

describe("navigation", () => {
  it("offers every section required by the design brief", () => {
    const ids = NAV_ITEMS.map((item) => item.id);
    expect(ids).toEqual(expect.arrayContaining(REQUIRED));
    for (const item of NAV_ITEMS) expect(uk.nav[item.id]).toBeTruthy();
  });

  it("points only at pages that exist", () => {
    for (const item of NAV_ITEMS) {
      if (item.global) expect(GLOBAL_SECTIONS).toContain(item.section);
      else expect(CONTEXT_SECTIONS).toContain(item.section);
      expect(navHref(item, "uk", SCOPE)).toMatch(/^\/uk/);
    }
  });

  it("puts every page into a group of the menu and four into the bar", () => {
    for (const item of NAV_ITEMS) expect(NAV_GROUPS).toContain(item.group);
    expect(NAV_ITEMS.filter((item) => item.group === "main").map((item) => item.id)).toEqual(["home", "cards", "training", "exam"]);
    expect(BOTTOM_ITEMS).toEqual(["home", "progress", "settings", "help"]);
  });

  it("leaves only the question on the three pages of questions", () => {
    for (const section of ["learn/cards", "practice/training", "exam"]) expect(isFocusPage(`/uk/ua/b/${section}/`)).toBe(true);
    for (const path of ["/uk", "/uk/ua/b", "/uk/ua/b/learn", "/uk/ua/b/results", "/uk/settings"]) expect(isFocusPage(path)).toBe(false);
  });

  it("marks the section of the current page", () => {
    expect(activeNav("/uk/ua/b")).toBe("home");
    expect(activeNav("/uk/ua/b/learn/topics/pdr-16")).toBe("learn");
    expect(activeNav("/uk/ua/b/learn/signs/warning")).toBe("signs");
    expect(activeNav("/uk/ua/b/practice/topics")).toBe("practice");
    expect(activeNav("/uk/ua/b/results")).toBe("exam");
    expect(activeNav("/uk/sources")).toBe("help");
    expect(activeNav("/uk/profile")).toBe("profile");
    expect(activeNav("/uk")).toBeNull();
    expect(activeNav("/uk/ua/b/learn/cards")).toBe("cards");
    expect(activeNav("/uk/ua/b/practice/training")).toBe("training");
  });
});

describe("feature catalogue", () => {
  it("describes every feature once and links it to a real page", () => {
    const ids = FEATURES.map((feature) => feature.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.sort()).toEqual(Object.keys(uk.features).sort());
    for (const feature of FEATURES) {
      expect(FEATURE_GROUPS).toContain(feature.group);
      if (feature.global) expect(GLOBAL_SECTIONS).toContain(feature.section);
      else expect(CONTEXT_SECTIONS).toContain(feature.section);
    }
  });

  it("has anchors that the target page renders", () => {
    for (const feature of FEATURES) {
      if (!feature.anchor) continue;
      const rendered = feature.section === "practice" ? PRACTICE_MODES : SCENARIO_KINDS;
      expect(rendered as readonly string[]).toContain(feature.anchor);
    }
  });
});
