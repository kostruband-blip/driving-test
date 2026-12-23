import { describe, expect, it } from "vitest";

import { questionExplanationSetSchema } from "../../src/domain/content/explanation.ts";
import { validateQuestionExplanations } from "../../src/domain/content/validate-explanations.ts";
import type { Question } from "../../src/domain/content/schema.ts";

const question: Question = {
  id: "ua:q:16.1-1", section: "16", number: 1, text: "Question", images: [],
  options: ["one", "two", "three"], answer: 2,
};
const sources = new Map<string, { type: "law" | "official_body"; reliability: "verified" | "unverified"; edition?: string }>([
  ["ua:src:pdr-1306", { type: "law", reliability: "verified", edition: "2026-11-19" }],
  ["ua:src:hsc-order-225", { type: "official_body", reliability: "unverified" }],
]);
const explanation = {
  questionId: question.id,
  state: "approved",
  version: 1,
  draftedAt: "2026-12-22",
  sourceEdition: "2026-11-19",
  shortConclusion: { uk: "Short action", ru: "Короткое действие" },
  explanation: { uk: "Reasoned explanation", ru: "Проверенное объяснение" },
  visualAnalysis: { uk: "The bus has the children sign and warning lights.", ru: "У автобуса знак «Дети» и сигнальные огни." },
  practicalExample: { uk: "Slow and stop if needed.", ru: "Снизить скорость и остановиться при необходимости." },
  commonMistake: { uk: "Treating slowing as sufficient in every case.", ru: "Считать снижение скорости достаточным во всех случаях." },
  visualEvidence: { sourceId: "ua:src:hsc-order-225", sourcePage: 223, comparison: "matched", rightsStatus: "cleared" },
  optionReasons: [1, 2, 3].map((option) => ({ option, reason: { uk: `Why ${option}`, ru: `Почему ${option}` } })),
  references: [{ sourceId: "ua:src:pdr-1306", point: "16.1", url: "https://zakon.rada.gov.ua/laws/show/1306-2001-%D0%BF" }],
  claimReferences: ["shortConclusion", "explanation", "visualAnalysis", "practicalExample", "commonMistake", "option-1", "option-2", "option-3"].map((claimId) => ({ claimId, references: [{ sourceId: "ua:src:pdr-1306", point: "16.1", url: "https://zakon.rada.gov.ua/laws/show/1306-2001-%D0%BF" }] })),
  reviewedBy: "Named reviewer",
  reviewedAt: "2026-12-22",
};

describe("sourced answer explanations", () => {
  it("requires a reason for every option and a resolvable official reference", () => {
    const base = questionExplanationSetSchema.parse({ schemaVersion: 1, jurisdictionId: "ua", explanations: [explanation] });
    expect(validateQuestionExplanations(base, new Map([[question.id, question]]), sources)).toEqual([]);
    expect(validateQuestionExplanations(base, new Map([[question.id, question]]), new Map())).toContain(
      "ua:q:16.1-1: unknown explanation source ua:src:pdr-1306",
    );
  });

  it("rejects incomplete and unreviewed publication material", () => {
    expect(questionExplanationSetSchema.safeParse({ schemaVersion: 1, jurisdictionId: "ua", explanations: [{
      ...explanation,
      state: "draft",
      reviewedBy: undefined,
      reviewedAt: undefined,
      optionReasons: explanation.optionReasons.slice(0, 2),
    }] }).success).toBe(true);
    expect(validateQuestionExplanations(
      { schemaVersion: 1, jurisdictionId: "ua", explanations: [{ ...explanation, optionReasons: explanation.optionReasons.slice(0, 2) }] },
      new Map([[question.id, question]]), sources,
    )).toContain("ua:q:16.1-1: explanation must cover every option 1-3 exactly once");
  });
});
