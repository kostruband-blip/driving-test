import { type ContentBundle, contentBundleSchema } from "../domain/content/schema.ts";
import { questionExplanationSetSchema, sourcePdfManifestSchema, verifiedNormReferenceSetSchema } from "../domain/content/explanation.ts";
import { junctionSetSchema } from "../domain/content/junction.ts";
import { roadElementSetSchema, validateRoadElements } from "../domain/content/road-element.ts";
import { languageLayerSchema } from "../domain/content/review-layers.ts";
import { topicSummarySetSchema, validateTopicSummaries } from "../domain/content/topic-summary.ts";
import { questionNoteSetSchema } from "../domain/content/question-note.ts";
import { learningMaterialSetSchema } from "../domain/content/learning-material.ts";
import { validateQuestionExplanations } from "../domain/content/validate-explanations.ts";
import { validateQuestionNotes } from "../domain/content/validate-question-notes.ts";
import { validateJunctions } from "../domain/learning/validate-junctions.ts";
import { validateBundle } from "../domain/content/validate.ts";
import { validateReviewLayers } from "../domain/content/validate-review-layers.ts";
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
const learningMaterialFiles = import.meta.glob<unknown>("../../content/*/lessons.json", { eager: true, import: "default" });
const explanationFiles = import.meta.glob<unknown>("../../content/*/question-explanations.json", { eager: true, import: "default" });
const noteFiles = import.meta.glob<unknown>("../../content/*/question-notes.json", { eager: true, import: "default" });
const topicSummaryFiles = import.meta.glob<unknown>("../../content/*/topic-summaries.json", { eager: true, import: "default" });
const roadElementFiles = import.meta.glob<unknown>("../../content/*/road-elements.json", { eager: true, import: "default" });
const junctionFiles = import.meta.glob<unknown>("../../content/*/junctions.json", { eager: true, import: "default" });
const sourcePdfManifestFiles = import.meta.glob<unknown>("../../tools/ua-bank/manifest.json", { eager: true, import: "default" });
const verifiedNormFiles = import.meta.glob<unknown>("../../content/*/verified-norms.json", { eager: true, import: "default" });
const reviewLayerFiles = import.meta.glob<unknown>("../../content/*/{review-status,question-corrections,question-languages}.json", {
  eager: true,
  import: "default",
});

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
    if (id === "ua") {
      const questionsById = new Map(bundle.questionSets.flatMap((set) => set.questions.map((question) => [question.id, question] as const)));
      const pdfManifest = sourcePdfManifestSchema.parse(sourcePdfManifestFiles["../../tools/ua-bank/manifest.json"]);
      const pageCountsByPdfHash = new Map(pdfManifest.files.map((file) => [file.sha256, { pageCount: file.pageCount, firstGlobalPage: file.firstGlobalPage }] as const));
      const mediaHashes = new Map(pdfManifest.mediaFiles.map((file) => [file.name, file.sha256] as const));
      const verifiedNorms = verifiedNormReferenceSetSchema.parse(verifiedNormFiles[`../../content/${id}/verified-norms.json`]);
      const verifiedNormsByKey = new Map(verifiedNorms.references.map((reference) => [`${reference.sourceId}:${reference.point}:${reference.edition}`, reference] as const));
      problems.push(...validateQuestionExplanations(
        explanationFiles[`../../content/${id}/question-explanations.json`],
        questionsById,
        new Map(bundle.sources.map((source) => [source.id, source] as const)),
        pageCountsByPdfHash,
        mediaHashes,
        verifiedNormsByKey,
        pdfManifest.sourceId,
      ));
      problems.push(...validateQuestionNotes(
        noteFiles[`../../content/${id}/question-notes.json`],
        questionsById,
        new Map(bundle.sources.map((source) => [source.id, source] as const)),
        verifiedNormsByKey,
      ));
      problems.push(...validateJunctions(
        junctionFiles[`../../content/${id}/junctions.json`],
        new Set(verifiedNorms.references.filter((reference) => reference.sourceId === "ua:src:pdr-1306").map((reference) => reference.point)),
      ));
      problems.push(...validateTopicSummaries(
        topicSummaryFiles[`../../content/${id}/topic-summaries.json`],
        new Map(bundle.topics.map((topic) => [
          topic.id,
          new Set(bundle.questionSets.filter((set) => set.topicId === topic.id).flatMap((set) => set.questions.map((question) => question.id))),
        ] as const)),
        verifiedNormsByKey,
      ));
      problems.push(...validateRoadElements(
        roadElementFiles[`../../content/${id}/road-elements.json`],
        new Set(bundle.groups.map((group) => group.id)),
        new Map([...questionsById].map(([questionId, question]) => [questionId, question.images] as const)),
      ));
      const lessons = learningMaterialSetSchema.safeParse(learningMaterialFiles[`../../content/${id}/lessons.json`]);
      if (!lessons.success) {
        problems.push(...lessons.error.issues.map((issue) => `learning materials.${issue.path.join(".")}: ${issue.message}`));
      } else {
        const topicIds = new Set(bundle.topics.map((topic) => topic.id));
        const sourceIds = new Set(bundle.sources.map((source) => source.id));
        for (const lesson of lessons.data.lessons) {
          if (!topicIds.has(lesson.topicId)) problems.push(`${lesson.id}: unknown topic ${lesson.topicId}`);
          for (const claim of lesson.claims) for (const ref of claim.refs) {
            if (!sourceIds.has(ref.sourceId)) problems.push(`${lesson.id}: unknown source ${ref.sourceId}`);
          }
        }
      }
      const allQuestions = bundle.questionSets.flatMap((set) => set.questions);
      const ids = new Set(allQuestions.map((question) => question.id));
      const optionCounts = new Map(allQuestions.map((question) => [question.id, question.options.length]));
      const sourceIds = new Set(bundle.sources.map((source) => source.id));
      problems.push(...validateReviewLayers({
        reviewStatus: reviewLayerFiles[`../../content/${id}/review-status.json`],
        corrections: reviewLayerFiles[`../../content/${id}/question-corrections.json`],
        languages: reviewLayerFiles[`../../content/${id}/question-languages.json`],
        questionIds: ids,
        optionCounts,
        sourceIds,
      }));
    }
    if (problems.length > 0) throw new Error(`Invalid content for "${id}":\n${problems.join("\n")}`);
    return bundle;
  });
}

const bundles = loadBundles();
export const staticContent = createContentRepository(bundles, {
  ua: questionExplanationSetSchema.parse(explanationFiles["../../content/ua/question-explanations.json"]).explanations,
}, {
  ua: questionNoteSetSchema.parse(noteFiles["../../content/ua/question-notes.json"]).notes,
}, { includeDrafts: import.meta.env.VITE_SHOW_DRAFTS === "1" }, {
  ua: {
    summaries: topicSummarySetSchema.parse(topicSummaryFiles["../../content/ua/topic-summaries.json"]).summaries,
    elements: publishedElements(),
    junctions: publishedJunctions(),
    translations: languageLayerSchema.parse(reviewLayerFiles["../../content/ua/question-languages.json"]).records,
  },
});

function publishedJunctions() {
  const { state, scenes } = junctionSetSchema.parse(junctionFiles["../../content/ua/junctions.json"]);
  return state === "published" || import.meta.env.VITE_SHOW_DRAFTS === "1" ? scenes : [];
}

function publishedElements() {
  const { state, elements } = roadElementSetSchema.parse(roadElementFiles["../../content/ua/road-elements.json"]);
  return state === "published" || import.meta.env.VITE_SHOW_DRAFTS === "1" ? elements : [];
}
