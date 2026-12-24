/**
 * The nine user scenarios of the design brief (section 22), played on a desktop
 * and on a phone with the navigation each of them really has.
 */
import { chooseCountry, expect, h1, isPhone, openSection, test, visit } from "./fixtures";

const HOME = "Розумійте правила";

test("A: a first visit chooses the country and category and lands on the home page", async ({ page }) => {
  await visit(page, "/");
  await expect(page).toHaveURL(/\/uk\/?$/);
  await expect(h1(page)).toHaveText("Що ви вивчаєте?");
  await expect(page.getByRole("radio", { name: /Україна/ })).toBeChecked();
  await expect(page.getByRole("radio", { name: /Категорія B/ })).toBeChecked();
  await page.getByRole("button", { name: "Почати навчання" }).click();
  await expect(page).toHaveURL(/\/uk\/ua\/b\/?$/);
  await expect(h1(page)).toContainText(HOME);

  // The choice is remembered: the entry address now goes straight home.
  await visit(page, "/");
  await expect(page).toHaveURL(/\/uk\/ua\/b\/?$/);
});

test("B: from road signs to practising them", async ({ page }) => {
  await visit(page, "/uk/ua/b");
  await openSection(page, "Дорожні знаки");
  await page.getByRole("link", { name: /Попереджувальні знаки/ }).click();
  await expect(h1(page)).toHaveText("Попереджувальні знаки");
  await expect(page.getByRole("heading", { name: "1.1 Небезпечний поворот праворуч" })).toBeVisible();
  await page.getByRole("link", { name: "Практика за знаками" }).click();
  await expect(page).toHaveURL(/\/practice#bySigns$/);
  await expect(page.locator("#bySigns")).toBeInViewport();
});

test("C: from a topic to practice and to the mistakes", async ({ page }) => {
  await visit(page, "/uk/ua/b");
  await openSection(page, "Навчання");
  await page.getByRole("main").getByRole("link", { name: /^Теми/ }).click();
  await page.getByRole("main").getByRole("link", { name: /Проїзд перехресть/ }).click();
  await expect(h1(page)).toHaveText("Проїзд перехресть");
  await expect(page.getByText("Офіційних питань: 143")).toBeVisible();
  await page.getByRole("link", { name: "Перейти до практики" }).click();
  await expect(h1(page)).toHaveText("Практика");
  await page.getByRole("main").getByRole("link", { name: /Повторення помилок/ }).click();
  await expect(h1(page)).toContainText("помил");
});

test("D: the exam shows its limits, starts a timed simulation and opens results", async ({ page }) => {
  await visit(page, "/uk/ua/b");
  await openSection(page, "Іспит");
  await expect(h1(page)).toHaveText("Пробний іспит");
  await expect(page.getByText("Україна · Категорія B", { exact: true })).toBeVisible();
  await expect(page.getByRole("definition").first()).toHaveText("20");
  await expect(page.getByText(/офіційний розподіл питань за розділами не опубліковано/)).toBeVisible();
  await page.getByRole("button", { name: "Почати тренувальну симуляцію" }).click();
  await expect(page.getByText("Питання 1 з 20", { exact: true }).first()).toBeVisible();
  await page.getByRole("link", { name: "Результати та історія" }).click();
  await expect(page.getByRole("heading", { name: "Результатів ще немає" })).toBeVisible();
});

test("E: switching between learning and the exam keeps the context, Back and Forward work", async ({ page }) => {
  await visit(page, "/uk/ua/b");
  await openSection(page, "Навчання");
  await expect(h1(page)).toHaveText("Навчання");
  await openSection(page, "Іспит");
  await expect(h1(page)).toHaveText("Пробний іспит");
  await page.goBack();
  await expect(h1(page)).toHaveText("Навчання");
  await page.goForward();
  await expect(h1(page)).toHaveText("Пробний іспит");
  await openSection(page, "Навчання");
  await expect(page).toHaveURL(/\/uk\/ua\/b\/learn\/?$/);
});

test("F: changing the country shows its own content and keeps the progress", async ({ page }) => {
  await visit(page, "/uk/ua/b/learn/topics/pdr-16");
  await chooseCountry(page, "Україна", "Бразилія");
  await expect(page).toHaveURL(/\/uk\/br\/b\/learn\/topics\/?$/);
  await expect(page.getByRole("status").filter({ hasText: "Країна навчання: Бразилія" })).toBeVisible();
  await expect(page.getByRole("main")).not.toContainText("Проїзд перехресть");

  await chooseCountry(page, "Бразилія", "Україна");
  await expect(page).toHaveURL(/\/uk\/ua\/b\/learn\/topics\/?$/);
  await expect(page.getByRole("link", { name: /Проїзд перехресть.*відкрито/ })).toBeVisible();
});

test("G: a phone reaches everything through the bottom bar and More", async ({ page }) => {
  test.skip(!isPhone(page), "phone only");
  await visit(page, "/uk/ua/b");
  const bar = page.getByRole("navigation", { name: "Нижня навігація" });
  await expect(bar.getByRole("link")).toHaveText(["Головна", "Навчання", "Практика", "Іспит"]);
  await bar.getByRole("button", { name: "Ще" }).click();
  const more = page.getByRole("dialog", { name: "Усі розділи" });
  for (const name of ["Дорожні знаки", "Ситуації", "Мій прогрес", "Обране", "Кабінет", "Налаштування"]) {
    await expect(more.getByRole("link", { name: new RegExp(`^${name}`) })).toBeVisible();
  }
  await more.getByRole("link", { name: "Ситуації" }).click();
  await expect(h1(page)).toHaveText("Ситуації на дорозі");
  await expect(more).toBeHidden();
  await expect(bar.getByRole("button", { name: "Ще" })).toHaveClass(/moreActive/);
});

test("H: after a break the learner continues from the last topic", async ({ page }) => {
  await visit(page, "/uk/ua/b/learn/topics/pdr-16");
  await expect(h1(page)).toHaveText("Проїзд перехресть");
  await visit(page, "/");
  await expect(page).toHaveURL(/\/uk\/ua\/b\/?$/);
  await expect(page.getByText("Остання тема: Проїзд перехресть")).toBeVisible();
  await page.getByRole("link", { name: "Продовжити навчання" }).click();
  await expect(h1(page)).toHaveText("Проїзд перехресть");
});

test("I: the cabinet explains that there are no accounts yet", async ({ page }) => {
  await visit(page, "/uk/ua/b");
  await page.getByRole("button", { name: "Меню користувача" }).click();
  await page.getByRole("link", { name: "Кабінет" }).last().click();
  await expect(h1(page)).toHaveText("Особистий кабінет");
  await expect(page.getByRole("heading", { name: "Облікових записів ще немає" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Увійти" })).toBeDisabled();
  await page.getByRole("main").getByRole("link", { name: /^Прогрес/ }).click();
  await expect(h1(page)).toHaveText("Мій прогрес");
});
