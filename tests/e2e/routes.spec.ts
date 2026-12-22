import { prerenderPaths } from "../../scripts/prerender-paths";
import { expect, h1, isPhone, test, visit } from "./fixtures";

/** Every pre-rendered page answers, and every internal link and anchor on it works. */
test("no page is missing and no internal link is broken", async ({ request }, info) => {
  test.skip(info.project.name !== "desktop", "the pages are the same for every screen");
  test.setTimeout(120_000);

  // Brazil is reached through the country selector, so start from the full list of pages.
  const expected = prerenderPaths().map((path) => path.replace(/\/?$/, "/"));
  const queue = [...expected];
  const pages = new Map<string, string>();
  const anchors: [string, string, string][] = [];
  const broken: string[] = [];

  while (queue.length > 0) {
    const path = queue.shift()!;
    if (pages.has(path)) continue;
    const response = await request.get(path);
    if (response.status() !== 200) {
      broken.push(`${path}: ${response.status()}`);
      pages.set(path, "");
      continue;
    }
    const html = await response.text();
    pages.set(path, html);
    for (const [, href] of html.matchAll(/<a\b[^>]*?\shref="(\/[^"]*)"/g)) {
      const url = new URL(href!.replace(/&amp;/g, "&"), "http://x");
      const target = url.pathname.replace(/\/?$/, "/");
      if (url.hash) anchors.push([path, target, url.hash.slice(1)]);
      if (!pages.has(target)) queue.push(target);
    }
  }
  for (const [from, target, id] of anchors) {
    if (!pages.get(target)?.includes(`id="${id}"`)) broken.push(`${from} -> ${target}#${id}: no such anchor`);
  }

  expect(broken).toEqual([]);
  // Nothing is linked that was not pre-rendered.
  expect([...pages.keys()].sort()).toEqual([...new Set(expected)].sort());
});

test("the site carries the licences of what it bundles", async ({ request }) => {
  const response = await request.get("/third-party-licenses.md");
  expect(response.status()).toBe(200);
  const text = await response.text();
  for (const part of ["## react ", "## lucide-react ", "## @fontsource-variable/inter ", "SIL OPEN FONT LICENSE"]) {
    expect(text).toContain(part);
  }
});

test.describe("unknown addresses", () => {
  test.use({ allowNotFound: true });

  for (const path of ["/uk/xx", "/uk/ua/c", "/uk/ua/b/learn/topics/nope", "/ru/ua/b/nothing", "/en/ua/b"]) {
    test(`${path} says that there is no such page`, async ({ page }) => {
      const response = await page.goto(path, { waitUntil: "networkidle" });
      expect(response?.status()).toBe(404);
      await expect(h1(page)).toHaveText(/Сторінку не знайдено|Страница не найдена/);
    });
  }
});

test("a directory address gets its trailing slash and the query survives hydration", async ({ page }) => {
  await visit(page, "/uk/ua/b/tools?group=exam");
  await expect(page).toHaveURL(/\/tools\/\?group=exam$/);
  await expect(page.getByRole("heading", { name: "Іспит", level: 2 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Практика", level: 2 })).toBeHidden();
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Практика", level: 2 })).toBeHidden();
});

test("the filter of all functions narrows the list, by pointer and by arrow keys", async ({ page }) => {
  await visit(page, "/uk/ua/b/tools");
  const headings = page.getByRole("main").getByRole("heading", { level: 2 });
  await page.getByRole("tab", { name: "Іспит" }).click();
  await expect(headings).toHaveText(["Іспит"]);
  await expect(page).toHaveURL(/group=exam/);
  await page.getByRole("tab", { name: "Іспит" }).press("ArrowRight");
  await expect(headings).toHaveText(["Візуальне навчання"]);
  await expect(page.getByRole("tab", { name: "Візуальне навчання" })).toBeFocused();
});

test("every section of the navigation opens", async ({ page }) => {
  test.skip(isPhone(page), "the sidebar lists every section");
  await visit(page, "/uk/ua/b");
  const nav = page.getByRole("navigation", { name: "Основна навігація" });
  const names = await nav.getByRole("link").locator("span:first-of-type").allTextContents();
  expect(names).toHaveLength(15);
  for (const name of names) {
    await nav.getByRole("link", { name: new RegExp(`^${name}`) }).click();
    await expect(h1(page)).toBeVisible();
    await expect(page.getByText("Сторінку не знайдено")).toBeHidden();
    await expect(nav.getByRole("link", { name: new RegExp(`^${name}`) })).toHaveAttribute("aria-current", "page");
  }
});
