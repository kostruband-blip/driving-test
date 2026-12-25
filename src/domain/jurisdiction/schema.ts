import { z } from "zod";

import { jurisdictionIdSchema, localizedSchema } from "../content/common.ts";

export const categorySchema = z.object({
  /** Category code as written in the law of the jurisdiction, e.g. "B". */
  code: z.string().regex(/^[A-Z][A-Z0-9]{0,3}$/),
  name: localizedSchema,
  status: z.enum(["active", "planned"]),
});

export const jurisdictionSchema = z.object({
  id: jurisdictionIdSchema,
  countryCode: z.string().regex(/^[A-Z]{2}$/),
  type: z.enum(["national", "state", "region"]),
  countryName: localizedSchema,
  /** Name of the legal area inside the country, e.g. "whole country" or a state name. */
  regionName: localizedSchema,
  /** Language of the learning material. Independent of the interface language. */
  contentLanguage: z.string().min(2),
  drivingSide: z.enum(["right", "left"]),
  status: z.enum(["active", "planned"]),
  order: z.number().int(),
  categories: z.array(categorySchema).min(1),
});

export type Category = z.infer<typeof categorySchema>;
export type Jurisdiction = z.infer<typeof jurisdictionSchema>;

/** The pair every piece of learning content and progress belongs to. */
export interface Scope {
  jurisdictionId: string;
  categoryCode: string;
}

/** The single learning context published by the current Ukraine-only app. */
export const PUBLIC_SCOPE = { jurisdictionId: "ua", categoryCode: "B" } as const;

export const scopeKey = (scope: Scope): string => `${scope.jurisdictionId}-${scope.categoryCode}`;
export const categoryId = (scope: Scope): string => `${scope.jurisdictionId}:${scope.categoryCode}`;
