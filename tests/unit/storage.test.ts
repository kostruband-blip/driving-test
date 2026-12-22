import { describe, expect, it } from "vitest";

import { memoryStore } from "@/data/key-value-store";
import { KEYS, createUserRepositories } from "@/data/user-repositories";
import { writeRecord } from "@/data/envelope";
import { formatDuration } from "@/domain/exam/format";
import { recentTopics } from "@/domain/progress/activity";

const UA = { jurisdictionId: "ua", categoryCode: "B" };
const BR = { jurisdictionId: "br", categoryCode: "B" };

describe("local storage", () => {
  it("saves and reads preferences", async () => {
    const { preferences } = createUserRepositories(memoryStore());
    expect(await preferences.load()).toEqual({ value: {}, status: "empty" });
    await preferences.save({ locale: "ru", jurisdictionId: "ua", categoryCode: "B" });
    expect((await preferences.load()).value).toEqual({ locale: "ru", jurisdictionId: "ua", categoryCode: "B" });
  });

  it("keeps activity apart for every country", async () => {
    const { activity } = createUserRepositories(memoryStore());
    await activity.recordTopicOpened(UA, "ua:t:pdr-1", new Date("2026-12-01T10:00:00Z"));
    await activity.recordTopicOpened(UA, "ua:t:pdr-16", new Date("2026-12-02T10:00:00Z"));
    expect(recentTopics((await activity.load(UA)).value)).toEqual(["ua:t:pdr-16", "ua:t:pdr-1"]);
    expect((await activity.load(BR)).value.openedTopics).toEqual({});
  });

  it("sets unreadable data aside instead of losing it", async () => {
    const store = memoryStore({ [KEYS.preferences]: "{not json" });
    const result = await createUserRepositories(store).preferences.load();
    expect(result).toEqual({ value: {}, status: "corrupted" });
    const kept = store.keys().filter((key) => key.startsWith("gdt/corrupt/"));
    expect(kept).toHaveLength(1);
    expect(store.get(kept[0]!)).toBe("{not json");
  });

  it("reports only an unfinished, unexpired exam as active", async () => {
    const store = memoryStore();
    const { exams } = createUserRepositories(store);
    const session = {
      id: "x",
      jurisdictionId: "ua",
      categoryCode: "B",
      startedAt: "2026-12-22T10:00:00.000Z",
      deadlineAt: "2026-12-22T10:20:00.000Z",
    };
    writeRecord(store, KEYS.currentExam(UA), 1, session);
    expect(await exams.getActive(UA, new Date("2026-12-22T10:05:00Z"))).not.toBeNull();
    expect(await exams.getActive(UA, new Date("2026-12-22T10:25:00Z"))).toBeNull();
    expect(await exams.getActive(BR, new Date("2026-12-22T10:05:00Z"))).toBeNull();
    writeRecord(store, KEYS.currentExam(UA), 1, { ...session, finishedAt: "2026-12-22T10:06:00.000Z" });
    expect(await exams.getActive(UA, new Date("2026-12-22T10:07:00Z"))).toBeNull();
  });

  it("erases only the app's own keys", async () => {
    const store = memoryStore({ other: "1" });
    const repositories = createUserRepositories(store);
    await repositories.preferences.save({ locale: "uk" });
    await repositories.localData.clearAll();
    expect(store.keys()).toEqual(["other"]);
  });
});

it("formats the exam timer", () => {
  expect([1200, 65, 9, -3].map(formatDuration)).toEqual(["20:00", "01:05", "00:09", "00:00"]);
});
