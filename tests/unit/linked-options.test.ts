import { readFileSync, readdirSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { hasLinkedOptions } from "@/domain/content/linked-options";
import type { Question, QuestionSet } from "@/domain/content/schema";
import { createExamRun } from "@/domain/exam/run";

const DIR = "content/ua/questions";
const bank: Question[] = readdirSync(DIR).flatMap((file) => (JSON.parse(readFileSync(`${DIR}/${file}`, "utf8")) as QuestionSet).questions);
const linked = (...options: string[]) => hasLinkedOptions({ options });

describe("options that refer to each other", () => {
  it.each([
    "Відповіді 1 і 2.",
    "Відповіді, зазначені в пунктах 1 та 2.",
    "Відповіді 1,2,3.",
    "Варіант 1 та 2.",
    "Виконати дії зазначені у 1 та 2 відповідях.",
    "Залежно від швидкості руху, або 1, або 2 варіант.",
    "Виконаєте умови пунктів 1 або 2.",
    "Виконати обов’язково дії 2 та 3.",
    "Виконати вимогу, вказану у відповіді 2 або у відповіді 3.",
    "1 і 4.",
    "Усі відповіді правильні.",
    "Правильні обидва варіанти.",
    "Виконати обидві дії.",
    "Усе перелічене вище.",
    "Усі, перелічені вище.",
    "Виконати всі вище перелічені дії.",
    "Жоден з вищеперерахованих маневрів не заборонено.",
    "Неприпустима жодна з перерахованих дій.",
    "У всіх перерахованих випадках.",
    "Виконати все перераховане.",
    "Будь-яким з перелічених вище способів.",
    "Всіма зазначеними знаками.",
    "Всі твердження вірні.",
  ])("are recognised: %s", (option) => expect(linked("Так.", "Ні.", option)).toBe(true));

  it.each([
    "Обидва водії.",
    "Знаки 1 і 2.",
    "На 2-3 см вище рани.",
    "Відповідно до швидкості 5 км/год.",
    "Під час руху на дорогах поза населеними пунктами з 1 жовтня до 1 травня.",
    "Дворові території, позначені дорожнім знаком 5.34.",
    "Кримінальну відповідальність.",
    "На всіх дорогах у населених пунктах.",
  ])("are not confused with ordinary wording: %s", (option) => expect(linked("Так.", option)).toBe(false));

  it("leaves no numbered reference of the real bank unnoticed", () => {
    // Deliberately cruder than the rule under test: any "відповід…/варіант…" next to a bare option number.
    const crude = /(відповід|варіант)[^.;]{0,25}(?<!\d)[1-5](?!\d)|(?<!\d)[1-5](?!\d)\s(відповід|варіант)/iu;
    const missed = bank.filter((q) => q.options.some((o) => crude.test(o)) && !hasLinkedOptions(q)).map((q) => q.id);
    expect(missed).toEqual([]);
    const count = bank.filter(hasLinkedOptions).length;
    expect(count).toBeGreaterThan(290);
    expect(count).toBeLessThan(340);
  });

  it("keep their printed order in an exam while other options are shuffled", () => {
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const run = createExamRun(bank.map((question) => ({ question, jurisdictionId: "ua", categoryCode: "B" })), {
      id: "all", jurisdictionId: "ua", categoryCode: "B", questionCount: bank.length, timeLimitSec: 60, maxMistakes: 2, now: new Date(), random,
    });
    const byId = new Map(bank.map((question) => [question.id, question]));
    const moved = run.items.filter((item) => item.optionOrder.some((option, index) => option !== index + 1));
    expect(moved.filter((item) => hasLinkedOptions(byId.get(item.questionId)!))).toEqual([]);
    expect(moved.length).toBeGreaterThan(1000);
  });
});
