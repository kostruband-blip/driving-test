import { z } from "zod";

import { topicIdSchema } from "../content/common.ts";

/** Questions the learner marked with a star. */
export const favoritesSchema = z.object({
  questions: z.record(z.string(), z.object({ topicId: topicIdSchema, addedAt: z.iso.datetime() }).strict()),
}).strict();
export type Favorites = z.infer<typeof favoritesSchema>;

export const emptyFavorites = (): Favorites => ({ questions: {} });

export function toggleFavorite(favorites: Favorites, questionId: string, topicId: string, at: Date): Favorites {
  const { [questionId]: existing, ...rest } = favorites.questions;
  return { questions: existing ? rest : { ...rest, [questionId]: { topicId, addedAt: at.toISOString() } } };
}

/** The most recently starred question comes first. */
export const favoriteIds = (favorites: Favorites): string[] =>
  Object.entries(favorites.questions)
    .sort(([, a], [, b]) => b.addedAt.localeCompare(a.addedAt))
    .map(([id]) => id);
