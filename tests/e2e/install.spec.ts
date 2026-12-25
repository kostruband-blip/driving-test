import { expect, test, visit } from "./fixtures";

test("the home page explains how to install the app when no native prompt is available", async ({ page }) => {
  await visit(page, "/uk/ua/b");
  const button = page.getByRole("button", { name: "Установити застосунок на телефон" });
  await expect(button).toBeVisible();
  await button.click();
  const dialog = page.getByRole("dialog", { name: "Установити застосунок на телефон" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("iPhone");
  await expect(dialog).toContainText("Android");
  await dialog.getByRole("button", { name: "Закрити", exact: true }).last().click();
  await expect(dialog).toBeHidden();
});

test("the home page uses the browser install prompt and hides after installation", async ({ page }) => {
  await visit(page, "/uk/ua/b");
  await page.evaluate(() => {
    const event = new Event("beforeinstallprompt", { cancelable: true });
    Object.assign(event, {
      prompt: () => {
        document.documentElement.dataset.installPrompted = "yes";
        return Promise.resolve();
      },
      userChoice: Promise.resolve({ outcome: "dismissed" }),
    });
    window.dispatchEvent(event);
  });
  const button = page.getByRole("button", { name: "Установити застосунок на телефон" });
  await expect(button).not.toHaveAttribute("aria-haspopup", "dialog");
  await button.click();
  await expect(page.locator("html")).toHaveAttribute("data-install-prompted", "yes");
  await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
  await expect(button).toHaveCount(0);
});
