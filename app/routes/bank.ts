import { staticContent } from "@/data/static-content";
import { JURISDICTIONS } from "@/data/registry";
import type { LearnerNote, QuestionTranslation } from "@/data/content-repository";
import { UI_LOCALES } from "@/domain/content/common";
import type { LearnerExplanation } from "@/domain/content/explanation";
import type { QuestionSet } from "@/domain/content/schema";
import { bankFile, textsFile, translationFile } from "@/domain/navigation/sections";
import type { Route } from "./+types/bank";

export interface BankPayload {
  sets: QuestionSet[];
}

export interface TextsPayload {
  /** Approved texts only; the private build with drafts (`npm run build:drafts`) adds the rest. */
  explanations: Record<string, LearnerExplanation>;
  notes: Record<string, LearnerNote>;
}

export type TranslationPayload = Record<string, QuestionTranslation>;

/**
 * Runs while the site is built and writes the bank in parts. The questions of a country and
 * category are one file, because a training or an exam draws from all of them. Explanations and
 * translations are several times larger and are needed for one question at a time, so every topic
 * has its own files, fetched when a question of it is shown.
 */
export async function loader({ params }: Route.LoaderArgs) {
  const scopes = JURISDICTIONS.flatMap((jurisdiction) =>
    jurisdiction.categories.map((category) => ({ jurisdictionId: jurisdiction.id, categoryCode: category.code })),
  );
  for (const scope of scopes) {
    if (!params.file.startsWith(bankFile(scope).replace(/json$/, ""))) continue;
    const sets = await staticContent.getQuestionSets(scope);
    if (params.file === bankFile(scope)) return Response.json({ sets } satisfies BankPayload);
    for (const { topicId, questions } of sets) {
      const ids = questions.map((question) => question.id);
      if (params.file === textsFile(scope, topicId)) {
        return Response.json({
          explanations: await staticContent.getQuestionExplanations(scope, ids),
          notes: await staticContent.getQuestionNotes(scope, ids),
        } satisfies TextsPayload);
      }
      const language = UI_LOCALES.find((locale) => params.file === translationFile(scope, topicId, locale));
      if (language) return Response.json((await staticContent.getQuestionTranslations(scope, language, ids)) satisfies TranslationPayload);
    }
  }
  throw new Response(null, { status: 404 });
}
