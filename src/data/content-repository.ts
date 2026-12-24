import type { ContentBundle, Direction, ElementGroup, QuestionSet, Source, Topic } from "../domain/content/schema.ts";
import type { LearnerExplanation, QuestionExplanation } from "../domain/content/explanation.ts";
import type { JunctionScene } from "../domain/content/junction.ts";
import type { RoadElement } from "../domain/content/road-element.ts";
import type { QuestionLanguageVersion } from "../domain/content/review-layers.ts";
import type { TopicSummary } from "../domain/content/topic-summary.ts";
import type { QuestionNote } from "../domain/content/question-note.ts";
import type { ExamProfile } from "../domain/exam/profile.ts";
import { type Scope, categoryId } from "../domain/jurisdiction/schema.ts";

/** Content of exactly one jurisdiction and category. */
export interface ScopeContent {
  scope: Scope;
  topics: Topic[];
  directions: Direction[];
  signGroups: ElementGroup[];
  markingGroups: ElementGroup[];
  examProfile: ExamProfile | null;
  sources: Source[];
  /** Per topic id. The questions themselves are loaded one topic at a time. */
  questions: Record<string, QuestionSummary>;
  /** Languages the questions can be read in besides their own. */
  translations: string[];
}

/** A question in another language: a help for reading, never the official text. */
export interface QuestionTranslation {
  text: string;
  options: string[];
}

export interface QuestionSummary {
  count: number;
  sourceId: string;
}

/** What a learner's page needs of a note. */
export type LearnerNote = Pick<QuestionNote, "kind" | "state" | "text" | "references">;

/** Every read names a jurisdiction, so content of different countries cannot mix. */
export interface ContentRepository {
  getScopeContent(scope: Scope): Promise<ScopeContent>;
  getQuestions(scope: Scope, topicId: string): Promise<QuestionSet | null>;
  /** Every question of the scope, in the order of the topics. */
  getQuestionSets(scope: Scope): Promise<QuestionSet[]>;
  /** Approved or published material, unless the repository was created for a build with drafts. */
  getQuestionExplanations(scope: Scope, questionIds: readonly string[]): Promise<Record<string, LearnerExplanation>>;
  getQuestionNotes(scope: Scope, questionIds: readonly string[]): Promise<Record<string, LearnerNote>>;
  /** Published translations of the scope's questions into one language. */
  getQuestionTranslations(scope: Scope, language: string, questionIds: readonly string[]): Promise<Record<string, QuestionTranslation>>;
  getTopicSummary(scope: Scope, topicId: string): Promise<TopicSummary | null>;
  /** Signs and markings in the order of their numbers. */
  getRoadElements(jurisdictionId: string): Promise<RoadElement[]>;
  /** Schemes of junctions where the learner decides who goes first. */
  getJunctions(jurisdictionId: string): Promise<JunctionScene[]>;
  getSources(jurisdictionId: string): Promise<Source[]>;
}

/** Study texts besides the bank, by jurisdiction. */
export interface StudyMaterial {
  summaries?: readonly TopicSummary[];
  elements?: readonly RoadElement[];
  junctions?: readonly JunctionScene[];
  translations?: readonly QuestionLanguageVersion[];
}

const byOrder = <T extends { order: number }>(items: T[]) => [...items].sort((a, b) => a.order - b.order);

export function createContentRepository(
  bundles: readonly ContentBundle[],
  explanationsByJurisdiction: Readonly<Record<string, readonly QuestionExplanation[]>> = {},
  notesByJurisdiction: Readonly<Record<string, readonly QuestionNote[]>> = {},
  /** For the private build that shows unreviewed texts with a label; never for the public site. */
  { includeDrafts = false }: { includeDrafts?: boolean } = {},
  materialByJurisdiction: Readonly<Record<string, StudyMaterial>> = {},
): ContentRepository {
  const visible = (state: string) => state === "approved" || state === "published" || (includeDrafts && state !== "rejected");
  const bundleFor = (jurisdictionId: string) => bundles.find((b) => b.jurisdictionId === jurisdictionId);
  const setsFor = (scope: Scope) =>
    (bundleFor(scope.jurisdictionId)?.questionSets ?? []).filter((s) => s.categoryId === categoryId(scope));
  const material = (jurisdictionId: string): StudyMaterial => materialByJurisdiction[jurisdictionId] ?? {};
  return {
    async getScopeContent(scope) {
      const bundle = bundleFor(scope.jurisdictionId);
      const category = categoryId(scope);
      const topics = byOrder((bundle?.topics ?? []).filter((t) => t.categoryIds.includes(category)));
      const topicIds = new Set(topics.map((t) => t.id));
      const groups = byOrder(bundle?.groups ?? []);
      return {
        scope,
        topics,
        directions: byOrder(bundle?.directions ?? [])
          .map((d) => ({ ...d, topicIds: d.topicIds.filter((id) => topicIds.has(id)) }))
          .filter((d) => d.topicIds.length > 0),
        signGroups: groups.filter((g) => g.kind === "sign"),
        markingGroups: groups.filter((g) => g.kind === "marking"),
        examProfile: bundle?.examProfiles.find((p) => p.categoryId === category) ?? null,
        sources: bundle?.sources ?? [],
        questions: Object.fromEntries(
          setsFor(scope).map((s) => [s.topicId, { count: s.questions.length, sourceId: s.sourceId }]),
        ),
        translations: setsFor(scope).length > 0
          ? [...new Set((material(scope.jurisdictionId).translations ?? []).filter((t) => visible(t.reviewState)).map((t) => t.language))]
          : [],
      };
    },
    async getQuestions(scope, topicId) {
      return setsFor(scope).find((s) => s.topicId === topicId) ?? null;
    },
    async getQuestionSets(scope) {
      const order = new Map((bundleFor(scope.jurisdictionId)?.topics ?? []).map((topic) => [topic.id, topic.order]));
      return [...setsFor(scope)].sort((a, b) => (order.get(a.topicId) ?? 0) - (order.get(b.topicId) ?? 0));
    },
    async getQuestionExplanations(scope, questionIds) {
      const requested = new Set(questionIds);
      return Object.fromEntries(
        (explanationsByJurisdiction[scope.jurisdictionId] ?? [])
          .filter((explanation) => visible(explanation.state) && requested.has(explanation.questionId))
          .map(({ questionId, state, shortConclusion, explanation, practicalExample, commonMistake, optionReasons, references }) =>
            [questionId, { state, shortConclusion, explanation, practicalExample, commonMistake, optionReasons, references }]),
      );
    },
    async getQuestionNotes(scope, questionIds) {
      const requested = new Set(questionIds);
      return Object.fromEntries(
        (notesByJurisdiction[scope.jurisdictionId] ?? [])
          .filter((note) => visible(note.state) && requested.has(note.questionId))
          .map(({ questionId, kind, state, text, references }) => [questionId, { kind, state, text, references }]),
      );
    },
    async getQuestionTranslations(scope, language, questionIds) {
      const requested = new Set(questionIds);
      const versions = (material(scope.jurisdictionId).translations ?? [])
        .filter((t) => t.language === language && visible(t.reviewState) && requested.has(t.questionId))
        .sort((a, b) => a.version - b.version);
      return Object.fromEntries(versions.map((t) => [t.questionId, { text: t.translatedText, options: t.translatedOptions }]));
    },
    async getTopicSummary(scope, topicId) {
      return (material(scope.jurisdictionId).summaries ?? []).find((summary) => summary.topicId === topicId && visible(summary.state)) ?? null;
    },
    async getRoadElements(jurisdictionId) {
      return [...(material(jurisdictionId).elements ?? [])].sort((a, b) => a.code.localeCompare(b.code, "en", { numeric: true }));
    },
    async getJunctions(jurisdictionId) {
      return [...(material(jurisdictionId).junctions ?? [])];
    },
    async getSources(jurisdictionId) {
      return bundleFor(jurisdictionId)?.sources ?? [];
    },
  };
}
