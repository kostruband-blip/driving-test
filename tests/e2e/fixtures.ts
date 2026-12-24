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

const main = (page: Page) => page.getByRole("navigation", { name: "Основна навігація" });
const bottom = (page: Page) => page.getByRole("navigation", { name: "Нижня навігація" });
const exact = (label: string) => new RegExp(`^${label}`);

/** Opens a section the way a learner with this screen would: sidebar or bottom bar and "More". */
export async function openSection(page: Page, label: string) {
  if (!isPhone(page)) {
    await main(page).getByRole("link", { name: exact(label) }).click();
    return;
  }
  const direct = bottom(page).getByRole("link", { name: label, exact: true });
  if (await direct.count()) {
    await direct.click();
    return;
  }
  await bottom(page).getByRole("button", { name: "Ще" }).click();
  await page.getByRole("dialog").getByRole("link", { name: exact(label) }).click();
}

/** Changes the country with the control this screen offers. */
export async function chooseCountry(page: Page, current: string, next: string) {
  if (isPhone(page)) {
    await page.getByRole("button", { name: /Змінити країну/ }).click();
    const drawer = page.getByRole("dialog", { name: "Країна, категорія та мова" });
    await drawer.getByLabel("Країна навчання").selectOption({ label: await optionLabel(drawer, next) });
    return;
  }
  await page.getByRole("button", { name: `Країна навчання: ${current}` }).click();
  await page.getByRole("button", { name: exact(next) }).click();
}

async function optionLabel(scope: ReturnType<Page["getByRole"]>, name: string) {
  const labels = await scope.getByLabel("Країна навчання").locator("option").allTextContents();
  return labels.find((label) => label.startsWith(name)) ?? name;
}

export const h1 = (page: Page) => page.getByRole("heading", { level: 1 });

export async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
}

const answers = (page: Page) => page.getByRole("group", { name: "Варіанти відповіді" }).getByRole("button");
type Printed = { options: string[]; answer: number };
/** Options stand in random order, so tests find them by their text. */
export const rightOption = (page: Page, question: Printed) => answers(page).filter({ has: page.getByText(question.options[question.answer - 1]!, { exact: true }) });
export const wrongOption = (page: Page, question: Printed) => answers(page).filter({ has: page.getByText(question.options[question.answer === 1 ? 1 : 0]!, { exact: true }) });
