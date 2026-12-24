import { z } from "zod";

import { isoDateSchema, localizedSchema } from "./common.ts";
import { officialRefSchema } from "./schema.ts";

/**
 * A short warning shown with a question after it was answered: the official key is kept,
 * and the note says how it differs from the law in force. It never changes the question.
 */
export const questionNoteSchema = z.object({
  questionId: z.string().regex(/^ua:q:\d+(?:\.\d+)?-\d+$/),
  /** `key_clarified`: the key is defensible, but another option also looks right. `real_life_differs`: following the key in real life could do harm. */
  kind: z.enum(["law_changed", "key_disputed", "key_clarified", "real_life_differs"]),
  /** `published`: shown by a decision of the project owner; it does not claim a specialist's review. */
  state: z.enum(["draft", "human_review_pending", "published", "approved", "rejected"]),
  draftedAt: isoDateSchema,
  /** The key the note talks about: a new import with another key must not keep the note. */
  answerSnapshot: z.object({ option: z.number().int().positive(), text: z.string().min(1) }).strict(),
  text: localizedSchema,
  /** The edition of each cited source is part of the reference: a note may rest on several acts. */
  references: z.array(officialRefSchema.extend({ edition: isoDateSchema }).strict()).min(1),
  reviewedBy: z.string().min(1).optional(),
  reviewedAt: isoDateSchema.optional(),
  publishedAt: isoDateSchema.optional(),
}).strict().superRefine((note, ctx) => {
  if (note.state === "approved" && (!note.reviewedBy || !note.reviewedAt)) {
    ctx.addIssue({ code: "custom", path: ["reviewedBy"], message: "approved note requires a named reviewer and date" });
  }
  if (note.state === "published" && !note.publishedAt) {
    ctx.addIssue({ code: "custom", path: ["publishedAt"], message: "published note requires a date" });
  }
});

export const questionNoteSetSchema = z.object({
  schemaVersion: z.literal(1),
  jurisdictionId: z.literal("ua"),
  notes: z.array(questionNoteSchema),
}).strict().superRefine((set, ctx) => {
  const ids = new Set<string>();
  for (const [index, note] of set.notes.entries()) {
    if (ids.has(note.questionId)) ctx.addIssue({ code: "custom", path: ["notes", index], message: "duplicate question note" });
    ids.add(note.questionId);
  }
});

export type QuestionNote = z.infer<typeof questionNoteSchema>;
