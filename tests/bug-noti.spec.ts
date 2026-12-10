// Bug noti, segnati con test.fail(): oggi falliscono "come previsto" e la suite resta verde.
// Quando correggi un bug il test passa, Playwright lo segnala come
// "expected to fail, but passed" e la suite diventa rossa: è il segnale per
// togliere test.fail() (e, se serve, la voce da KNOWN_BROKEN_LINKS in funzionali.spec.ts).
import { test, expect, openPage } from './fixtures';

test.describe('Bug noti', () => {
  for (const name of ['Restauro', 'Lavaggio']) {
    test(`il click su "${name}" non lascia il titolo sotto la navbar fissa`, async ({ page, issues, isMobile }) => {
      test.fail(true, 'script_navbar.js controlla il percorso /doppionodo/index.html, che sul dominio non esiste; solo #chi-siamo ha scroll-margin-top nel CSS');
      // da /index.html il link è un'ancora nella stessa pagina: niente ricaricamento
      await openPage(page, '/index.html');
      if (isMobile) await page.locator('label.menu-btn i').click();
      await page.locator('nav ul').getByRole('link', { name, exact: true }).click();
      await page.waitForTimeout(1000); // scorrimento animato
      const navBottom = await page.locator('nav').evaluate(n => n.getBoundingClientRect().bottom);
      const titleTop = await page.locator(`#${name.toLowerCase()}`).evaluate(h => h.getBoundingClientRect().top);
      expect(titleTop).toBeGreaterThanOrEqual(navBottom);
    });
  }


});
