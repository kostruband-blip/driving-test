import { describe, expect, it } from "vitest";

import { emptyQuestionProgress, isQuestionMastered, questionsToReview, recordQuestionAttempt } from "../../src/domain/progress/questions.ts";

const time = (minute: number) => new Date(`2026-12-22T10:${String(minute).padStart(2, "0")}:00.000Z`);

describe("question progress and error review", () => {
  it("counts attempts and keeps an error until two consecutive correct repeats", () => {
    let progress = emptyQuestionProgress();
    progress = recordQuestionAttempt(progress, "ua:q:16.1-1", "ua:t:pdr-16", 1, false, time(0));
    expect(questionsToReview(progress)).toEqual(["ua:q:16.1-1"]);
    progress = recordQuestionAttempt(progress, "ua:q:16.1-1", "ua:t:pdr-16", 2, true, time(1));
    expect(isQuestionMastered(progress.questions["ua:q:16.1-1"])).toBe(false);
    expect(questionsToReview(progress)).toEqual(["ua:q:16.1-1"]);
    progress = recordQuestionAttempt(progress, "ua:q:16.1-1", "ua:t:pdr-16", 2, true, time(2));
    expect(isQuestionMastered(progress.questions["ua:q:16.1-1"])).toBe(true);
    expect(questionsToReview(progress)).toEqual([]);
    expect(progress.questions["ua:q:16.1-1"]).toMatchObject({ attempts: 3, incorrectAttempts: 1, correctAttempts: 2 });
  });

  it("does not put never-missed questions in the error queue", () => {
    const progress = recordQuestionAttempt(emptyQuestionProgress(), "ua:q:16.1-2", "ua:t:pdr-16", 3, true, time(3));
    expect(questionsToReview(progress)).toEqual([]);
  });

  it("a new wrong answer resets the consecutive-correct mastery streak", () => {
    let progress = emptyQuestionProgress();
    for (let i = 0; i < 2; i++) progress = recordQuestionAttempt(progress, "ua:q:16.1-3", "ua:t:pdr-16", 2, true, time(i));
    progress = recordQuestionAttempt(progress, "ua:q:16.1-3", "ua:t:pdr-16", 1, false, time(2));
    expect(isQuestionMastered(progress.questions["ua:q:16.1-3"])).toBe(false);
    expect(questionsToReview(progress)).toEqual(["ua:q:16.1-3"]);
  });
});
