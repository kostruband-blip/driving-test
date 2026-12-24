import { describe, expect, it } from "vitest";

import { memoryStore } from "@/data/key-value-store";
import { createUserRepositories } from "@/data/user-repositories";
import { optionOrder, renumberOptions, shownNumber } from "@/domain/content/option-order";
import type { Question } from "@/domain/content/schema";
import { createExamRun, finishExamRun } from "@/domain/exam/run";
import { emptyCardDeck, openMistakes, rateCard } from "@/domain/learning/cards";
import { LESSON_SIZE, buildLesson } from "@/domain/learning/lesson";
import type { PoolItem } from "@/domain/learning/training";
import { addToDay, dayKey, daysBetween, emptyDayHistory, latestDays, studyStreak } from "@/domain/progress/days";
import { examPlan, todayCounts } from "@/domain/progress/exam-plan";
import { emptyQuestionProgress } from "@/domain/progress/questions";
import { seededRandom } from "@/domain/random";
import { search, toEntry } from "@/domain/search/match";

const UA = { jurisdictionId: "ua", categoryCode: "B" };
const at = (day: number, hour = 10) => new Date(2026, 11, day, hour);
const pool: PoolItem[] = Array.from({ length: 60 }, (_, index) => ({
  topicId: `ua:t:pdr-${1 + Math.floor(index / 20)}`,
  question: { id: `ua:q:1-${index + 1}`, section: "1", number: index + 1, text: "?", images: [], options: ["A", "B", "C"], answer: 1 } satisfies Question,
}));

describe("shuffled options", () => {
  it("keep every option once and the same order for the same visit", () => {
    const question = { options: ["Так", "Ні", "Іноді", "Ніколи"] };
    const order = optionOrder(question, seededRandom("7"));
    expect([...order].sort()).toEqual([1, 2, 3, 4]);
    expect(optionOrder(question, seededRandom("7"))).toEqual(order);
    expect(new Set(Array.from({ length: 30 }, (_, seed) => optionOrder(question, seededRandom(String(seed))).join())).size).toBeGreaterThan(5);
  });

  it("stay as printed when they refer to each other", () => {
    for (let seed = 0; seed < 20; seed++) expect(optionOrder({ options: ["Перше", "Друге", "Відповіді 1 і 2"] }, seededRandom(String(seed)))).toEqual([1, 2, 3]);
  });

  it("have the numbers in explanations follow them", () => {
    const order = [3, 1, 2];
    expect(shownNumber(3, order)).toBe(1);
    expect(renumberOptions("Варіант 3 правильний, а варіанти 1 і 2 ні.", order)).toBe("Варіант 1 правильний, а варіанти 2 і 3 ні.");
    expect(renumberOptions("Обирайте варіант 1. Далі текст.", order)).toBe("Обирайте варіант 2. Далі текст.");
    expect(renumberOptions("Швидкість 3 км, пункт 2.1, варіант 1", order)).toBe("Швидкість 3 км, пункт 2.1, варіант 2");
  });
});

describe("days", () => {
  it("count calendar days where the learner is", () => {
    expect(dayKey(at(23, 23))).toBe("2026-12-23");
    expect(daysBetween("2026-12-23", "2027-01-02")).toBe(10);
  });

  it("keep a row of days unbroken until the end of the next one", () => {
    let history = emptyDayHistory();
    for (const day of [18, 20, 21, 22]) history = addToDay(history, at(day), { answers: 1, correct: 1 });
    expect(studyStreak(history, at(23))).toBe(3);
    expect(studyStreak(addToDay(history, at(23), { cards: 1 }), at(23))).toBe(4);
    expect(studyStreak(history, at(24))).toBe(0);
    expect(latestDays(history, at(23), 3).map(({ key, day }) => [key, day.answers])).toEqual([["2026-12-23", 0], ["2026-12-22", 1], ["2026-12-21", 1]]);
  });
});

describe("the plan up to the exam", () => {
  const plan = (unseen: number, date: string, history = emptyDayHistory(), newToday = 0) => examPlan({ due: 0, seen: 0, unseen, newToday }, history, date, at(23));

  it("spreads new questions and leaves the last days for repetition", () => {
    expect(plan(1762, "2027-01-22")).toMatchObject({ verdict: "start", daysLeft: 30, newPerDay: 66 });
    expect(plan(100, "2026-12-28")).toMatchObject({ daysLeft: 5, newPerDay: 20 });
    // What is done today does not make the goal of the day smaller.
    expect(plan(1702, "2027-01-22", emptyDayHistory(), 60).newPerDay).toBe(66);
  });

  it("says honestly when there is no time", () => {
    expect(plan(1762, "2026-12-26").verdict).toBe("tooMuch");
    expect(plan(10, "2026-12-22").verdict).toBe("past");
    expect(plan(10, "2026-12-23").verdict).toBe("today");
    expect(plan(0, "2027-01-22").verdict).toBe("allSeen");
  });

  it("compares the plan with the pace of the last week", () => {
    const history = (fresh: number) => [20, 21, 22].reduce((all, day) => addToDay(all, at(day), { answers: fresh, fresh }), emptyDayHistory());
    expect(plan(1000, "2027-01-22", history(40))).toMatchObject({ verdict: "onTime", pace: 40 });
    expect(plan(1000, "2027-01-22", history(10))).toMatchObject({ verdict: "behind", pace: 10 });
    expect(todayCounts(emptyCardDeck(), history(10), 100, at(22))).toMatchObject({ unseen: 100, newToday: 10 });
  });
});

describe("a lesson", () => {
  const lesson = (deck = emptyCardDeck(), now = at(23)) => buildLesson(pool, deck, emptyQuestionProgress(), now, seededRandom("1"));

  it("begins with new questions in the order of the topics", () => {
    const first = lesson();
    expect(first).toMatchObject({ due: 0, fresh: LESSON_SIZE });
    expect([...first.ids].sort()).toEqual(pool.slice(0, LESSON_SIZE).map((item) => item.question.id).sort());
  });

  it("mixes repetitions with new questions and repeats nothing", () => {
    const deck = pool.slice(0, 30).reduce((all, item) => rateCard(all, item.question.id, item.topicId, "again", at(22)), emptyCardDeck());
    const mixed = lesson(deck);
    expect(mixed).toMatchObject({ due: 12, fresh: 8 });
    expect(new Set(mixed.ids).size).toBe(LESSON_SIZE);
  });

  it("is only repetition when nothing new is left, and empty when nothing is due", () => {
    const deck = pool.reduce((all, item) => rateCard(all, item.question.id, item.topicId, "good", at(1)), emptyCardDeck());
    expect(lesson(deck, at(20))).toMatchObject({ due: LESSON_SIZE, weak: 0, fresh: 0 });
    expect(lesson(deck, at(2)).ids).toEqual([]);
  });
});

describe("saved answers", () => {
  it("move the schedule and the history of the day together", async () => {
    const { questionProgress, cards, days, examRuns } = createUserRepositories(memoryStore());
    await questionProgress.recordAnswer(UA, "ua:q:1-1", "ua:t:pdr-1", 2, false, at(22));
    await questionProgress.recordAnswer(UA, "ua:q:1-1", "ua:t:pdr-1", 1, true, at(22, 11));
    expect(openMistakes((await cards.load(UA)).value)).toEqual(["ua:q:1-1"]);
    expect((await days.load(UA)).value.days["2026-12-22"]).toEqual({ answers: 2, correct: 1, fresh: 1, cards: 0, exams: 0, passed: 0 });

    const run = finishExamRun(createExamRun(pool.map(({ question }) => ({ question, ...UA })), { id: "run", ...UA, questionCount: 2, timeLimitSec: 60, maxMistakes: 0, now: at(23) }), at(23));
    await examRuns.save(UA, run);
    // The same finished exam is written again after a reload; it counts once.
    await examRuns.save(UA, run);
    expect((await days.load(UA)).value.days["2026-12-23"]).toMatchObject({ exams: 1, passed: 0 });
  });
});

describe("search", () => {
  const entries = [
    toEntry("tram", "16.2-18 Хто має перевагу: трамвай чи автомобіль?"),
    toEntry("sign", "3.34 Зупинку заборонено", "Не можна зупиняти трамвай"),
    toEntry("other", "33-4 Об'їзд перешкоди"),
  ];

  it("finds words in any case and form, numbers exactly", () => {
    expect(search(entries, "ТРАМВАЯ")).toEqual(["tram", "sign"]);
    expect(search(entries, "об’їзд")).toEqual(["other"]);
    expect(search(entries, "3.34")).toEqual(["sign"]);
    expect(search(entries, "16.2")).toEqual(["tram"]);
    expect(search(entries, "3")).toEqual([]);
  });

  it("asks for every word", () => {
    expect(search(entries, "трамвай перевага")).toEqual(["tram"]);
    expect(search(entries, "трамвай літак")).toEqual([]);
  });
});
