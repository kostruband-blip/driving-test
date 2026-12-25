import { describe, expect, it } from "vitest";

import { parseBackup } from "@/data/backup";
import { type KeyValueStore, memoryStore } from "@/data/key-value-store";
import { KEYS, createUserRepositories } from "@/data/user-repositories";
import type { Question } from "@/domain/content/schema";
import { createExamRun, finishExamRun } from "@/domain/exam/run";
import { buildCardQueue, emptyCardDeck, isCardDue, isMastered, openMistakes, rateCard, withAnswers } from "@/domain/learning/cards";
import { type PoolItem, TRAINING_PRESETS, answeredCount, isTrainingFinished, matchingQuestions, selectTraining } from "@/domain/learning/training";
import { dayKey, daysBetween } from "@/domain/progress/days";
import { emptyFavorites, favoriteIds, toggleFavorite } from "@/domain/progress/favorites";
import { emptyQuestionProgress, recordQuestionAttempt } from "@/domain/progress/questions";

const UA = { jurisdictionId: "ua", categoryCode: "B" };
const at = (day: number, minute = 0) => new Date(Date.UTC(2026, 11, day, 10, minute));
const item = (topic: number, number: number): PoolItem => ({
  topicId: `ua:t:pdr-${topic}`,
  question: { id: `ua:q:${topic}-${number}`, section: String(topic), number, text: "?", images: [], options: ["A", "B"], answer: 1 } satisfies Question,
});
const pool = [1, 2, 3].flatMap((topic) => Array.from({ length: 10 }, (_, index) => item(topic, index + 1)));

/** Question 1-1 missed three times out of three, 1-2 twice out of four and then mastered, 2-1 once, 3-1 only right. */
const progress = [
  ["ua:q:1-1", false], ["ua:q:1-1", false], ["ua:q:1-1", false],
  ["ua:q:1-2", false], ["ua:q:1-2", false], ["ua:q:1-2", true], ["ua:q:1-2", true],
  ["ua:q:2-1", false], ["ua:q:3-1", true],
].reduce((all, [id, correct]) => recordQuestionAttempt(all, id as string, `ua:t:pdr-${(id as string)[5]}`, correct ? 1 : 2, correct as boolean, at(1)), emptyQuestionProgress());
const history = { progress, deck: withAnswers(emptyCardDeck(), progress), favorites: toggleFavorite(emptyFavorites(), "ua:q:3-9", "ua:t:pdr-3", at(1)) };
const ids = (config: Parameters<typeof matchingQuestions>[1]) => matchingQuestions(pool, config, history).map((entry) => entry.question.id);

describe("training builder", () => {
  it("finds questions by topic and by what the learner did", () => {
    expect(ids({ topicIds: [], source: "all" })).toHaveLength(30);
    expect(ids({ topicIds: ["ua:t:pdr-1", "ua:t:pdr-3"], source: "all" })).toHaveLength(20);
    expect(ids({ topicIds: [], source: "unseen" })).toHaveLength(26);
    expect(ids({ topicIds: [], source: "errors" })).toEqual(["ua:q:1-1", "ua:q:2-1"]);
    expect(ids({ topicIds: [], source: "hard" })).toEqual(["ua:q:1-1", "ua:q:1-2"]);
    expect(ids({ topicIds: ["ua:t:pdr-3"], source: "errors" })).toEqual([]);
    expect(ids({ topicIds: [], source: "favorites" })).toEqual(["ua:q:3-9"]);
  });

  it("limits, orders and never repeats the chosen questions", () => {
    const sequential = selectTraining(pool, { topicIds: ["ua:t:pdr-2"], source: "all", order: "sequential", count: 3 }, history);
    expect(sequential).toEqual(["ua:q:2-1", "ua:q:2-2", "ua:q:2-3"]);
    let seed = 0.13;
    const random = selectTraining(pool, TRAINING_PRESETS.random, history, () => (seed = (seed * 7.31) % 1));
    expect(random).toHaveLength(20);
    expect(new Set(random).size).toBe(20);
    expect(random).not.toEqual(pool.slice(0, 20).map((entry) => entry.question.id));
    expect(selectTraining(pool, TRAINING_PRESETS.intensive, history)).toHaveLength(30);
  });

  it("keeps the most missed question when only one hard question fits", () => {
    expect(selectTraining(pool, { ...TRAINING_PRESETS.hard, count: 1 }, history)).toEqual(["ua:q:1-1"]);
  });
});

describe("cards", () => {
  const rate = (deck: ReturnType<typeof emptyCardDeck>, rating: "again" | "hard" | "good", when: Date) => rateCard(deck, "ua:q:1-1", "ua:t:pdr-1", rating, when);
  const queue = (deck: ReturnType<typeof emptyCardDeck>, now: Date, set: "scheduled" | "difficult" | "favorites" = "scheduled") =>
    buildCardQueue(pool, deck, { set, topicId: null, favoriteIds: new Set(["ua:q:3-9"]), now });

  const card = (deck: ReturnType<typeof emptyCardDeck>) => deck.cards["ua:q:1-1"]!;
  const waits = (deck: ReturnType<typeof emptyCardDeck>, now: Date) => daysBetween(dayKey(now), dayKey(new Date(card(deck).dueAt)));

  it("bring a mistake back today, then after 1, 3, 7, 14 and 30 days", () => {
    let deck = rate(emptyCardDeck(), "again", at(1));
    expect(isCardDue(card(deck), at(1))).toBe(true);
    let now = at(1);
    for (const expected of [1, 3, 7, 14, 30, 30]) {
      deck = rate(deck, "good", now);
      expect(waits(deck, now)).toBe(expected);
      now = new Date(card(deck).dueAt);
    }
    expect(isMastered(card(deck))).toBe(true);
    deck = rate(deck, "hard", now);
    expect(waits(deck, now)).toBe(14);
    deck = rate(deck, "again", now);
    expect(card(deck)).toMatchObject({ box: 0, lapses: 2, reviews: 9 });
    expect(isMastered(card(deck))).toBe(false);
  });

  it("put a mistake right only on two different days", () => {
    let deck = rate(emptyCardDeck(), "again", at(1));
    deck = rate(deck, "good", at(1, 1));
    const planned = card(deck).dueAt;
    // Right again a minute later: good practice, but the day of the repetition stays.
    deck = rate(deck, "good", at(1, 2));
    expect(card(deck).dueAt).toBe(planned);
    expect(openMistakes(deck)).toEqual(["ua:q:1-1"]);
    deck = rate(deck, "good", at(2));
    expect(openMistakes(deck)).toEqual([]);
  });

  it("let a question known from the start wait for a week", () => {
    const deck = rate(emptyCardDeck(), "good", at(1));
    expect(waits(deck, at(1))).toBe(7);
    expect(openMistakes(deck)).toEqual([]);
  });

  it("take over the answers saved before the schedule was common", () => {
    const deck = withAnswers(emptyCardDeck(), progress);
    expect(openMistakes(deck)).toEqual(["ua:q:1-1", "ua:q:2-1"]);
    expect(deck.cards["ua:q:3-1"]).toMatchObject({ lapses: 0, reviews: 1 });
    expect(withAnswers(deck, progress)).toBe(deck);
  });

  it("show due cards first and fill the sitting with new ones", () => {
    const first = queue(emptyCardDeck(), at(1));
    expect(first).toMatchObject({ due: 0, fresh: 20 });
    expect(first.ids[0]).toBe("ua:q:1-1");
    const deck = rateCard(emptyCardDeck(), "ua:q:3-5", "ua:t:pdr-3", "good", at(1));
    expect(isCardDue(deck.cards["ua:q:3-5"]!, at(1, 5))).toBe(false);
    expect(queue(deck, at(1, 5)).ids).not.toContain("ua:q:3-5");
    expect(queue(deck, at(8)).ids[0]).toBe("ua:q:3-5");
  });

  it("offer the difficult and the starred cards at any time", () => {
    let deck = rate(emptyCardDeck(), "again", at(1));
    expect(queue(deck, at(1), "difficult").ids).toEqual([]);
    deck = rate(deck, "again", at(1));
    expect(queue(deck, at(1), "difficult").ids).toEqual(["ua:q:1-1"]);
    expect(queue(deck, at(1), "favorites").ids).toEqual(["ua:q:3-9"]);
  });
});

describe("saved learning data", () => {
  it("keeps a row of cards, where an answer can be read without choosing", async () => {
    const { cardSitting, training } = createUserRepositories(memoryStore());
    const session = {
      id: "cards-1",
      config: { topicIds: [], source: "all" as const, order: "sequential" as const, count: null },
      questionIds: ["ua:q:1-1", "ua:q:1-2"],
      answers: { "ua:q:1-1": 2 },
      startedAt: at(1).toISOString(),
    };
    await cardSitting.save(UA, session);
    const saved = (await cardSitting.load(UA)).value!;
    expect(answeredCount(saved)).toBe(1);
    expect(isTrainingFinished(saved)).toBe(false);
    expect(isTrainingFinished({ ...saved, revealed: ["ua:q:1-2"] })).toBe(true);
    // The training has a place of its own.
    expect((await training.load(UA)).value).toBeNull();
  });

  it("stars and unstars a question", async () => {
    const { favorites } = createUserRepositories(memoryStore());
    await favorites.toggle(UA, "ua:q:1-1", "ua:t:pdr-1", at(1));
    await favorites.toggle(UA, "ua:q:1-2", "ua:t:pdr-1", at(2));
    expect(favoriteIds((await favorites.load(UA)).value)).toEqual(["ua:q:1-2", "ua:q:1-1"]);
    await favorites.toggle(UA, "ua:q:1-1", "ua:t:pdr-1", at(3));
    expect(favoriteIds((await favorites.load(UA)).value)).toEqual(["ua:q:1-2"]);
  });

  it("does not report an answer as saved when the browser refuses to store it", async () => {
    const blocked: KeyValueStore = { ...memoryStore(), set: () => undefined };
    const { questionProgress } = createUserRepositories(blocked);
    await expect(questionProgress.recordAnswer(UA, "ua:q:1-1", "ua:t:pdr-1", 1, true, at(1))).rejects.toThrow("not saved");
  });

  async function filled() {
    const store = memoryStore({ other: "1" });
    const repositories = createUserRepositories(store);
    await repositories.preferences.save({ locale: "uk", jurisdictionId: "ua", categoryCode: "B" });
    await repositories.activity.recordTopicOpened(UA, "ua:t:pdr-1", at(1));
    await repositories.questionProgress.recordAnswers(UA, [
      { questionId: "ua:q:1-1", topicId: "ua:t:pdr-1", choice: 2, correct: false },
      { questionId: "ua:q:1-2", topicId: "ua:t:pdr-1", choice: 1, correct: true },
    ], at(1));
    await repositories.favorites.toggle(UA, "ua:q:1-1", "ua:t:pdr-1", at(1));
    await repositories.cards.rate(UA, "ua:q:1-1", "ua:t:pdr-1", "good", at(1));
    await repositories.training.save(UA, { id: "t", config: TRAINING_PRESETS.random, questionIds: ["ua:q:1-1"], answers: { "ua:q:1-1": 1 }, startedAt: at(1).toISOString() });
    const run = createExamRun(pool.map(({ question }) => ({ question, ...UA })), { id: "run", ...UA, questionCount: 2, timeLimitSec: 60, maxMistakes: 0, now: at(1) });
    await repositories.examRuns.save(UA, finishExamRun(run, at(1)));
    return { store, repositories };
  }

  it("moves to another device through a file", async () => {
    const { store, repositories } = await filled();
    const text = JSON.stringify(await repositories.localData.exportBackup(at(2)));
    const parsed = parseBackup(text);
    if (!parsed.ok) throw new Error(parsed.reason);
    // Nothing of a running exam and nothing foreign.
    expect(Object.keys(parsed.backup.records)).toHaveLength(8);
    expect(text).not.toContain("current-exam");

    const target = memoryStore();
    const other = createUserRepositories(target);
    await other.favorites.toggle(UA, "ua:q:3-3", "ua:t:pdr-3", at(1));
    await other.localData.restoreBackup(parsed.backup);
    for (const key of Object.keys(parsed.backup.records)) expect(target.get(key)).toBe(store.get(key));
    expect(favoriteIds((await other.favorites.load(UA)).value)).toEqual(["ua:q:1-1"]);
    expect(await other.examRuns.history(UA)).toHaveLength(1);
  });

  it("rejects foreign, damaged and mixed-country files before writing anything", async () => {
    const { repositories } = await filled();
    const good = await repositories.localData.exportBackup(at(2));
    expect(parseBackup("not json")).toEqual({ ok: false, reason: "notBackup" });
    expect(parseBackup("null")).toEqual({ ok: false, reason: "notBackup" });
    expect(parseBackup('{"format":"other"}')).toEqual({ ok: false, reason: "notBackup" });
    const change = (records: object) => parseBackup(JSON.stringify({ ...good, records: { ...good.records, ...records } }));
    const record = (data: unknown) => ({ schema: 1, updatedAt: "", data });
    expect(change({})).toMatchObject({ ok: true });
    expect(change({ "gdt/v1/secret": record({}) })).toEqual({ ok: false, reason: "damaged" });
    expect(change({ [KEYS.favorites(UA)]: record({ questions: { x: 1 } }) })).toEqual({ ok: false, reason: "damaged" });
    const foreign = { questions: { "br:q:1-1": { topicId: "br:t:one", addedAt: at(1).toISOString() } } };
    expect(change({ [KEYS.favorites(UA)]: record(foreign) })).toEqual({ ok: false, reason: "damaged" });
  });

  it("brings the old data back when a restore fails half-way", async () => {
    const { store, repositories } = await filled();
    const backup = await repositories.localData.exportBackup(at(2));
    const before = store.keys().sort().map((key) => [key, store.get(key)]);
    let writes = 0;
    const failing: KeyValueStore = { ...store, set: (key, value) => { writes += 1; if (writes !== 3) store.set(key, value); } };
    await expect(createUserRepositories(failing).localData.restoreBackup(backup)).rejects.toThrow("not saved");
    expect(store.keys().sort().map((key) => [key, store.get(key)])).toEqual(before);
  });
});
