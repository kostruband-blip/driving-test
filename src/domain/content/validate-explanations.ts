import { questionExplanationSetSchema } from "./explanation.ts";
import type { Question } from "./schema.ts";
import type { Source } from "./schema.ts";

export function validateQuestionExplanations(
  value: unknown,
  questions: ReadonlyMap<string, Question>,
  sources: ReadonlyMap<string, Pick<Source, "type" | "reliability" | "edition">>,
  sourcePdfPageCounts: ReadonlyMap<string, number>,
  mediaHashes: ReadonlyMap<string, string>,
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
    const sourcePageCount = sourcePdfPageCounts.get(explanation.visualEvidence.sourcePdfSha256);
    if (sourcePageCount === undefined) {
      problems.push(`${explanation.questionId}: source PDF checksum is not in the imported manifest`);
    } else if (explanation.visualEvidence.pageWithinPdf > sourcePageCount) {
      problems.push(`${explanation.questionId}: source PDF page exceeds the recorded file page count`);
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
      validateReference(explanation.questionId, reference, explanation.state, explanation.sourceEdition, sources, problems);
    }
    for (const reference of explanation.references) {
      validateReference(explanation.questionId, reference, explanation.state, explanation.sourceEdition, sources, problems);
    }
  }
  return problems;
}

function validateReference(
  questionId: string,
  reference: { sourceId: string; point: string; url: string },
  state: string,
  sourceEdition: string,
  sources: ReadonlyMap<string, Pick<Source, "type" | "reliability" | "edition">>,
  problems: string[],
): void {
  const source = sources.get(reference.sourceId);
  if (!source) {
    problems.push(`${questionId}: unknown explanation source ${reference.sourceId}`);
    return;
  }
  if (!["law", "official_body", "official_guide", "official_clarification"].includes(source.type)) {
    problems.push(`${questionId}: explanation source ${reference.sourceId} is not an authoritative source`);
  }
  if (state === "approved" && source.reliability !== "verified") {
    problems.push(`${questionId}: approved explanation uses unverified source ${reference.sourceId}`);
  }
  if (source.edition && source.edition > sourceEdition) {
    problems.push(`${questionId}: cited source edition is newer than the explanation snapshot`);
  }
}
