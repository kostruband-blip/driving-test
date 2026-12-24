import { expect, test, visit } from "./fixtures";

const PAGES = [
  "/uk",
  "/uk/ua",
  "/uk/ua/b",
  "/ru/ua/b",
  "/uk/ua/b/tools",
  "/ru/ua/b/study",
  "/ru/ua/b/search?q=трамвай",
  "/ru/ua/b/scenarios/junctions",
  "/uk/ua/b/learn",
  "/uk/ua/b/learn/rules",
  "/uk/ua/b/learn/topics",
  "/ru/ua/b/learn/topics/pdr-18",
  "/uk/ua/b/learn/signs",
  "/uk/ua/b/learn/signs/information",
  "/ru/ua/b/learn/signs/trainer",
  "/ru/ua/b/learn/markings",
  "/uk/ua/b/learn/directions/safety",
  "/uk/ua/b/practice",
  "/uk/ua/b/practice/topics",
  "/ru/ua/b/practice/training",
  "/ru/ua/b/learn/cards",
  "/uk/ua/b/favorites",
  "/uk/ua/b/practice/topics/pdr-33",
  "/ru/ua/b/practice/topics/safety",
  "/uk/ua/b/exam",
  "/uk/ua/b/scenarios",
  "/uk/ua/b/progress",
  "/uk/profile",
  "/uk/settings",
  "/ru/help",
  "/ru/sources",
  "/uk/br/b",
];
/** Small phone, phone, small tablet, tablet, laptop, desktop. */
const WIDTHS = [320, 360, 390, 768, 834, 1280, 1920];

for (const width of WIDTHS) {
  test(`nothing scrolls sideways at ${width}px`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "viewport sizes are set by the test");
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height: 800 });
    const wide: string[] = [];
    for (const path of PAGES) {
      await visit(page, path);
      const excess = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (excess > 0) wide.push(`${path}: ${excess}px`);
    }
    expect(wide).toEqual([]);
  });
}

test("the bottom bar never covers the end of a page", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "phone only");
  for (const path of ["/uk/ua/b", "/uk/ua/b/learn/topics", "/uk/ua/b/exam", "/uk/settings"]) {
    await visit(page, path);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const lastLink = page.getByRole("contentinfo").getByRole("link").last();
    const link = await lastLink.boundingBox();
    const bar = await page.getByRole("navigation", { name: "Нижня навігація" }).boundingBox();
    expect(link!.y + link!.height, path).toBeLessThanOrEqual(bar!.y);
  }
});

test("tablets get a narrow rail instead of the sidebar", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "viewport sizes are set by the test");
  await page.setViewportSize({ width: 834, height: 1112 });
  await visit(page, "/uk/ua/b");
  const rail = page.getByRole("navigation", { name: "Основна навігація" });
  await expect(rail.getByRole("link")).toHaveText([/Головна/, /Навчання/, /Дорожні знаки/, /Практика/, /Іспит/, /Мій прогрес/]);
  await rail.getByRole("button", { name: "Ще" }).click();
  await expect(page.getByRole("dialog", { name: "Усі розділи" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Нижня навігація" })).toBeHidden();
});
