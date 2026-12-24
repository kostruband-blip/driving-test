import { expect, h1, test, visit } from "./fixtures";

test("sign and marking trainers open the corresponding picture-based bank practice", async ({ page }) => {
  await visit(page, "/uk/ua/b/learn/signs");
  await page.getByRole("link", { name: "Практика за знаками" }).click();
  await expect(h1(page)).toHaveText("Дорожні знаки");
  await expect(page.getByText("Питання 1 з 357")).toBeVisible();

  await visit(page, "/uk/ua/b/learn/markings");
  await page.getByRole("link", { name: "Практикуватися на питаннях про розмітку" }).click();
  await expect(h1(page)).toHaveText("Дорожня розмітка");
  await expect(page.getByText("Питання 1 з 35")).toBeVisible();
});

test("the schemes of junctions open from the situations and lead to the questions", async ({ page }) => {
  await visit(page, "/uk/ua/b/scenarios");
  await page.getByRole("link", { name: "Розбір перехресть" }).click();
  await expect(h1(page)).toHaveText("Розбір перехресть");
  await page.getByRole("link", { name: "Офіційні питання про перехрестя" }).click();
  await expect(h1(page)).toHaveText("Проїзд перехресть");
  await visit(page, "/uk/ua/b/scenarios");
  await page.getByRole("link", { name: "Обгін і маневри" }).click();
  await expect(page.getByRole("link", { name: "Про тему" })).toBeVisible();
});
