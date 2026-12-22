import { type ContentBundle, contentBundleSchema } from "../domain/content/schema.ts";
import { validateBundle } from "../domain/content/validate.ts";
import { createContentRepository } from "./content-repository.ts";
import { JURISDICTIONS } from "./registry.ts";

/**
 * Reads content/<jurisdiction>/*.json at build time and refuses inconsistent data,
 * so a broken reference fails the build instead of reaching a learner.
 */
const files = import.meta.glob<unknown>("../../content/*/{sources,topics,directions,groups,exam-profiles}.json", {
  eager: true,
  import: "default",
});

const questionFiles = import.meta.glob<unknown>("../../content/*/questions/*.json", { eager: true, import: "default" });

const read = (jurisdictionId: string, name: string): unknown =>
  files[`../../content/${jurisdictionId}/${name}.json`] ?? [];

const readQuestionSets = (jurisdictionId: string): unknown[] =>
  Object.entries(questionFiles)
    .filter(([path]) => path.startsWith(`../../content/${jurisdictionId}/`))
    .map(([, set]) => set);

export function loadBundles(): ContentBundle[] {
  return JURISDICTIONS.map((jurisdiction) => {
    const id = jurisdiction.id;
    const bundle = contentBundleSchema.parse({
      jurisdictionId: id,
      sources: read(id, "sources"),
      topics: read(id, "topics"),
      directions: read(id, "directions"),
      groups: read(id, "groups"),
      examProfiles: read(id, "exam-profiles"),
      questionSets: readQuestionSets(id),
    });
    const problems = validateBundle(jurisdiction, bundle);
    if (problems.length > 0) throw new Error(`Invalid content for "${id}":\n${problems.join("\n")}`);
    return bundle;
  });
}

export const staticContent = createContentRepository(loadBundles());
