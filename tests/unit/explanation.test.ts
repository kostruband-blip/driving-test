import { describe, expect, it } from "vitest";

import { createContentRepository } from "../../src/data/content-repository.ts";
import { questionExplanationSetSchema } from "../../src/domain/content/explanation.ts";
import { validateQuestionExplanations } from "../../src/domain/content/validate-explanations.ts";
import type { Question } from "../../src/domain/content/schema.ts";

const question: Question = {
  id: "ua:q:16.1-1", section: "16.1", number: 1, text: "Question",
  images: [{ src: "media/ua/q/0123456789abcdef.webp", width: 100, height: 100 }],
  options: ["one", "two", "three"], answer: 2,
};
const sourceUrl = "https://zakon.rada.gov.ua/laws/show/1306-2001-%D0%BF/conv#n1208";
const sources = new Map<string, { type: "law" | "official_body"; reliability: "verified" | "unverified"; edition?: string; url: string }>([
  ["ua:src:pdr-1306", { type: "law", reliability: "verified", edition: "2026-11-19", url: "https://zakon.rada.gov.ua/laws/show/1306-2001-%D0%BF" }],
  ["ua:src:hsc-order-225", { type: "official_body", reliability: "unverified", url: "https://hsc.gov.ua/index/poslugi/vidacha-posvidchennya-vodiya/pitannya-ta-ispit-z-pdr/" }],
]);
const sourcePdfHash = "a".repeat(64);
const assetHash = "0123456789abcdef" + "b".repeat(48);
const sourcePdfFiles = new Map([[sourcePdfHash, { pageCount: 10, firstGlobalPage: 223 }]]);
const mediaHashes = new Map([["0123456789abcdef.webp", assetHash]]);
const verifiedNorms = new Map([["ua:src:pdr-1306:16.1:2026-11-19", { url: sourceUrl, checkedExcerpt: "verified PDR text", checkedBy: "human" as const, humanReviewer: "Named reviewer" }]]);
const questionReasons = [1, 2, 3].map((option) => ({
  option,
  assessment: option === question.answer ? "correct" : "incorrect",
  reason: { uk: `Why ${option}`, ru: `Почему ${option}` },
}));
const claimIds = ["shortConclusion", "explanation", "visualAnalysis", "practicalExample", "commonMistake", "option-1", "option-2", "option-3"];
const explanation = {
  questionId: question.id,
  state: "approved",
  version: 1,
  draftedAt: "2026-12-22",
  sourceEdition: "2026-11-19",
  shortConclusion: { uk: "Short action", ru: "Короткое действие" },
  explanation: { uk: "Reasoned explanation", ru: "Проверенное объяснение" },
  visualAnalysis: { uk: "The image matches the source crop.", ru: "Изображение совпадает с исходным фрагментом." },
  practicalExample: { uk: "Practical example", ru: "Практический пример" },
  commonMistake: { uk: "Common mistake", ru: "Типичная ошибка" },
  visualEvidence: {
    sourceId: "ua:src:hsc-order-225", sourcePage: 223, pageWithinPdf: 1,
    sourcePdfSha256: sourcePdfHash, imageAssetSha256: [assetHash], comparison: "human_matched",
    checker: "human", checkedAt: "2026-12-22", rightsStatus: "cleared",
  },
  answerSnapshot: { option: 2, text: "two" },
  optionReasons: questionReasons,
  claimReferences: claimIds.map((claimId) => ({ claimId, references: [{ sourceId: "ua:src:pdr-1306", point: "16.1", url: sourceUrl }] })),
  references: [{ sourceId: "ua:src:pdr-1306", point: "16.1", url: sourceUrl }],
  humanChecks: { answerReasoning: true, allOptionReasons: true, claimSources: true, visualMeaning: true },
  reviewedBy: "Named reviewer",
  reviewedAt: "2026-12-22",
};
const validate = (value: unknown, media = mediaHashes) => validateQuestionExplanations(
  value,
  new Map([[question.id, question]]),
  sources,
  sourcePdfFiles,
  media,
  verifiedNorms,
  "ua:src:hsc-order-225",
);

describe("sourced answer explanations", () => {
  it("requires key-aligned reasons, claim-level citations, PDF page provenance and image hashes", () => {
    const base = questionExplanationSetSchema.parse({ schemaVersion: 1, jurisdictionId: "ua", explanations: [explanation] });
    expect(validate(base)).toEqual([]);
    const agentOnlyNorm = new Map([["ua:src:pdr-1306:16.1:2026-11-19", { url: sourceUrl, checkedExcerpt: "agent checked", checkedBy: "agent" as const }]]);
    expect(validateQuestionExplanations(base, new Map([[question.id, question]]), sources, sourcePdfFiles, mediaHashes, agentOnlyNorm, "ua:src:hsc-order-225")).toContain(
      "ua:q:16.1-1: approved explanation relies on a norm not independently checked by a named human reviewer",
    );
    expect(validateQuestionExplanations(base, new Map([[question.id, question]]), sources, sourcePdfFiles, mediaHashes, new Map(), "ua:src:hsc-order-225")).toContain(
      "ua:q:16.1-1: citation ua:src:pdr-1306 16.1 is absent from the verified-norm register",
    );
    expect(validate(base, new Map([["0123456789abcdef.webp", "0".repeat(64)]])).join("\n")).toContain("visual evidence SHA-256 does not match");
    expect(validate({ schemaVersion: 1, jurisdictionId: "ua", explanations: [{ ...explanation, answerSnapshot: { option: 1, text: "one" } }] })).toContain(
      "ua:q:16.1-1: answer snapshot differs from the imported question key/text",
    );
    expect(validate({ schemaVersion: 1, jurisdictionId: "ua", explanations: [{ ...explanation, claimReferences: explanation.claimReferences.filter((item) => item.claimId !== "option-1") }] })).toContain(
      "ua:q:16.1-1: missing source references for option-1",
    );
    expect(validate({ schemaVersion: 1, jurisdictionId: "ua", explanations: [{ ...explanation, optionReasons: explanation.optionReasons.map((item) => ({ ...item, assessment: "incorrect" })) }] })).toContain(
      "ua:q:16.1-1: the 'correct' option assessment must match imported answer 2",
    );
  });

  it("lets only a question without pictures leave out the PDF page", () => {
    const { sourcePage: _page, pageWithinPdf: _inPdf, sourcePdfSha256: _hash, ...evidence } = explanation.visualEvidence;
    const parse = (visualEvidence: unknown) =>
      questionExplanationSetSchema.safeParse({ schemaVersion: 1, jurisdictionId: "ua", explanations: [{ ...explanation, visualEvidence }] }).success;
    expect(parse(evidence)).toBe(false);
    expect(parse({ ...evidence, imageAssetSha256: [], comparison: "not_applicable", rightsStatus: "not_applicable" })).toBe(true);
    expect(parse({ ...evidence, sourcePage: 223, imageAssetSha256: [], comparison: "not_applicable", rightsStatus: "not_applicable" })).toBe(false);
  });

  it("rejects incomplete source pages and unreviewed publication material", () => {
    const missingPage = { ...explanation, visualEvidence: { ...explanation.visualEvidence, pageWithinPdf: 11 } };
    expect(validate({ schemaVersion: 1, jurisdictionId: "ua", explanations: [missingPage] })).toContain(
      "ua:q:16.1-1: source PDF page exceeds the recorded file page count",
    );
    const draft = { ...explanation, state: "draft", reviewedBy: undefined, reviewedAt: undefined, humanChecks: undefined };
    expect(questionExplanationSetSchema.safeParse({ schemaVersion: 1, jurisdictionId: "ua", explanations: [draft] }).success).toBe(true);
    const unreviewed = { ...explanation, state: "approved", visualEvidence: { ...explanation.visualEvidence, comparison: "agent_matched", checker: "agent" } };
    expect(questionExplanationSetSchema.safeParse({ schemaVersion: 1, jurisdictionId: "ua", explanations: [unreviewed] }).success).toBe(false);
  });

  it("may be published without a reviewer's name, with a date and a matched picture", async () => {
    const { reviewedBy: _by, reviewedAt: _at, humanChecks: _checks, ...unreviewed } = explanation;
    const evidence = { ...explanation.visualEvidence, comparison: "agent_matched", checker: "agent", rightsStatus: "unresolved" };
    const published = { ...unreviewed, state: "published", publishedAt: "2026-12-23", visualEvidence: evidence };
    const set = (value: unknown) => ({ schemaVersion: 1, jurisdictionId: "ua", explanations: [value] });
    expect(validate(set(published))).toEqual([]);
    expect(questionExplanationSetSchema.safeParse(set({ ...published, publishedAt: undefined })).success).toBe(false);
    expect(questionExplanationSetSchema.safeParse(set({ ...published, visualEvidence: { ...evidence, comparison: "uncertain" } })).success).toBe(false);
    const read = (state: string) =>
      createContentRepository([], { ua: questionExplanationSetSchema.parse(set({ ...published, state })).explanations })
        .getQuestionExplanations({ jurisdictionId: "ua", categoryCode: "B" }, [question.id]);
    expect(Object.keys(await read("published"))).toEqual([question.id]);
    expect(await read("human_review_pending")).toEqual({});
  });
});
