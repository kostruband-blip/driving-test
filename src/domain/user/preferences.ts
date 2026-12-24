import { z } from "zod";

import { UI_LOCALES, jurisdictionIdSchema } from "../content/common.ts";

export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

export const preferencesSchema = z.object({
  locale: z.enum(UI_LOCALES).optional(),
  jurisdictionId: jurisdictionIdSchema.optional(),
  categoryCode: z.string().optional(),
  theme: z.enum(THEMES).optional(),
  /** Day of the real exam, "2027-01-15"; null once the learner has removed it. */
  examDate: z.iso.date().nullable().optional(),
  /** Keys 1–5 and Enter while answering; on unless switched off. */
  answerKeys: z.boolean().optional(),
});
export type Preferences = z.infer<typeof preferencesSchema>;
