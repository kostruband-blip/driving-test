import { expect, expectAccessible, h1, isPhone, test, visit } from "./fixtures";

test("D4 practice-exam simulation runs a timer, records answers and shows a result", async ({ page }) => {
  await visit(page, "/uk/ua/b/exam");
  await expect(h1(page)).toHaveText("Пробний іспит");
  await expect(page.getByText(/офіційний розподіл питань/)).toBeVisible();
  await page.getByRole("button", { name: "Почати тренувальну симуляцію" }).click();
  const monitor = page.getByRole("group", { name: "Екран тренувального іспиту в корпусі монітора" });
  await expect(monitor).toBeVisible();
  await expect(monitor.getByText("Global Driving Test", { exact: true })).toBeVisible();
  const questionPanel = page.getByRole("region", { name: "Питання 1 з 20" });
  const palette = page.getByRole("navigation", { name: "Навігація питаннями" });
  const questionPanelBox = await questionPanel.boundingBox();
  const paletteBox = await palette.boundingBox();
  expect(questionPanelBox && paletteBox && paletteBox.y >= questionPanelBox.y + questionPanelBox.height).toBe(true);
  await expect(page.getByText("Питання 1 з 20", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Залишилося часу")).toBeVisible();
  const optionButtons = page.getByRole("group", { name: "Варіанти відповіді" }).getByRole("button");
  await optionButtons.first().click();
  await expect(optionButtons.first()).toHaveAttribute("aria-pressed", "true");
  await expect(optionButtons.first()).not.toContainText("Правильна відповідь");
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByText("Питання 2 з 20", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Попереднє питання" }).click();
  await expect(page.getByRole("group", { name: "Варіанти відповіді" }).getByRole("button").first()).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Наступне питання" }).click();
  await expect(page.getByText("Питання 2 з 20", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Позначити для перегляду" }).click();
  await expect(page.getByRole("navigation", { name: "Навігація питаннями" }).getByRole("button", { name: /Питання 2 з 20.*Позначено для перегляду/ })).toBeVisible();
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByRole("navigation", { name: "Навігація питаннями" }).getByRole("button", { name: /Питання 2 з 20.*Позначено для перегляду/ })).toBeVisible();
  await page.getByRole("button", { name: "Завершити симуляцію" }).click();
  await expect(page.getByRole("dialog", { name: "Завершити симуляцію?" })).toBeVisible();
  await page.getByRole("button", { name: "Завершити попри пропущені питання" }).click();
  await expect(page.getByRole("heading", { name: /Тренувальну спробу не складено|Тренувальну спробу складено/ })).toBeVisible();
  await visit(page, "/uk/ua/b/results");
  await expect(page.getByRole("heading", { name: /Складено|Не складено/ })).toBeVisible();
});

test("the exam screen keeps its size and its buttons in place on every question", async ({ page }) => {
  await visit(page, "/uk/ua/b/exam");
  await page.getByRole("button", { name: "Почати тренувальну симуляцію" }).click();
  const monitor = page.getByRole("group", { name: "Екран тренувального іспиту в корпусі монітора" });
  const next = page.getByRole("button", { name: "Наступне питання" });
  const mark = page.getByRole("button", { name: /Позначити для перегляду|Зняти позначку/ });
  await expect(monitor).toBeVisible();
  await expect(monitor.getByText(/^(20:00|19:5\d)$/)).toBeVisible();
  const places = async () => JSON.stringify(await Promise.all([monitor, next, mark].map((item) => item.boundingBox())));
  // After a new window size the browser needs a moment: read until two readings agree.
  const settled = async () => {
    let last = "";
    await expect(async () => {
      const previous = last;
      last = await places();
      expect(last).toBe(previous);
    }).toPass({ intervals: [100] });
    return last;
  };
  const first = await settled();

  // The whole monitor is on the screen: not under the header, not under the bottom bar.
  const box = (await monitor.boundingBox())!;
  const viewport = page.viewportSize()!;
  expect(box.y).toBeGreaterThanOrEqual(64);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height - (isPhone(page) ? 64 : 0));
  await expectAccessible(page);

  await mark.click();
  expect(await places()).toBe(first);
  for (let index = 2; index <= 20; index += 1) {
    await next.click();
    await expect(page.getByRole("region", { name: `Питання ${index} з 20` })).toBeVisible();
    expect(await places(), `question ${index}`).toBe(first);
    await expect(page.getByRole("navigation", { name: "Навігація питаннями" }).locator("[aria-current]")).toBeInViewport({ ratio: 0.9 });
  }

  // The label of the marking button is the longest: it must not push the others on narrow screens.
  for (const size of isPhone(page) ? [{ width: 360, height: 640 }] : [{ width: 768, height: 1024 }, { width: 1024, height: 768 }]) {
    await page.setViewportSize(size);
    const before = await settled();
    await mark.click();
    expect(await settled(), `${size.width} px`).toBe(before);
  }
});
