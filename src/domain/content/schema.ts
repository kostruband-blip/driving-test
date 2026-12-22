import { z } from "zod";

import { examGroupSchema, examProfileSchema } from "../exam/profile.ts";
import { isoDateSchema, jurisdictionIdSchema, localizedSchema } from "./common.ts";

export const sourceSchema = z.object({
  id: z.string(),
  jurisdictionId: jurisdictionIdSchema,
  type: z.enum(["law", "official_body", "official_guide", "official_clarification", "independent"]),
  title: z.string().min(1),
  url: z.url({ protocol: /^https$/ }),
  publisher: z.string().min(1),
  publishedAt: isoDateSchema.optional(),
  edition: isoDateSchema.optional(),
  retrievedAt: isoDateSchema,
  reliability: z.enum(["verified", "unverified"]),
});

export const officialRefSchema = z.object({
  sourceId: z.string(),
  point: z.string().min(1),
  url: z.url({ protocol: /^https$/ }),
});

export const topicSchema = z.object({
  id: z.string(),
  jurisdictionId: jurisdictionIdSchema,
  categoryIds: z.array(z.string()).min(1),
  kind: z.enum(["rules_chapter", "exam_block"]),
  number: z.number().int().positive().optional(),
  examGroup: examGroupSchema.optional(),
  title: localizedSchema,
  order: z.number().int(),
  officialRef: officialRefSchema.optional(),
});

/** A learner-friendly grouping of topics ("intersections", "overtaking", ...). */
export const directionSchema = z.object({
  id: z.string(),
  jurisdictionId: jurisdictionIdSchema,
  order: z.number().int(),
  title: localizedSchema,
  icon: z.string(),
  topicIds: z.array(z.string()).min(1),
  /** Directions that have their own section open it instead of a topic list. */
  section: z.enum(["signs", "markings"]).optional(),
});

/** Groups of road signs or markings as defined by the rules. */
export const elementGroupSchema = z.object({
  id: z.string(),
  jurisdictionId: jurisdictionIdSchema,
  kind: z.enum(["sign", "marking"]),
  code: z.string().min(1),
  title: localizedSchema,
  order: z.number().int(),
  officialRef: officialRefSchema,
});

export const contentBundleSchema = z.object({
  jurisdictionId: jurisdictionIdSchema,
  sources: z.array(sourceSchema),
  topics: z.array(topicSchema),
  directions: z.array(directionSchema),
  groups: z.array(elementGroupSchema),
  examProfiles: z.array(examProfileSchema),
});

export type Source = z.infer<typeof sourceSchema>;
export type OfficialRef = z.infer<typeof officialRefSchema>;
export type Topic = z.infer<typeof topicSchema>;
export type Direction = z.infer<typeof directionSchema>;
export type ElementGroup = z.infer<typeof elementGroupSchema>;
export type ContentBundle = z.infer<typeof contentBundleSchema>;
