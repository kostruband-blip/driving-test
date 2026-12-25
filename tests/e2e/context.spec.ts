import { chooseLanguage, expect, h1, isPhone, openMenu, openSection, test, visit } from "./fixtures";

test("a new language keeps the same page", async ({ page }) => {
  await visit(page, "/uk/ua/b/learn/topics/pdr-16");
  await chooseLanguage(page, "Русский");
  await expect(page).toHaveURL(/\/ru\/ua\/b\/learn\/topics\/pdr-16\/?$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await expect(h1(page)).toHaveText("Проезд перекрёстков");
  await expect(page.getByText("Проїзд перехресть").first()).toHaveAttribute("lang", "uk");
  await expect(page.getByRole("status").filter({ hasText: "Язык интерфейса" })).toBeVisible();
});

test("only the planned English option is unavailable, and Portuguese is not offered", async ({ page }) => {
  await visit(page, "/uk/settings");
  const language = page.getByRole("main").getByLabel("Мова інтерфейсу");
  await expect(language.locator("option")).toHaveCount(3);
  await expect(language.locator("option[disabled]")).toHaveText([/English/]);
  await expect(language.locator("option").filter({ hasText: "Português" })).toHaveCount(0);

  await page.getByRole("banner").getByRole("button", { name: /Мова інтерфейсу/ }).click();
  await expect(page.getByRole("button", { name: /Português/ })).toHaveCount(0);
});

test("progress stays on this device and can be erased", async ({ page }) => {
  await visit(page, "/uk/ua/b/learn/topics/pdr-1");
  await openSection(page, "Мій прогрес");
  await expect(page.getByRole("main").getByText("1 з 41")).toBeVisible();

  await visit(page, "/uk/ua/b");
  await openSection(page, "Мій прогрес");
  await expect(page.getByRole("main").getByText("1 з 41")).toBeVisible();

  await openSection(page, "Налаштування");
  await page.getByRole("button", { name: "Стерти локальні дані" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Стерти" }).click();
  await expect(page.getByRole("status").filter({ hasText: /стерт/i })).toBeVisible();
  await visit(page, "/uk/ua/b/progress");
  await expect(page.getByRole("heading", { name: "Ви ще не відкривали тем" })).toBeVisible();
});

test("the navigation shows real progress and follows it", async ({ page }) => {
  await visit(page, "/uk/ua/b");
  const progress = page.getByRole("dialog", { name: "Меню" }).getByRole("link", { name: /^Мій прогрес/ });
  await openMenu(page);
  await expect(progress).toHaveAccessibleName("Мій прогрес . Відкрито тем: 0 з 41");
  await page.keyboard.press("Escape");
  await openSection(page, "Навчання");
  await page.getByRole("main").getByRole("link", { name: /^Теми/ }).click();
  await page.getByRole("main").getByRole("link", { name: /Загальні положення/ }).click();
  await expect(page).toHaveURL(/pdr-1\/?$/);
  await openMenu(page);
  await expect(progress).toHaveAccessibleName("Мій прогрес . Відкрито тем: 1 з 41");
});

test("the current section is marked", async ({ page }) => {
  await visit(page, "/uk/ua/b/learn/signs/warning");
  const menu = await openMenu(page);
  await expect(menu.getByRole("link", { name: "Дорожні знаки" })).toHaveAttribute("aria-current", "true");
  await page.keyboard.press("Escape");
  await visit(page, "/uk/ua/b/progress");
  const bar = page.getByRole("navigation", { name: isPhone(page) ? "Нижня навігація" : "Основна навігація" });
  await expect(bar.getByRole("link")).toHaveText(["Головна", "Прогрес", "Налаштування", "Допомога"]);
  await expect(bar.getByRole("link", { name: "Прогрес" })).toHaveAttribute("aria-current", "page");
});

test("country and category choices are not offered", async ({ page }) => {
  await visit(page, "/uk/ua/b/errors");
  const banner = page.getByRole("banner");
  await expect(banner.getByRole("button", { name: /Мова інтерфейсу/ })).toBeVisible();
  await expect(banner.getByRole("button", { name: /Змінити країну/ })).toHaveCount(0);
  await expect(banner.getByText("ПДР України")).toBeVisible();

  await visit(page, "/uk/settings");
  const main = page.getByRole("main");
  await expect(main.getByLabel("Країна навчання")).toHaveCount(0);
  await expect(main.getByLabel("Категорія", { exact: true })).toHaveCount(0);
  await expect(main.getByLabel("Мова інтерфейсу")).toBeVisible();
});
