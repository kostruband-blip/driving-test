import { describe, expect, it } from "vitest";

import type { ExamRun } from "@/domain/exam/run";
import { type CardDeck, emptyCardDeck, rateCard } from "@/domain/learning/cards";
import { emptyQuestionProgress } from "@/domain/progress/questions";
import { assessReadiness, passChance, studyPlan, weakTopics } from "@/domain/progress/readiness";
import { answerInTopic, emptyTopicRuns, restartTopic, unfinishedTopic } from "@/domain/progress/topic-runs";

const run = (day: number, correct: number) => ({
  id: `run-${day}`, status: "completed", questionCount: 20, maxMistakes: 2,
  items: Array.from({ length: 20 }, (_, index) => ({ questionId: `q-${index}` })),
  finishedAt: `2026-12-${String(day).padStart(2, "0")}T10:00:00.000Z`,
  result: { passed: correct >= 18, correct, mistakes: 20 - correct, unanswered: 0, reason: correct >= 18 ? "passed" : "mistakes" },
}) as unknown as ExamRun;

const record = (topicId: string, right: boolean) => ({
  topicId, attempts: 1, correctAttempts: Number(right), incorrectAttempts: Number(!right), consecutiveCorrect: Number(right),
  lastWasCorrect: right, lastChoice: 1, lastAnsweredAt: "2026-12-20T10:00:00.000Z",
});
const progressOf = (rows: [string, boolean][]) =>
  ({ ...emptyQuestionProgress(), questions: Object.fromEntries(rows.map(([topicId, right], index) => [`q-${index}`, record(topicId, right)])) }) as never;

describe("readiness", () => {
  it("promises nothing before three practice exams", () => {
    expect(assessReadiness([])).toMatchObject({ level: "unknown", averageMistakes: null });
    expect(assessReadiness([run(1, 20), run(2, 20)])).toMatchObject({ level: "unknown", passOfTen: null, passed: 2 });
  });

  it("looks at the latest exams first", () => {
    expect(assessReadiness([run(1, 5), run(2, 19), run(3, 20), run(4, 18)])).toMatchObject({ level: "ready", passed: 3, exams: 4 });
    expect(assessReadiness([run(1, 19), run(2, 19), run(3, 12)]).level).toBe("close");
    expect(assessReadiness([run(1, 8), run(2, 9), run(3, 12)]).level).toBe("notYet");
  });

  it("estimates the chance of passing", () => {
    expect(passChance(0.95, 20, 2)).toBeCloseTo(0.9245, 3);
    expect(passChance(0.5, 20, 2)).toBeLessThan(0.001);
  });

  it("names a topic weak only after several answers", () => {
    const rows: [string, boolean][] = [...Array<[string, boolean]>(4).fill(["ua:t:a", false]), ...Array<[string, boolean]>(5).fill(["ua:t:b", true]), ["ua:t:b", false]];
    expect(weakTopics(progressOf(rows))).toEqual([{ topicId: "ua:t:b", answered: 6, wrong: 1 }]);
  });
});

describe("the plan for today", () => {
  const now = new Date("2026-12-20T12:00:00.000Z");
  const base = { cards: { cards: {} } as never, runs: emptyTopicRuns(), history: [], counts: { "ua:t:a": 10 }, now };

  it("offers an exam at first: new questions come with the lesson", () => {
    expect(studyPlan({ ...base, progress: progressOf([]) }).map((step) => step.kind)).toEqual(["exam"]);
    expect(studyPlan({ ...base, progress: progressOf([]), counts: {} })).toEqual([]);
  });

  it("puts mistakes and the unfinished topic first and leaves out a second exam of the day", () => {
    const runs = answerInTopic(emptyTopicRuns(), "ua:t:a", "q-0", 1, now);
    const missed = rateCard(emptyCardDeck(), "q-0", "ua:t:a", "again", now);
    const plan = (cards: CardDeck) => studyPlan({ ...base, cards, progress: progressOf([["ua:t:a", false]]), runs, history: [run(20, 20)] });
    expect(plan(missed)).toEqual([{ kind: "errors", count: 1 }, { kind: "resume", topicId: "ua:t:a", done: 1, total: 10 }]);
    // Put right once: the mistake waits for tomorrow.
    expect(plan(rateCard(missed, "q-0", "ua:t:a", "good", now))).toEqual([{ kind: "resume", topicId: "ua:t:a", done: 1, total: 10 }]);
  });
});

it("a pass through a topic is kept until it is finished or started again", () => {
  const at = new Date("2026-12-20T12:00:00.000Z");
  const runs = answerInTopic(answerInTopic(emptyTopicRuns(), "ua:t:a", "q-1", 2, at), "ua:t:a", "q-2", 1, at);
  expect(runs.topics["ua:t:a"]!.answers).toEqual({ "q-1": 2, "q-2": 1 });
  expect(unfinishedTopic(runs, { "ua:t:a": 3 })).toEqual({ topicId: "ua:t:a", done: 2, total: 3 });
  expect(unfinishedTopic(runs, { "ua:t:a": 2 })).toBeNull();
  expect(restartTopic(runs, "ua:t:a")).toEqual(emptyTopicRuns());
});
