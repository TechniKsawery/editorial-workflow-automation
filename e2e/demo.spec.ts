import { expect, test, type Page } from '@playwright/test';

async function login(page: Page, email: string) {
  await page.goto('login');
  await page.evaluate(() => localStorage.removeItem('wmedia_token'));
  await page.goto('login');
  await page.getByText(email).click();
  await page.getByRole('button', { name: 'Zaloguj się do redakcji' }).click();
  await expect(page).not.toHaveURL(/login/);
}

async function changeStatus(page: Page, button: RegExp, status: string) {
  await page.goto('articles/2');
  await page.getByRole('button', { name: button }).first().click();
  await expect(page.getByText(`Status artykułu zmieniony na: ${status}`)).toBeVisible();
}

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => {
    throw error;
  });
  page.on('dialog', (dialog) => dialog.accept());
});

test('bez logowania otwiera się strona logowania', async ({ page }) => {
  await page.goto('./');
  await expect(page).toHaveURL(/login$/);
});

test('artykuł przechodzi od szkicu do publikacji', async ({ page }) => {
  await login(page, 'author@wmedia.pl');
  await changeStatus(page, /Prześlij do weryfikacji/i, 'REVIEW');
  await login(page, 'reviewer@wmedia.pl');
  await changeStatus(page, /Akceptuj|Zatwierd|Zaakceptuj/i, 'APPROVED');
  await login(page, 'editor@wmedia.pl');
  await changeStatus(page, /Opublikuj/i, 'PUBLISHED');
  await page.goto('calendar');
  await expect(page.getByText(/Monorepo/).first()).toBeVisible();
});

test('zaplanowany artykuł publikuje się sam, a autor dostaje powiadomienie', async ({ page }) => {
  await login(page, 'author@wmedia.pl');
  await page.evaluate(() => {
    const db = JSON.parse(localStorage['wmedia-demo-db']);
    db.articles.find((article: { id: number }) => article.id === 5).scheduledAt = new Date(
      Date.now() + 1000,
    ).toISOString();
    localStorage['wmedia-demo-db'] = JSON.stringify(db);
  });
  await page.goto('./');
  await expect(page.getByText(/automatycznie opublikowany/).first()).toBeVisible({ timeout: 15_000 });
});

test('administrator widzi listę użytkowników', async ({ page }) => {
  await login(page, 'admin@wmedia.pl');
  await page.goto('admin');
  await expect(page.getByText('author@wmedia.pl').first()).toBeVisible();
});

test('pulpit mieści się na telefonie', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, 'author@wmedia.pl');
  await expect(page.getByText('Wstęp do TypeScript 5.x').first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
});
