import { describe, expect, it } from "vitest";

import { CONTEXT_SECTIONS, GLOBAL_SECTIONS } from "@/domain/navigation/sections";
import { uk } from "~/i18n/uk";
import { FEATURES, FEATURE_GROUPS, PRACTICE_MODES, SCENARIO_KINDS } from "~/navigation/features";
import { BOTTOM_ITEMS, MORE_ITEMS, NAV_ITEMS, RAIL_ITEMS, activeNav, bottomSlot, navHref } from "~/navigation/nav";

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

  it("lets a phone reach everything through the bottom bar and More", () => {
    const reachable = new Set<string>([...BOTTOM_ITEMS, ...MORE_ITEMS]);
    for (const item of NAV_ITEMS) expect(reachable.has(item.id)).toBe(true);
    for (const id of RAIL_ITEMS) expect(NAV_ITEMS.some((item) => item.id === id)).toBe(true);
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
    expect(bottomSlot("rules")).toBe("learn");
    expect(bottomSlot("errors")).toBe("practice");
    expect(bottomSlot("signs")).toBe("more");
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
