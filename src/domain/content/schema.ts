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
  /** Where the material came from, when it was not fetched from `url`. */
  notes: z.string().optional(),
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
  /** The block of the exam its questions are drawn for. */
  examGroup: examGroupSchema.optional(),
  /** True when no official source names the block: the project chose the closest one. */
  examGroupAssumed: z.literal(true).optional(),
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

/** A picture of a question. The file is in public/; the path is relative to the site root. */
export const questionImageSchema = z.object({
  src: z.string().regex(/^media\/[a-z0-9-]+\/q\/[0-9a-f]{16}\.webp$/),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

export const questionSchema = z
  .object({
    id: z.string(),
    /** Section and number in the official bank, e.g. "16.1" and 34. */
    section: z.string().regex(/^\d+(\.\d+)?$/),
    number: z.number().int().positive(),
    text: z.string().min(1),
    images: z.array(questionImageSchema),
    /** Always shown in this order: some options refer to others by their number. */
    options: z.array(z.string().min(1)).min(2).max(5),
    /** 1-based number of the correct option. */
    answer: z.number().int().positive(),
  })
  .refine((question) => question.answer <= question.options.length, { message: "answer is not one of the options" });

/** The questions of one topic, in the language of the jurisdiction. */
export const questionSetSchema = z.object({
  jurisdictionId: jurisdictionIdSchema,
  categoryId: z.string(),
  topicId: z.string(),
  sourceId: z.string(),
  questions: z.array(questionSchema).min(1),
});

export const contentBundleSchema = z.object({
  jurisdictionId: jurisdictionIdSchema,
  sources: z.array(sourceSchema),
  topics: z.array(topicSchema),
  directions: z.array(directionSchema),
  groups: z.array(elementGroupSchema),
  examProfiles: z.array(examProfileSchema),
  questionSets: z.array(questionSetSchema),
});

export type Source = z.infer<typeof sourceSchema>;
export type OfficialRef = z.infer<typeof officialRefSchema>;
export type Topic = z.infer<typeof topicSchema>;
export type Direction = z.infer<typeof directionSchema>;
export type ElementGroup = z.infer<typeof elementGroupSchema>;
export type Question = z.infer<typeof questionSchema>;
export type QuestionSet = z.infer<typeof questionSetSchema>;
export type ContentBundle = z.infer<typeof contentBundleSchema>;
