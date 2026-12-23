import { questionExplanationSetSchema } from "./explanation.ts";
import type { Question } from "./schema.ts";

export function validateQuestionExplanations(
  value: unknown,
  questions: ReadonlyMap<string, Question>,
  sourceIds: ReadonlySet<string>,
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
    const expected = question.options.length;
    const reasonOptions = explanation.optionReasons.map((reason) => reason.option).sort((a, b) => a - b);
    if (reasonOptions.length !== expected || reasonOptions.some((option, index) => option !== index + 1)) {
      problems.push(`${explanation.questionId}: explanation must cover every option 1-${expected} exactly once`);
    }
    for (const reference of explanation.references) if (!sourceIds.has(reference.sourceId)) {
      problems.push(`${explanation.questionId}: unknown explanation source ${reference.sourceId}`);
    }
  }
  return problems;
}
