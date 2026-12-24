/**
 * Saves the key screens of the design brief (section 23) to docs/screenshots/.
 *
 *   npm run build && npm run preview &      # the real screens, port 4173
 *   npm run dev &                           # the mock-ups from the component library, port 5173
 *   node scripts/screenshots.mjs
 *
 * CHROMIUM_PATH selects another Chromium, as in playwright.config.ts.
 */
import { mkdir } from "node:fs/promises";

import { chromium } from "@playwright/test";

const SITE = process.env.SITE_URL ?? "http://localhost:4173";
const KIT = process.env.KIT_URL ?? "http://localhost:5173";
const OUT = new URL("../docs/screenshots/", import.meta.url);

const DESKTOP = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 };
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
await mkdir(OUT, { recursive: true });

async function open(device) {
  const context = await browser.newContext({ ...device, locale: "uk-UA", reducedMotion: "reduce" });
  const page = await context.newPage();
  page.on("pageerror", (error) => console.error("pageerror:", error.message));
  return page;
}

async function go(page, url) {
  await page.goto(url, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
}

async function save(target, name, options = {}) {
  await target.screenshot({ path: new URL(`${name}.jpg`, OUT).pathname, type: "jpeg", quality: 78, ...options });
  console.log(name);
}

/** Two opened topics, so that the progress screens show real (test) activity. */
async function study(page) {
  await go(page, `${SITE}/uk/ua/b/learn/topics/pdr-1`);
  await go(page, `${SITE}/uk/ua/b/learn/topics/pdr-16`);
}

const desktop = await open(DESKTOP);
await go(desktop, `${SITE}/uk`);
await save(desktop, "00-first-visit-desktop", { fullPage: true });
await go(desktop, `${SITE}/uk/ua/b`);
await save(desktop, "01-home-desktop");
await study(desktop);
for (const [name, path] of [
  ["02-all-functions-desktop", "/uk/ua/b/tools"],
  ["03-learning-desktop", "/uk/ua/b/learn"],
  ["04-topic-desktop", "/uk/ua/b/learn/topics/pdr-16"],
  ["05-road-signs-desktop", "/uk/ua/b/learn/signs"],
  ["06-road-situations-desktop", "/uk/ua/b/scenarios"],
  ["07-practice-desktop", "/uk/ua/b/practice"],
  ["08-exam-desktop", "/uk/ua/b/exam"],
  ["09-results-desktop", "/uk/ua/b/results"],
  ["10-progress-desktop", "/uk/ua/b/progress"],
  ["11-cabinet-desktop", "/uk/profile"],
  ["12-settings-desktop", "/uk/settings"],
]) {
  await go(desktop, SITE + path);
  await save(desktop, name, { fullPage: true });
}
await go(desktop, `${SITE}/uk/ua/b`);
await desktop.getByRole("button", { name: /Змінити країну/ }).click();
await save(desktop, "15-switch-country-desktop");

const phone = await open(PHONE);
await go(phone, `${SITE}/uk/ua/b`);
await save(phone, "13-home-phone");
await study(phone);
await go(phone, `${SITE}/uk/ua/b`);
await phone.getByRole("button", { name: "Меню" }).click();
await save(phone, "14-menu-phone");
await phone.keyboard.press("Escape");
await phone.getByRole("button", { name: /Змінити країну/ }).click();
await save(phone, "15-switch-country-phone");
await go(phone, `${SITE}/uk/ua/b/exam`);
await save(phone, "08-exam-phone");
await go(phone, `${SITE}/ru/ua/b/learn/topics/pdr-16`);
await save(phone, "04-topic-phone-ru");

// Screens that need questions exist only as mock-ups in the component library.
for (const [device, suffix] of [
  [DESKTOP, "desktop"],
  [PHONE, "phone"],
]) {
  const page = await open(device);
  await go(page, `${KIT}/uk/ui-kit`);
  // Sticky bars would cover parts of the captured sections.
  await page.addStyleTag({
    content: `header { position: static !important } nav[aria-label="Нижня навігація"] { display: none !important }
      main section { padding: 12px }`,
  });
  for (const [name, heading] of [
    ["06-road-situation-mockup", "Дорожня ситуація (макет)"],
    ["08-exam-mockup", "Екран іспиту (макет)"],
    ["09-results-mockup", "Екран результатів (макет)"],
  ]) {
    const section = page.locator("section").filter({ has: page.getByRole("heading", { name: heading }) });
    await page.evaluate(() => window.scrollTo(0, 0));
    // Element screenshots of tall blocks are unreliable in phone emulation; clip the full page instead.
    await save(page, `${name}-${suffix}`, { fullPage: true, clip: await section.boundingBox() });
  }
}

await browser.close();
