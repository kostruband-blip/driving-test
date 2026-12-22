import { KEYS } from "../../src/data/user-repositories";
import { chooseCountry, expect, h1, isPhone, openSection, test, visit } from "./fixtures";

test("a new language keeps the same page", async ({ page }) => {
  await visit(page, "/uk/ua/b/learn/topics/pdr-16");
  if (isPhone(page)) {
    await page.getByRole("button", { name: /Змінити країну/ }).click();
    await page.getByRole("dialog").getByLabel("Мова інтерфейсу").selectOption("ru");
  } else {
    await page.getByRole("button", { name: /^Мова інтерфейсу/ }).click();
    await page.getByRole("button", { name: "Русский" }).click();
  }
  await expect(page).toHaveURL(/\/ru\/ua\/b\/learn\/topics\/pdr-16\/?$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await expect(h1(page)).toHaveText("Проезд перекрёстков");
  await expect(page.getByText("Проїзд перехресть").first()).toHaveAttribute("lang", "uk");
  await expect(page.getByRole("status").filter({ hasText: "Язык интерфейса" })).toBeVisible();
});

test("planned languages cannot be chosen", async ({ page }) => {
  await visit(page, "/uk/settings");
  const language = page.getByRole("main").getByLabel("Мова інтерфейсу");
  await expect(language.locator("option[disabled]")).toHaveText([/English/, /Português/]);
});

test("an unfinished exam asks before the country changes", async ({ page }) => {
  await visit(page, "/uk/ua/b/learn");
  // The exam engine is stage D; an unfinished session is written into storage directly.
  await page.evaluate((key) => {
    const now = Date.now();
    const data = {
      id: "e2e",
      jurisdictionId: "ua",
      categoryCode: "B",
      startedAt: new Date(now).toISOString(),
      deadlineAt: new Date(now + 20 * 60_000).toISOString(),
    };
    localStorage.setItem(key, JSON.stringify({ schema: 1, updatedAt: data.startedAt, data }));
  }, KEYS.currentExam({ jurisdictionId: "ua", categoryCode: "B" }));
  const warning = page.getByRole("dialog", { name: "Є незавершений іспит" });

  await chooseCountry(page, "Україна", "Бразилія");
  await expect(warning).toBeVisible();
  await warning.getByRole("button", { name: "Залишитися" }).click();
  await expect(page).toHaveURL(/\/uk\/ua\/b\/learn\/?$/);

  if (isPhone(page)) await page.getByRole("dialog").getByRole("button", { name: "Закрити" }).click();
  await chooseCountry(page, "Україна", "Бразилія");
  await warning.getByRole("button", { name: "Перейти" }).click();
  await expect(page).toHaveURL(/\/uk\/br\/b\/learn\/?$/);
});

test("progress is kept apart for each country and can be erased", async ({ page }) => {
  await visit(page, "/uk/ua/b/learn/topics/pdr-1");
  await openSection(page, "Мій прогрес");
  await expect(page.getByRole("main").getByText("1 з 37")).toBeVisible();

  await chooseCountry(page, "Україна", "Бразилія");
  await expect(page.getByRole("heading", { name: "Ви ще не відкривали тем" })).toBeVisible();
  await chooseCountry(page, "Бразилія", "Україна");
  await expect(page.getByRole("main").getByText("1 з 37")).toBeVisible();

  await openSection(page, "Налаштування");
  await page.getByRole("button", { name: "Стерти локальні дані" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Стерти" }).click();
  await expect(page.getByRole("status").filter({ hasText: /стерт/i })).toBeVisible();
  await visit(page, "/uk/ua/b/progress");
  await expect(page.getByRole("heading", { name: "Ви ще не відкривали тем" })).toBeVisible();
});

test("the navigation shows real progress and follows it", async ({ page }) => {
  test.skip(isPhone(page), "the phone shows it inside More");
  await visit(page, "/uk/ua/b");
  const progress = page.getByRole("navigation", { name: "Основна навігація" }).getByRole("link", { name: /^Мій прогрес/ });
  await expect(progress).toHaveAccessibleName("Мій прогрес . Відкрито тем: 0 з 37");
  await openSection(page, "Навчання");
  await page.getByRole("main").getByRole("link", { name: /^Теми/ }).click();
  await page.getByRole("main").getByRole("link", { name: /Загальні положення/ }).click();
  await expect(progress).toHaveAccessibleName("Мій прогрес . Відкрито тем: 1 з 37");
});

test("the current section is marked", async ({ page }) => {
  await visit(page, "/uk/ua/b/learn/signs/warning");
  const nav = page.getByRole("navigation", { name: isPhone(page) ? "Нижня навігація" : "Основна навігація" });
  if (isPhone(page)) await expect(nav.getByRole("button", { name: "Ще" })).toHaveClass(/moreActive/);
  else await expect(nav.getByRole("link", { name: "Дорожні знаки" })).toHaveAttribute("aria-current", "true");
});

test("the country, jurisdiction and category are always in sight", async ({ page }) => {
  await visit(page, "/uk/ua/b/errors");
  if (isPhone(page)) {
    await expect(page.getByRole("button", { name: /Україна, Категорія B/ })).toContainText("UA · B");
  } else {
    const header = page.getByRole("banner");
    await expect(header.getByRole("button", { name: "Країна навчання: Україна" })).toBeVisible();
    await expect(header.getByText("Вся країна")).toBeVisible();
    await expect(header.getByRole("button", { name: /^Категорія/ })).toContainText("Категорія B");
  }
});
