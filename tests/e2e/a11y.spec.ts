import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";

import { expect, h1, isPhone, test, visit } from "./fixtures";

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
  "/uk/br/b",
];

async function violations(page: Page) {
  const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
}

for (const theme of ["light", "dark"] as const) test(`pages have no accessibility violations that axe can detect: ${theme}`, async ({ page }) => {
  test.setTimeout(180_000);
  await page.emulateMedia({ colorScheme: theme });
  const found: Record<string, string[]> = {};
  for (const path of PAGES) {
    await visit(page, path);
    if (path !== "/") await expect(h1(page)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.dataset.theme ?? "light")).toBe(theme);
    const list = await violations(page);
    if (list.length > 0) found[path] = list;
  }
  expect(found).toEqual({});
});

test("open menus and dialogs have no detectable violations", async ({ page }) => {
  await visit(page, "/uk/ua/b");
  if (isPhone(page)) {
    await page.getByRole("button", { name: "Ще" }).click();
    expect(await violations(page)).toEqual([]);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: /Змінити країну/ }).click();
    expect(await violations(page)).toEqual([]);
  } else {
    await page.getByRole("button", { name: /^Країна навчання/ }).click();
    expect(await violations(page)).toEqual([]);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Меню користувача" }).click();
    expect(await violations(page)).toEqual([]);
  }
});

test("the keyboard can skip the navigation and use the menus", async ({ page }) => {
  await visit(page, "/uk/ua/b");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Перейти до вмісту" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();

  if (isPhone(page)) {
    const more = page.getByRole("button", { name: "Ще" });
    await more.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: "Усі розділи" });
    await expect(dialog).toBeVisible();
    for (let i = 0; i < 20; i += 1) await page.keyboard.press("Tab");
    expect(await dialog.evaluate((node) => node.contains(document.activeElement))).toBe(true);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(more).toBeFocused();
  } else {
    const country = page.getByRole("button", { name: /^Країна навчання/ });
    await country.focus();
    await page.keyboard.press("Enter");
    await expect(country).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Escape");
    await expect(country).toHaveAttribute("aria-expanded", "false");
    await expect(country).toBeFocused();
    const link = page.getByRole("navigation", { name: "Основна навігація" }).getByRole("link", { name: "Іспит" });
    await link.focus();
    await page.keyboard.press("Enter");
    await expect(h1(page)).toHaveText("Пробний іспит");
    await expect(page.locator("#main")).toBeFocused();
  }
});
