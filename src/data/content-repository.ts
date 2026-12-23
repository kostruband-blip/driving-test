import type { ContentBundle, Direction, ElementGroup, QuestionSet, Source, Topic } from "../domain/content/schema.ts";
import type { QuestionExplanation } from "../domain/content/explanation.ts";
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
}

export interface QuestionSummary {
  count: number;
  sourceId: string;
}

/** Every read names a jurisdiction, so content of different countries cannot mix. */
export interface ContentRepository {
  getScopeContent(scope: Scope): Promise<ScopeContent>;
  getQuestions(scope: Scope, topicId: string): Promise<QuestionSet | null>;
  getQuestionSets(scope: Scope): Promise<QuestionSet[]>;
  getQuestionExplanations(scope: Scope, questionIds: readonly string[]): Promise<Record<string, QuestionExplanation>>;
  getSources(jurisdictionId: string): Promise<Source[]>;
}

const byOrder = <T extends { order: number }>(items: T[]) => [...items].sort((a, b) => a.order - b.order);

export function createContentRepository(
  bundles: readonly ContentBundle[],
  explanationsByJurisdiction: Readonly<Record<string, readonly QuestionExplanation[]>> = {},
): ContentRepository {
  const bundleFor = (jurisdictionId: string) => bundles.find((b) => b.jurisdictionId === jurisdictionId);
  const setsFor = (scope: Scope) =>
    (bundleFor(scope.jurisdictionId)?.questionSets ?? []).filter((s) => s.categoryId === categoryId(scope));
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
      };
    },
    async getQuestions(scope, topicId) {
      return setsFor(scope).find((s) => s.topicId === topicId) ?? null;
    },
    async getQuestionSets(scope) {
      return setsFor(scope);
    },
    async getQuestionExplanations(scope, questionIds) {
      const requested = new Set(questionIds);
      return Object.fromEntries(
        (explanationsByJurisdiction[scope.jurisdictionId] ?? [])
          .filter((explanation) => explanation.state === "approved" && requested.has(explanation.questionId))
          .map((explanation) => [explanation.questionId, explanation]),
      );
    },
    async getSources(jurisdictionId) {
      return bundleFor(jurisdictionId)?.sources ?? [];
    },
  };
}
