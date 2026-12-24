/** The lesson, the plan up to the exam, junction schemes, search, keys, the large picture and the dark theme. */
import { readFileSync } from "node:fs";

import type { Question } from "../../src/domain/content/schema";
import { expect, expectAccessible, h1, isPhone, rightOption, test, visit } from "./fixtures";

const questionsOf = (topic: string) => (JSON.parse(readFileSync(`content/ua/questions/${topic}.json`, "utf8")) as { questions: Question[] }).questions;
const answers = (page: Parameters<typeof visit>[0]) => page.getByRole("group", { name: "Варіанти відповіді" }).getByRole("button");

test("a lesson mixes questions by itself and the next one takes the mistakes along", async ({ page }) => {
  await visit(page, "/uk/ua/b/study");
  await expect(page.getByText("У цьому занятті: повторення — 0, зі слабких тем — 0, нові — 20.")).toBeVisible();
  const next = page.getByRole("button", { name: "Наступне", exact: true });
  for (let round = 1; round <= 20; round += 1) {
    await expect(page.getByText(`Питання ${round} з 20`)).toBeVisible();
    await answers(page).first().click();
    if (round < 20) await next.click();
  }
  await expect(page.getByText(/Заняття завершено\. Правильно: \d+ з 20\./)).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Ще одне заняття" }).click();
  // The first option of twenty shuffled questions is wrong at least once.
  await expect(page.getByText(/У цьому занятті: повторення — [1-9]/)).toBeVisible();
  await expect(page.getByText("Питання 1 з 20")).toBeVisible();

  await visit(page, "/uk/ua/b/progress");
  const table = page.getByRole("table");
  await expect(page.getByText("Днів навчання поспіль: 1")).toBeVisible();
  await expect(table.getByRole("row").nth(1)).toContainText("з 20");
});

test("the plan up to the exam names the number of new questions a day", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2027, 0, 1, 12));
  await visit(page, "/uk/ua/b");
  await page.getByLabel("Дата іспиту").fill("2027-02-01");
  await expect(page.getByText("До іспиту 31 день. Нових питань лишилося: 1762.")).toBeVisible();
  await expect(page.getByText("Нових питань на день: 63. Сьогодні вже: 0.")).toBeVisible();
  await expectAccessible(page);
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByText("План готовий")).toBeVisible();
  await page.getByLabel("Дата іспиту").fill("2027-01-04");
  await expect(page.getByText("На все не вистачить часу")).toBeVisible();
  await page.getByRole("button", { name: "Прибрати дату" }).click();
  await expect(page.getByLabel("Дата іспиту")).toHaveValue("");
});

test("a junction explains a wrong choice and lets the vehicles leave in order", async ({ page }) => {
  await visit(page, "/uk/ua/b/scenarios/junctions?scene=main-secondary");
  await expect(page.getByText("Ситуація 4 з 15")).toBeVisible();
  const vehicle = (name: RegExp) => page.getByRole("article").getByRole("button", { name });
  await vehicle(/Ви: прямо/).click();
  await expect(page.getByRole("status").filter({ hasText: "Поки що ні." })).toContainText("Ви поступаєтеся автомобілю А");
  await expect(page.getByRole("link", { name: /ПДР, п\. 16\.11/ }).first()).toHaveAttribute("href", /zakon\.rada\.gov\.ua/);
  await vehicle(/Автомобіль А/).click();
  await expect(page.getByText("Правильно, їде автомобіль А.")).toBeVisible();
  await expect(page.getByText("Хто поїде наступним?")).toBeVisible();
  await vehicle(/Автомобіль Б/).click();
  await vehicle(/Ви: прямо/).click();
  await expect(page.getByText("Готово. Помилок: 1.")).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Наступна ситуація" }).click();
  await expect(page.getByText("Ситуація 5 з 15")).toBeVisible();
  await expect(page).toHaveURL(/scene=main-left/);
});

test.describe("with motion", () => {
  test.use({ contextOptions: { reducedMotion: "no-preference" } });

  test("a vehicle drives off before the next one may be chosen", async ({ page }) => {
    await visit(page, "/uk/ua/b/scenarios/junctions?scene=equal-two");
    await page.getByRole("article").getByRole("button", { name: /Автомобіль А/ }).click();
    const cars = page.getByRole("article").getByRole("img").locator("g[class*=car]");
    await expect(cars).toHaveCount(2);
    await expect(cars).toHaveCount(1);
    await page.getByRole("article").getByRole("button", { name: /Ви: прямо/ }).click();
    await expect(page.getByText("Готово, без помилок.")).toBeVisible();
  });
});

test("search finds topics, signs and questions, and Back returns to the list", async ({ page }) => {
  await visit(page, "/uk/ua/b");
  await page.getByRole("banner").getByRole("link", { name: "Пошук" }).click();
  await expect(h1(page)).toHaveText("Пошук");
  await page.getByRole("searchbox").fill("3.34");
  await expect(page.getByRole("link", { name: /^3\.34 / })).toBeVisible();
  await page.getByRole("searchbox").fill("трамвай");
  await expect(page.getByRole("heading", { name: "Питання" })).toBeVisible();
  await expect(page).toHaveURL(/q=/);
  await expectAccessible(page);
  const first = page.getByRole("region", { name: "Питання" }).getByRole("link").first();
  const text = (await first.textContent())!;
  await first.click();
  await expect(page.getByRole("heading", { level: 2, name: text, exact: true })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("searchbox")).toHaveValue("трамвай");
  await page.getByRole("searchbox").fill("абвгд");
  await expect(page.getByText("нічого не знайдено")).toBeVisible();
});

test("keys answer and go on, and can be switched off", async ({ page }) => {
  test.skip(isPhone(page), "keyboard only");
  const [first] = questionsOf("pdr-12");
  await visit(page, "/uk/ua/b/practice/topics/pdr-12");
  const right = rightOption(page, first!);
  const number = (await right.textContent())![0]!;
  await page.keyboard.press("Enter");
  await expect(page.getByText("Питання 1 з")).toBeVisible();
  await page.keyboard.press(number);
  await expect(right).toContainText("Ваша відповідь правильна");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Питання 2 з")).toBeVisible();

  await visit(page, "/uk/settings");
  await page.getByRole("checkbox", { name: /Відповідати клавішами/ }).uncheck();
  await visit(page, "/uk/ua/b/practice/topics/pdr-12#q-2");
  await page.keyboard.press("1");
  await expect(page.getByText("Правильно: 1 з 1")).toBeVisible();
});

test("a picture opens large and closes back to the question", async ({ page }) => {
  const index = questionsOf("pdr-16").findIndex((item) => item.images.length > 0);
  await visit(page, `/uk/ua/b/practice/topics/pdr-16#q-${index + 1}`);
  const open = page.getByRole("button", { name: /Збільшити рисунок/ }).first();
  await open.click();
  const dialog = page.getByRole("dialog", { name: "Рисунок" });
  const picture = dialog.getByRole("img");
  const before = (await picture.boundingBox())!.width;
  await dialog.getByRole("button", { name: "Більше" }).click();
  await expect.poll(async () => (await picture.boundingBox())!.width).toBeGreaterThan(before);
  await expectAccessible(page);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();
});

test("the dark theme is chosen in the settings and stays after a reload", async ({ page }) => {
  await visit(page, "/uk/settings");
  await page.getByRole("radio", { name: "Темна" }).check();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expectAccessible(page);
  await visit(page, "/uk/ua/b/practice/topics/pdr-12");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await answers(page).first().click();
  await expect(page.getByRole("region", { name: "Пояснення відповіді" })).toBeVisible();
  await expectAccessible(page);
  await visit(page, "/uk/ua/b/exam");
  await page.getByRole("button", { name: "Почати тренувальну симуляцію" }).click();
  await answers(page).first().click();
  await expectAccessible(page);
});
