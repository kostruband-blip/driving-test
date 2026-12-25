import { describe, expect, it } from "vitest";

import { LOCALES, PLANNED_LOCALES, formatDate } from "~/i18n/index";
import { pluralForm } from "~/i18n/plural";
import { ru } from "~/i18n/ru";
import { uk } from "~/i18n/uk";

/** Every key path with the kind of its value ("string", "function", "array(3)"). */
function shape(value: unknown, path = ""): string[] {
  if (typeof value === "function") return [`${path}: function`];
  if (typeof value === "string") {
    expect(value.trim(), path).not.toBe("");
    return [`${path}: string`];
  }
  if (Array.isArray(value)) return [`${path}: array(${value.length})`, ...value.flatMap((v, i) => shape(v, `${path}[${i}]`))];
  return Object.entries(value as object).flatMap(([key, v]) => shape(v, path ? `${path}.${key}` : key));
}

describe("dictionaries", () => {
  it("offer Ukrainian and Russian, without Portuguese", () => {
    expect(LOCALES).toEqual(["uk", "ru"]);
    expect(PLANNED_LOCALES.map(({ code }) => code)).not.toContain("pt");
  });

  it("have the same structure and no empty strings", () => {
    expect(shape(ru).sort()).toEqual(shape(uk).sort());
  });

  it("use the Slavic plural forms", () => {
    const form = (n: number) => pluralForm("uk", n, "тема", "теми", "тем");
    expect([1, 2, 5, 11, 21, 24, 34].map(form)).toEqual(["тема", "теми", "тем", "тем", "тема", "теми", "теми"]);
  });

  it("formats ISO dates the same way everywhere", () => {
    expect(formatDate("2026-11-19")).toBe("19.11.2026");
    expect(formatDate("2026-12-22T10:00:00.000Z")).toBe("22.12.2026");
  });
});
