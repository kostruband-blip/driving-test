import type { Jurisdiction } from "../jurisdiction/schema.ts";
import type { ContentBundle } from "./schema.ts";

/**
 * Cross-file invariants of one jurisdiction. Returns human-readable problems;
 * an empty list means the bundle is consistent and self-contained.
 */
export function validateBundle(jurisdiction: Jurisdiction, bundle: ContentBundle): string[] {
  const problems: string[] = [];
  const jur = jurisdiction.id;
  const prefix = `${jur}:`;
  const categoryIds = new Set(jurisdiction.categories.map((c) => `${jur}:${c.code}`));

  if (bundle.jurisdictionId !== jur) problems.push(`bundle belongs to ${bundle.jurisdictionId}, not ${jur}`);

  const all = [...bundle.sources, ...bundle.topics, ...bundle.directions, ...bundle.groups, ...bundle.examProfiles];
  const seen = new Set<string>();
  for (const item of all) {
    if (!item.id.startsWith(prefix)) problems.push(`${item.id}: id must start with "${prefix}"`);
    if (seen.has(item.id)) problems.push(`${item.id}: duplicate id`);
    seen.add(item.id);
    if (item.jurisdictionId !== jur) problems.push(`${item.id}: wrong jurisdictionId ${item.jurisdictionId}`);
  }

  const sourceIds = new Set(bundle.sources.map((s) => s.id));
  const topicIds = new Set(bundle.topics.map((t) => t.id));

  for (const topic of bundle.topics) {
    for (const id of topic.categoryIds) {
      if (!categoryIds.has(id)) problems.push(`${topic.id}: unknown category ${id}`);
    }
    if (topic.officialRef && !sourceIds.has(topic.officialRef.sourceId)) {
      problems.push(`${topic.id}: unknown source ${topic.officialRef.sourceId}`);
    }
  }
  for (const direction of bundle.directions) {
    for (const id of direction.topicIds) {
      if (!topicIds.has(id)) problems.push(`${direction.id}: unknown topic ${id}`);
    }
  }
  for (const group of bundle.groups) {
    if (!sourceIds.has(group.officialRef.sourceId)) {
      problems.push(`${group.id}: unknown source ${group.officialRef.sourceId}`);
    }
  }
  const topicById = new Map(bundle.topics.map((t) => [t.id, t]));
  const sets = new Set<string>();
  for (const set of bundle.questionSets) {
    const name = `questions of ${set.topicId}`;
    if (set.jurisdictionId !== jur) problems.push(`${name}: wrong jurisdictionId ${set.jurisdictionId}`);
    if (!topicById.get(set.topicId)?.categoryIds.includes(set.categoryId)) {
      problems.push(`${name}: no such topic in category ${set.categoryId}`);
    }
    if (!sourceIds.has(set.sourceId)) problems.push(`${name}: unknown source ${set.sourceId}`);
    const key = `${set.categoryId} ${set.topicId}`;
    if (sets.has(key)) problems.push(`${name}: more than one set for ${set.categoryId}`);
    sets.add(key);
    for (const question of set.questions) {
      if (!question.id.startsWith(`${prefix}q:`)) problems.push(`${question.id}: id must start with "${prefix}q:"`);
      if (seen.has(question.id)) problems.push(`${question.id}: duplicate id`);
      seen.add(question.id);
    }
  }
  for (const profile of bundle.examProfiles) {
    if (!categoryIds.has(profile.categoryId)) problems.push(`${profile.id}: unknown category ${profile.categoryId}`);
    for (const id of profile.sourceIds) {
      if (!sourceIds.has(id)) problems.push(`${profile.id}: unknown source ${id}`);
    }
  }
  return problems;
}
