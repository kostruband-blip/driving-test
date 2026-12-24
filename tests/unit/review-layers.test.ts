import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  automatedReviewTransition,
  languageLayerSchema,
  reviewLayerSchema,
} from "../../src/domain/content/review-layers.ts";
import { validateReviewLayers } from "../../src/domain/content/validate-review-layers.ts";

const root = join(import.meta.dirname, "../..");
const load = (path: string) => JSON.parse(readFileSync(join(root, path), "utf8")) as unknown;

describe("separate question review layers", () => {
  it("leave original question JSON untouched and begin with no asserted reviews", () => {
    const layer = reviewLayerSchema.parse(load("content/ua/review-status.json"));
    expect(layer.records).toEqual([]);
  });

  it("rejects verified_current, including legacy spellings", () => {
    const data = { schemaVersion: 1, jurisdictionId: "ua", records: [{ questionId: "ua:q:1-1", state: "verified_current" }] };
    expect(reviewLayerSchema.safeParse(data).success).toBe(false);
    expect(() => automatedReviewTransition("reviewed_current")).toThrow(/cannot assign/);
  });

  it("only records reviewed_current when a human, review date and PDR edition are present", () => {
    const incomplete = { questionId: "ua:q:1-1", state: "reviewed_current" };
    expect(reviewLayerSchema.safeParse({ schemaVersion: 1, jurisdictionId: "ua", records: [incomplete] }).success).toBe(false);
    const complete = { ...incomplete, reviewedAt: "2026-12-22", reviewer: "Named reviewer", pdrEdition: "2026-11-19" };
    expect(reviewLayerSchema.safeParse({ schemaVersion: 1, jurisdictionId: "ua", records: [complete] }).success).toBe(true);
  });

  it("validates all layers together against immutable source question IDs", () => {
    const questionIds = new Set(["ua:q:1-1"]);
    const sourceIds = new Set(["ua:src:pdr-1306"]);
    const clean = validateReviewLayers({
      reviewStatus: load("content/ua/review-status.json"),
      corrections: load("content/ua/question-corrections.json"),
      languages: { schemaVersion: 1, jurisdictionId: "ua", records: [] },
      questionIds,
      sourceIds,
    });
    expect(clean).toEqual([]);

    const unknownTranslation = languageLayerSchema.parse({ schemaVersion: 1, jurisdictionId: "ua", records: [{
      questionId: "ua:q:999-1", language: "ru", version: 1, translatedAt: "2026-12-22", translator: "Reviewer",
      reviewState: "draft", translatedText: "текст", translatedOptions: ["да", "нет"], sourceIds: ["ua:src:pdr-1306"],
    }] });
    expect(validateReviewLayers({
      reviewStatus: load("content/ua/review-status.json"), corrections: load("content/ua/question-corrections.json"),
      languages: unknownTranslation, questionIds, sourceIds,
    })).toContain("language versions: unknown question ua:q:999-1");
  });

  it("requires language versions to preserve source option cardinality", () => {
    const languages = { schemaVersion: 1, jurisdictionId: "ua", records: [{
      questionId: "ua:q:1-1", language: "ru", version: 1, translatedAt: "2026-12-22", translator: "Reviewer",
      reviewState: "draft", translatedText: "текст", translatedOptions: ["один", "два"], sourceIds: ["ua:src:pdr-1306"],
    }] };
    expect(validateReviewLayers({
      reviewStatus: load("content/ua/review-status.json"), corrections: load("content/ua/question-corrections.json"),
      languages, questionIds: new Set(["ua:q:1-1"]), optionCounts: new Map([["ua:q:1-1", 3]]),
      sourceIds: new Set(["ua:src:pdr-1306"]),
    })).toContain("ua:q:1-1: translation has 2 options, original has 3");
  });
});
