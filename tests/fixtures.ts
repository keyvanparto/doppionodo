// Fixture comune a tutti i test.
//
// Oggi il sito non usa più librerie da CDN: tutto è servito da /vendor e /fonts.
// Se in futuro se ne aggiunge una, va mappata in VENDOR: nei test verrà servita dalla
// copia npm in node_modules (stessi byte della CDN), così i test non dipendono dalla rete.
// Qualunque richiesta esterna non mappata viene bloccata e conta come errore.
// I font sono serviti dal sito (/fonts). Se una pagina chiedesse ancora Google Fonts,
// riceverebbe un CSS vuoto (e il test "i font sono serviti dal sito" fallirebbe).
// Con LIVE_CDN=1 i test usano invece le CDN vere.
//
// La fixture raccoglie anche errori JS, errori in console e richieste fallite.
import { test as base, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const NM = join(__dirname, '..', 'node_modules');

const VENDOR: Array<[RegExp, (m: RegExpMatchArray) => string]> = [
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

/** Apre una pagina e aspetta l'evento load (immagini comprese). */
export async function openPage(page: Page, path: string) {
  const response = await page.goto(path);
  await page.waitForLoadState('load');
  return response;
}

/**
 * Come openPage, ma "congela" il tempo della pagina 2,5 secondi dopo l'evento load:
 * il testo della prima slide è comparso e il
 * carosello resta fermo sulla prima. Le parti che compaiono scorrendo sono già visibili.
 * Serve agli screenshot.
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
  // Il movimento leggero (.rivela) lascia trasparenti le parti non ancora raggiunte scorrendo:
  // in uno screenshot della pagina intera devono vedersi tutte, ferme.
  await page.addStyleTag({ content: '.rivela { opacity: 1 !important; transform: none !important; transition: none !important; }' });
}

export { expect };
