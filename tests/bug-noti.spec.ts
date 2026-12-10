// Bug noti, segnati con test.fail(): oggi falliscono "come previsto" e la suite resta verde.
// Quando correggi un bug il test passa, Playwright lo segnala come
// "expected to fail, but passed" e la suite diventa rossa: è il segnale per
// togliere test.fail() (e, se serve, la voce da KNOWN_BROKEN_LINKS in funzionali.spec.ts).
import { test, expect, openPage } from './fixtures';

test.describe('Bug noti', () => {
  test('esistono le sezioni "Dove siamo" e "Contatti" puntate dal menu', async ({ page, issues }) => {
    test.fail(true, 'Nella home non esistono #dove_siamo e #contatti');
    await openPage(page, '/');
    await expect(page.locator('#dove_siamo')).toHaveCount(1);
    await expect(page.locator('#contatti')).toHaveCount(1);
  });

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

  test('viene caricata una sola versione di Bootstrap e di jQuery', async ({ page, issues }) => {
    test.fail(true, 'Oggi la pagina carica Bootstrap 5.3.0-alpha1 + 4.0.0 e jQuery 3.6.0 + 3.2.1');
    await openPage(page, '/');
    const srcs = await page.locator('script[src]').evaluateAll(s => s.map(x => x.getAttribute('src')!));
    const bootstrapVersions = new Set(srcs.filter(s => /bootstrap/.test(s)).map(s => s.match(/bootstrap@([\d.]+[^/]*)/)?.[1]));
    const jqueryFiles = srcs.filter(s => /jquery/.test(s));
    expect([...bootstrapVersions]).toHaveLength(1);
    expect(jqueryFiles.length).toBeLessThanOrEqual(1);
  });

  test('una pagina inesistente mostra una 404 con il link alla home', async ({ page, issues }) => {
    test.fail(true, 'Manca 404.html (not_found.php non funziona su GitHub Pages)');
    const res = await page.goto('/pagina-che-non-esiste');
    expect(res?.status()).toBe(404);
    await expect(page.getByRole('link', { name: /home/i }).first()).toBeVisible();
  });

  test('ver.php (phpinfo) non è pubblicato', async ({ request }) => {
    test.fail(true, 'ver.php è ancora nella repo');
    const res = await request.get('/ver.php');
    expect(res.status()).toBe(404);
  });
});
