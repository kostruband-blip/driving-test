import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests run against the production build (`npm run build` first).
 * Playwright's own Chromium is used unless CHROMIUM_PATH points at another one,
 * for machines where that download is not possible.
 */
const executablePath = process.env.CHROMIUM_PATH;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 2,
  // On GitHub the failures are also written next to the run, where they can be read without the log.
  reporter: process.env.CI ? [["list"], ["github"]] : [["list"]],
  use: {
    baseURL: "http://localhost:4173",
    locale: "uk-UA",
    // The worker would answer instead of the network that the tests watch; offline.spec.ts allows it.
    serviceWorkers: "block",
    trace: "retain-on-failure",
    // Colours are measured by the accessibility checks: a button caught halfway through its fade fails them.
    contextOptions: { reducedMotion: "reduce" },
    ...(executablePath ? { launchOptions: { executablePath } } : {}),
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"], viewport: { width: 360, height: 740 }, locale: "uk-UA" } },
    // Safari's engine, on request: `E2E_WEBKIT=1 npx playwright test --project=safari` (used in CI).
    ...(process.env.E2E_WEBKIT ? [{ name: "safari", use: { ...devices["iPhone 15"], locale: "uk-UA" } }] : []),
  ],
  webServer: {
    command: "npm run preview",
    url: "http://localhost:4173/uk/",
    reuseExistingServer: !process.env.CI,
  },
});
