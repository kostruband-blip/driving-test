/**
 * The nine user scenarios of the design brief (section 22), played on a desktop
 * and on a phone with the navigation each of them really has.
 */
import { chooseCountry, expect, h1, openSection, test, visit } from "./fixtures";

const HOME = "Підготовка до";

test("A: a first visit lands on the home page of Ukraine, and the country is remembered", async ({ page }) => {
  await visit(page, "/");
  await expect(page).toHaveURL(/\/uk\/ua\/b\/?$/);
  await expect(h1(page)).toContainText(HOME);
  await page.getByRole("link", { name: /Для України та інших країн/ }).click();
  await expect(h1(page)).toHaveText("Що ви вивчаєте?");
  await expect(page.getByRole("radio", { name: /Україна/ })).toBeChecked();
  await page.getByRole("radio", { name: /Бразилія/ }).check();
  await page.getByRole("button", { name: "Почати навчання" }).click();
  await expect(page).toHaveURL(/\/uk\/br\/b\/?$/);
  await visit(page, "/");
  await expect(page).toHaveURL(/\/uk\/br\/b\/?$/);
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

test("D: the exam shows its limits and leads to earlier results", async ({ page }) => {
  await visit(page, "/uk/ua/b");
  await openSection(page, "Іспит");
  await expect(h1(page)).toHaveText("Пробний іспит");
  await expect(page.getByText("Україна · Категорія B", { exact: true })).toBeVisible();
  await page.getByText("Умови іспиту").click();
  await expect(page.getByRole("definition").first()).toHaveText("20");
  await expect(page.getByText(/офіційний розподіл питань за розділами не опубліковано/)).toBeVisible();
  await page.getByRole("link", { name: "Попередні спроби" }).click();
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
  await chooseCountry(page, "Бразилія");
  await expect(page).toHaveURL(/\/uk\/br\/b\/learn\/topics\/?$/);
  await expect(page.getByRole("status").filter({ hasText: "Країна навчання: Бразилія" })).toBeVisible();
  await expect(page.getByRole("main")).not.toContainText("Проїзд перехресть");

  await chooseCountry(page, "Україна");
  await expect(page).toHaveURL(/\/uk\/ua\/b\/learn\/topics\/?$/);
  await expect(page.getByRole("link", { name: /Проїзд перехресть.*відкрито/ })).toBeVisible();
});

test("G: one tap on the home page starts every way to study", async ({ page }) => {
  await visit(page, "/uk/ua/b");
  const mode = (name: string) => page.getByRole("main").getByRole("link", { name: new RegExp(`^${name}`) });
  await mode("Картки").click();
  await expect(page.getByText("Картка 1 з 20")).toBeVisible();
  // While questions are answered there is no bar and no footer, only the way home.
  await expect(page.getByRole("navigation", { name: "Нижня навігація" })).toBeHidden();
  await expect(page.getByRole("contentinfo")).toHaveCount(0);
  await page.getByRole("banner").getByRole("link", { name: /На головну/ }).last().click();
  await mode("Тренування").click();
  await expect(page.getByText("Питання 1 з 20")).toBeVisible();
  await page.getByRole("banner").getByRole("link", { name: /На головну/ }).last().click();
  await mode("Іспит").click();
  await expect(page.getByRole("button", { name: "Почати іспит" })).toBeVisible();
});

test("H: after a break the learner continues the training from the same question", async ({ page }) => {
  await visit(page, "/uk/ua/b/practice/training");
  await page.getByRole("group", { name: "Варіанти відповіді" }).getByRole("button").first().click();
  await page.getByRole("button", { name: "Наступне питання" }).click();
  await expect(page.getByText("Питання 2 з 20")).toBeVisible();
  const text = (await page.getByRole("heading", { level: 2 }).first().textContent())!;
  await visit(page, "/");
  await expect(page.getByRole("link", { name: /^Тренування/ })).toContainText("Продовжити: 1 з 20");
  await page.getByRole("link", { name: /^Тренування/ }).click();
  await expect(page.getByRole("heading", { level: 2, name: text, exact: true })).toBeVisible();
});

test("I: the cabinet explains that there are no accounts yet", async ({ page }) => {
  await visit(page, "/uk/ua/b");
  await openSection(page, "Кабінет");
  await expect(h1(page)).toHaveText("Особистий кабінет");
  await expect(page.getByRole("heading", { name: "Облікових записів ще немає" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Увійти" })).toBeDisabled();
  await page.getByRole("main").getByRole("link", { name: /^Прогрес/ }).click();
  await expect(h1(page)).toHaveText("Мій прогрес");
});
