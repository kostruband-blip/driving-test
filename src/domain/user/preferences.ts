import { z } from "zod";

import { UI_LOCALES, jurisdictionIdSchema } from "../content/common.ts";

export const preferencesSchema = z.object({
  locale: z.enum(UI_LOCALES).optional(),
  jurisdictionId: jurisdictionIdSchema.optional(),
  categoryCode: z.string().optional(),
});
export type Preferences = z.infer<typeof preferencesSchema>;
