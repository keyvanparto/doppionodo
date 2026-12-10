// Test visivi: confrontano lo screenshot della pagina con quello di riferimento
// in tests/__screenshots__. Se una modifica cambia l'aspetto, il test fallisce e
// il report (npm run report) mostra prima / dopo / differenza evidenziata.
// Se il cambiamento è voluto:  npm run test:update  per salvare i nuovi riferimenti.
import { test, expect, openPage } from './fixtures';

const PAGES = [
  { name: 'home', path: '/' },
  { name: 'policy', path: '/policy.html' },
];

for (const { name, path } of PAGES) {
  test(`aspetto della pagina ${name}`, async ({ page, issues }) => {
    await openPage(page, path);
    // il carosello cambia da solo: lo copriamo con un riquadro fisso
    const mask = page.locator('#carouselExampleFade');
    await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: true, mask: [mask] });
  });
}
