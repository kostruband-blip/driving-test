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
  for (const path of ["/uk/ua/b", "/uk/ua/b/learn/topics", "/uk/ua/b/results", "/uk/settings"]) {
    await visit(page, path);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const lastLink = page.getByRole("contentinfo").getByRole("link").last();
    const link = await lastLink.boundingBox();
    const bar = await page.getByRole("navigation", { name: "Нижня навігація" }).boundingBox();
    expect(link!.y + link!.height, path).toBeLessThanOrEqual(bar!.y);
  }
});

test("the three ways to study fit the first screen of a phone and stand side by side on a tablet", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "viewport sizes are set by the test");
  const mode = (name: string) => page.getByRole("main").getByRole("link", { name: new RegExp(`^${name}`) });
  await page.setViewportSize({ width: 390, height: 844 });
  await visit(page, "/uk/ua/b");
  for (const name of ["Картки", "Тренування", "Іспит", "Робота над помилками"]) await expect(mode(name)).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("navigation", { name: "Нижня навігація" })).toBeVisible();

  await page.setViewportSize({ width: 834, height: 1112 });
  const [cards, exam] = [(await mode("Картки").boundingBox())!, (await mode("Іспит").boundingBox())!];
  expect(cards.y).toBe(exam.y);
  await expect(page.getByRole("navigation", { name: "Нижня навігація" })).toBeHidden();
  await expect(page.getByRole("navigation", { name: "Основна навігація" }).getByRole("link")).toHaveCount(4);
});
