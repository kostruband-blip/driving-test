import { existsSync, readFileSync, readdirSync } from "node:fs";

import { UI_LOCALES, slugOf } from "../src/domain/content/common.ts";
import { CONTEXT_SECTIONS, GLOBAL_SECTIONS, bankFile } from "../src/domain/navigation/sections.ts";

interface Item {
  id: string;
  kind?: string;
  categoryIds?: string[];
}

const contentDir = new URL("../content/", import.meta.url);

const readJson = <T>(path: string, fallback: T): T => {
  try {
    return JSON.parse(readFileSync(new URL(path, contentDir), "utf8")) as T;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return fallback;
    throw error;
  }
};

/** The topic and category of every question file of a jurisdiction. */
const questionSets = (jurisdictionId: string): { categoryId: string; topicId: string }[] => {
  const dir = new URL(`${jurisdictionId}/questions/`, contentDir);
  return existsSync(dir)
    ? readdirSync(dir).map((file) => readJson(`${jurisdictionId}/questions/${file}`, { categoryId: "", topicId: "" }))
    : [];
};

/** Every page that exists, so that each one is written to static HTML. */
export function prerenderPaths(): string[] {
  const jurisdictions = readdirSync(contentDir).map((id) =>
    readJson<{ id: string; categories: { code: string }[] }>(`${id}/jurisdiction.json`, { id, categories: [] }),
  );

  const paths = ["/"];
  for (const locale of UI_LOCALES) {
    paths.push(`/${locale}`);
    for (const section of GLOBAL_SECTIONS) paths.push(`/${locale}/${section}`);

    for (const jurisdiction of jurisdictions) {
      paths.push(`/${locale}/${jurisdiction.id}`);
      const topics = readJson<Item[]>(`${jurisdiction.id}/topics.json`, []);
      const directions = readJson<(Item & { topicIds: string[] })[]>(`${jurisdiction.id}/directions.json`, []);
      const groups = readJson<Item[]>(`${jurisdiction.id}/groups.json`, []);

      for (const category of jurisdiction.categories) {
        const base = `/${locale}/${jurisdiction.id}/${category.code.toLowerCase()}`;
        for (const section of CONTEXT_SECTIONS) paths.push(section ? `${base}/${section}` : base);

        const inCategory = new Set(
          topics.filter((t) => t.categoryIds?.includes(`${jurisdiction.id}:${category.code}`)).map((t) => t.id),
        );
        for (const id of inCategory) paths.push(`${base}/learn/topics/${slugOf(id)}`);
        for (const set of questionSets(jurisdiction.id)) {
          if (set.categoryId === `${jurisdiction.id}:${category.code}`) paths.push(`${base}/practice/topics/${slugOf(set.topicId)}`);
        }
        for (const direction of directions) {
          if (direction.topicIds.some((id) => inCategory.has(id))) paths.push(`${base}/learn/directions/${slugOf(direction.id)}`);
        }
        for (const group of groups) {
          if (group.kind === "sign") paths.push(`${base}/learn/signs/${slugOf(group.id)}`);
        }
      }
    }
  }
  return paths;
}

/** One data file per category that has questions; not a page, so it has no language. */
export function questionBankPaths(): string[] {
  return readdirSync(contentDir).flatMap((id) => {
    const { categories } = readJson<{ categories: { code: string }[] }>(`${id}/jurisdiction.json`, { categories: [] });
    const withQuestions = new Set(questionSets(id).map((set) => set.categoryId));
    return categories
      .filter(({ code }) => withQuestions.has(`${id}:${code}`))
      .map(({ code }) => `/bank/${bankFile({ jurisdictionId: id, categoryCode: code })}`);
  });
}
