import { describe, expect, it } from "vitest";

import { createContentRepository } from "../../src/data/content-repository.ts";
import { type QuestionNote, questionNoteSetSchema } from "../../src/domain/content/question-note.ts";
import type { Question } from "../../src/domain/content/schema.ts";
import { validateQuestionNotes } from "../../src/domain/content/validate-question-notes.ts";

const url = "https://zakon.rada.gov.ua/laws/show/8073-10";
const question: Question = { id: "ua:q:36-8", section: "36", number: 8, text: "Question", images: [], options: ["one", "two"], answer: 1 };
const note: QuestionNote = {
  questionId: question.id, kind: "law_changed", state: "human_review_pending", draftedAt: "2026-12-23",
  answerSnapshot: { option: 1, text: "one" },
  text: { uk: "Текст", ru: "Текст" },
  references: [{ sourceId: "ua:src:kuap", point: "122-4", url, edition: "2026-11-15" }],
};
const approved: QuestionNote = { ...note, state: "approved", reviewedBy: "Named reviewer", reviewedAt: "2026-12-24" };
const set = (value: unknown) => ({ schemaVersion: 1, jurisdictionId: "ua", notes: [value] });
const validate = (value: unknown, checkedBy: "agent" | "human" = "agent") => validateQuestionNotes(
  set(value),
  new Map([[question.id, question]]),
  new Map([["ua:src:kuap", { type: "law", reliability: "verified", edition: "2026-11-15", url }]]),
  new Map([["ua:src:kuap:122-4:2026-11-15", { url, checkedExcerpt: "text", checkedBy, ...(checkedBy === "human" ? { humanReviewer: "Named reviewer" } : {}) }]]),
);

describe("notes about changes of the law", () => {
  it("must match the official key and rest on a recorded norm", () => {
    expect(validate(note)).toEqual([]);
    expect(validate({ ...note, answerSnapshot: { option: 2, text: "two" } })).toContain("ua:q:36-8: note snapshot differs from the imported question key/text");
    expect(validate({ ...note, references: [{ ...note.references[0], point: "1" }] }).join()).toContain("absent from the verified-norm register");
  });

  it("are approved only by a named person, on a norm checked by a person", () => {
    expect(questionNoteSetSchema.safeParse(set({ ...note, state: "approved" })).success).toBe(false);
    expect(validate(approved).join()).toContain("not independently checked by a named human reviewer");
    expect(validate(approved, "human")).toEqual([]);
  });

  it("may be published without a reviewer's name, on a recorded norm and with a date", async () => {
    const published: QuestionNote = { ...note, state: "published", publishedAt: "2026-12-24" };
    expect(validate(published)).toEqual([]);
    expect(questionNoteSetSchema.safeParse(set({ ...note, state: "published" })).success).toBe(false);
    expect(validate({ ...published, references: [{ ...note.references[0], point: "1" }] }).join()).toContain("absent from the verified-norm register");
    const repository = createContentRepository([], {}, { ua: [published] });
    expect(Object.keys(await repository.getQuestionNotes({ jurisdictionId: "ua", categoryCode: "B" }, [question.id]))).toEqual([question.id]);
  });

  it("reach a learner only when approved or published, unless the build is made for drafts", async () => {
    const scope = { jurisdictionId: "ua", categoryCode: "B" };
    const read = (value: QuestionNote, includeDrafts: boolean) =>
      createContentRepository([], {}, { ua: [value] }, { includeDrafts }).getQuestionNotes(scope, [question.id]);
    expect(await read(note, false)).toEqual({});
    expect(Object.keys(await read(note, true))).toEqual([question.id]);
    expect(await read({ ...note, state: "rejected" }, true)).toEqual({});
    // The name of the reviewer stays in the repository.
    expect((await read(approved, false))[question.id]).toEqual({ kind: "law_changed", state: "approved", text: note.text, references: note.references });
  });
});
