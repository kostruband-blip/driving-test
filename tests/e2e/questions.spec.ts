/** The official questions: what the learner sees must be what the data says. */
import { readFileSync } from "node:fs";

import type { Page } from "@playwright/test";

import type { QuestionSet } from "../../src/domain/content/schema";
import { expect, expectAccessible, h1, rightOption, test, visit, wrongOption } from "./fixtures";

const questionsOf = (topic: string) =>
  (JSON.parse(readFileSync(`content/ua/questions/${topic}.json`, "utf8")) as QuestionSet).questions;

const options = (page: Page) => page.getByRole("group", { name: "Варіанти відповіді" }).getByRole("button");
const next = (page: Page) => page.getByRole("button", { name: "Наступне питання" });
const previous = (page: Page) => page.getByRole("button", { name: "Попереднє" });
const question = (page: Page, text: string) => page.getByRole("heading", { level: 2, name: text, exact: true });

test("a question without a published explanation says so", async ({ page }) => {
  // Every question has one now, so the test takes them away from the files the cards read.
  await page.route("**/bank/ua-b.*.json", (route) => route.fulfill({ json: { explanations: {}, notes: {} } }));
  await visit(page, "/uk/ua/b/learn/cards");
  await page.getByRole("button", { name: "Показати відповідь" }).click();
  await page.getByRole("button", { name: "Пояснення" }).click();
  await expect(page.getByText("Пояснення до цього питання ще не підготовлено.")).toBeVisible();
});

test("a question is graded at once and the next one follows", async ({ page }) => {
  const [first, second, ...rest] = questionsOf("pdr-12");
  const total = rest.length + 2;
  await visit(page, "/uk/ua/b/practice/topics");
  await page.getByRole("main").getByRole("link", { name: /Швидкість руху/ }).click();
  await expect(h1(page)).toHaveText("Швидкість руху");
  await expect(page.getByText(`Питання 1 з ${total}`)).toBeVisible();
  await expect(question(page, first!.text)).toBeVisible();
  // Every option once, numbered from the top.
  const shown = await options(page).allTextContents();
  expect(shown.map((text) => text[0])).toEqual(first!.options.map((_, index) => String(index + 1)));
  expect(shown.map((text) => text.slice(1)).sort()).toEqual([...first!.options].sort());
  await expect(previous(page)).toBeDisabled();

  const right = rightOption(page, first!);
  const wrong = wrongOption(page, first!);
  await wrong.click();
  await expect(wrong).toContainText("Ваша відповідь неправильна");
  await expect(right).toContainText("Правильна відповідь");
  await expect(page.getByRole("region", { name: "Пояснення відповіді" })).toContainText("Спеціаліст цей текст ще не перевірив.");
  await expect(page.getByRole("status").filter({ hasText: "Неправильно" })).toHaveText(
    `Неправильно. Правильна відповідь: ${shown.findIndex((text) => text.slice(1) === first!.options[first!.answer - 1]) + 1}`,
  );
  // The first answer counts: a second click changes nothing.
  await right.evaluate((node: HTMLElement) => node.click());
  await expect(wrong).toContainText("Ваша відповідь неправильна");
  await expect(page.getByText("Правильно: 0", { exact: true })).toBeVisible();

  await next(page).click();
  await expect(page).toHaveURL(/#q-2$/);
  await expect(page.getByText(`Питання 2 з ${total}`)).toBeVisible();
  await expect(question(page, second!.text)).toBeFocused();
  // The whole head of the new question is in sight, not behind the fixed header.
  await expect(page.getByText(`Питання 2 з ${total}`)).toBeInViewport({ ratio: 1 });
  const hidden = await page.getByText(`Питання 2 з ${total}`).evaluate((node) => {
    const box = node.getBoundingClientRect();
    return !node.contains(document.elementFromPoint(box.x + 4, box.y + box.height / 2));
  });
  expect(hidden).toBe(false);

  // A reload keeps the place and the answers.
  await page.reload({ waitUntil: "networkidle" });
  await expect(question(page, second!.text)).toBeVisible();
  await expect(page.getByText("Правильно: 0", { exact: true })).toBeVisible();
  await previous(page).click();
  await expect(question(page, first!.text)).toBeVisible();
  await expect(wrong).toContainText("Ваша відповідь неправильна");

  // Without a place in the address the topic opens at the first question that waits for an answer.
  await visit(page, "/uk/ua/b/practice/topics/pdr-12");
  await expect(question(page, second!.text)).toBeVisible();
  await visit(page, "/uk/ua/b/progress");
  await page.getByRole("link", { name: /Продовжити: Швидкість руху/ }).click();
  await expect(question(page, second!.text)).toBeVisible();
  await page.getByRole("button", { name: "Почати спочатку" }).click();
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByText("Оберіть відповідь")).toBeVisible();
});

test("a whole topic can be answered, revisited from the list and started again", async ({ page }) => {
  const set = questionsOf("europrotocol");
  await visit(page, "/uk/ua/b/practice/topics/europrotocol");
  for (const [index, item] of set.entries()) {
    await expect(question(page, item.text)).toBeVisible();
    await rightOption(page, item).click();
    await expect(rightOption(page, item)).toContainText("Ваша відповідь правильна");
    if (index < set.length - 1) await next(page).click();
  }
  await expect(next(page)).toBeDisabled();
  await expect(page.getByText(`Правильно: ${set.length}`, { exact: true })).toBeVisible();
  await expect(page.getByText(`Тему пройдено. Правильно: ${set.length} з ${set.length}.`)).toBeVisible();

  await page.getByText(`Усі питання (${set.length})`).click();
  await page.getByRole("button", { name: "Питання 3: правильно" }).click();
  await expect(question(page, set[2]!.text)).toBeFocused();
  await expect(rightOption(page, set[2]!)).toContainText("Ваша відповідь правильна");
  await expectAccessible(page);

  await page.getByRole("button", { name: "Почати спочатку" }).click();
  await expect(question(page, set[0]!.text)).toBeVisible();
  await expect(page.getByText("Оберіть відповідь")).toBeVisible();
});

test("a mistake comes back today and leaves the list after right answers on two days", async ({ page }) => {
  const first = questionsOf("pdr-12")[0]!;
  await page.clock.setFixedTime(new Date(2027, 0, 11, 12));
  await visit(page, "/uk/ua/b/practice/topics/pdr-12");
  await wrongOption(page, first).click();
  await visit(page, "/uk/ua/b/errors");
  await expect(page.getByText("Час повторити: 1. Чекають свого дня: 0.")).toBeVisible();
  await page.getByRole("link", { name: "Повторити помилки теми" }).click();
  await expect(question(page, first.text)).toBeVisible();
  await rightOption(page, first).click();
  // Right on the same day: the mistake now waits for tomorrow.
  await visit(page, "/uk/ua/b/errors");
  await expect(page.getByText("Час повторити: 0. Чекають свого дня: 1.")).toBeVisible();
  await expectAccessible(page);

  await page.clock.setFixedTime(new Date(2027, 0, 12, 9));
  await visit(page, "/uk/ua/b/errors");
  await expect(page.getByText("Час повторити: 1. Чекають свого дня: 0.")).toBeVisible();
  await page.getByRole("link", { name: "Повторити помилки теми" }).click();
  await rightOption(page, first).click();
  await visit(page, "/uk/ua/b/errors");
  await expect(page.getByText("Питань для повторення немає")).toBeVisible();
});

test("the explanation stands under the answers, and the way on is always in sight", async ({ page }) => {
  await visit(page, "/uk/ua/b/practice/topics/pdr-12");
  await options(page).first().click();
  const explanation = (await page.getByRole("region", { name: "Пояснення відповіді" }).boundingBox())!;
  const lastOption = (await options(page).last().boundingBox())!;
  expect(explanation.y).toBeGreaterThan(lastOption.y);
  await expect(next(page)).toBeInViewport({ ratio: 1 });
  // The details wait until they are asked for.
  await expect(page.getByText("Типова помилка:")).toBeHidden();
  await page.getByText("Докладніше").click();
  await expect(page.getByText("Типова помилка:")).toBeVisible();
});

test("explanations that did not load can be asked for again", async ({ page }) => {
  await page.route("**/bank/ua-b.pdr-12.json", (route) => route.fulfill({ status: 200, contentType: "application/json", body: "{" }));
  await visit(page, "/uk/ua/b/practice/topics/pdr-12");
  await options(page).first().click();
  await expect(page.getByRole("alert")).toContainText("Не вдалося завантажити пояснення.");
  await page.unroute("**/bank/ua-b.pdr-12.json");
  await page.getByRole("button", { name: "Спробувати ще раз" }).click();
  await expect(page.getByRole("region", { name: "Пояснення відповіді" })).toContainText("Правильний варіант");
});

test("a mistake can be reported with the question already named", async ({ page }) => {
  await visit(page, "/uk/ua/b/practice/topics/pdr-12");
  await page.getByRole("button", { name: /Повідомити про помилку/ }).click();
  const dialog = page.getByRole("dialog", { name: "Повідомити про помилку" });
  await dialog.getByLabel("Що не так?").fill("Опечатка & питання");
  const link = new URL((await dialog.getByRole("link", { name: /GitHub/ }).getAttribute("href"))!);
  expect(link.origin + link.pathname).toBe("https://github.com/kostruband-blip/driving-test/issues/new");
  expect(link.searchParams.get("title")).toContain(questionsOf("pdr-12")[0]!.id);
  expect(link.searchParams.get("body")).toContain("Опечатка & питання");
  await expectAccessible(page);
});

test("pictures load and a narrow screen never scrolls sideways", async ({ page }) => {
  // The widest pictures and the longest options of the bank.
  const set = questionsOf("pdr-16");
  const index = set.findIndex((item) => item.images.length > 0);
  await page.setViewportSize({ width: 320, height: 640 });
  await visit(page, `/uk/ua/b/practice/topics/pdr-16#q-${index + 1}`);
  const picture = page.getByRole("img", { name: "Малюнок до питання" }).first();
  await expect.poll(() => picture.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBe(set[index]!.images[0]!.width);
  await options(page).first().click();
  await page.getByText(`Усі питання (${set.length})`).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});

test("in Russian the interface is translated and the questions stay Ukrainian", async ({ page }) => {
  const [first] = questionsOf("europrotocol");
  await visit(page, "/ru/ua/b/practice/topics/europrotocol");
  await expect(h1(page)).toHaveText("Европротокол");
  await expect(page.getByText("Вопросы приведены на украинском")).toBeVisible();
  await expect(question(page, first!.text)).toHaveAttribute("lang", "uk");
});

test.describe("an unknown topic", () => {
  test.use({ allowNotFound: true });

  test("is not a page", async ({ page }) => {
    const response = await page.goto("/uk/ua/b/practice/topics/no-such-topic", { waitUntil: "networkidle" });
    expect(response!.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Сторінку не знайдено" })).toBeVisible();
  });
});
