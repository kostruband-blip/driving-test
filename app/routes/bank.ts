import { staticContent } from "@/data/static-content";
import { JURISDICTIONS } from "@/data/registry";
import type { LearnerNote } from "@/data/content-repository";
import type { LearnerExplanation } from "@/domain/content/explanation";
import type { QuestionSet } from "@/domain/content/schema";
import { bankFile } from "@/domain/navigation/sections";
import type { Route } from "./+types/bank";

export interface BankPayload {
  sets: QuestionSet[];
  /** Approved texts only; the private build with drafts (`npm run build:drafts`) adds the rest. */
  explanations: Record<string, LearnerExplanation>;
  notes: Record<string, LearnerNote>;
}

/**
 * Runs while the site is built and writes one JSON file per country and category. Pages that
 * draw questions from every topic fetch it when they are opened, so the bank is neither part
 * of the JavaScript nor repeated in the HTML of each page.
 */
export async function loader({ params }: Route.LoaderArgs) {
  const scope = JURISDICTIONS.flatMap((jurisdiction) =>
    jurisdiction.categories.map((category) => ({ jurisdictionId: jurisdiction.id, categoryCode: category.code })),
  ).find((candidate) => bankFile(candidate) === params.file);
  if (!scope) throw new Response(null, { status: 404 });
  const sets = await staticContent.getQuestionSets(scope);
  const ids = sets.flatMap((set) => set.questions.map((question) => question.id));
  const payload: BankPayload = {
    sets,
    explanations: await staticContent.getQuestionExplanations(scope, ids),
    notes: await staticContent.getQuestionNotes(scope, ids),
  };
  return Response.json(payload);
}
