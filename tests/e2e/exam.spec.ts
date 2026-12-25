import type { Page } from "@playwright/test";

import { expect, expectAccessible, h1, test, visit } from "./fixtures";

const options = (page: Page) => page.getByRole("group", { name: "Варіанти відповіді" }).getByRole("button");
const answer = (page: Page) => page.getByRole("button", { name: "Відповісти" });
const skip = (page: Page) => page.getByRole("button", { name: "Пропустити" });
const place = (page: Page, n: number) => page.getByText(`Питання ${n} з 20`, { exact: true });

async function start(page: Page) {
  await visit(page, "/uk/ua/b/exam");
  await page.getByRole("button", { name: "Почати іспит" }).click();
  await expect(place(page, 1)).toBeVisible();
}

test("an exam is answered one question after another, skipped ones return, and the result follows", async ({ page }) => {
  await visit(page, "/uk/ua/b/exam");
  await expect(h1(page)).toHaveText("Пробний іспит");
  await page.getByText("Умови іспиту").click();
  await expect(page.getByText(/офіційний розподіл питань/)).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Почати іспит" }).click();
  await expect(page.getByRole("timer", { name: "Залишилося часу" })).toHaveText(/^(20:00|19:5\d)$/);

  await expect(answer(page)).toBeDisabled();
  await skip(page).click();
  await expect(place(page, 2)).toBeVisible();
  // A mark can be changed until the learner answers, and nothing tells whether it is right.
  await options(page).nth(1).click();
  await options(page).first().click();
  await expect(options(page).first()).toHaveAttribute("aria-pressed", "true");
  await expect(options(page).nth(1)).not.toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Правильна відповідь")).toHaveCount(0);
  await expectAccessible(page);
  await answer(page).click();
  await expect(place(page, 3)).toBeVisible();

  // The next visit opens the first question that waits; the answered one can be found in the list.
  await page.reload({ waitUntil: "networkidle" });
  await expect(place(page, 1)).toBeVisible();
  await page.getByText("Усі питання (без відповіді: 19)").click();
  await page.getByRole("button", { name: "Питання 2 з 20 · Є відповідь" }).click();
  await expect(options(page).first()).toHaveAttribute("aria-pressed", "true");
  await skip(page).click();

  for (let n = 3; n <= 20; n += 1) {
    await expect(place(page, n)).toBeVisible();
    await options(page).first().click();
    await answer(page).click();
  }
  // Only the skipped question is left.
  await expect(place(page, 1)).toBeVisible();
  await expect(skip(page)).toBeDisabled();
  await options(page).first().click();
  await page.getByRole("button", { name: "Завершити іспит", exact: true }).click();
  await expect(page.getByRole("heading", { name: /Іспит успішно складено!|Іспит не складено/ })).toBeFocused();
  await expect(page.getByText(/Правильних відповідей: \d+ з 20/)).toBeVisible();
  await expectAccessible(page);

  await visit(page, "/uk/ua/b/results");
  await expect(page.getByRole("heading", { name: /^(Складено|Не складено)$/ })).toBeVisible();
  // The exam page is ready for the next attempt.
  await visit(page, "/uk/ua/b/exam");
  await expect(page.getByRole("button", { name: "Почати іспит" })).toBeVisible();
});

test("a pause hides the question and stops the clock, also after a reload", async ({ page }) => {
  await page.clock.install({ time: new Date(2027, 0, 11, 12) });
  await start(page);
  const timer = page.getByRole("timer");
  await page.clock.runFor(60_000);
  await expect(timer).toHaveText("19:00");
  await page.getByRole("button", { name: "Поставити на паузу" }).click();
  await expect(options(page)).toHaveCount(0);
  await page.clock.runFor(600_000);
  await expect(timer).toHaveText("19:00");
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Пауза" })).toBeVisible();
  await expect(timer).toHaveText("19:00");
  await expectAccessible(page);
  await page.getByRole("main").getByRole("button", { name: "Продовжити" }).last().click();
  await page.clock.runFor(60_000);
  await expect(timer).toHaveText("18:00");
  // Without answers the time runs out by itself.
  await page.clock.runFor(18 * 60_000);
  await expect(page.getByRole("heading", { name: "Іспит не складено" })).toBeVisible();
  await expect(page.getByText("Час вичерпано.")).toBeVisible();
});

test("the buttons of the exam stand at the same place on every question", async ({ page }) => {
  await start(page);
  const box = async () => JSON.stringify(await Promise.all([skip(page), answer(page)].map((item) => item.boundingBox())));
  const first = await box();
  const { y, height } = JSON.parse(first)[1] as { y: number; height: number };
  expect(y + height).toBeLessThanOrEqual(page.viewportSize()!.height);
  for (let n = 2; n <= 20; n += 1) {
    await skip(page).click();
    await expect(place(page, n)).toBeInViewport({ ratio: 1 });
    // On a wide screen a tall question may push them to the lower edge, never out of sight.
    await expect(answer(page)).toBeInViewport({ ratio: 1 });
    if (page.viewportSize()!.width < 768) expect(await box(), `question ${n}`).toBe(first);
  }
});
