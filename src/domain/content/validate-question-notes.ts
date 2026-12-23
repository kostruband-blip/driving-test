import { questionNoteSetSchema } from "./question-note.ts";
import type { Question, Source } from "./schema.ts";
import { type VerifiedNorms, validateReference } from "./validate-explanations.ts";

export function validateQuestionNotes(
  value: unknown,
  questions: ReadonlyMap<string, Question>,
  sources: ReadonlyMap<string, Pick<Source, "type" | "reliability" | "edition" | "url">>,
  verifiedNorms: VerifiedNorms,
): string[] {
  const parsed = questionNoteSetSchema.safeParse(value);
  if (!parsed.success) return parsed.error.issues.map((issue) => `question notes.${issue.path.join(".")}: ${issue.message}`);
  const problems: string[] = [];
  for (const note of parsed.data.notes) {
    const question = questions.get(note.questionId);
    if (!question) {
      problems.push(`question notes: unknown question ${note.questionId}`);
      continue;
    }
    if (note.answerSnapshot.option !== question.answer || note.answerSnapshot.text !== question.options[question.answer - 1]) {
      problems.push(`${note.questionId}: note snapshot differs from the imported question key/text`);
    }
    for (const reference of note.references) {
      validateReference(note.questionId, reference, note.state, reference.edition, sources, verifiedNorms, problems);
    }
  }
  return problems;
}
