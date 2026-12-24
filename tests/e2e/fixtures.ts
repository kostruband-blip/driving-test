import AxeBuilder from "@axe-core/playwright";
import { type Page, expect, test as base } from "@playwright/test";

/** Every test fails on an uncaught error or a console error, unless it expects a 404. */
export const test = base.extend<{ problems: string[]; allowNotFound: boolean; failOnProblems: void }>({
  problems: async ({}, use) => use([]),
  allowNotFound: [false, { option: true }],
  failOnProblems: [
    async ({ page, problems, allowNotFound }, use) => {
      page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
      page.on("console", (message) => {
        if (message.type() !== "error") return;
        if (allowNotFound && message.text().includes("status of 404")) return;
        problems.push(`console: ${message.text()}`);
      });
      await use();
      expect(problems, "errors in the browser").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1280) < 768;

/** Opens a page and waits until the app is interactive. */
export async function visit(page: Page, path: string) {
  await page.goto(path, { waitUntil: "networkidle" });
}

const exact = (label: string) => new RegExp(`^${label}`);

/** The list of all sections behind the button in the header. */
export async function openMenu(page: Page) {
  await page.getByRole("banner").getByRole("button", { name: "Меню" }).click();
  return page.getByRole("dialog", { name: "Меню" });
}

/** Opens any section through the menu, which is the same on every screen. */
export async function openSection(page: Page, label: string) {
  await (await openMenu(page)).getByRole("link", { name: exact(label) }).click();
}

/** Changes the country with the flag in the header. */
export async function chooseCountry(page: Page, next: string) {
  await page.getByRole("button", { name: /Змінити країну/ }).click();
  const drawer = page.getByRole("dialog", { name: "Країна, категорія та мова" });
  await drawer.getByLabel("Країна навчання").selectOption({ label: await optionLabel(drawer, next) });
}

async function optionLabel(scope: ReturnType<Page["getByRole"]>, name: string) {
  const labels = await scope.getByLabel("Країна навчання").locator("option").allTextContents();
  return labels.find((label) => label.startsWith(name)) ?? name;
}

export const h1 = (page: Page) => page.getByRole("heading", { level: 1 });

/** Puts the bars that stay on the screen into their places in the page, or back again. */
const pinBars = (page: Page, pinned: boolean) =>
  page.evaluate((back) => {
    for (const node of document.querySelectorAll<HTMLElement>("body *")) {
      if (back) node.style.removeProperty("position");
      else if (getComputedStyle(node).position === "sticky") node.style.setProperty("position", "relative", "important");
    }
  }, pinned);

/** What axe finds. An answer half under a bar is not too small: it can be scrolled into sight. */
export async function violations(page: Page) {
  await pinBars(page, false);
  const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  await pinBars(page, true);
  return result.violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`);
}

export async function expectAccessible(page: Page) {
  expect(await violations(page)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
}

const answers = (page: Page) => page.getByRole("group", { name: "Варіанти відповіді" }).getByRole("button");
type Printed = { options: string[]; answer: number };
/** Options stand in random order, so tests find them by their text. */
export const rightOption = (page: Page, question: Printed) => answers(page).filter({ has: page.getByText(question.options[question.answer - 1]!, { exact: true }) });
export const wrongOption = (page: Page, question: Printed) => answers(page).filter({ has: page.getByText(question.options[question.answer === 1 ? 1 : 0]!, { exact: true }) });
