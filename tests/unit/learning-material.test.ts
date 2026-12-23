import { describe, expect, it } from "vitest";

import { learningMaterialSchema, learningMaterialSetSchema } from "../../src/domain/content/learning-material.ts";

const minimal = {
  id: "ua:lesson:crossroads-priority",
  jurisdictionId: "ua",
  topicId: "ua:t:pdr-16",
  version: 1,
  state: "draft",
  validFrom: "2026-12-22",
  sourceSnapshot: "ПДР, редакція 2026-11-19",
  rightsReview: { state: "unresolved" },
  learningObjectives: [{ uk: "Визначити черговість руху.", ru: "Определить очередность движения." }],
  claims: [{ id: "claim-1", text: { uk: "Твердження для чернетки", ru: "Утверждение для черновика" }, refs: [{
    sourceId: "ua:src:pdr-1306", point: "16", url: "https://zakon.rada.gov.ua/laws/show/1306-2001-%D0%BF",
  }] }],
  explanation: { uk: "Чернетка пояснення.", ru: "Черновик объяснения." },
  visuals: [], scenarios: [], commonMistakes: [], selfChecks: [],
} as const;

describe("review-gated learning content", () => {
  it("accepts a clearly marked draft with traceable claims", () => {
    expect(learningMaterialSchema.safeParse(minimal).success).toBe(true);
    expect(learningMaterialSetSchema.safeParse({ schemaVersion: 1, jurisdictionId: "ua", lessons: [] }).success).toBe(true);
  });

  it("does not allow publication without a named reviewer, date and rights basis", () => {
    expect(learningMaterialSchema.safeParse({ ...minimal, state: "published" }).success).toBe(false);
    const reviewed = {
      ...minimal,
      state: "published",
      reviewer: "Named human expert",
      reviewedAt: "2026-12-22",
      rightsReview: { state: "approved", basis: "documented licence", reviewer: "Rights reviewer", reviewedAt: "2026-12-22" },
    };
    expect(learningMaterialSchema.safeParse(reviewed).success).toBe(true);
  });

  it("requires an independent approval status for visuals in published lessons", () => {
    const image = { id: "image-1", kind: "diagram", src: "media/ua/learning/intersection.svg", alt: { uk: "Схема", ru: "Схема" }, reviewState: "unreviewed" };
    const published = {
      ...minimal, state: "published", reviewer: "Expert", reviewedAt: "2026-12-22",
      rightsReview: { state: "approved", basis: "original diagram", reviewer: "Rights reviewer", reviewedAt: "2026-12-22" },
      visuals: [image],
    };
    expect(learningMaterialSchema.safeParse(published).success).toBe(false);
    expect(learningMaterialSchema.safeParse({ ...published, visuals: [{ ...image, reviewState: "expert_approved", reviewedBy: "Expert", reviewedAt: "2026-12-22" }] }).success).toBe(true);
  });
});
