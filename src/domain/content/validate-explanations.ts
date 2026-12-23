import { questionExplanationSetSchema } from "./explanation.ts";
import type { Question } from "./schema.ts";
import type { Source } from "./schema.ts";

/** Keyed by "source:point:edition". */
export type VerifiedNorms = ReadonlyMap<string, { url: string; checkedExcerpt: string; checkedBy: "agent" | "human"; humanReviewer?: string }>;

export function validateQuestionExplanations(
  value: unknown,
  questions: ReadonlyMap<string, Question>,
  sources: ReadonlyMap<string, Pick<Source, "type" | "reliability" | "edition" | "url">>,
  sourcePdfFiles: ReadonlyMap<string, { pageCount: number; firstGlobalPage: number }>,
  mediaHashes: ReadonlyMap<string, string>,
  verifiedNorms: VerifiedNorms,
  questionBankSourceId: string,
): string[] {
  const parsed = questionExplanationSetSchema.safeParse(value);
  if (!parsed.success) return parsed.error.issues.map((issue) => `question explanations.${issue.path.join(".")}: ${issue.message}`);
  const problems: string[] = [];
  for (const explanation of parsed.data.explanations) {
    const question = questions.get(explanation.questionId);
    if (!question) {
      problems.push(`question explanations: unknown question ${explanation.questionId}`);
      continue;
    }
    if (!sources.has(explanation.visualEvidence.sourceId)) {
      problems.push(`${explanation.questionId}: unknown image-provenance source ${explanation.visualEvidence.sourceId}`);
    }
    if (explanation.visualEvidence.sourceId !== questionBankSourceId) {
      problems.push(`${explanation.questionId}: image PDF is not attributed to the question-bank source in the import manifest`);
    }
    // The schema allows a question without pictures to leave out the PDF page.
    const { sourcePdfSha256, sourcePage, pageWithinPdf } = explanation.visualEvidence;
    if (sourcePdfSha256 !== undefined && sourcePage !== undefined && pageWithinPdf !== undefined) {
      const sourcePdfFile = sourcePdfFiles.get(sourcePdfSha256);
      if (!sourcePdfFile) {
        problems.push(`${explanation.questionId}: source PDF checksum is not in the imported manifest`);
      } else {
        if (pageWithinPdf > sourcePdfFile.pageCount) {
          problems.push(`${explanation.questionId}: source PDF page exceeds the recorded file page count`);
        }
        if (sourcePage !== sourcePdfFile.firstGlobalPage + pageWithinPdf - 1) {
          problems.push(`${explanation.questionId}: merged source page does not match the PDF-part page offset`);
        }
      }
    }
    if (question.images.length !== explanation.visualEvidence.imageAssetSha256.length) {
      problems.push(`${explanation.questionId}: visual evidence must fingerprint each source image exactly once`);
    }
    question.images.forEach((image, index) => {
      const assetHash = explanation.visualEvidence.imageAssetSha256[index];
      const filename = image.src.split("/").at(-1);
      const expectedHash = filename ? mediaHashes.get(filename) : undefined;
      if (!expectedHash) {
        problems.push(`${explanation.questionId}: image file ${image.src} is not in the imported media manifest`);
      } else if (assetHash !== expectedHash) {
        problems.push(`${explanation.questionId}: visual evidence SHA-256 does not match ${image.src}`);
      }
    });
    if (question.images.length === 0 && explanation.visualEvidence.rightsStatus !== "not_applicable") {
      problems.push(`${explanation.questionId}: no-image question must mark visual rights not_applicable`);
    }
    if (question.images.length > 0 && explanation.visualEvidence.rightsStatus === "not_applicable") {
      problems.push(`${explanation.questionId}: image question cannot mark visual rights not_applicable`);
    }
    const expected = question.options.length;
    if (explanation.answerSnapshot.option !== question.answer || explanation.answerSnapshot.text !== question.options[question.answer - 1]) {
      problems.push(`${explanation.questionId}: answer snapshot differs from the imported question key/text`);
    }
    const correctClassifications = explanation.optionReasons.filter((reason) => reason.assessment === "correct").map((reason) => reason.option);
    if (correctClassifications.length !== 1 || correctClassifications[0] !== question.answer) {
      problems.push(`${explanation.questionId}: the 'correct' option assessment must match imported answer ${question.answer}`);
    }
    const reasonOptions = explanation.optionReasons.map((reason) => reason.option).sort((a, b) => a - b);
    if (reasonOptions.length !== expected || reasonOptions.some((option, index) => option !== index + 1)) {
      problems.push(`${explanation.questionId}: explanation must cover every option 1-${expected} exactly once`);
    }
    const requiredClaims = ["shortConclusion", "explanation", "visualAnalysis", "practicalExample", "commonMistake", ...question.options.map((_, index) => `option-${index + 1}`)];
    const claimMap = new Map(explanation.claimReferences.map((claim) => [claim.claimId, claim]));
    for (const claimId of requiredClaims) if (!claimMap.has(claimId)) {
      problems.push(`${explanation.questionId}: missing source references for ${claimId}`);
    }
    for (const claim of explanation.claimReferences) for (const reference of claim.references) {
      validateReference(explanation.questionId, reference, explanation.state, explanation.sourceEdition, sources, verifiedNorms, problems);
    }
    for (const reference of explanation.references) {
      validateReference(explanation.questionId, reference, explanation.state, explanation.sourceEdition, sources, verifiedNorms, problems);
    }
  }
  return problems;
}

function normalizeSourceUrl(value: string): string {
  const url = new URL(value);
  const pathname = url.pathname.replace(/\/conv\/?$/, "").replace(/\/$/, "");
  return `${url.origin}${pathname}`;
}

export function validateReference(
  questionId: string,
  reference: { sourceId: string; point: string; url: string },
  state: string,
  sourceEdition: string,
  sources: ReadonlyMap<string, Pick<Source, "type" | "reliability" | "edition" | "url">>,
  verifiedNorms: VerifiedNorms,
  problems: string[],
): void {
  const source = sources.get(reference.sourceId);
  const normKey = `${reference.sourceId}:${reference.point}:${sourceEdition}`;
  const norm = verifiedNorms.get(normKey);
  if (!norm) problems.push(`${questionId}: citation ${reference.sourceId} ${reference.point} is absent from the verified-norm register`);
  else {
    if (reference.url !== norm.url) problems.push(`${questionId}: citation URL does not match the verified-norm register for ${reference.point}`);
    if (state === "approved" && (norm.checkedBy !== "human" || !norm.humanReviewer)) {
      problems.push(`${questionId}: approved explanation relies on a norm not independently checked by a named human reviewer`);
    }
  }
  if (!source) {
    problems.push(`${questionId}: unknown explanation source ${reference.sourceId}`);
    return;
  }
  if (!["law", "official_body", "official_guide", "official_clarification"].includes(source.type)) {
    problems.push(`${questionId}: explanation source ${reference.sourceId} is not an authoritative source`);
  }
  if (norm && normalizeSourceUrl(reference.url) !== normalizeSourceUrl(source.url)) {
    problems.push(`${questionId}: citation URL does not belong to source ${reference.sourceId}`);
  }
  if (state === "approved" && source.reliability !== "verified") {
    problems.push(`${questionId}: approved explanation uses unverified source ${reference.sourceId}`);
  }
  if (source.edition && source.edition > sourceEdition) {
    problems.push(`${questionId}: cited source edition is newer than the explanation snapshot`);
  }
}
