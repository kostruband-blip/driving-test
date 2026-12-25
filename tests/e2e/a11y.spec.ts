import { expect, h1, openMenu, test, violations, visit } from "./fixtures";

const PAGES = [
  "/",
  "/uk",
  "/uk/ua",
  "/uk/ua/b",
  "/uk/ua/b/tools",
  "/uk/ua/b/study",
  "/uk/ua/b/search?q=трамвай",
  "/uk/ua/b/scenarios/junctions",
  "/uk/ua/b/errors",
  "/uk/ua/b/learn",
  "/uk/ua/b/learn/rules",
  "/uk/ua/b/learn/topics",
  "/uk/ua/b/learn/topics/pdr-16",
  "/uk/ua/b/learn/signs",
  "/uk/ua/b/learn/signs/warning",
  "/uk/ua/b/learn/cards",
  "/uk/ua/b/practice/training",
  "/uk/ua/b/practice/training?setup=1",
  "/uk/ua/b/learn/signs/trainer",
  "/uk/ua/b/learn/markings",
  "/uk/ua/b/practice",
  "/uk/ua/b/practice/topics",
  "/uk/ua/b/practice/topics/pdr-16",
  "/uk/ua/b/exam",
  "/uk/ua/b/results",
  "/uk/ua/b/progress",
  "/uk/profile",
  "/uk/settings",
  "/uk/help",
  "/ru/sources",
];

for (const theme of ["light", "dark"] as const) test(`pages have no accessibility violations that axe can detect: ${theme}`, async ({ page }) => {
  test.setTimeout(180_000);
  await page.emulateMedia({ colorScheme: theme });
  const found: Record<string, string[]> = {};
  for (const path of PAGES) {
    await visit(page, path);
    if (path !== "/") await expect(h1(page)).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.dataset.theme ?? "light")).toBe(theme);
    const list = await violations(page);
    if (list.length > 0) found[path] = list;
  }
  expect(found).toEqual({});
});

test("open menus and dialogs have no detectable violations", async ({ page }) => {
  await visit(page, "/uk/ua/b");
  await openMenu(page);
  expect(await violations(page)).toEqual([]);
  await page.keyboard.press("Escape");
  await page.getByRole("banner").getByRole("button", { name: /Мова інтерфейсу/ }).click();
  expect(await violations(page)).toEqual([]);
});

test("the keyboard can skip the navigation and use the menus", async ({ page }) => {
  await visit(page, "/uk/ua/b");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Перейти до вмісту" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();

  const menu = page.getByRole("button", { name: "Меню" });
  await menu.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Меню" });
  await expect(dialog).toBeVisible();
  for (let i = 0; i < 25; i += 1) await page.keyboard.press("Tab");
  expect(await dialog.evaluate((node) => node.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(menu).toBeFocused();

  await page.getByRole("main").getByRole("link", { name: /^Іспит/ }).focus();
  await page.keyboard.press("Enter");
  await expect(h1(page)).toHaveText("Пробний іспит");
  await expect(page.locator("#main")).toBeFocused();
});
