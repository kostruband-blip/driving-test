/** Summaries of topics, the reference of signs and markings, and the plan for today. */
import { readFileSync } from "node:fs";

import type { QuestionLanguageVersion } from "../../src/domain/content/review-layers";
import type { RoadElement } from "../../src/domain/content/road-element";
import type { TopicSummary } from "../../src/domain/content/topic-summary";
import { expect, expectAccessible, h1, test, visit } from "./fixtures";

const read = <T>(file: string) => JSON.parse(readFileSync(`content/ua/${file}`, "utf8")) as T;
const { elements } = read<{ elements: RoadElement[] }>("road-elements.json");
const { summaries } = read<{ summaries: TopicSummary[] }>("topic-summaries.json");

test("a topic opens with its summary and lets the learner check it", async ({ page }) => {
  const summary = summaries.find((item) => item.topicId === "ua:t:pdr-16")!;
  await visit(page, "/uk/ua/b/learn/topics/pdr-16");
  await expect(page.getByRole("heading", { name: "Коротко про тему" })).toBeVisible();
  await expect(page.getByText(summary.essence.uk)).toBeVisible();
  await expect(page.getByText(summary.traps[0]!.text.uk)).toBeVisible();
  await expect(page.getByText("Питання 1 з 5")).toBeVisible();
  await page.getByRole("group", { name: "Варіанти відповіді" }).getByRole("button").first().click();
  await expect(page.getByRole("region", { name: "Пояснення відповіді" })).toBeVisible();
  await expectAccessible(page);
  // The answers count in the statistics.
  await visit(page, "/uk/ua/b/progress");
  await expect(page.getByText(/Відповідей: 1/)).toBeVisible();
});

test("a group of signs shows pictures, names and meanings", async ({ page }) => {
  const signs = elements.filter((element) => element.groupId === "ua:sg:priority");
  await visit(page, "/uk/ua/b/learn/signs/priority");
  const items = page.getByRole("listitem").filter({ has: page.getByRole("heading", { level: 2 }) });
  await expect(items).toHaveCount(signs.length);
  await expect(items.first()).toContainText(signs[0]!.meaning.uk);
  await expect.poll(() => items.first().locator("img").evaluate((node: HTMLImageElement) => node.naturalWidth)).toBe(signs[0]!.picture!.width);
  await visit(page, "/ru/ua/b/learn/markings");
  await expect(page.getByRole("heading", { level: 3 })).toHaveCount(elements.filter((element) => element.id.includes(":marking:")).length);
});

test("the trainer asks ten signs, explains each and names the missed ones", async ({ page }) => {
  await visit(page, "/uk/ua/b/learn/signs/trainer");
  await page.getByLabel("Які знаки").selectOption({ label: "Попереджувальні знаки" });
  await page.getByRole("button", { name: "Почати", exact: true }).click();
  const options = page.getByRole("group", { name: "Варіанти відповіді" }).getByRole("button");
  let missed = "";
  for (let round = 1; round <= 10; round += 1) {
    await expect(page.getByText(`Знак ${round} з 10`)).toBeVisible();
    await expect(options).toHaveCount(4);
    const src = (await page.getByRole("img", { name: "Дорожній знак" }).getAttribute("src"))!;
    const sign = elements.find((element) => element.picture && src.endsWith(element.picture.src))!;
    const right = options.filter({ has: page.getByText(sign.title.uk, { exact: true }) });
    if (round === 1) {
      missed = sign.title.uk;
      await options.filter({ hasNot: page.getByText(sign.title.uk, { exact: true }) }).first().click();
      await expect(right).toContainText("Правильна відповідь");
      await expect(page.getByText(sign.meaning.uk)).toBeVisible();
      await expectAccessible(page);
    } else {
      await right.click();
    }
    await page.getByRole("button", { name: round === 10 ? "До результату" : "Наступне" }).click();
  }
  await expect(page.getByRole("heading", { name: "Правильно: 9 з 10" })).toBeFocused();
  await expect(page.getByRole("listitem").filter({ hasText: missed })).toBeVisible();
});

test("the plan for today follows what was answered", async ({ page }) => {
  await visit(page, "/uk/ua/b");
  const plan = page.getByRole("region", { name: "Що вчити сьогодні" });
  await expect(plan.getByRole("link", { name: /Нові питання/ })).toBeVisible();
  await expect(plan.getByRole("link", { name: /Виправити помилки/ })).toHaveCount(0);
  await plan.getByRole("link", { name: /Нові питання/ }).click();
  await expect(h1(page)).toHaveText("Конструктор тренування");
  await expect(page.getByRole("radio", { name: /Нові/ })).toBeChecked();
  await visit(page, "/uk/ua/b/progress");
  await expect(page.getByRole("heading", { name: "Чи готовий я до іспиту?" })).toBeVisible();
  await expect(page.getByText("Поки невідомо")).toBeVisible();
});

test("a question can be read in Russian while the original stays in place", async ({ page }) => {
  const { records } = read<{ records: QuestionLanguageVersion[] }>("question-languages.json");
  const translated = records.find((record) => record.questionId === "ua:q:15-3")!;
  await visit(page, "/ru/ua/b/practice/topics/pdr-15/#q-3");
  const original = await page.getByRole("heading", { level: 2 }).first().textContent();
  await expect(page.getByText(translated.translatedText)).toHaveCount(0);
  await page.getByRole("button", { name: "Показать перевод" }).click();
  await expect(page.getByText(translated.translatedText)).toBeVisible();
  const options = page.getByRole("group", { name: "Варианты ответа" });
  for (const option of translated.translatedOptions) await expect(options.getByText(option, { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2 }).first()).toHaveText(original!);
  await expectAccessible(page);
  await page.getByRole("button", { name: "Скрыть перевод" }).click();
  await expect(page.getByText(translated.translatedText)).toHaveCount(0);
  // The Ukrainian interface has nothing to translate.
  await visit(page, "/uk/ua/b/practice/topics/pdr-15/#q-3");
  await expect(page.getByRole("button", { name: /переклад/ })).toHaveCount(0);
});
