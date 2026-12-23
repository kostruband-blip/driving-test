import { describe, expect, it } from "vitest";

import { answerExamRun, createExamRun, finishExamRun, remainingExamSeconds, toggleExamReview } from "../../src/domain/exam/run.ts";
import type { Question } from "../../src/domain/content/schema.ts";

const makeQuestion = (number: number, answer = 2): Question => ({
  id: `ua:q:1-${number}`, section: "1", number, text: `Question ${number}`, images: [],
  options: ["A", "B", "C"], answer,
});
const now = new Date("2026-12-22T10:00:00Z");
const pool = Array.from({ length: 25 }, (_, index) => ({ question: makeQuestion(index + 1), jurisdictionId: "ua", categoryCode: "B" }));

describe("practice exam engine", () => {
  it("selects unique questions, shuffles option order and stores a deadline", () => {
    const run = createExamRun(pool, { id: "run-1", jurisdictionId: "ua", categoryCode: "B", questionCount: 20, timeLimitSec: 1200, maxMistakes: 2, now, random: () => 0.5 });
    expect(run.items).toHaveLength(20);
    expect(new Set(run.items.map((item) => item.questionId)).size).toBe(20);
    expect(run.deadlineAt).toBe("2026-12-22T10:20:00.000Z");
    expect(remainingExamSeconds(run, new Date("2026-12-22T10:00:30Z"))).toBe(1170);
  });

  it("stores and toggles a review flag per question", () => {
    const run = createExamRun(pool, { id: "run-review", jurisdictionId: "ua", categoryCode: "B", questionCount: 20, timeLimitSec: 1200, maxMistakes: 2, now, random: () => 0.5 });
    const id = run.items[0]!.questionId;
    expect(run.items[0]!.markedForReview).toBe(false);
    const marked = toggleExamReview(run, id);
    expect(marked.items[0]!.markedForReview).toBe(true);
    expect(toggleExamReview(marked, id).items[0]!.markedForReview).toBe(false);
  });

  it("grades answers against the original key after display-order randomization", () => {
    const run = createExamRun(pool, { id: "run-2", jurisdictionId: "ua", categoryCode: "B", questionCount: 20, timeLimitSec: 1200, maxMistakes: 2, now, random: () => 0.31 });
    const item = run.items[0]!;
    const question = pool.find((candidate) => candidate.question.id === item.questionId)!.question;
    const displayedCorrect = item.optionOrder.indexOf(question.answer) + 1;
    const answered = answerExamRun(run, question, displayedCorrect, now);
    expect(answered.items[0]!.isCorrect).toBe(true);
    expect(answerExamRun(answered, question, displayedCorrect, now)).toEqual(answered);
    const wrongDisplayOption = displayedCorrect === 1 ? 2 : 1;
    expect(answerExamRun(answered, question, wrongDisplayOption, now).items[0]!.isCorrect).toBe(false);
  });

  it("fails an incomplete early submission and expires the timer as a fail", () => {
    const run = createExamRun(pool, { id: "run-3", jurisdictionId: "ua", categoryCode: "B", questionCount: 20, timeLimitSec: 1200, maxMistakes: 2, now, random: () => 0.5 });
    expect(finishExamRun(run, now).result).toMatchObject({ passed: false, unanswered: 20, reason: "unanswered" });
    expect(answerExamRun(run, pool[0]!.question, 1, new Date("2026-12-22T10:21:00Z")).result?.reason).toBe("time");
  });

  it("does not let a late manual submission pass after the deadline", () => {
    const run = createExamRun(pool, { id: "run-late", jurisdictionId: "ua", categoryCode: "B", questionCount: 20, timeLimitSec: 60, maxMistakes: 20, now, random: () => 0.5 });
    expect(finishExamRun(run, new Date("2026-12-22T10:01:01Z")).result).toMatchObject({ passed: false, reason: "time" });
  });

  it("refuses to fabricate the requested sample when the eligible pool is too small", () => {
    expect(() => createExamRun(pool.slice(0, 3), { id: "small", jurisdictionId: "ua", categoryCode: "B", questionCount: 20, timeLimitSec: 1200, maxMistakes: 2, now, random: () => 0.5 })).toThrow(/only 3 are eligible/);
    expect(() => createExamRun(pool, { id: "foreign", jurisdictionId: "br", categoryCode: "B", questionCount: 20, timeLimitSec: 1200, maxMistakes: 2, now, random: () => 0.5 })).toThrow(/only 0 are eligible/);
  });
});
