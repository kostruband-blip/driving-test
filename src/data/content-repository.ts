import type { ContentBundle, Direction, ElementGroup, Source, Topic } from "../domain/content/schema.ts";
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
}

/** Every read names a jurisdiction, so content of different countries cannot mix. */
export interface ContentRepository {
  getScopeContent(scope: Scope): Promise<ScopeContent>;
  getSources(jurisdictionId: string): Promise<Source[]>;
}

const byOrder = <T extends { order: number }>(items: T[]) => [...items].sort((a, b) => a.order - b.order);

export function createContentRepository(bundles: readonly ContentBundle[]): ContentRepository {
  const bundleFor = (jurisdictionId: string) => bundles.find((b) => b.jurisdictionId === jurisdictionId);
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
      };
    },
    async getSources(jurisdictionId) {
      return bundleFor(jurisdictionId)?.sources ?? [];
    },
  };
}
