import { describe, expect, it } from "vitest";

import { baseSection, contextPath, parsePath, switchPath } from "~/navigation/paths";

const UA = { jurisdictionId: "ua", categoryCode: "B" };
const BR = { jurisdictionId: "br", categoryCode: "B" };

describe("parsePath", () => {
  it("recognises every kind of address", () => {
    expect(parsePath("/")).toEqual({ kind: "entry" });
    expect(parsePath("/uk")).toEqual({ kind: "start", locale: "uk" });
    expect(parsePath("/ru/settings")).toEqual({ kind: "global", locale: "ru", section: "settings" });
    expect(parsePath("/uk/ua")).toEqual({ kind: "country", locale: "uk", jurisdictionId: "ua" });
    expect(parsePath("/uk/ua/b/")).toEqual({ kind: "context", locale: "uk", jurisdictionId: "ua", categoryCode: "B", section: "" });
    expect(parsePath("/uk/ua/b/learn/topics/pdr-16")).toMatchObject({ section: "learn/topics/pdr-16" });
    expect(parsePath("/en/ua/b")).toEqual({ kind: "unknown" });
    expect(parsePath("/uk/settings/extra")).toEqual({ kind: "unknown" });
  });
});

describe("contextPath and baseSection", () => {
  it("writes the category in lower case", () => {
    expect(contextPath("uk", UA)).toBe("/uk/ua/b");
    expect(contextPath("ru", UA, "learn/signs")).toBe("/ru/ua/b/learn/signs");
  });

  it("falls back to the closest page without an item id", () => {
    expect(baseSection("learn/topics/pdr-16")).toBe("learn/topics");
    expect(baseSection("learn/signs/warning")).toBe("learn/signs");
    expect(baseSection("learn/directions/speed")).toBe("learn");
    expect(baseSection("nonsense")).toBe("");
  });
});

describe("switchPath", () => {
  it("keeps the exact page when only the language changes", () => {
    expect(switchPath("/uk/ua/b/learn/topics/pdr-16", { locale: "ru" })).toBe("/ru/ua/b/learn/topics/pdr-16");
    expect(switchPath("/uk/help", { locale: "ru" })).toBe("/ru/help");
    expect(switchPath("/uk/ua", { locale: "ru" })).toBe("/ru/ua");
  });

  it("keeps the section but drops the topic in another country", () => {
    expect(switchPath("/uk/ua/b/learn/topics/pdr-16", { scope: BR })).toBe("/uk/br/b/learn/topics");
    expect(switchPath("/uk/ua/b/learn/signs/warning", { scope: BR })).toBe("/uk/br/b/learn/signs");
    expect(switchPath("/uk/br/b/exam", { scope: UA })).toBe("/uk/ua/b/exam");
  });

  it("does not move away from pages that have no country", () => {
    expect(switchPath("/uk/settings", { scope: BR })).toBe("/uk/settings");
    expect(switchPath("/uk", { scope: BR })).toBe("/uk");
  });

  it("keeps the item when the scope stays the same", () => {
    expect(switchPath("/uk/ua/b/learn/topics/pdr-16", { scope: UA })).toBe("/uk/ua/b/learn/topics/pdr-16");
  });
});
