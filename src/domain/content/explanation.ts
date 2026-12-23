import { z } from "zod";

import { isoDateSchema, localizedSchema } from "./common.ts";
import { officialRefSchema } from "./schema.ts";

const visualEvidenceSchema = z.object({
  sourceId: z.string().min(1),
  /**
   * Where the pictures were printed. Required for a question with pictures; without them
   * there is nothing to compare, so the three fields may be left out together.
   */
  /** Merged page number used by the audit index. */
  sourcePage: z.number().int().positive().optional(),
  /** Page number inside the original split PDF part. */
  pageWithinPdf: z.number().int().positive().optional(),
  sourcePdfSha256: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  /** Full SHA-256 for every attached image, in the same order as the immutable question JSON. */
  imageAssetSha256: z.array(z.string().regex(/^[a-f0-9]{64}$/)),
  comparison: z.enum(["agent_matched", "human_matched", "uncertain", "mismatch", "not_applicable"]),
  checker: z.enum(["agent", "human"]),
  checkedAt: isoDateSchema,
  rightsStatus: z.enum(["unresolved", "cleared", "not_applicable"]),
}).strict().superRefine((evidence, ctx) => {
  if ((evidence.imageAssetSha256.length === 0) !== (evidence.comparison === "not_applicable")) {
    ctx.addIssue({ code: "custom", path: ["comparison"], message: "comparison must reflect whether the source question has attached images" });
  }
  const known = [evidence.sourcePage, evidence.pageWithinPdf, evidence.sourcePdfSha256].filter((value) => value !== undefined).length;
  if (known !== 3 && !(known === 0 && evidence.imageAssetSha256.length === 0)) {
    ctx.addIssue({ code: "custom", path: ["sourcePage"], message: "a question with images requires the source page, its number in the PDF and the PDF checksum" });
  }
  if (evidence.comparison === "human_matched" && evidence.checker !== "human") {
    ctx.addIssue({ code: "custom", path: ["checker"], message: "human_matched requires a human checker" });
  }
  if (evidence.comparison === "agent_matched" && evidence.checker !== "agent") {
    ctx.addIssue({ code: "custom", path: ["checker"], message: "agent_matched requires an agent checker" });
  }
});

const claimReferenceSchema = z.object({
  claimId: z.string().regex(/^(shortConclusion|explanation|visualAnalysis|practicalExample|commonMistake|option-[1-5])$/),
  references: z.array(officialRefSchema).min(1),
}).strict();

export const questionExplanationSchema = z.object({
  questionId: z.string().regex(/^ua:q:\d+(?:\.\d+)?-\d+$/),
  /** `published`: shown by a decision of the project owner; it does not claim a specialist's review. */
  state: z.enum(["draft", "fact_check_pending", "human_review_pending", "published", "approved", "rejected"]),
  version: z.number().int().positive(),
  draftedAt: isoDateSchema,
  sourceEdition: isoDateSchema,
  shortConclusion: localizedSchema,
  explanation: localizedSchema,
  visualAnalysis: localizedSchema,
  practicalExample: localizedSchema,
  commonMistake: localizedSchema,
  visualEvidence: visualEvidenceSchema,
  /** Snapshot prevents the explanation from silently drifting away from the immutable bank item. */
  answerSnapshot: z.object({ option: z.number().int().positive(), text: z.string().min(1) }).strict(),
  /** Each option is explicitly classified; the validator ties `correct` to the source answer. */
  optionReasons: z.array(z.object({
    option: z.number().int().positive(),
    assessment: z.enum(["correct", "incorrect", "incomplete"]),
    reason: localizedSchema,
  }).strict()).min(2).max(5),
  /** Citation map: every prose block and each answer-option rationale gets its own references. */
  claimReferences: z.array(claimReferenceSchema).min(6).max(10),
  references: z.array(officialRefSchema).min(1),
  humanChecks: z.object({
    answerReasoning: z.boolean(),
    allOptionReasons: z.boolean(),
    claimSources: z.boolean(),
    visualMeaning: z.boolean(),
  }).strict().optional(),
  reviewedBy: z.string().min(1).optional(),
  reviewedAt: isoDateSchema.optional(),
  publishedAt: isoDateSchema.optional(),
}).strict().superRefine((record, ctx) => {
  if (record.state === "published" && !record.publishedAt) {
    ctx.addIssue({ code: "custom", path: ["publishedAt"], message: "published explanation requires a date" });
  }
  if (record.state === "published" && (record.visualEvidence.comparison === "uncertain" || record.visualEvidence.comparison === "mismatch")) {
    ctx.addIssue({ code: "custom", path: ["visualEvidence"], message: "published explanation requires a matched visual" });
  }
  if (record.state === "approved" && (!record.reviewedBy || !record.reviewedAt)) {
    ctx.addIssue({ code: "custom", path: ["reviewedBy"], message: "approved explanation requires a named reviewer and date" });
  }
  if (record.state === "approved" && (!record.humanChecks || Object.values(record.humanChecks).some((checked) => !checked))) {
    ctx.addIssue({ code: "custom", path: ["humanChecks"], message: "approved explanation requires every human review check" });
  }
  if (record.state === "approved" && (record.visualEvidence.comparison !== "human_matched" && record.visualEvidence.comparison !== "not_applicable" || record.visualEvidence.rightsStatus === "unresolved")) {
    ctx.addIssue({ code: "custom", path: ["visualEvidence"], message: "approval requires a matched visual and a resolved rights status" });
  }
  const options = record.optionReasons.map((item) => item.option);
  if (new Set(options).size !== options.length) {
    ctx.addIssue({ code: "custom", path: ["optionReasons"], message: "duplicate option reason" });
  }
  const claimIds = record.claimReferences.map((claim) => claim.claimId);
  if (new Set(claimIds).size !== claimIds.length) {
    ctx.addIssue({ code: "custom", path: ["claimReferences"], message: "duplicate claim reference mapping" });
  }
});

export const questionExplanationSetSchema = z.object({
  schemaVersion: z.literal(1),
  jurisdictionId: z.literal("ua"),
  explanations: z.array(questionExplanationSchema),
}).strict().superRefine((set, ctx) => {
  const ids = new Set<string>();
  for (const [index, explanation] of set.explanations.entries()) {
    if (ids.has(explanation.questionId)) ctx.addIssue({ code: "custom", path: ["explanations", index], message: "duplicate question explanation" });
    ids.add(explanation.questionId);
  }
});

export const verifiedNormReferenceSchema = z.object({
  sourceId: z.string().min(1),
  point: z.string().min(1),
  edition: isoDateSchema,
  url: z.url({ protocol: /^https$/ }),
  checkedAt: isoDateSchema,
  checkedBy: z.enum(["agent", "human"]),
  humanReviewer: z.string().min(1).optional(),
  checkedExcerpt: z.string().min(1),
}).strict().superRefine((reference, ctx) => {
  if (reference.checkedBy === "human" && !reference.humanReviewer) {
    ctx.addIssue({ code: "custom", path: ["humanReviewer"], message: "human source check requires a named reviewer" });
  }
});

export const verifiedNormReferenceSetSchema = z.object({
  schemaVersion: z.literal(1),
  jurisdictionId: z.literal("ua"),
  references: z.array(verifiedNormReferenceSchema),
}).strict().superRefine((set, ctx) => {
  const seen = new Set<string>();
  for (const [index, ref] of set.references.entries()) {
    const key = `${ref.sourceId}:${ref.point}:${ref.edition}`;
    if (seen.has(key)) ctx.addIssue({ code: "custom", path: ["references", index], message: "duplicate verified norm reference" });
    seen.add(key);
  }
});

export const sourcePdfManifestSchema = z.object({
  files: z.array(z.object({
    name: z.string().min(1),
    sha256: z.string().regex(/^[a-f0-9]{64}$/),
    pageCount: z.number().int().positive(),
    firstGlobalPage: z.number().int().positive(),
  }).strict()).min(1),
  sourceId: z.string().min(1),
  mediaFiles: z.array(z.object({ name: z.string().min(1), sha256: z.string().regex(/^[a-f0-9]{64}$/) }).strict()).min(1),
}).passthrough().superRefine((manifest, ctx) => {
  const hashes = new Set<string>();
  const names = new Set<string>();
  let nextGlobalPage = 1;
  for (const [index, file] of manifest.files.entries()) {
    if (hashes.has(file.sha256)) ctx.addIssue({ code: "custom", path: ["files", index, "sha256"], message: "duplicate source PDF hash" });
    if (names.has(file.name)) ctx.addIssue({ code: "custom", path: ["files", index, "name"], message: "duplicate source PDF name" });
    if (file.firstGlobalPage !== nextGlobalPage) ctx.addIssue({ code: "custom", path: ["files", index, "firstGlobalPage"], message: "global PDF page offsets must be contiguous" });
    hashes.add(file.sha256);
    names.add(file.name);
    nextGlobalPage = file.firstGlobalPage + file.pageCount;
  }
  const mediaNames = new Set<string>();
  for (const [index, media] of manifest.mediaFiles.entries()) {
    if (mediaNames.has(media.name)) ctx.addIssue({ code: "custom", path: ["mediaFiles", index, "name"], message: "duplicate media filename" });
    mediaNames.add(media.name);
  }
});

export type QuestionExplanation = z.infer<typeof questionExplanationSchema>;
/** What a learner's page needs; the evidence and the review record stay in the repository. */
export type LearnerExplanation = Pick<
  QuestionExplanation,
  "state" | "shortConclusion" | "explanation" | "practicalExample" | "commonMistake" | "optionReasons" | "references"
>;
export type SourcePdfManifest = z.infer<typeof sourcePdfManifestSchema>;
