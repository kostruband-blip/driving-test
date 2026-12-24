/** The site without a connection: what was visited, and everything after the download. */
import { expect, h1, test, visit } from "./fixtures";

test.use({ serviceWorkers: "allow" });

const control = (page: Parameters<typeof visit>[0]) =>
  page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) await new Promise((resolve) => navigator.serviceWorker.addEventListener("controllerchange", resolve, { once: true }));
  });

test("a downloaded site opens pages that were never visited", async ({ page, context }) => {
  test.setTimeout(180_000);
  await visit(page, "/uk/settings");
  await control(page);
  await page.getByRole("button", { name: /Зберегти на пристрої/ }).click();
  await expect(page.getByText("Сайт збережено. Він працює без інтернету.")).toBeVisible({ timeout: 120_000 });

  await context.setOffline(true);
  await page.goto("/uk/ua/b/practice/topics/pdr-33");
  await expect(h1(page)).toHaveText("Дорожні знаки");
  const picture = page.getByRole("img", { name: "Малюнок до питання" }).first();
  await expect.poll(() => picture.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0);
  await page.getByRole("group", { name: "Варіанти відповіді" }).getByRole("button").first().click();
  await expect(page.getByRole("region", { name: "Пояснення відповіді" })).toContainText("Правильний варіант");
  // Moving inside the app and the whole bank work too.
  await page.goto("/uk/ua/b/exam");
  await page.getByRole("button", { name: "Почати тренувальну симуляцію" }).click();
  await expect(page.getByRole("group", { name: "Варіанти відповіді" }).getByRole("button").first()).toBeVisible();

  await context.setOffline(false);
  await visit(page, "/uk/settings");
  await page.getByRole("button", { name: "Видалити збережену копію" }).click();
  await expect(page.getByRole("button", { name: /Зберегти на пристрої/ })).toBeVisible();
});

test("the site can be installed", async ({ page, request }) => {
  await visit(page, "/uk");
  const manifest = (await (await request.get((await page.locator('link[rel="manifest"]').getAttribute("href"))!)).json()) as { icons: { src: string }[] };
  for (const { src } of manifest.icons) expect((await request.get(`/${src}`)).status(), src).toBe(200);
});
