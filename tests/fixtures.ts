// Fixture comune a tutti i test.
//
// Per default le librerie esterne (Bootstrap, jQuery, Popper, Font Awesome)
// vengono servite dalle copie npm in node_modules: stessi byte delle CDN
// (gli hash SRI coincidono), ma i test non dipendono dalla rete.
// Google Fonts viene sostituito da un CSS vuoto (font di sistema).
// Con LIVE_CDN=1 i test usano invece le CDN vere.
//
// La fixture raccoglie anche errori JS, errori in console e richieste fallite.
import { test as base, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const NM = join(__dirname, '..', 'node_modules');

const VENDOR: Array<[RegExp, (m: RegExpMatchArray) => string]> = [
  [/cdn\.jsdelivr\.net\/npm\/bootstrap@5\.3\.0-alpha1\/(.+)$/, m => join(NM, 'bootstrap5a1', m[1])],
  [/cdn\.jsdelivr\.net\/npm\/bootstrap@4\.0\.0\/(.+)$/, m => join(NM, 'bootstrap4', m[1])],
  [/cdn\.jsdelivr\.net\/npm\/@popperjs\/core@2\.11\.6\/(.+)$/, m => join(NM, '@popperjs', 'core', m[1])],
  [/cdn\.jsdelivr\.net\/npm\/popper\.js@1\.12\.9\/(.+)$/, m => join(NM, 'popper1', m[1])],
  [/code\.jquery\.com\/jquery-3\.6\.0\.min\.js$/, () => join(NM, 'jquery360', 'dist', 'jquery.min.js')],
  [/code\.jquery\.com\/jquery-3\.2\.1\.slim\.min\.js$/, () => join(NM, 'jquery321', 'dist', 'jquery.slim.min.js')],
  [/cdnjs\.cloudflare\.com\/ajax\/libs\/font-awesome\/6\.2\.0\/(.+)$/, m => join(NM, '@fortawesome', 'fontawesome-free', m[1])],
];

const TYPES: Record<string, string> = {
  css: 'text/css', js: 'text/javascript', woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf',
};

export type PageIssues = { pageErrors: string[]; consoleErrors: string[]; failedRequests: string[] };

async function routeVendors(page: Page) {
  await page.route(/^https?:\/\/(?!localhost)/, async route => {
    const url = route.request().url().split('?')[0];
    if (/fonts\.googleapis\.com/.test(url)) {
      return route.fulfill({ status: 200, contentType: 'text/css', body: '/* Google Fonts stub */' });
    }
    for (const [re, toPath] of VENDOR) {
      const m = url.match(re);
      if (m) {
        try {
          const body = await readFile(toPath(m));
          const ext = url.split('.').pop() || '';
          return route.fulfill({
            status: 200, body,
            contentType: TYPES[ext] || 'application/octet-stream',
            headers: { 'access-control-allow-origin': '*' },
          });
        } catch {
          return route.fulfill({ status: 404, body: '' });
        }
      }
    }
    // Qualunque altra risorsa esterna: bloccata, e segnalata come richiesta fallita
    return route.abort('blockedbyclient');
  });
}

export const test = base.extend<{ issues: PageIssues }>({
  issues: async ({ page }, use) => {
    const issues: PageIssues = { pageErrors: [], consoleErrors: [], failedRequests: [] };
    if (!process.env.LIVE_CDN) await routeVendors(page);
    page.on('pageerror', e => issues.pageErrors.push(e.message));
    page.on('console', msg => { if (msg.type() === 'error') issues.consoleErrors.push(msg.text()); });
    page.on('requestfailed', r => issues.failedRequests.push(`${r.url()} (${r.failure()?.errorText})`));
    page.on('response', r => { if (r.status() >= 400) issues.failedRequests.push(`${r.url()} (HTTP ${r.status()})`); });
    await use(issues);
  },
});

/** Apre una pagina e aspetta che la schermata di caricamento sia sparita. */
export async function openPage(page: Page, path: string) {
  const response = await page.goto(path);
  await page.waitForLoadState('load');
  await expect(page.locator('#loading-screen')).toHaveCount(0, { timeout: 10_000 });
  return response;
}

/**
 * Come openPage, ma "congela" il tempo della pagina 2,5 secondi dopo l'evento load:
 * la schermata di caricamento è sparita, il testo della prima slide è comparso e il
 * carosello (che cambia slide dopo 3 s) resta fermo sulla prima. Serve agli screenshot.
 */
export async function openPageFrozen(page: Page, path: string) {
  await page.clock.install();
  await page.addInitScript(() => {
    addEventListener('load', () => { (window as any).__loadAt = Date.now(); });
  });
  await page.goto(path);
  await page.waitForLoadState('load');
  const loadAt = await page.evaluate(() => (window as any).__loadAt as number);
  await page.clock.pauseAt(loadAt + 2500);
  await expect(page.locator('#loading-screen')).toHaveCount(0);
}

export { expect };
