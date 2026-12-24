import { describe, expect, it } from "vitest";

import { emptyQuestionProgress, recordQuestionAttempt } from "../../src/domain/progress/questions.ts";

const time = (minute: number) => new Date(`2026-12-22T10:${String(minute).padStart(2, "0")}:00.000Z`);

describe("question progress", () => {
  it("counts right and wrong attempts and the latest row of right ones", () => {
    let progress = emptyQuestionProgress();
    for (const [minute, correct] of [false, true, true].entries()) {
      progress = recordQuestionAttempt(progress, "ua:q:16.1-1", "ua:t:pdr-16", correct ? 2 : 1, correct, time(minute));
    }
    expect(progress.questions["ua:q:16.1-1"]).toMatchObject({ attempts: 3, incorrectAttempts: 1, correctAttempts: 2, consecutiveCorrect: 2, lastWasCorrect: true });
    progress = recordQuestionAttempt(progress, "ua:q:16.1-1", "ua:t:pdr-16", 1, false, time(3));
    expect(progress.questions["ua:q:16.1-1"]).toMatchObject({ attempts: 4, consecutiveCorrect: 0, lastWasCorrect: false });
  });
});
