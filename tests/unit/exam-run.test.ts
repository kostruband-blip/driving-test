import { describe, expect, it } from "vitest";

import {
  answerExamRun,
  createExamRun,
  examDurationSeconds,
  finishExamRun,
  flattenQuestionSets,
  nextUnanswered,
  pauseExamRun,
  remainingExamSeconds,
  resumeExamRun,
} from "../../src/domain/exam/run.ts";
import { staticContent } from "../../src/data/static-content.ts";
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

  it("stops the clock during a pause and does not count it as exam time", () => {
    const at = (time: string) => new Date(`2026-12-22T${time}Z`);
    const run = createExamRun(pool, { id: "run-pause", jurisdictionId: "ua", categoryCode: "B", questionCount: 20, timeLimitSec: 1200, maxMistakes: 2, now, random: () => 0.5 });
    const paused = pauseExamRun(run, at("10:05:00"));
    // An hour later the same fifteen minutes are left, and nothing can be answered meanwhile.
    expect(remainingExamSeconds(paused, at("11:05:00"))).toBe(900);
    expect(answerExamRun(paused, pool.find(({ question }) => question.id === run.items[0]!.questionId)!.question, 1, at("11:05:00"))).toEqual(paused);
    const resumed = resumeExamRun(paused, at("11:05:00"));
    expect(resumed.pausedAt).toBeUndefined();
    expect(remainingExamSeconds(resumed, at("11:06:00"))).toBe(840);
    expect(examDurationSeconds(finishExamRun(resumed, at("11:06:00")))).toBe(360);
    // Time that has run out cannot be stopped.
    expect(pauseExamRun(run, at("10:30:00"))).toEqual(run);
  });

  it("leads from question to question and back to the skipped ones", () => {
    let run = createExamRun(pool, { id: "run-skip", jurisdictionId: "ua", categoryCode: "B", questionCount: 3, timeLimitSec: 1200, maxMistakes: 2, now, random: () => 0.5 });
    const answer = (index: number) => {
      run = answerExamRun(run, pool.find(({ question }) => question.id === run.items[index]!.questionId)!.question, 1, now);
    };
    expect(nextUnanswered(run, 0)).toBe(1);
    answer(1);
    expect(nextUnanswered(run, 0)).toBe(2);
    answer(2);
    expect(nextUnanswered(run, 2)).toBe(0);
    expect(nextUnanswered(run, 0)).toBeNull();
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

  it("draws the official number of questions from every block of the real bank", async () => {
    const scope = { jurisdictionId: "ua", categoryCode: "B" };
    const { topics, examProfile } = await staticContent.getScopeContent(scope);
    const bank = flattenQuestionSets(await staticContent.getQuestionSets(scope), "ua", "B", topics);
    expect(bank.every((entry) => entry.group)).toBe(true);
    const groups = new Map(bank.map((entry) => [entry.question.id, entry.group]));
    const composition = examProfile!.composition!.groups!;
    const args = { ...scope, questionCount: 20, timeLimitSec: 1200, maxMistakes: 2, now };
    const run = createExamRun(bank, { ...args, id: "blocks", composition });
    const drawn = composition.map(({ group }) => [group, run.items.filter((item) => groups.get(item.questionId) === group).length]);
    expect(Object.fromEntries(drawn)).toEqual({ rules: 10, safety: 4, vehicle: 4, firstAid: 2 });
    expect(new Set(run.items.map((item) => item.questionId)).size).toBe(20);
    expect(() => createExamRun(bank, { ...args, id: "short", composition: [{ group: "firstAid", count: 1000 }] })).toThrow(/block "firstAid"/);
  });
});
