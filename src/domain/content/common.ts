import { z } from "zod";

/** Interface languages that content labels must be translated into. */
export const UI_LOCALES = ["uk", "ru"] as const;
export type UiLocale = (typeof UI_LOCALES)[number];

export const localizedSchema = z.object({ uk: z.string().min(1), ru: z.string().min(1) });
export type Localized = z.infer<typeof localizedSchema>;

export const jurisdictionIdSchema = z.string().regex(/^[a-z]{2}(-[a-z0-9]{1,3})?$/);
/** "ua:t:pdr-16": every id starts with its jurisdiction. */
export const topicIdSchema = z.string().regex(/^[a-z]{2}(-[a-z0-9]{1,3})?:t:[a-z0-9-]+$/);
export const slugSchema = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
export const isoDateSchema = z.iso.date();
export const statusSchema = z.enum([
  "draft",
  "research_pending",
  "fact_check_pending",
  "human_review_pending",
  "approved",
  "published",
  "outdated",
  "suspended",
  "rejected",
]);

/** "ua:t:pdr-16" -> "pdr-16". Used as the URL segment. */
export const slugOf = (id: string): string => id.slice(id.lastIndexOf(":") + 1);
