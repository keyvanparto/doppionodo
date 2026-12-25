// Test visivi: confrontano lo screenshot della pagina con quello di riferimento
// in tests/__screenshots__. Se una modifica cambia l'aspetto, il test fallisce e
// il report (npm run report) mostra prima / dopo / differenza evidenziata.
// Se il cambiamento è voluto:  npm run test:update  per salvare i nuovi riferimenti.
//
// Il tempo della pagina viene fermato (openPageFrozen), così il carosello resta
// sulla prima slide e navbar e carosello entrano nel confronto.
// Tutti i titoli contengono "aspetto della pagina": in CI vengono esclusi con --grep-invert.
import { test, expect, openPageFrozen } from './fixtures';

const PAGES = [
  { name: 'home', path: '/' },
  { name: 'policy', path: '/policy.html' },
  { name: 'chi-siamo', path: '/chi-siamo.html' },
  { name: '404', path: '/una/pagina-che-non-esiste' },
];

for (const { name, path } of PAGES) {
  test(`aspetto della pagina ${name}`, async ({ page, issues }) => {
    await openPageFrozen(page, path);
    // le immagini lazy fuori schermo non verrebbero scaricate: le forziamo per lo screenshot
    await page.evaluate(() => document.querySelectorAll('img[loading="lazy"]').forEach(i => ((i as HTMLImageElement).loading = 'eager')));
    await page.waitForFunction(() => [...document.images].every(i => i.complete));
    await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: true });
  });
}

test('aspetto della pagina home con il menu aperto', async ({ page, issues, isMobile }) => {
  test.skip(!isMobile, 'su desktop a 1440 px il menu è sempre visibile');
  await openPageFrozen(page, '/');
  await page.locator('label.menu-btn i').click();
  await expect(page).toHaveScreenshot('home-menu.png');
});

test.describe('portatile 1280 px', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('aspetto della pagina home a 1280 px', async ({ page, issues, isMobile }) => {
    test.skip(isMobile, 'solo progetto desktop');
    await openPageFrozen(page, '/');
    await expect(page).toHaveScreenshot('home-1280.png');
  });

});

test.describe('tablet 900 px', () => {
  test.use({ viewport: { width: 900, height: 1100 } });

  test('aspetto della pagina home a 900 px con il menu aperto', async ({ page, issues, isMobile }) => {
    test.skip(isMobile, 'solo progetto desktop');
    await openPageFrozen(page, '/');
    await page.locator('label.menu-btn i').click();
    await expect(page).toHaveScreenshot('home-900-menu.png');
  });
});
