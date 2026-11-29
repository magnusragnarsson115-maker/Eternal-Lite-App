import { expect, test } from '@playwright/test';

const PASSWORD = 'Eternal-Demo-2026';

/** Strona projektu (/strona) i trzy osobne aplikacje: Pacjent, Placówka, Lekarz. */
test.describe('Strona projektu', () => {
  test('start, cennik, ekonomia z kalkulatorem, dokumenty', async ({ page }) => {
    await page.goto('/strona');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText('Eternal nie jest wyrobem medycznym', { exact: false })).toBeVisible();

    await page.getByRole('navigation').getByRole('link', { name: 'Cennik' }).click();
    await expect(page).toHaveURL(/\/strona\/cennik$/);
    await expect(page.getByText('netto / mies.').first()).toBeVisible();

    await page.getByRole('navigation').getByRole('link', { name: 'Ekonomia projektu' }).click();
    await expect(page.getByText('Koszty zewnętrzne na etapach (zł miesięcznie)')).toBeVisible();
    const clinics = page.getByLabel('Liczba placówek');
    await clinics.fill('40');
    await expect(page.getByText('Przychód / mies.')).toBeVisible();

    await page.goto('/strona/regulamin');
    await expect(page.getByText(/Wersja regulamin\/2026-11-1/)).toBeVisible();
    await page.goto('/strona/cookies');
    await expect(page.getByText('art. 399', { exact: false })).toBeVisible();
  });

  test('układ jak u systemów gabinetowych: zrzuty aplikacji, funkcje, cennik dla lekarza i placówki, FAQ, pokaz', async ({ page }) => {
    await page.goto('/strona');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Pacjent przychodzi z kompletem wyników');
    await expect(page.locator('.mk-hero img').first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Najczęstsze pytania' })).toBeVisible();
    await page.getByText('Czy to wyrób medyczny?').click();
    await expect(page.getByText('Nie. Aplikacja pokazuje dane z datą i źródłem', { exact: false })).toBeVisible();

    await page.getByRole('navigation').getByRole('link', { name: 'Funkcje' }).click();
    await expect(page).toHaveURL(/\/strona\/funkcje$/);
    await expect(page.locator('#scribe')).toBeVisible();
    await expect(page.getByText('e-Recepta, e-Skierowanie, P1')).toBeVisible();

    await page.goto('/strona/cennik');
    await page.getByRole('tab', { name: 'Dla lekarza i gabinetu' }).click();
    await expect(page.locator('.site-plans').getByRole('heading', { name: 'Solo' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Porównanie pakietów' })).toBeVisible();

    await page.goto('/strona');
    await page.locator('.mk-hero').getByRole('link', { name: 'Umów prezentację' }).click();
    await expect(page).toHaveURL(/\/strona\/kontakt\?temat=demo$/);
    await expect(page.getByLabel('Temat')).toHaveValue('demo');
  });

  test('formularz kontaktowy i zapis na newsletter z podwójnym potwierdzeniem', async ({ page }) => {
    await page.goto('/strona/kontakt');
    await page.getByLabel('Imię i nazwisko').fill('Testowa Osoba');
    await page.getByLabel('E-mail').first().fill('kontakt-e2e@example.org');
    await page.getByLabel('Wiadomość').fill('Prosimy o pokaz dla dwóch gabinetów.');
    await page.getByRole('button', { name: 'Wyślij' }).click();
    await expect(page.getByText('Dziękujemy!')).toBeVisible();

    await page.goto('/strona/newsletter');
    const main = page.locator('#site-main');
    await main.getByLabel('E-mail', { exact: true }).fill('newsletter-e2e@example.org');
    await main.getByRole('checkbox').check();
    await main.getByRole('button', { name: 'Zapisz się' }).click();
    await expect(main.getByText('Sprawdź skrzynkę', { exact: false })).toBeVisible();
  });
});

test.describe('Trzy aplikacje', () => {
  test('osobne manifesty PWA i nazwy dla Pacjenta, Placówki i Lekarza', async ({ page, request }) => {
    for (const [path, name] of [
      ['/', 'Eternal Pacjent'],
      ['/panel/logowanie?app=placowka', 'Eternal Placówka'],
      ['/panel/logowanie?app=lekarz', 'Eternal Lekarz'],
    ] as const) {
      await page.goto(path);
      const href = await page.locator('link[rel="manifest"]').getAttribute('href');
      expect(href).toBeTruthy();
      const manifest = await (await request.get(href!)).json();
      expect(manifest.name).toBe(name);
    }
  });

  test('konto rejestracji nie wejdzie do aplikacji lekarza — podpowiedź właściwej aplikacji', async ({ page }) => {
    await page.goto('/panel/logowanie?app=lekarz');
    await page.getByLabel('E-mail').fill('recepcja@eternal.local');
    await page.getByLabel('Hasło').fill(PASSWORD);
    await page.getByRole('button', { name: 'Zaloguj się', exact: true }).click();
    await expect(page.getByRole('link', { name: 'Otwórz Eternal Placówka' })).toBeVisible();
  });
});
