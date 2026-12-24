/** Training builder, favourites, cards, the review of an exam attempt and the backup file. */
import { readFileSync, readdirSync } from "node:fs";

import type { Page } from "@playwright/test";

import type { Question, QuestionSet } from "../../src/domain/content/schema";
import { expect, expectAccessible, h1, rightOption, test, visit, wrongOption } from "./fixtures";

const bank = new Map<string, Question>(
  readdirSync("content/ua/questions").flatMap((file) =>
    (JSON.parse(readFileSync(`content/ua/questions/${file}`, "utf8")) as QuestionSet).questions.map((question) => [question.id, question] as const),
  ),
);
const questionsOf = (topic: string) => (JSON.parse(readFileSync(`content/ua/questions/${topic}.json`, "utf8")) as QuestionSet).questions;
const options = (page: Page) => page.getByRole("group", { name: "Варіанти відповіді" }).getByRole("button");
const question = (page: Page, text: string) => page.getByRole("heading", { level: 2, name: text, exact: true });
const saved = <T>(page: Page, name: string) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(`gdt/v1/${key}/ua-B`)!).data as unknown, name) as Promise<T>;
const start = (page: Page) => page.getByRole("button", { name: "Почати тренування" });

test("a training is built from chosen topics, survives a reload and repeats the mistakes", async ({ page }) => {
  await visit(page, "/uk/ua/b/practice");
  await page.getByRole("main").getByRole("link", { name: "Конструктор тренування" }).first().click();
  await expect(h1(page)).toHaveText("Своє тренування");
  await expect(page.getByText(`Підходить питань: ${bank.size}. У тренуванні буде: 20.`)).toBeVisible();

  // Nothing was missed yet: the start is closed and the page says why.
  await page.getByRole("radio", { name: /^З помилками/ }).check();
  await expect(start(page)).toBeDisabled();
  await expect(page.getByText("Питань з помилками у вибраних темах немає.")).toBeVisible();

  await page.getByRole("radio", { name: /^Нові/ }).check();
  await page.getByRole("radio", { name: "За порядком банку" }).check();
  await page.getByLabel("Скільки питань").selectOption("10");
  await page.getByText("Теми: усі теми").click();
  await page.getByRole("checkbox", { name: "Швидкість руху" }).check();
  await expectAccessible(page);
  await start(page).click();

  const [first, second] = questionsOf("pdr-12");
  await expect(question(page, first!.text)).toBeVisible();
  await expect(page.getByText("Питання 1 з 10")).toBeVisible();
  await wrongOption(page, first!).click();
  await expect(page.getByText("Правильно: 0", { exact: true })).toBeVisible();

  // The next visit goes on where this one stopped.
  await visit(page, "/uk/ua/b/practice/training");
  await expect(question(page, second!.text)).toBeVisible();
  await expect(page.getByText("Правильно: 0", { exact: true })).toBeVisible();
  for (const [index, item] of questionsOf("pdr-12").slice(1, 10).entries()) {
    await expect(question(page, item.text)).toBeVisible();
    await rightOption(page, item).click();
    await expect(rightOption(page, item)).toContainText("Ваша відповідь правильна");
    await page.getByRole("button", { name: index < 8 ? "Наступне питання" : "Результат" }).click();
  }
  await expect(page.getByRole("heading", { name: "Тренування завершено" })).toBeFocused();
  await expect(page.getByText("Правильних відповідей: 9 з 10")).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Повторити неправильні (1)" }).click();
  await expect(question(page, first!.text)).toBeVisible();
  await expect(page.getByText("Питання 1 з 1", { exact: true })).toBeVisible();

  // A training without answers gives way to the one that is asked for; one with answers does not.
  await visit(page, "/uk/ua/b/practice/training?preset=random");
  await expect(page.getByText("Питання 1 з 20")).toBeVisible();
  await options(page).first().click();
  await visit(page, "/uk/ua/b/practice/training?preset=errors");
  await expect(page.getByRole("heading", { name: "Є незавершене тренування" })).toBeVisible();
  await page.getByRole("button", { name: "Продовжити" }).click();
  await expect(page.getByText("Питання 2 з 20")).toBeVisible();
});

test("a starred question appears in the favourites and can be trained", async ({ page }) => {
  const [first] = questionsOf("pdr-12");
  await visit(page, "/uk/ua/b/favorites");
  await expect(page.getByRole("heading", { name: "В обраному порожньо" })).toBeVisible();
  await visit(page, "/uk/ua/b/practice/topics/pdr-12");
  await page.getByRole("button", { name: "Додати питання в обране" }).click();
  await expect(page.getByRole("button", { name: "Прибрати питання з обраного" })).toBeVisible();

  await visit(page, "/uk/ua/b/favorites");
  await expect(question(page, first!.text)).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("link", { name: "Тренувати обране" }).click();
  await expect(question(page, first!.text)).toBeVisible();
  await expect(page.getByText("Питання 1 з 1", { exact: true })).toBeVisible();

  await visit(page, "/uk/ua/b/favorites");
  await page.getByRole("button", { name: "Прибрати питання з обраного" }).click();
  await expect(page.getByRole("heading", { name: "В обраному порожньо" })).toBeVisible();
});

test("the published files carry notes and explanations for learners but no draft", async ({ page, request }) => {
  const bankText = await (await request.get("/bank/ua-b.json")).text();
  const { sets } = JSON.parse(bankText) as { sets: { topicId: string }[] };
  // The questions are one light file; the texts about them wait in the files of their topics.
  expect(bankText.length).toBeLessThan(1_000_000);
  const explanations: Record<string, { state: string }> = {};
  const notes: Record<string, { state: string }> = {};
  for (const { topicId } of sets) {
    const texts = (await (await request.get(`/bank/ua-b.${topicId.split(":").at(-1)}.json`)).json()) as { explanations: object; notes: object };
    Object.assign(explanations, texts.explanations);
    Object.assign(notes, texts.notes);
  }
  expect(Object.keys(explanations)).toHaveLength(1762);
  expect(Object.values(explanations).filter((item) => item.state !== "published")).toEqual([]);
  expect(Object.keys(notes)).toHaveLength(30);
  expect(Object.keys(notes)).toEqual(expect.arrayContaining(["ua:q:36-8", "ua:q:37-25", "ua:q:47-3"]));
  expect(Object.values(notes).filter((item) => item.state !== "published")).toEqual([]);
  // A note gives the key away, so it appears only after the answer.
  await visit(page, "/uk/ua/b/practice/topics/law#q-8");
  await expect(options(page).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Закон змінився" })).toHaveCount(0);
  // The options stand in random order; the texts name the number that is shown.
  const place = (await rightOption(page, bank.get("ua:q:36-8")!).textContent())![0]!;
  await options(page).first().click();
  await expect(page.getByRole("heading", { name: "Закон змінився" })).toBeVisible();
  // The official key contradicts the law here, so the page does not call it correct.
  const explanation = page.getByRole("region", { name: "Пояснення відповіді" });
  await expect(explanation).toContainText(`Відповідь для іспиту (${place}):`);
  await expect(explanation).toContainText(`На іспиті обирайте варіант ${place}.`);
  await expect(explanation).not.toContainText("Правильний варіант");
  await expect(page.getByText("Чернетка.")).toHaveCount(0);
  await expectAccessible(page);
});

test("a warning follows the exam answer when real life asks for something else", async ({ page }) => {
  await visit(page, "/uk/ua/b/practice/topics/first-aid#q-25");
  await options(page).nth(1).click();
  const explanation = page.getByRole("region", { name: "Пояснення відповіді" });
  await expect(explanation).toContainText("Відповідь для іспиту (2):");
  const warning = page.getByRole("region", { name: "Увага: у житті дійте інакше" });
  await expect(warning).toContainText("На іспиті обирайте варіант 2.");
  await expect(warning).toContainText("щонайменше 20 хвилин");
  await expectAccessible(page);
});

test("a published explanation follows the answer and says that no specialist checked it", async ({ page }) => {
  await visit(page, "/uk/ua/b/practice/topics/pdr-23#q-7");
  await expect(options(page).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Пояснення відповіді" })).toHaveCount(0);
  const wrong = wrongOption(page, bank.get("ua:q:23-7")!);
  const place = (await wrong.textContent())![0]!;
  await wrong.click();
  const explanation = page.getByRole("region", { name: "Пояснення відповіді" });
  await expect(explanation).toContainText("Спеціаліст цей текст ще не перевірив.");
  await expect(explanation).toContainText("В ожеледицю буксирувати на гнучкому зчепленні заборонено.");
  await expect(explanation).toContainText(`Ваш варіант (${place}): Швидкість не знімає заборони`);
  await expect(explanation).not.toContainText("Чернетка.");
  await expectAccessible(page);
});

test("cards start at once, go on where they stopped and bring mistakes back", async ({ page }) => {
  await visit(page, "/uk/ua/b/learn/cards");
  await expect(page.getByText("Картка 1 з 20")).toBeVisible();
  await page.getByRole("button", { name: "Вибрати інші картки" }).click();
  await expect(page.getByText("Час повторити: 0. Нових: 20.")).toBeVisible();
  await expectAccessible(page);
  await page.getByLabel("Тема", { exact: true }).selectOption({ label: "Європротокол" });
  await page.getByRole("button", { name: "Почати", exact: true }).click();

  const cards = questionsOf("europrotocol").slice(0, 20);
  const next = page.getByRole("button", { name: "Далі" });
  const explanation = page.getByRole("region", { name: "Пояснення відповіді" });
  await expect(page.getByText(`Картка 1 з ${cards.length}`)).toBeVisible();
  await wrongOption(page, cards[0]!).click();
  await expect(page.getByRole("status").filter({ hasText: "Неправильно." })).toBeVisible();
  // The explanation comes when it is asked for, and into sight.
  await expect(explanation).toHaveCount(0);
  await page.getByRole("button", { name: "Пояснення" }).click();
  await expect(explanation).toBeInViewport();
  await expectAccessible(page);
  await next.click();
  await expect(question(page, cards[1]!.text)).toBeFocused();
  await page.getByRole("button", { name: "Показати відповідь" }).click();
  await expect(rightOption(page, cards[1]!)).toContainText("Правильна відповідь");

  await visit(page, "/uk/ua/b");
  await expect(page.getByRole("link", { name: /^Картки/ })).toContainText(`Продовжити: 2 з ${cards.length}`);
  await page.getByRole("link", { name: /^Картки/ }).click();
  for (const card of cards.slice(2)) {
    await expect(question(page, card.text)).toBeVisible();
    await rightOption(page, card).click();
    await page.getByRole("button", { name: /^(Далі|Результат)$/ }).click();
  }
  await expect(page.getByRole("heading", { name: "Картки пройдено" })).toBeFocused();
  await expect(page.getByText(`Правильних відповідей: ${cards.length - 2} з ${cards.length}`)).toBeVisible();
  await expectAccessible(page);

  // An answer counts, an answer that was only read does not; the mistake is due at once.
  const progress = await saved<{ questions: Record<string, unknown> }>(page, "question-progress");
  expect(Object.keys(progress.questions)).toHaveLength(cards.length - 1);
  await page.getByRole("button", { name: "Наступні картки" }).click();
  await expect(page.getByText("Картка 1 з 20")).toBeVisible();
  await expect(question(page, cards[0]!.text)).toBeVisible();
});

test("a finished exam can be reviewed, and its mistakes go to the error list once", async ({ page }) => {
  await visit(page, "/uk/ua/b/exam");
  await page.getByRole("button", { name: "Почати іспит" }).click();
  await expect(options(page).first()).toBeVisible();
  const run = await saved<{ items: { questionId: string; optionOrder: number[] }[] }>(page, "exam-run");
  const next = page.getByRole("button", { name: "Відповісти" });

  // One mistake, one right answer, the rest is left open.
  const [first, second] = run.items.map((item) => ({ ...item, question: bank.get(item.questionId)! }));
  const wrong = first!.optionOrder.findIndex((option) => option !== first!.question.answer);
  await options(page).nth(wrong).click();
  await next.click();
  await options(page).nth(second!.optionOrder.indexOf(second!.question.answer)).click();
  await next.click();
  await page.getByRole("button", { name: "Завершити іспит достроково" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Завершити іспит" }).click();

  await page.getByRole("link", { name: "Розібрати відповіді" }).click();
  await expect(h1(page)).toHaveText("Розбір спроби");
  await expect(page.getByText("Не на всі питання дано відповідь.")).toBeVisible();
  await expect(page.getByText("1 з 20 (5%)")).toBeVisible();
  await expect(page.getByRole("radio", { name: "Помилки та пропущені (19)" })).toBeChecked();
  const reviewed = page.getByRole("listitem").filter({ has: page.getByRole("heading", { level: 3 }) });
  await expect(reviewed).toHaveCount(19);
  await expect(reviewed.first()).toContainText(first!.question.options[first!.optionOrder[wrong]! - 1]!);
  await expect(reviewed.first()).toContainText(first!.question.options[first!.question.answer - 1]!);
  await expectAccessible(page);
  await page.getByRole("radio", { name: "Усі питання (20)" }).check();
  await expect(reviewed).toHaveCount(20);

  await page.reload({ waitUntil: "networkidle" });
  await expect(h1(page)).toHaveText("Розбір спроби");
  await page.getByRole("link", { name: "Тренувати помилки" }).click();
  await expect(page.getByText("Питання 1 з 1", { exact: true })).toBeVisible();
  // Opening the exam again must not count its answers twice.
  await visit(page, "/uk/ua/b/exam");
  await expect(page.getByRole("button", { name: "Почати іспит" })).toBeVisible();
  const progress = await saved<{ questions: Record<string, { attempts: number }> }>(page, "question-progress");
  expect(Object.values(progress.questions).map((record) => record.attempts)).toEqual([1, 1]);
});

test("the progress moves to a file and back, and a foreign file changes nothing", async ({ page }) => {
  await visit(page, "/uk/ua/b/practice/topics/pdr-12");
  await page.getByRole("button", { name: "Додати питання в обране" }).click();
  await expect(page.getByRole("button", { name: "Прибрати питання з обраного" })).toBeVisible();

  await visit(page, "/uk/settings");
  const waiting = page.waitForEvent("download");
  await page.getByRole("button", { name: "Зберегти у файл" }).click();
  const download = await waiting;
  expect(download.suggestedFilename()).toMatch(/^megacatalog-\d{4}-\d{2}-\d{2}\.json$/);
  const path = await download.path();

  await page.getByRole("button", { name: "Стерти локальні дані" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Стерти" }).click();
  await expect(page.getByText("Локальні дані стерто")).toBeVisible();

  const input = page.locator('input[type="file"]');
  await input.setInputFiles({ name: "other.json", mimeType: "application/json", buffer: Buffer.from('{"a":1}') });
  await expect(page.getByRole("alert")).toContainText("Це не файл із прогресом");
  await input.setInputFiles(path);
  await expect(page.getByRole("dialog", { name: "Замінити дані на цьому пристрої?" })).toBeVisible();
  await page.getByRole("button", { name: "Замінити" }).click();
  await expect(page.getByText("Прогрес відновлено")).toBeVisible();
  await visit(page, "/uk/ua/b/favorites");
  await expect(question(page, questionsOf("pdr-12")[0]!.text)).toBeVisible();
});

test.describe("without the question bank", () => {
  test.use({ allowNotFound: true });

  test("the page offers another try", async ({ page }) => {
    await page.route("**/bank/*.json", (route) => route.fulfill({ status: 404 }));
    await visit(page, "/uk/ua/b/practice/training");
    await expect(page.getByRole("alert")).toContainText("Не вдалося завантажити питання.");
    await page.unroute("**/bank/*.json");
    await page.getByRole("button", { name: "Спробувати ще раз" }).click();
    await expect(page.getByText("Питання 1 з 20")).toBeVisible();
  });
});

test("an answer the browser cannot store is not reported as saved", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new Error("blocked"); };
  });
  await visit(page, "/uk/ua/b/practice/topics/pdr-12");
  await options(page).first().click();
  await expect(page.getByRole("alert")).toContainText("Не вдалося зберегти цю спробу.");
  await page.getByRole("button", { name: "Додати питання в обране" }).click();
  await expect(page.getByText("Не вдалося зберегти. Перевірте, чи працює локальне сховище браузера.")).toBeVisible();
});

test("a country without questions stays empty", async ({ page }) => {
  await visit(page, "/uk/br/b/practice/training");
  await expect(page.getByRole("heading", { name: "Тем для практики ще немає" })).toBeVisible();
  await visit(page, "/uk/br/b/learn/cards");
  await expect(page.getByRole("heading", { name: "Карток ще немає" })).toBeVisible();
});
