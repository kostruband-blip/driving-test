import { expect, h1, test, visit } from "./fixtures";

test("D4 practice-exam simulation runs a timer, records answers and shows a result", async ({ page }) => {
  await visit(page, "/uk/ua/b/exam");
  await expect(h1(page)).toHaveText("Пробний іспит");
  await expect(page.getByText(/офіційний розподіл питань/)).toBeVisible();
  await page.getByRole("button", { name: "Почати тренувальну симуляцію" }).click();
  await expect(page.getByText("Питання 1 з 20", { exact: true })).toBeVisible();
  await expect(page.getByText(/Залишилося часу:/)).toBeVisible();
  const optionButtons = page.getByRole("group", { name: "Варіанти відповіді" }).getByRole("button");
  await optionButtons.first().click();
  await expect(optionButtons.first()).toHaveAttribute("aria-pressed", "true");
  await expect(optionButtons.first()).not.toContainText("Правильна відповідь");
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByText("Питання 2 з 20", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Попереднє питання" }).click();
  await expect(page.getByRole("group", { name: "Варіанти відповіді" }).getByRole("button").first()).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Наступне питання" }).click();
  await expect(page.getByText("Питання 2 з 20", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Завершити симуляцію" }).click();
  await expect(page.getByRole("heading", { name: /Тренувальну спробу не складено|Тренувальну спробу складено/ })).toBeVisible();
  await visit(page, "/uk/ua/b/results");
  await expect(page.getByRole("heading", { name: /Складено|Не складено/ })).toBeVisible();
});
