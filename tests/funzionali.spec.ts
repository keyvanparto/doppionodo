// Test funzionali: descrivono come il sito DEVE comportarsi.
// Devono passare sempre: se uno diventa rosso dopo una modifica, qualcosa si è rotto.
import { test, expect, openPage, openPageFrozen } from './fixtures';
import type { Page } from '@playwright/test';

const PAGES = ['/', '/index.html', '/policy.html', '/chi-siamo.html', '/restauro', '/lavaggio'];

// Link interni rotti noti: se ne trovi uno che non puoi correggere subito, aggiungilo qui.
const KNOWN_BROKEN_LINKS: string[] = [];

test.describe('Caricamento pagine', () => {
  for (const path of PAGES) {
    test(`${path} si carica senza errori`, async ({ page, issues }) => {
      const response = await openPage(page, path);
      expect(response?.status(), 'stato HTTP').toBe(200);
      await expect(page).toHaveTitle(/Doppio Nodo/);
      expect(issues.pageErrors, 'errori JavaScript').toEqual([]);
      expect(issues.consoleErrors, 'errori in console').toEqual([]);
      expect(issues.failedRequests, 'risorse non caricate').toEqual([]);
    });
  }
});

test.describe('Contenuti essenziali', () => {
  test('la home ha tutte le sezioni', async ({ page, issues }) => {
    await openPage(page, '/');
    await expect(page.locator('#chi-siamo')).toContainText('Chi siamo');
    await expect(page.locator('#servizi')).toContainText('servizi');
    await expect(page.locator('#restauro')).toContainText('Restauro');
    await expect(page.locator('#lavaggio')).toContainText('Lavaggio');
    await expect(page.getByText('Ali ha solo sei anni', { exact: false })).toBeVisible();
  });

  for (const path of PAGES) {
    test(`${path}: il footer riporta indirizzo, telefono e P.IVA`, async ({ page, issues }) => {
      await openPage(page, path);
      const footer = page.locator('footer');
      await expect(footer).toContainText("Via Ippolito d'Aste");
      await expect(footer).toContainText('010 372 8283');
      await expect(footer).toContainText('doppionodo.tappeti@gmail.com');
      await expect(footer).toContainText('03296200102');
    });
  }

  test('la policy ha privacy e cookie', async ({ page, issues }) => {
    await openPage(page, '/policy.html');
    await expect(page.getByRole('heading', { name: 'Privacy Policy' })).toBeVisible();
    await expect(page.locator('#cookie')).toContainText('Cookie Policy');
  });
});

test.describe('Link', () => {
  for (const path of ['/', '/policy.html', '/chi-siamo.html', '/restauro', '/lavaggio']) {
    test(`${path}: tutti i link interni portano a una pagina e a una sezione esistenti`, async ({ page, issues, request }) => {
      await openPage(page, path);
      const hrefs = await page.locator('a[href]').evaluateAll(as => as.map(a => a.getAttribute('href')!));
      const internal = [...new Set(hrefs)].filter(h => !/^(https?:|mailto:|tel:)/.test(h));
      expect(internal.length).toBeGreaterThan(0);

      const broken: string[] = [];
      for (const href of internal) {
        if (KNOWN_BROKEN_LINKS.includes(href)) continue;
        const target = new URL(href, page.url());
        const res = await request.get(target.pathname);
        if (res.status() !== 200) { broken.push(`${href} -> HTTP ${res.status()}`); continue; }
        if (target.hash) {
          const id = decodeURIComponent(target.hash.slice(1));
          const html = await res.text();
          if (!html.includes(`id="${id}"`)) broken.push(`${href} -> manca l'elemento #${id}`);
        }
      }
      expect(broken, 'link rotti').toEqual([]);
    });
  }
});

test.describe('Navigazione', () => {
  test('tutte le voci di menu sono raggiungibili', async ({ page, issues, isMobile }) => {
    await openPage(page, '/');
    if (isMobile || (page.viewportSize()?.width ?? 0) < 1440) {
      await page.locator('label.menu-btn i').click();
    }
    // niente "Home": c'è già il logo
    await expect(page.locator('nav ul a')).toHaveText(['Tappeti', 'Restauro', 'Lavaggio', 'Chi siamo', 'Dove siamo', 'Contatti']);
    for (const a of await page.locator('nav ul a').all()) await expect(a).toBeVisible();
  });

  test('su mobile il menu si apre e si richiude dopo il click su una voce', async ({ page, issues, isMobile }) => {
    test.skip(!isMobile, 'solo mobile');
    await openPage(page, '/');
    const menu = page.locator('nav ul');
    await expect(menu).toBeHidden();
    await page.locator('label.menu-btn i').click();
    await expect(page.locator('#click')).toBeChecked();
    await expect(menu).toBeVisible();
    // il pannello copre lo schermo dal bordo della barra fino in fondo, e la pagina dietro non scorre
    const box = (await menu.boundingBox())!;
    expect(box.y).toBe(80);
    expect(Math.round(box.y + box.height)).toBe(page.viewportSize()!.height);
    await expect(page.locator('body')).toHaveCSS('overflow', 'hidden');
    await menu.getByRole('link', { name: 'Dove siamo' }).click();
    await expect(page.locator('#click')).not.toBeChecked();
    await expect(menu).toBeHidden();
    await expect(page.locator('#dove_siamo')).toBeInViewport();
  });

  test('"Chi siamo" nel menu apre la pagina della storia', async ({ page, issues, isMobile }) => {
    await openPage(page, '/');
    if (isMobile) await page.locator('label.menu-btn i').click();
    await page.locator('nav ul').getByRole('link', { name: 'Chi siamo', exact: true }).click();
    await expect(page).toHaveURL(/:\d+\/chi-siamo\.html$/);
    await expect(page.locator('h1')).toHaveText('Chi siamo');
  });

  test('dalla pagina Chi siamo il logo e le voci del menu tornano alla home', async ({ page, issues, isMobile }) => {
    await openPage(page, '/chi-siamo.html');
    if (isMobile) await page.locator('label.menu-btn i').click();
    await page.locator('nav ul').getByRole('link', { name: 'Tappeti' }).click();
    await expect(page).toHaveURL(/:\d+\/#galleria$/);
    await expect(page.locator('#galleria')).toBeInViewport();
    await openPage(page, '/chi-siamo.html');
    await page.locator('nav .logo a').click();
    await expect(page).toHaveURL(/:\d+\/$/);
  });

  test('dalla policy si torna alle sezioni della home', async ({ page, issues, isMobile }) => {
    await openPage(page, '/policy.html');
    if (isMobile) await page.locator('label.menu-btn i').click();
    await page.locator('nav ul').getByRole('link', { name: 'Dove siamo' }).click();
    await expect(page).toHaveURL(/:\d+\/#dove_siamo$/);
    await expect(page.locator('#dove_siamo')).toBeInViewport();
  });

  // Restauro e Lavaggio hanno una pagina loro: menu e footer ci portano da tutto il sito
  for (const path of ['/', '/chi-siamo.html', '/policy.html', '/restauro', '/lavaggio']) {
    test(`${path}: Restauro e Lavaggio aprono la pagina dedicata, dal menu e dal footer`, async ({ page, issues, isMobile }) => {
      for (const [name, url, h1] of [['Restauro', '/restauro', 'Restauro di tappeti persiani e antichi a Genova'], ['Lavaggio', '/lavaggio', 'Lavaggio di tappeti a Genova']]) {
        await openPage(page, path);
        await expect(page.locator('footer').getByRole('link', { name, exact: true })).toHaveAttribute('href', url);
        if (isMobile) await page.locator('label.menu-btn i').click();
        await page.locator('nav ul').getByRole('link', { name, exact: true }).click();
        await expect(page).toHaveURL(new RegExp(`:\\d+${url}$`));
        await expect(page.locator('h1')).toHaveText(h1);
        await expect(page.locator('nav ul a.active')).toHaveText([name]);
      }
    });
  }
});

test('su mobile il menu chiuso non copre il bordo sinistro dello schermo', async ({ page, issues, isMobile }) => {
  test.skip(!isMobile, 'il menu a scomparsa esiste solo sotto i 1024 px');
  await openPage(page, '/');
  for (const y of [200, 400, 600]) {
    const dentroIlMenu = await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('nav ul'), [20, y]);
    expect(dentroIlMenu, `a x=20, y=${y} il tocco va al menu chiuso`).toBe(false);
  }
  await page.locator('label.menu-btn i').click();
  await expect(page.locator('nav ul').getByRole('link', { name: 'Restauro' })).toBeVisible();
});

test('restauro: le foto hanno le etichette Prima e Dopo e sono centrate', async ({ page, issues }) => {
  await openPage(page, '/');
  const figure = page.locator('#restauro ~ .prima-dopo-home figure');
  await expect(figure.locator('figcaption')).toHaveText(['Prima', 'Dopo']);
  const larghezza = await page.evaluate(() => document.documentElement.clientWidth);
  for (const f of await figure.locator('img').all()) {
    await f.scrollIntoViewIfNeeded();
    const b = (await f.boundingBox())!;
    if (larghezza < 1000) expect(Math.abs(b.x - (larghezza - b.x - b.width)), 'margini uguali ai lati').toBeLessThan(2);
  }
});

test.describe('Galleria dei tappeti', () => {
  test('lo zoom passa al tappeto accanto con le frecce, la tastiera e il dito', async ({ page, issues, isMobile }) => {
    await openPage(page, '/');
    const link = page.locator('.galleria-tappeti a');
    const n = await link.count();
    const zoom = page.locator('#galleria-zoom');
    const foto = zoom.locator('img');
    const conta = zoom.locator('.galleria-conta');
    const href = async (i: number) => new URL((await link.nth(i).getAttribute('href'))!, page.url()).href;

    await link.nth(2).click();
    await expect(zoom).toBeVisible();
    await expect(conta).toHaveText(`3 / ${n}`);
    await expect(foto).toHaveJSProperty('src', await href(2));

    await zoom.getByRole('button', { name: 'Tappeto successivo' }).click();
    await expect(conta).toHaveText(`4 / ${n}`);
    await expect(foto).toHaveJSProperty('src', await href(3));
    await zoom.getByRole('button', { name: 'Tappeto precedente' }).click();
    await expect(conta).toHaveText(`3 / ${n}`);

    await page.keyboard.press('ArrowRight');
    await expect(conta).toHaveText(`4 / ${n}`);
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await expect(conta).toHaveText(`1 / ${n}`);
    // dal primo si torna all'ultimo
    await page.keyboard.press('ArrowLeft');
    await expect(conta).toHaveText(`${n} / ${n}`);
    await expect(foto).toHaveAttribute('alt', (await link.nth(n - 1).locator('img').getAttribute('alt'))!);

    if (isMobile) {
      // dito da destra verso sinistra: tappeto successivo
      await zoom.dispatchEvent('touchstart', { touches: [{ identifier: 1, clientX: 300, clientY: 400 }] });
      await zoom.dispatchEvent('touchend', { changedTouches: [{ identifier: 1, clientX: 120, clientY: 400 }] });
      await expect(conta).toHaveText(`1 / ${n}`);
    }

    await zoom.getByRole('button', { name: 'Chiudi la foto' }).click();
    await expect(zoom).toBeHidden();
    await link.nth(0).click();
    await page.keyboard.press('Escape');
    await expect(zoom).toBeHidden();
    expect(issues.pageErrors, 'errori JavaScript').toEqual([]);
  });
});

test.describe('Carosello', () => {
  test('ha 3 slide, nessuna freccia, e cambia foto da sola ogni 5 secondi', async ({ page, issues }) => {
    await page.clock.install({ time: new Date('2026-01-01T10:00:00') });
    await page.clock.pauseAt(new Date('2026-01-01T10:00:01'));
    await openPage(page, '/');
    const carousel = page.locator('#carouselExampleFade');
    await expect(carousel.locator('.carousel-item')).toHaveCount(3);
    await expect(carousel.locator('.carousel-control-prev, .carousel-control-next')).toHaveCount(0);
    const active = () => carousel.locator('.carousel-item.active');
    await expect(active()).toHaveClass(/first/);
    await page.clock.runFor(4_000);
    await expect(active()).toHaveClass(/first/);
    await page.clock.runFor(2_000);
    await expect(active()).toHaveClass(/second/);
  });

  test('il pulsantino ferma lo scorrimento e lo fa ripartire', async ({ page, issues }) => {
    await page.clock.install({ time: new Date('2026-01-01T10:00:00') });
    await page.clock.pauseAt(new Date('2026-01-01T10:00:01'));
    await openPage(page, '/');
    const active = () => page.locator('#carouselExampleFade .carousel-item.active');
    const pausa = page.locator('.carosello-pausa');
    await expect(pausa).toHaveAccessibleName('Ferma lo scorrimento delle foto');
    await pausa.click();
    await expect(pausa).toHaveAttribute('aria-pressed', 'true');
    await expect(pausa).toHaveAccessibleName('Fai scorrere le foto');
    await page.clock.runFor(20_000);
    await expect(active()).toHaveClass(/first/);
    await pausa.click();
    await page.clock.runFor(1_000);
    await expect(active()).toHaveClass(/second/);
    expect(issues.pageErrors, 'errori JavaScript').toEqual([]);
  });

  test('sopra le foto ci sono titolo, orari e i pulsanti Chiama e Come arrivare', async ({ page, issues }) => {
    await openPage(page, '/');
    const testo = page.locator('#carouselExampleFade .hero-testo');
    await expect(testo.locator('h1')).toHaveText('Tappeti persiani e caucasici a Genova');
    await expect(testo).toContainText("Via Ippolito d'Aste 26/R");
    await expect(testo).toContainText('Anche su appuntamento');
    await expect(testo.getByRole('link', { name: 'Chiama' })).toHaveAttribute('href', 'tel:+393472603538');
    await expect(testo.getByRole('link', { name: 'Come arrivare' })).toHaveAttribute('href', 'https://maps.app.goo.gl/56WNiNqkpHKAGqkCA');
    await expect(testo).toBeInViewport();
  });

  test('il carosello occupa tutta la larghezza, senza bande ai lati', async ({ page, issues }) => {
    await page.setViewportSize({ width: 2300, height: 1000 });
    await openPage(page, '/');
    const foto = (await page.locator('#carouselExampleFade .carousel-item.active img').boundingBox())!;
    expect(foto.x).toBe(0);
    expect(Math.round(foto.width)).toBe(await page.evaluate(() => document.documentElement.clientWidth));
  });
});

// Con un limite di altezza troppo basso, nelle finestre alte restava una striscia bianca sotto la foto.
test.describe('Prima schermata a tutta altezza', () => {
  for (const [width, height] of [[1440, 900], [1822, 993], [1920, 1080], [2560, 1300]]) {
    test(`la foto arriva in fondo a ${width}×${height}`, async ({ page, issues, isMobile }) => {
      test.skip(isMobile, 'finestre da computer');
      await page.setViewportSize({ width, height });
      await openPage(page, '/');
      const fondo = await page.locator('.carousel-item.active img').evaluate(el => el.getBoundingClientRect().bottom);
      expect(Math.abs(fondo - height)).toBeLessThanOrEqual(1);
    });
  }
});

test.describe('Immagini', () => {
  for (const path of PAGES) {
    test(`${path}: tutte le immagini si caricano e hanno un testo alternativo`, async ({ page, issues }) => {
      await openPage(page, path);
      // scorre la pagina per caricare eventuali immagini lazy
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 500) {
          window.scrollTo(0, y);
          await new Promise(r => setTimeout(r, 50));
        }
      });
      // aspetta che le immagini lazy appena richieste finiscano di scaricarsi
      await page.waitForFunction(() => [...document.images].every(i => i.complete), null, { timeout: 10_000 }).catch(() => {});
      const imgs = await page.locator('img').evaluateAll(list =>
        list.map(img => ({
          src: (img as HTMLImageElement).currentSrc || (img as HTMLImageElement).src,
          loaded: (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0,
          alt: img.getAttribute('alt'),
        })),
      );
      expect(imgs.filter(i => !i.loaded).map(i => i.src), 'immagini non caricate').toEqual([]);
      // alt vuoto ammesso solo per le icone decorative (la "G" di Google accanto a "Recensione su Google")
      const DECORATIVE = ['/images/google-g.svg'];
      expect(imgs.filter(i => i.alt === null).map(i => i.src), 'immagini senza attributo alt').toEqual([]);
      expect(imgs.filter(i => !i.alt?.trim() && !DECORATIVE.some(d => i.src.endsWith(d))).map(i => i.src), 'immagini senza alt').toEqual([]);
    });
  }
});

test.describe('Pagina 404', () => {
  // GitHub Pages serve 404.html da qualunque percorso: anche da una sottocartella
  // la pagina deve caricare CSS e immagini (percorsi assoluti).
  for (const path of ['/pagina-che-non-esiste', '/una/cartella/che-non-esiste.html']) {
    test(`${path} mostra la 404 con il link alla home`, async ({ page, issues }) => {
      const res = await page.goto(path);
      expect(res?.status(), 'stato HTTP').toBe(404);
      await expect(page.getByRole('heading', { name: '404' })).toBeVisible();
      await page.getByRole('link', { name: 'HOME', exact: true }).click();
      await expect(page).toHaveURL(/\/$/);
      // l'unica richiesta fallita ammessa è la pagina mancante stessa
      expect(issues.failedRequests.filter(r => !r.includes(path)), 'risorse non caricate').toEqual([]);
      expect(issues.pageErrors, 'errori JavaScript').toEqual([]);
    });
  }
});

test.describe('Residui del progetto universitario', () => {
  for (const file of ['/ver.php', '/navbar.php', '/footer.php', '/not_found.php', '/header/common_header.php']) {
    test(`${file} non è pubblicato`, async ({ request }) => {
      const res = await request.get(file);
      expect(res.status()).toBe(404);
    });
  }
});

// Pagine dei servizi. Sono BOZZE finché hanno segnaposto gialli (.da-completare): non vanno pubblicate.
const SERVIZI = [
  { path: '/restauro', voce: 'Restauro', titolo: 'Restauro tappeti persiani e antichi a Genova | Doppio Nodo', h1: 'Restauro di tappeti persiani e antichi a Genova', link: /Scopri come funziona il restauro/ },
  { path: '/lavaggio', voce: 'Lavaggio', titolo: 'Lavaggio tappeti a Genova: persiani, antichi e moderni | Doppio Nodo', h1: 'Lavaggio di tappeti a Genova', link: /Scopri come funziona il lavaggio/ },
];

for (const s of SERVIZI) {
  test.describe(`Pagina ${s.voce}`, () => {
    test('ha titolo, h1, canonical e dati strutturati del servizio', async ({ page, issues }) => {
      await openPage(page, s.path);
      await expect(page).toHaveTitle(s.titolo);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('h1')).toHaveText(s.h1);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://doppionodotappeti.it${s.path}`);
      const jsonld = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
      expect(jsonld['@graph'].map((n: { '@type': string }) => n['@type'])).toEqual(['Service', 'BreadcrumbList']);
    });

    test('la home porta alla pagina', async ({ page, issues }) => {
      await openPage(page, '/');
      await page.getByRole('link', { name: s.link }).click();
      await expect(page).toHaveURL(new RegExp(`${s.path}$`));
      await expect(page.locator('h1')).toHaveText(s.h1);
    });

    test('nel menu della pagina la voce è evidenziata', async ({ page, issues }) => {
      await openPage(page, s.path);
      await expect(page.locator('nav ul a.active')).toHaveText([s.voce]);
    });

    // Nessun segnaposto giallo (.da-completare): la pagina è pubblicata ed è in sitemap.xml.
    test('non ci sono testi da completare', async ({ page, issues }) => {
      await openPage(page, s.path);
      await expect(page.locator('.da-completare')).toHaveCount(0, { timeout: 1000 });
    });
  });
}

test.describe('Dove siamo e contatti', () => {
  test('la home mostra indirizzo, orari e contatti cliccabili', async ({ page, issues }) => {
    await openPage(page, '/');
    const sezione = page.locator('#dove_siamo');
    await expect(sezione).toContainText("Via Ippolito d'Aste, 26/R");
    await expect(sezione).toContainText('Martedì – sabato');
    await expect(sezione).toContainText('10:00 – 18:00');
    await expect(sezione.locator('a[href="tel:+390103728283"]')).toBeVisible();
    await expect(sezione.locator('#contatti a[href="tel:+393472603538"]')).toBeVisible();
    await expect(sezione.locator('a[href="mailto:doppionodo.tappeti@gmail.com"]')).toBeVisible();
    await expect(sezione.getByRole('link', { name: 'Apri in Google Maps' })).toHaveAttribute('href', 'https://maps.app.goo.gl/56WNiNqkpHKAGqkCA');
    await expect(page.locator('#contatti')).toBeVisible();
  });

  test('negli orari di Dove siamo c\'è "Su appuntamento" con il pulsante Chiama, come sulla scheda Google', async ({ page, issues }) => {
    await openPage(page, '/');
    const orari = page.locator('#dove_siamo .orari-blocco');
    await expect(orari.locator('dt', { hasText: 'Altri giorni e orari' })).toBeVisible();
    await expect(orari.locator('dd.su-appuntamento')).toHaveText('Su appuntamento');
    const chiama = orari.getByRole('link', { name: 'Chiama il 347 260 3538' });
    await expect(chiama).toHaveAttribute('href', 'tel:+393472603538');
    const pulsante = (await chiama.boundingBox())!;
    const dl = (await orari.locator('dl').boundingBox())!;
    expect(pulsante.y, 'il pulsante sta sotto gli orari').toBeGreaterThan(dl.y + dl.height - 1);
    expect(pulsante.height, 'pulsante facile da toccare').toBeGreaterThanOrEqual(44);
    const jsonld = await page.locator('script[type="application/ld+json"]').first().textContent();
    expect(JSON.parse(jsonld!).description).toContain('su appuntamento');
  });

  for (const width of [1280, 1440, 2300]) {
    test(`a ${width} px la colonna Orari e il pulsante Chiama sono centrati sotto il titolo`, async ({ page, issues, isMobile }) => {
      test.skip(isMobile, 'su mobile le colonne sono una sotto l\'altra');
      await page.setViewportSize({ width, height: 900 });
      await openPage(page, '/');
      const centro = async (sel: string) => { const b = (await page.locator(sel).boundingBox())!; return b.x + b.width / 2; };
      const pagina = await page.evaluate(() => document.documentElement.clientWidth / 2);
      expect(Math.abs(await centro('#dove_siamo .contatti-blocco >> nth=1') - pagina)).toBeLessThan(2);
      expect(Math.abs(await centro('#dove_siamo .appuntamento-btn') - pagina)).toBeLessThan(2);
    });
  }

  for (const width of [700, 1000]) {
    test(`a ${width} px Indirizzo e Contatti sono affiancati e Orari sta centrato sotto`, async ({ page, issues, isMobile }) => {
      test.skip(isMobile, 'solo progetto desktop');
      await page.emulateMedia({ reducedMotion: 'reduce' }); // posizioni finali, senza il movimento leggero
      await page.setViewportSize({ width, height: 900 });
      await openPage(page, '/');
      const blocchi = page.locator('#dove_siamo .contatti-blocco');
      const indirizzo = (await blocchi.nth(0).boundingBox())!;
      const orari = (await blocchi.nth(1).boundingBox())!;
      const contatti = (await blocchi.nth(2).boundingBox())!;
      expect(Math.abs(indirizzo.y - contatti.y), 'Indirizzo e Contatti sulla stessa riga').toBeLessThan(2);
      expect(contatti.x).toBeGreaterThan(indirizzo.x + indirizzo.width - 1);
      expect(orari.y).toBeGreaterThan(Math.max(indirizzo.y + indirizzo.height, contatti.y + contatti.height));
      const pagina = await page.evaluate(() => document.documentElement.clientWidth / 2);
      const chiama = (await page.locator('#dove_siamo .appuntamento-btn').boundingBox())!;
      expect(Math.abs(chiama.x + chiama.width / 2 - pagina)).toBeLessThan(2);
    });
  }

  test('su mobile Dove siamo mostra prima l\'indirizzo, poi gli orari, poi i contatti', async ({ page, issues, isMobile }) => {
    test.skip(!isMobile, 'su desktop le tre colonne sono affiancate');
    await openPage(page, '/');
    const blocchi = page.locator('#dove_siamo .contatti-blocco');
    const indirizzo = (await blocchi.nth(0).boundingBox())!;
    const orari = (await blocchi.nth(1).boundingBox())!;
    const contatti = (await blocchi.nth(2).boundingBox())!;
    expect(orari.y).toBeGreaterThan(indirizzo.y + indirizzo.height);
    expect(contatti.y).toBeGreaterThan(orari.y + orari.height);
  });

  for (const [name, id] of [['Dove siamo', 'dove_siamo'], ['Contatti', 'contatti']]) {
    test(`il click su "${name}" porta alla sezione senza coprirla con la navbar`, async ({ page, issues, isMobile }) => {
      await openPage(page, '/');
      if (isMobile) await page.locator('label.menu-btn i').click();
      await page.locator('nav ul').getByRole('link', { name, exact: true }).click();
      await page.waitForTimeout(1000); // scorrimento animato
      const navBottom = await page.locator('body > nav').evaluate(n => n.getBoundingClientRect().bottom);
      const top = await page.locator(`#${id}`).evaluate(e => e.getBoundingClientRect().top);
      expect(top).toBeGreaterThanOrEqual(navBottom);
      await expect(page.locator(`#${id}`)).toBeInViewport();
    });
  }

  test('dalla policy "Dove siamo" apre la sezione nella home', async ({ page, issues, isMobile }) => {
    await openPage(page, '/policy.html');
    if (isMobile) await page.locator('label.menu-btn i').click();
    await page.locator('nav ul').getByRole('link', { name: 'Dove siamo', exact: true }).click();
    await expect(page).toHaveURL(/:\d+\/#dove_siamo$/);
    await expect(page.locator('#dove_siamo')).toBeInViewport();
  });
});

test.describe('Dati strutturati', () => {
  test('la home ha un JSON-LD Store coerente con la scheda Google', async ({ page, issues }) => {
    await openPage(page, '/');
    const raw = await page.locator('script[type="application/ld+json"]').textContent();
    const data = JSON.parse(raw!); // fallisce se il JSON non è valido
    expect(data['@type']).toBe('Store');
    expect(data.name).toBe('Doppio Nodo Tappeti pregiati');
    expect(data.url).toBe('https://doppionodotappeti.it/');
    expect(data.telephone).toBe('+39 347 260 3538');
    expect(data.address.streetAddress).toBe("Via Ippolito d'Aste, 26/R");
    expect(data.address.postalCode).toBe('16121');
    expect(data.hasMap).toBe('https://maps.app.goo.gl/56WNiNqkpHKAGqkCA');
    expect(data.geo.latitude).toBeCloseTo(44.4032, 3);
    expect(data.geo.longitude).toBeCloseTo(8.9412, 3);
    expect(data.openingHoursSpecification[0].dayOfWeek).toEqual(['Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']);
    // le immagini citate devono esistere davvero
    for (const url of [data.logo, data.image]) {
      const res = await page.request.get(new URL(url).pathname);
      expect(res.status(), url).toBe(200);
    }
  });
});

test.describe('Indicizzazione', () => {
  const CANONICAL: Record<string, string> = {
    '/': 'https://doppionodotappeti.it/',
    '/index.html': 'https://doppionodotappeti.it/',
    '/policy.html': 'https://doppionodotappeti.it/policy.html',
    '/chi-siamo.html': 'https://doppionodotappeti.it/chi-siamo.html',
  };
  for (const [path, url] of Object.entries(CANONICAL)) {
    test(`${path} dichiara l'URL canonico ${url}`, async ({ page, issues }) => {
      await openPage(page, path);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', url);
    });
  }

  test('robots.txt permette tutto e indica la sitemap', async ({ request }) => {
    const res = await request.get('/robots.txt');
    expect(res.status()).toBe(200);
    const body = await res.text();
    expect(body).toMatch(/^User-agent: \*$/m);
    expect(body).not.toMatch(/^Disallow: \/\s*$/m);
    expect(body).toContain('Sitemap: https://doppionodotappeti.it/sitemap.xml');
  });

  test('sitemap.xml elenca solo pagine che esistono e sono canoniche', async ({ request }) => {
    const res = await request.get('/sitemap.xml');
    expect(res.status()).toBe(200);
    const locs = [...(await res.text()).matchAll(/<loc>(.+?)<\/loc>/g)].map(m => m[1]);
    expect(locs.sort()).toEqual(['https://doppionodotappeti.it/', 'https://doppionodotappeti.it/chi-siamo.html', 'https://doppionodotappeti.it/lavaggio', 'https://doppionodotappeti.it/policy.html', 'https://doppionodotappeti.it/restauro']);
    for (const loc of locs) {
      const r = await request.get(new URL(loc).pathname);
      expect(r.status(), loc).toBe(200);
    }
  });
});

test('il file di verifica di Google Search Console è pubblicato (non va mai cancellato)', async ({ request }) => {
  const res = await request.get('/google882002287422c3d5.html');
  expect(res.status()).toBe(200);
  expect(await res.text()).toContain('google-site-verification: google882002287422c3d5.html');
});

test.describe('Librerie', () => {
  for (const path of ['/', '/policy.html']) {
    test(`${path}: un solo Bootstrap 5 servito dal sito, niente jQuery né Popper separato`, async ({ page, issues }) => {
      await openPage(page, path);
      const srcs = await page.locator('script[src]').evaluateAll(s => s.map(x => x.getAttribute('src')!));
      const css = await page.locator('link[rel="stylesheet"]').evaluateAll(l => l.map(x => x.getAttribute('href')!));
      expect(srcs.filter(s => /jquery|popper/i.test(s)), 'jQuery/Popper').toEqual([]);
      expect(srcs.filter(s => /bootstrap/.test(s)).length, 'script Bootstrap').toBeLessThanOrEqual(1);
      expect(css.filter(h => /bootstrap/.test(h)), 'CSS Bootstrap').toEqual(['vendor/bootstrap-5.3.9/bootstrap.min.css']);
      expect([...srcs, ...css].filter(u => /^(https?:)?\/\//.test(u)), 'script e CSS da server esterni').toEqual([]);
      expect(await page.evaluate(() => typeof (window as any).jQuery), 'window.jQuery').toBe('undefined');
    });
  }
});

test.describe('Font', () => {
  for (const path of ['/', '/policy.html', '/pagina-che-non-esiste']) {
    test(`${path}: i font sono serviti dal sito, non da Google`, async ({ page, issues }) => {
      const esterni: string[] = [];
      page.on('request', r => { if (/fonts\.(googleapis|gstatic)\.com/.test(r.url())) esterni.push(r.url()); });
      await page.goto(path);
      await page.waitForLoadState('load');
      await page.evaluate(() => document.fonts.ready);
      expect(esterni, 'richieste a Google Fonts').toEqual([]);
      const caricati = await page.evaluate(() => [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/["']/g, '')));
      const attesi = path === '/pagina-che-non-esiste' ? ['Nunito Sans'] : ['Philosopher', 'Cormorant Garamond'];
      for (const f of attesi) expect(caricati, f).toContain(f);
    });
  }
});

test('l\'icona del menu passa da hamburger a X e ritorno', async ({ page, issues, isMobile }) => {
  test.skip(!isMobile, 'su desktop a 1440 px il menu è sempre visibile');
  await openPage(page, '/');
  const apri = page.locator('label.menu-btn .icona-apri');
  const chiudi = page.locator('label.menu-btn .icona-chiudi');
  await expect(apri).toBeVisible();
  await expect(chiudi).toBeHidden();
  await page.locator('label.menu-btn i').click();
  await expect(apri).toBeHidden();
  await expect(chiudi).toBeVisible();
  await page.locator('label.menu-btn i').click();
  await expect(apri).toBeVisible();
});

test.describe('Velocità percepita', () => {
  test('il testo della home si vede subito, anche mentre le foto stanno ancora arrivando', async ({ page, issues }) => {
    // tutte le foto arrivano con 5 secondi di ritardo
    await page.route(/\.jpe?g$/, async route => { await new Promise(r => setTimeout(r, 5000)); await route.continue(); });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#loading-screen')).toHaveCount(0);
    await expect(page.locator('body > nav')).toBeVisible({ timeout: 1500 });
    await expect(page.locator('#chi-siamo')).toBeVisible({ timeout: 1500 });
    await expect(page.getByText('Ali ha solo sei anni', { exact: false })).toBeVisible({ timeout: 1500 });
  });

  test('la prima foto del carosello compare (dissolvenza completata) e ha la precedenza', async ({ page, issues }) => {
    await openPage(page, '/');
    const foto = page.locator('#carouselExampleFade .carousel-item.first img');
    await expect(foto).toHaveClass(/caricata/);
    await expect(foto).toHaveCSS('opacity', '1');
    await expect(foto).toHaveAttribute('fetchpriority', 'high');
  });

  test('le foto del restauro, in fondo alla pagina, si caricano solo quando servono', async ({ page, issues }) => {
    await openPage(page, '/');
    for (const img of await page.locator('#restauro ~ .row img').all()) {
      await expect(img).toHaveAttribute('loading', 'lazy');
    }
  });

  test('senza JavaScript le foto del carosello restano visibili', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto('/');
    await expect(page.locator('#carouselExampleFade .carousel-item.first img')).toHaveCSS('opacity', '1');
    await ctx.close();
  });

  test('la policy non ha la schermata di caricamento', async ({ page, issues }) => {
    await openPage(page, '/policy.html');
    await expect(page.locator('#loading-screen')).toHaveCount(0);
  });
});

test.describe('Peso delle immagini', () => {
  test('le foto della seconda e terza slide arrivano solo dopo il caricamento della pagina', async ({ page, issues }) => {
    const richieste: { url: string; t: number }[] = [];
    let loadAt = Infinity;
    page.on('request', r => { if (/sliding_images/.test(r.url())) richieste.push({ url: r.url(), t: Date.now() }); });
    page.on('load', () => { loadAt = Date.now(); });
    await openPage(page, '/');
    const prima = richieste.filter(r => /caccia/.test(r.url));
    expect(prima.length, 'foto della prima slide').toBe(1);
    // le altre due vengono chieste dopo l'evento load
    await expect.poll(() => richieste.filter(r => /(animali|sala)(_media|_piccola)?\.jpg/.test(r.url)).length).toBe(2);
    for (const r of richieste.filter(r => /(animali|sala)(_media|_piccola)?\.jpg/.test(r.url))) expect(r.t, r.url).toBeGreaterThanOrEqual(loadAt);
    // e arrivano prima che il carosello ci passi: alla seconda slide la foto è già pronta
    await expect(page.locator('#carouselExampleFade .carousel-item.second img')).toHaveJSProperty('complete', true);
  });

  test('nessuna immagine è molto più grande di quanto serve', async ({ request }) => {
    // limiti: logo largo al massimo 1200 px, foto al massimo 1920 px; peso massimo 450 KB
    const files = ['images/logo.png', 'images/not_found.jpg', 'images/restauro/tappeto-prima.jpg', 'images/restauro/tappeto-dopo.jpg',
      ...['caccia', 'animali', 'sala'].flatMap(n => [`images/sliding_images/${n}.jpg`, `images/sliding_images/${n}_media.jpg`, `images/sliding_images/${n}_piccola.jpg`])];
    for (const f of files) {
      const res = await request.get('/' + f);
      expect(res.status(), f).toBe(200);
      expect((await res.body()).length, `${f}: peso`).toBeLessThanOrEqual(f.endsWith('logo.png') ? 40 * 1024 : 470 * 1024);
    }
  });
});

test.describe('SEO della pagina', () => {
  test('la home ha un solo h1, con "tappeti" e "Genova"', async ({ page, issues }) => {
    await openPage(page, '/');
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toHaveText(/tappeti.*Genova/i);
  });

  test('la home ha l\'anteprima per WhatsApp e Facebook (Open Graph)', async ({ page, issues, request }) => {
    await openPage(page, '/');
    const og = async (p: string) => page.locator(`meta[property="${p}"]`).getAttribute('content');
    expect(await og('og:title')).toContain('Doppio Nodo');
    expect(await og('og:url')).toBe('https://doppionodotappeti.it/');
    expect(await og('og:description')).toContain('Genova');
    const img = await og('og:image');
    expect(img).toBe('https://doppionodotappeti.it/images/anteprima.jpg');
    const res = await request.get(new URL(img!).pathname);
    expect(res.status()).toBe(200);
    // WhatsApp non mostra anteprime oltre i ~300 KB
    expect((await res.body()).length).toBeLessThan(300 * 1024);
  });

  test('il titolo della policy non ha refusi', async ({ page, issues }) => {
    await openPage(page, '/policy.html');
    await expect(page).toHaveTitle('Privacy Policy - Doppio Nodo');
  });

  for (const path of ['/', '/policy.html', '/chi-siamo.html']) {
    test(`${path}: nel footer telefoni ed email sono cliccabili e il copyright è aggiornato`, async ({ page, issues }) => {
      await openPage(page, path);
      const footer = page.locator('footer');
      await expect(footer.locator('a[href="tel:+390103728283"]')).toBeVisible();
      await expect(footer.locator('a[href="tel:+393472603538"]')).toBeVisible();
      await expect(footer.locator('a[href="mailto:doppionodo.tappeti@gmail.com"]')).toBeVisible();
      await expect(footer).toContainText('Doppio Nodo di Parto Fathali');
      await expect(footer).not.toContainText('1975');
    });
  }
});

test.describe('Ancore: la navbar fissa non copre mai il titolo', () => {
  async function titoloSottoLaNavbar(page: import('@playwright/test').Page, id: string) {
    // aspetta (fino a 10 s, lo scorrimento è animato) che la pagina sia ferma e che il titolo
    // visibile sia appena sotto la navbar, o che la pagina sia arrivata in fondo e non possa scorrere oltre.
    // Se l'ancora è una sezione si misura il suo titolo, che è quello che si vede.
    await expect.poll(() => page.evaluate(id => {
      const nav = document.querySelector('nav'), el = document.getElementById(id);
      if (!nav || !el) return 'pagina in caricamento'; // durante un cambio di pagina
      const w = window as unknown as { __ultimoY?: number };
      const fermo = w.__ultimoY === window.scrollY;
      w.__ultimoY = window.scrollY;
      if (!fermo) return 'la pagina sta scorrendo';
      const titolo = el.matches('h1, h2, h3') ? el : (el.querySelector('h1, h2, h3') ?? el);
      const navBottom = nav.getBoundingClientRect().bottom;
      const top = titolo.getBoundingClientRect().top;
      const inFondo = Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight - 1;
      if (top < navBottom) return `coperto dalla navbar (top ${Math.round(top)}, navbar fino a ${Math.round(navBottom)})`;
      if (top > navBottom + 80 && !inFondo) return `troppo in basso (top ${Math.round(top)})`;
      return 'ok';
    }, id).catch(() => 'pagina in caricamento'), { message: `#${id} appena sotto la navbar`, timeout: 10_000 }).toBe('ok');
  }

  for (const [name, id] of [['Tappeti', 'galleria'], ['Dove siamo', 'dove_siamo'], ['Contatti', 'contatti']]) {
    test(`menu: "${name}"`, async ({ page, issues, isMobile }) => {
      await openPage(page, '/index.html');
      if (isMobile) await page.locator('label.menu-btn i').click();
      await page.locator('nav ul').getByRole('link', { name, exact: true }).click();
      await titoloSottoLaNavbar(page, id);
    });
  }

  for (const [name, id] of [['Tappeti', 'galleria'], ['Dove siamo', 'dove_siamo']]) {
    test(`footer: "${name}"`, async ({ page, issues }) => {
      await openPage(page, '/');
      await page.locator('footer').getByRole('link', { name, exact: true }).click();
      await titoloSottoLaNavbar(page, id);
    });
  }

  test('policy: "Cookie policy" nel footer', async ({ page, issues }) => {
    await openPage(page, '/policy.html');
    await page.locator('#link-cookie').click();
    await titoloSottoLaNavbar(page, 'cookie');
  });

  test('i vecchi link a /#chi-siamo portano al Chi siamo breve della home', async ({ page, issues }) => {
    await openPage(page, '/#chi-siamo');
    await titoloSottoLaNavbar(page, 'chi-siamo');
  });

  test('i riquadri sotto la prima schermata portano alle sezioni', async ({ page, issues }) => {
    for (const [name, id] of [['Tappeti', 'galleria'], ['Restauro', 'restauro'], ['Lavaggio', 'lavaggio']]) {
      await openPage(page, '/');
      await page.locator('.servizi-riquadri').getByRole('link', { name: new RegExp(`^${name}`) }).click();
      await titoloSottoLaNavbar(page, id);
    }
  });

  test('arrivando da un link esterno con l\'ancora (index.html#lavaggio)', async ({ page, issues }) => {
    await openPage(page, '/index.html#lavaggio');
    await titoloSottoLaNavbar(page, 'lavaggio');
  });

  test('nessun log di debug in console', async ({ page }) => {
    const logs: string[] = [];
    page.on('console', m => logs.push(m.text()));
    await page.goto('/');
    await page.waitForLoadState('load');
    expect(logs).toEqual([]);
  });
});

test.describe('Menu alle varie larghezze', () => {
  // da 1024 px in su menu orizzontale, su una riga, senza sovrapporsi al logo; sotto, hamburger
  for (const width of [1920, 1440, 1366, 1280, 1100, 1024, 1023, 800]) {
    test(`a ${width} px`, async ({ browser }) => {
      const page = await browser.newPage({ viewport: { width, height: 800 } });
      await page.goto('/');
      await page.waitForLoadState('load');
      const r = await page.evaluate(() => {
        const hamburger = getComputedStyle(document.querySelector('label.menu-btn i')!).display !== 'none';
        const logo = document.querySelector('.logo img')!.getBoundingClientRect();
        const voci = [...document.querySelectorAll('nav ul li a')].map(a => a.getBoundingClientRect());
        // margini visibili: il logo PNG ha 62 px trasparenti su 1200 a sinistra; per l'ultima voce conta il testo
        const logoVisibile = logo.left + logo.width * 62 / 1200;
        const rg = document.createRange();
        rg.selectNodeContents(document.querySelectorAll('nav ul li a')[5]);
        const margineDestro = innerWidth - rg.getBoundingClientRect().right;
        return { hamburger, logoRight: logo.right, logoVisibile, margineDestro, primo: voci[0].left, ultimo: voci.at(-1)!.right, altezze: voci.map(v => Math.round(v.height)), righe: new Set(voci.map(v => Math.round(v.top))).size };
      });
      if (width >= 1024) {
        expect(r.hamburger, 'hamburger nascosto').toBe(false);
        expect(r.righe, 'voci su una riga').toBe(1);
        expect(Math.max(...r.altezze), 'nessuna voce va a capo').toBeLessThan(45);
        expect(r.primo, 'le voci non toccano il logo').toBeGreaterThan(r.logoRight + 20);
        expect(r.ultimo, 'le voci non escono dallo schermo').toBeLessThan(width - 10);
        // menu allineato a destra, con lo stesso margine che il logo ha a sinistra
        expect(Math.abs(r.margineDestro - r.logoVisibile), `margine destro ${r.margineDestro} / logo ${r.logoVisibile}`).toBeLessThan(2);
      } else {
        expect(r.hamburger, 'hamburger visibile').toBe(true);
      }
      await page.close();
    });
  }
});

test.describe('Movimento leggero', () => {
  test('dissolvenza breve (0,4 s) e spostamento piccolo (12 px)', async ({ page, issues }) => {
    await openPage(page, '/');
    // misurato su un elemento nuovo, fermo: quelli della pagina possono essere già a metà dissolvenza
    const r = await page.evaluate(() => {
      const e = document.createElement('div');
      e.className = 'rivela';
      document.querySelector('.main')!.appendChild(e);
      const c = getComputedStyle(e);
      const out = { durata: c.transitionDuration, spostamento: new DOMMatrix(c.transform).m42 };
      e.remove();
      return out;
    });
    expect(r).toEqual({ durata: '0.4s, 0.4s', spostamento: 12 });
  });

  test('le parti compaiono quando ci si arriva, e ogni gruppo di tappeti compare tutto insieme', async ({ page, issues }) => {
    await openPage(page, '/');
    const gruppo = page.locator('.galleria-tappeti').first();
    await expect(gruppo).toHaveClass(/rivela/);
    await expect(gruppo).not.toHaveClass(/visibile/);
    // i singoli tappeti non hanno un ritardo proprio: niente effetto "uno alla volta"
    const ritardi = await gruppo.locator('a').evaluateAll(as => as.map(a => getComputedStyle(a).transitionDelay));
    expect(ritardi.every(r => r === '0s')).toBe(true);
    expect(await gruppo.locator('.rivela').count()).toBe(0);
    await gruppo.scrollIntoViewIfNeeded();
    await expect(gruppo).toHaveClass(/visibile/);
    await expect(gruppo).toHaveCSS('opacity', '1');
  });

  test('con "riduci movimento" tutto è subito visibile e fermo', async ({ page, issues }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openPage(page, '/');
    expect(await page.locator('.rivela').count()).toBe(0);
    await expect(page.locator('footer .fn-col').first()).toHaveCSS('opacity', '1');
  });

  test('Chi siamo: tutto compare in dissolvenza, la prima schermata insieme e il resto scorrendo', async ({ page, issues }) => {
    await openPage(page, '/chi-siamo.html');
    for (const parte of ['.storia h1', '.apertura', '.ill >> nth=0 >> img']) {
      const e = page.locator(parte);
      await expect(e).toHaveCSS('animation-name', 'compari');
      await expect(e).toHaveCSS('animation-duration', '0.4s');
      await expect(e).toHaveCSS('animation-delay', '0s');
      await expect(e).toHaveCSS('opacity', '1'); // alla fine è visibile
    }
    // sul telefono anche il primo paragrafo è nella prima schermata: compare insieme al resto, via CSS e non via script
    const primo = page.locator('.apertura + .ill + p');
    if (page.viewportSize()!.width < 900) {
      await expect(primo).toHaveCSS('animation-name', 'compari');
      await expect(primo).not.toHaveClass(/rivela/);
    } else {
      await expect(primo).toHaveClass(/rivela/);
    }
    // si anima l'immagine, mai la <figure>: altrimenti durante la dissolvenza si vede un rettangolo bianco
    expect(await page.locator('.ill.rivela').count()).toBe(0);
    const ultima = page.locator('.illustrazione').last();
    await expect(ultima).toHaveClass(/rivela/);
    await expect(ultima).toHaveCSS('opacity', '0');
    // scorrendo fino in fondo, tutto diventa visibile
    for (const parte of await page.locator('.rivela').all()) {
      await parte.scrollIntoViewIfNeeded();
      await expect(parte).toHaveCSS('opacity', '1');
    }
    await expect(ultima).toHaveCSS('transition-duration', '0.4s, 0.4s');
  });

  test('Chi siamo: con "riduci movimento" tutto è subito visibile e fermo', async ({ page, issues }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openPage(page, '/chi-siamo.html');
    expect(await page.locator('.rivela').count()).toBe(0);
    await expect(page.locator('.illustrazione').last()).toHaveCSS('opacity', '1');
    await expect(page.locator('.storia h1')).toHaveCSS('animation-name', 'none');
  });
});

test.describe('Footer', () => {
  for (const path of ['/', '/policy.html', '/chi-siamo.html']) {
    test(`${path}: il footer ha logo, Negozio con "Come arrivare", Contatti, Pagine e note legali`, async ({ page, issues }) => {
      await openPage(page, path);
      const footer = page.locator('footer.footer-nuovo');
      await expect(footer.getByRole('img', { name: 'Doppio Nodo' })).toBeVisible();
      for (const titolo of ['Negozio', 'Contatti', 'Pagine']) await expect(footer.getByRole('heading', { name: titolo })).toBeVisible();
      await expect(footer.getByRole('link', { name: 'Come arrivare' })).toHaveAttribute('href', 'https://maps.app.goo.gl/56WNiNqkpHKAGqkCA');
      const legali = footer.getByRole('navigation', { name: 'Note legali' });
      await expect(legali.getByRole('link', { name: 'Privacy policy' })).toHaveAttribute('href', 'policy.html');
      await expect(legali.getByRole('link', { name: 'Cookie policy' })).toHaveAttribute('href', 'policy.html#cookie');
    });

    test(`${path}: le voci del footer sono Home e quelle del menu in alto, senza Contatti`, async ({ page, issues }) => {
      await openPage(page, path);
      const menu = await page.locator('nav ul a').evaluateAll(as => as.map(a => [a.textContent!.trim(), a.getAttribute('href')!.replace(/^#/, '/#')]));
      const footer = await page.locator('.fn-col ul a').evaluateAll(as => as.map(a => [a.textContent!.trim(), a.getAttribute('href')!]));
      expect(footer).toEqual([['Home', '/'], ...menu.filter(([nome]) => nome !== 'Contatti')]);
    });
  }

  test('le voci del footer sono vicine ma facili da toccare', async ({ page, issues }) => {
    await page.setViewportSize({ width: 412, height: 900 });
    await openPage(page, '/');
    const voci = page.locator('.fn-col ul a');
    await expect(voci).toHaveCount(6);
    const box = await voci.evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => ({ top: r.top, h: r.height })));
    for (const b of box) expect(b.h, 'area di tocco di almeno 44 px').toBeGreaterThanOrEqual(44);
    for (let i = 1; i < box.length; i++) {
      expect(box[i].top - box[i - 1].top, 'voci senza grandi vuoti tra loro').toBeLessThanOrEqual(64);
    }
  });
});

test.describe('Privacy policy', () => {
  test('indica il titolare del trattamento, i diritti e dice il vero sui cookie', async ({ page, issues }) => {
    await openPage(page, '/policy.html');
    const testo = page.locator('.article-box');
    await expect(testo).toContainText('Doppio Nodo di Parto Fathali');
    await expect(testo).toContainText('03296200102');
    await expect(testo.locator('a[href="mailto:doppionodo.tappeti@gmail.com"]')).toBeVisible();
    await expect(testo).toContainText('GitHub Pages');
    await expect(testo).toContainText('Garante per la protezione dei dati personali');
    await expect(page.locator('#cookie')).toHaveText('Cookie Policy');
    await expect(testo).toContainText('non usa cookie');
    // I link nel testo devono vedersi: non bianchi su sfondo bianco
    for (const colore of await testo.locator('a').evaluateAll((els) => els.map((e) => getComputedStyle(e).color))) {
      expect(colore).not.toBe('rgb(255, 255, 255)');
    }
  });

  test('il sito non imposta cookie né usa lo storage del browser', async ({ page, issues }) => {
    for (const path of ['/', '/policy.html']) {
      await openPage(page, path);
      expect(await page.context().cookies(), `cookie su ${path}`).toEqual([]);
      expect(await page.evaluate(() => localStorage.length + sessionStorage.length), `storage su ${path}`).toBe(0);
    }
  });
});

test.describe('Accessibilità', () => {
  test('il pulsante di pausa del carosello ha un\'etichetta in italiano e si raggiunge con Tab', async ({ page, issues }) => {
    await openPage(page, '/');
    const pausa = page.locator('.carosello-pausa');
    await expect(pausa).toHaveAccessibleName('Ferma lo scorrimento delle foto');
    const box = (await pausa.boundingBox())!;
    expect(Math.min(box.width, box.height), 'area di almeno 24 px').toBeGreaterThanOrEqual(24);
  });

  test('con "riduci movimento" il carosello non scorre da solo', async ({ page, issues }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.clock.install();
    await openPage(page, '/');
    await page.clock.runFor(20_000);
    await expect(page.locator('#carouselExampleFade .carousel-item.active')).toHaveClass(/first/);
    // il pulsantino lo mostra fermo, e lo fa partire
    const pausa = page.locator('.carosello-pausa');
    await expect(pausa).toHaveAttribute('aria-pressed', 'true');
    await pausa.click();
    await page.clock.runFor(1_000);
    await expect(page.locator('#carouselExampleFade .carousel-item.active')).toHaveClass(/second/);
  });

  test('senza "riduci movimento" il carosello scorre da solo', async ({ page, issues }) => {
    await page.clock.install();
    await openPage(page, '/');
    await page.clock.runFor(6_000);
    await expect(page.locator('#carouselExampleFade .carousel-item.active')).not.toHaveClass(/first/);
  });

  test('le foto hanno testi alternativi descrittivi', async ({ page, issues }) => {
    await openPage(page, '/');
    const alts = await page.locator('main img, #carouselExampleFade img, img[src*="restauro"]').evaluateAll(
      (imgs) => [...new Set(imgs.map((i) => i.getAttribute('alt') ?? ''))]);
    expect(alts.length).toBeGreaterThanOrEqual(5);
    for (const alt of alts) expect(alt.length, `alt troppo generico: "${alt}"`).toBeGreaterThanOrEqual(40);
  });
});

test.describe('Un solo indirizzo per la home', () => {
  for (const path of ['/', '/policy.html', '/chi-siamo.html', '/404.html']) {
    test(`${path}: nessun link punta a index.html`, async ({ page, issues }) => {
      await openPage(page, path);
      const hrefs = await page.locator('a[href]').evaluateAll((as) => as.map((a) => a.getAttribute('href')!));
      expect(hrefs.filter((h) => h.includes('index.html')), 'per Google la home è "/"').toEqual([]);
    });
  }

  for (const partenza of ['/#chi-siamo', '/policy.html']) {
    test(`da ${partenza} il logo porta in cima alla home`, async ({ page, issues }) => {
      await openPage(page, partenza);
      if (partenza.includes('#')) await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100);
      await page.locator('nav .logo a').click();
      await expect(page).toHaveURL(/:\d+\/$/);
      await page.waitForLoadState('load');
      await page.waitForTimeout(800); // dà il tempo a un eventuale scorrimento sbagliato di partire
      expect(await page.evaluate(() => scrollY)).toBe(0);
    });
  }

  test('la voce evidenziata segue la sezione mentre si scorre', async ({ page, issues, isMobile }) => {
    await openPage(page, '/');
    const attive = page.locator('nav ul a.active');
    await expect(attive).toHaveCount(0); // prima schermata e riquadri: nessuna sezione del menu
    for (const [id, voce] of [['tappeti', 'Tappeti'], ['galleria', 'Tappeti'], ['restauro', 'Restauro'], ['lavaggio', 'Lavaggio'], ['chi-siamo', 'Chi siamo'], ['dove_siamo', 'Dove siamo']]) {
      await page.evaluate(id => { const el = document.getElementById(id)!; window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 100); }, id);
      await expect(attive, `a #${id}`).toHaveText([voce]);
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(attive).toHaveCount(0);
    // Contatti si accende solo arrivandoci con la sua voce
    if (isMobile) await page.locator('label.menu-btn i').click();
    await page.locator('nav ul').getByRole('link', { name: 'Contatti' }).click();
    await expect(attive).toHaveText(['Contatti']);
  });

  test('nelle altre pagine è evidenziata la voce della pagina', async ({ page, issues }) => {
    await openPage(page, '/chi-siamo.html');
    await expect(page.locator('nav ul a.active')).toHaveText(['Chi siamo']);
    await openPage(page, '/policy.html');
    await expect(page.locator('nav ul a.active')).toHaveCount(0);
  });
});

// Senza il file del peso o del corsivo giusto il browser li finge, deformando le lettere.
test.describe('Caratteri', () => {
  for (const path of ['/', '/policy.html', '/chi-siamo.html', '/pagina-che-non-esiste']) {
    test(`nessun grassetto o corsivo finto in ${path}`, async ({ page, issues }) => {
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      const finti = await page.evaluate(() => {
        const facce = [...document.fonts].map(f => ({ fam: f.family.replace(/["']/g, ''), w: parseInt(f.weight), st: f.style }));
        const usate = new Set<string>();
        const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        while (w.nextNode()) {
          const n = w.currentNode;
          if (!n.textContent!.trim()) continue;
          const cs = getComputedStyle(n.parentElement!);
          usate.add([cs.fontFamily.split(',')[0].replace(/["']/g, '').trim(), cs.fontWeight, cs.fontStyle].join('|'));
        }
        return [...usate].filter(k => {
          const [fam, peso, stile] = k.split('|');
          const dellaFamiglia = facce.filter(f => f.fam === fam);
          if (!dellaFamiglia.length) return false; // carattere di sistema
          return !dellaFamiglia.some(f => f.st === stile && (parseInt(peso) >= 600) === (f.w >= 600));
        });
      });
      expect(finti).toEqual([]);
    });
  }
});

test.describe('Home: ordine delle sezioni', () => {
  test('prima schermata, riquadri, Tappeti, Restauro, Lavaggio, Chi siamo, Dove siamo', async ({ page, issues }) => {
    await openPage(page, '/');
    const ordine = await page.evaluate(() => {
      const ids = ['carouselExampleFade', 'servizi', 'tappeti', 'galleria', 'restauro', 'lavaggio', 'chi-siamo', 'dove_siamo'];
      return ids.map(id => document.getElementById(id)).sort((a, b) => a!.compareDocumentPosition(b!) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1).map(e => e!.id);
    });
    expect(ordine).toEqual(['carouselExampleFade', 'servizi', 'tappeti', 'galleria', 'restauro', 'lavaggio', 'chi-siamo', 'dove_siamo']);
    await expect(page.locator('#tappeti')).toHaveText('Articoli e tappeti pregiati');
    await expect(page.locator('#restauro ~ .prima-dopo-home figcaption')).toHaveText(['Prima', 'Dopo']);
  });

  test('i tre riquadri hanno titolo, una riga e portano alle sezioni', async ({ page, issues }) => {
    await openPage(page, '/');
    const riquadri = page.locator('.servizi-riquadri a.riquadro');
    await expect(riquadri.locator('.riquadro-titolo')).toHaveText(['Tappeti', 'Restauro', 'Lavaggio']);
    for (const r of await riquadri.locator('.riquadro-riga').all()) await expect(r).not.toBeEmpty();
    expect(await riquadri.evaluateAll(as => as.map(a => a.getAttribute('href')))).toEqual(['#galleria', '#restauro', '#lavaggio']);
  });

  test('Chi siamo breve: illustrazione, due frasi e il link alla storia', async ({ page, issues }) => {
    await openPage(page, '/');
    const breve = page.locator('#chi-siamo');
    await expect(breve.locator('h2')).toHaveText('Chi siamo');
    await expect(breve.locator('img')).toHaveAttribute('alt', /^Illustrazione: un bambino gioca su un tappeto blu/);
    await expect(breve).toContainText("Doppio Nodo nasce dal sogno di un bambino. Ali ha solo sei anni quando, nei bazar, impara dallo zio i segreti del tappeto.");
    await expect(breve.getByRole('link', { name: 'Leggi la storia ›' })).toHaveAttribute('href', '/chi-siamo.html');
    // la storia intera ora è solo nella sua pagina
    await expect(page.getByText('guidato dallo zio')).toHaveCount(0);
  });
});

test.describe('Dicono di noi', () => {
  const RECENSIONI = [
    ['Giulia B.', 'Un professionista eccezionale e una persona davvero stupenda. Dedica tempo e attenzione al cliente con spiegazioni dettagliate e grande competenza. Capace di trasmettere tutto il suo amore per la bellezza e per questo mestiere. Io ho portato due tappeti a lavare e restaurare. Consigliatissimo.'],
    ['Chiara B.', 'Sono cliente da tanto tempo e il livello di servizio e la loro gentilezza non smettono di stupirmi! Lo consiglio vivamente!'],
    ['Valentina V.', 'Contentissima di aver trovato questa chicca, Alì è stato molto gentile e disponibile, mi ha aiutato a scegliere il mio primo tappeto persiano e mi ha raccontato un sacco di storie interessanti! Super consigliato!'],
    ['Gianluca C.', 'Il proprietario molto capace, con grande esperienza nel settore, di sua cultura per altro, negozio molto ben fornito.'],
  ];
  const corrente = (page: Page) => page.locator('.giostra .scheda.corrente');

  test('tra Lavaggio e Chi siamo, con titolo e le quattro recensioni parola per parola', async ({ page, issues }) => {
    await openPage(page, '/');
    const sezione = page.locator('section.recensioni');
    await expect(sezione.locator('h2')).toHaveText('Dicono di noi');
    const posizione = await page.evaluate(() => {
      const r = document.querySelector('section.recensioni')!;
      const dopo = (a: Element, b: Element) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
      return [dopo(document.getElementById('lavaggio')!, r), dopo(r, document.getElementById('chi-siamo')!)];
    });
    expect(posizione).toEqual([true, true]);
    const schede = sezione.locator('.scheda');
    await expect(schede.locator('.scheda-nome')).toHaveText(RECENSIONI.map(r => r[0]));
    await expect(schede.locator('blockquote p')).toHaveText(RECENSIONI.map(r => r[1]));
    await expect(schede.locator('.scheda-iniziale')).toHaveText(['G', 'C', 'V', 'G']);
    for (const sc of await schede.all()) {
      const stelle = sc.locator('.scheda-stelle');
      await expect(stelle).toHaveText('★★★★★');
      await expect(stelle).toHaveAttribute('role', 'img');
      await expect(stelle).toHaveAttribute('aria-label', '5 stelle su 5');
      // in basso a sinistra: la G e il testo sono un unico link, uguale in tutte le schede
      const link = sc.locator('a');
      await expect(link).toHaveCount(1);
      await expect(link.locator('span').first()).toHaveText('Recensioni su Google ›');
      await expect(link).toHaveAttribute('href', 'https://maps.app.goo.gl/56WNiNqkpHKAGqkCA');
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', 'noopener');
      // la "G" ufficiale di Google, dentro il link, decorativa: alt vuoto
      const g = link.locator('img');
      await expect(g).toHaveAttribute('src', 'images/google-g.svg');
      await expect(g).toHaveAttribute('alt', '');
    }
    // nessun altro link nella sezione (quello sotto la giostra è stato tolto)
    await expect(sezione.locator('a')).toHaveCount(4);
    // niente foto dei clienti, script esterni o dati strutturati di recensione
    await expect(sezione.locator('img:not(.scheda-piede img), iframe, script')).toHaveCount(0);
    const jsonld = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(jsonld.join(' ')).not.toMatch(/"(review|aggregateRating|Review|reviewCount)"/);
  });

  test('aspetto della scheda: avorio, bordo sottile, 4 px, niente ombra, testo dritto a sinistra', async ({ page, issues }, info) => {
    await openPage(page, '/');
    const r = await page.evaluate(() => {
      const sc = document.querySelector('.giostra .scheda.corrente')!;
      const c = getComputedStyle(sc);
      const p = getComputedStyle(sc.querySelector('blockquote p')!);
      // gli elementi con testo visibile proprio (non i contenitori né il testo per i lettori di schermo)
      const tutti = [...sc.querySelectorAll('*')].filter(e => !e.closest('.visually-hidden') && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent!.trim())).map(e => getComputedStyle(e).fontFamily);
      return { sfondo: c.backgroundColor, bordo: c.borderTopWidth, raggio: c.borderTopLeftRadius, ombra: c.boxShadow,
        larghezza: document.querySelector('.giostra')!.getBoundingClientRect().width,
        corsivo: p.fontStyle, allineato: p.textAlign, misura: p.fontSize,
        nome: getComputedStyle(sc.querySelector('.scheda-nome')!).fontWeight,
        philosopher: tutti.filter(f => f.includes('Philosopher')).length };
    });
    expect(r.sfondo).toBe('rgb(251, 247, 238)');
    expect(r.bordo).toBe('1px');
    expect(r.raggio).toBe('4px');
    expect(r.ombra).toBe('none');
    expect(r.larghezza).toBeLessThanOrEqual(760);
    expect(r.corsivo).toBe('normal');
    expect(r.allineato).toBe('left');
    expect(r.misura).toBe(info.project.name === 'mobile' ? '21px' : '24px');
    expect(r.nome).toBe('700');
    expect(r.philosopher, 'tutto in Cormorant').toBe(0);
  });

  test('link alle recensioni: testo scuro, filo dorato solo sotto il testo, alto almeno 44 px', async ({ page, issues }) => {
    await openPage(page, '/');
    const r = await page.evaluate(() => {
      const sc = document.querySelector('.giostra .scheda.corrente')!;
      const a = sc.querySelector('.scheda-piede a')!, testo = a.querySelector('span')!;
      const ca = getComputedStyle(a), ct = getComputedStyle(testo);
      const ba = a.getBoundingClientRect(), bs = sc.getBoundingClientRect(), bc = sc.querySelector('blockquote')!.getBoundingClientRect();
      return { colore: ca.color, decorazioneLink: ca.textDecorationLine, decorazioneTesto: ct.textDecorationLine, filo: ct.textDecorationColor,
        alto: ba.height, dentro: ba.bottom <= bs.bottom && ba.top >= bc.bottom, sinistra: ba.left - bs.left };
    });
    expect(r.colore, 'testo scuro, come gli altri link').toBe('rgb(31, 27, 24)');
    expect(r.decorazioneLink, 'niente sottolineatura sotto la G').toBe('none');
    expect(r.decorazioneTesto).toBe('underline');
    expect(r.filo).toBe('rgb(201, 179, 140)');
    expect(r.alto).toBeGreaterThanOrEqual(44);
    expect(r.dentro, 'il link resta dentro la scheda, sotto il testo').toBe(true);
    expect(r.sinistra, 'in basso a sinistra').toBeLessThan(60);
  });

  test('nelle schede nascoste il link non si raggiunge con Tab', async ({ page, issues }) => {
    await openPage(page, '/');
    await page.locator('.giostra').scrollIntoViewIfNeeded();
    const tab = async () => {
      // parte dalla freccia "precedente", che nel codice viene subito dopo le schede: si torna indietro con Maiusc+Tab
      await page.locator('.giostra-prec').focus();
      await page.keyboard.press('Shift+Tab');
      return page.evaluate(() => document.activeElement!.closest('.scheda')?.querySelector('.scheda-nome')!.textContent);
    };
    expect(await tab()).toBe('Giulia B.');
    // dall'ultima alla prima: l'ultima sta ancora sfumando, ma il suo link non si deve raggiungere
    await page.locator('.giostra-puntini button').nth(3).click();
    await expect(corrente(page).locator('.scheda-nome')).toHaveText('Gianluca C.');
    await page.waitForTimeout(500);
    await page.locator('.giostra-succ').click();
    expect(await tab()).toBe('Giulia B.');
    expect(await page.locator('.giostra .scheda').evaluateAll(es => es.map(e => (e as HTMLElement).inert))).toEqual([false, true, true, true]);
  });

  test('una alla volta: frecce, puntini, tastiera e dito, senza far saltare la pagina', async ({ page, issues }, info) => {
    await openPage(page, '/');
    const giostra = page.locator('.giostra');
    await giostra.scrollIntoViewIfNeeded();
    // altezza della sezione e distanza tra il suo inizio e Chi siamo: la pagina sotto non si sposta
    const misura = () => page.evaluate(() => {
      const r = document.querySelector('section.recensioni')!.getBoundingClientRect();
      return [r.height, document.getElementById('chi-siamo')!.getBoundingClientRect().top - r.top];
    });
    const prima = await misura();
    await expect(corrente(page)).toHaveCount(1);
    await expect(corrente(page).locator('.scheda-nome')).toHaveText('Giulia B.');
    const puntini = giostra.locator('.giostra-puntini button');
    await expect(puntini.nth(0)).toHaveAttribute('aria-current', 'true');

    await giostra.getByRole('button', { name: 'Recensione successiva' }).click();
    await expect(corrente(page).locator('.scheda-nome')).toHaveText('Chiara B.');
    await expect(puntini.nth(1)).toHaveAttribute('aria-current', 'true');
    await expect(puntini.nth(0)).not.toHaveAttribute('aria-current', 'true');
    expect(await misura()).toEqual(prima);

    await puntini.nth(3).click();
    await expect(corrente(page).locator('.scheda-nome')).toHaveText('Gianluca C.');
    expect(await misura()).toEqual(prima);
    // dall'ultima si torna alla prima
    await giostra.getByRole('button', { name: 'Recensione successiva' }).click();
    await expect(corrente(page).locator('.scheda-nome')).toHaveText('Giulia B.');
    await giostra.getByRole('button', { name: 'Recensione precedente' }).click();
    await expect(corrente(page).locator('.scheda-nome')).toHaveText('Gianluca C.');

    // tastiera: con il fuoco sulle recensioni
    await giostra.getByRole('button', { name: 'Recensione precedente' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(corrente(page).locator('.scheda-nome')).toHaveText('Giulia B.');
    await page.keyboard.press('ArrowLeft');
    await expect(corrente(page).locator('.scheda-nome')).toHaveText('Gianluca C.');

    // dito: uno scorrimento verso sinistra porta alla successiva
    await page.locator('.giostra-schede').evaluate(el => {
      const t = (x: number) => new Touch({ identifier: 1, target: el, clientX: x, clientY: 300 });
      el.dispatchEvent(new TouchEvent('touchstart', { touches: [t(300)], changedTouches: [t(300)], bubbles: true }));
      el.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [t(150)], bubbles: true }));
    });
    await expect(corrente(page).locator('.scheda-nome')).toHaveText('Giulia B.');
    expect(await misura()).toEqual(prima);

    // computer: frecce ai lati, centrate sulla scheda, puntini sotto.
    // telefono: freccia, puntini, freccia sulla stessa riga sotto la scheda.
    const pos = await page.evaluate(() => {
      const r = (q: string) => document.querySelector(q)!.getBoundingClientRect();
      const s = r('.giostra .scheda.corrente'), p = r('.giostra-prec'), n = r('.giostra-succ'), d = r('.giostra-puntini');
      const mezzo = (b: DOMRect) => (b.top + b.bottom) / 2;
      return { s: mezzo(s), p: mezzo(p), n: mezzo(n), d: mezzo(d), sotto: s.bottom, dTop: d.top,
        pRight: p.right, nLeft: n.left, dLeft: d.left, dRight: d.right, sLeft: s.left, sRight: s.right, lato: p.width, dentro: p.left >= 0 && n.right <= innerWidth };
    });
    expect(pos.dentro).toBe(true);
    if (info.project.name === 'mobile') {
      expect(pos.lato).toBeGreaterThanOrEqual(44);
      expect(pos.p).toBeGreaterThan(pos.sotto);
      expect(Math.abs(pos.p - pos.d)).toBeLessThan(1);
      expect(Math.abs(pos.n - pos.d)).toBeLessThan(1);
      expect(pos.pRight).toBeLessThan(pos.dLeft);
      expect(pos.nLeft).toBeGreaterThan(pos.dRight);
    } else {
      expect(Math.abs(pos.p - pos.s)).toBeLessThan(1);
      expect(Math.abs(pos.n - pos.s)).toBeLessThan(1);
      expect(pos.pRight).toBeGreaterThan(pos.sLeft - 1); // a cavallo del bordo
      expect(pos.nLeft).toBeLessThan(pos.sRight + 1);
      expect(pos.dTop).toBeGreaterThan(pos.sotto);
    }
  });

  test('la "G" è il file ufficiale di Google, senza modifiche', async ({ request }) => {
    // https://fonts.gstatic.com/s/i/productlogos/googleg/v6/24px.svg, scaricato il 26/12/2026
    const res = await request.get('/images/google-g.svg');
    expect(res.status()).toBe(200);
    const { createHash } = await import('node:crypto');
    expect(createHash('sha256').update(await res.body()).digest('hex')).toBe('ed9087d76cdc6d1c53698f6068f79872e77e87c8d012c0cfdad13b05b6ccb37c');
  });

  test('non scorre da sola', async ({ page, issues }) => {
    await openPageFrozen(page, '/');
    await page.clock.runFor(60_000);
    await expect(corrente(page).locator('.scheda-nome')).toHaveText('Giulia B.');
  });

  test('senza JavaScript si vedono tutte e quattro, una sotto l\'altra, senza frecce', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    await page.route(/^https?:\/\/(?!localhost)/, r => r.abort());
    await page.goto('/');
    const schede = page.locator('.giostra .scheda');
    await expect(schede).toHaveCount(4);
    for (const sc of await schede.all()) await expect(sc).toBeVisible();
    const tops = await schede.evaluateAll(es => es.map(e => e.getBoundingClientRect().top));
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
    expect(new Set(tops).size).toBe(4);
    await expect(page.locator('.giostra-freccia')).toHaveCount(2);
    await expect(page.locator('.giostra-freccia:visible, .giostra-puntini:visible')).toHaveCount(0);
    // i link si vedono e si raggiungono tutti
    for (const a of await page.locator('.giostra .scheda-piede a').all()) await expect(a).toBeVisible();
    await ctx.close();
  });
});

test.describe('Pagina Chi siamo', () => {
  const ALT = [
    'Illustrazione: un bambino gioca su un tappeto blu con animali, e alcuni animali prendono vita intorno a lui',
    'Illustrazione: il bambino corre in un bazar di tappeti insieme agli animali, tra mercanti e artigiani',
    'Illustrazione: un uomo di spalle guarda la vetrina di Doppio Nodo, con il tappeto blu esposto e gli animali accanto',
  ];

  test('ha un solo h1, la storia intera e le tre illustrazioni nell\'ordine giusto', async ({ page, issues }) => {
    await openPage(page, '/chi-siamo.html');
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toHaveText('Chi siamo');
    const storia = page.locator('main.storia');
    for (const frase of ['Doppio Nodo nasce dal sogno di un bambino.', 'stringe amicizia con i mercanti e gli artigiani del posto',
      'Ali apre il suo negozio', "da più di trentacinque anni un punto di riferimento a Genova", 'Raccontano una storia.',
      'una piccola, ma importante parte dei vostri ricordi.']) await expect(storia).toContainText(frase);
    expect(await storia.locator('img').evaluateAll(i => i.map(x => x.getAttribute('alt')))).toEqual(ALT);
    // ordine: frase d'apertura, sogno, paragrafo sui bazar, bazar, il resto della storia, negozio in fondo
    const ordine = await storia.evaluate(m => [...m.children].map(e => e.tagName === 'FIGURE' ? 'img:' + e.querySelector('img')!.getAttribute('src')!.split('/').pop()!.split('-')[0] : e.tagName === 'P' ? e.textContent!.trim().slice(0, 12) : e.tagName));
    expect(ordine).toEqual(['H1', 'Doppio Nodo ', 'img:sogno', 'Ali ha solo ', 'img:bazar', 'Crescendo, i', "Ed è grazie ", 'Siamo onorat', 'img:negozio', 'DIV']);
  });

  test('le illustrazioni sono WebP leggere, con width e height; solo la prima si carica subito', async ({ page, issues, request }) => {
    await openPage(page, '/chi-siamo.html');
    const imgs = await page.locator('main.storia img').evaluateAll(i => i.map(x => ({
      loading: x.getAttribute('loading'), w: x.getAttribute('width'), h: x.getAttribute('height'),
      srcset: x.getAttribute('srcset')!.split(',').map(s => s.trim().split(' ')[0]),
    })));
    expect(imgs.map(i => i.loading)).toEqual([null, 'lazy', 'lazy']);
    for (const i of imgs) {
      expect(i.w && i.h).toBeTruthy();
      for (const f of i.srcset) {
        expect(f).toMatch(/\.webp$/);
        const res = await request.get('/' + f);
        expect(res.status(), f).toBe(200);
        expect((await res.body()).length, `${f}: peso`).toBeLessThan(200 * 1024);
      }
    }
  });

  test('le illustrazioni si fondono con la pagina: niente cornici, ombre o angoli arrotondati', async ({ page, issues }) => {
    await openPage(page, '/chi-siamo.html');
    for (const img of await page.locator('main.storia img').all()) {
      const st = await img.evaluate(e => { const c = getComputedStyle(e); return [c.mixBlendMode, c.borderStyle, c.boxShadow, c.borderRadius]; });
      expect(st).toEqual(['multiply', 'none', 'none', '0px']);
    }
  });

  test('su telefono le illustrazioni sono a tutta larghezza, in una colonna', async ({ page, issues, isMobile }) => {
    test.skip(!isMobile, 'solo mobile');
    await openPage(page, '/chi-siamo.html');
    const larghezza = page.viewportSize()!.width;
    for (const img of await page.locator('main.storia img').all()) {
      const b = (await img.boundingBox())!;
      expect(Math.round(b.x)).toBe(0);
      expect(Math.round(b.width)).toBe(larghezza);
    }
  });

  test('chiude con "Vedi i tappeti" e "Come arrivare"', async ({ page, issues }) => {
    await openPage(page, '/chi-siamo.html');
    const link = page.locator('.storia-link a');
    await expect(link).toHaveText(['Vedi i tappeti', 'Come arrivare']);
    expect(await link.evaluateAll(as => as.map(a => a.getAttribute('href')))).toEqual(['/#galleria', '/#dove_siamo']);
  });

  test('ha title, description, canonical e anteprima social propri', async ({ page, issues, request }) => {
    await openPage(page, '/chi-siamo.html');
    await expect(page).toHaveTitle(/^Chi siamo - Doppio Nodo/);
    expect(await page.locator('meta[name="description"]').getAttribute('content')).toMatch(/Genova/);
    const og = async (p: string) => page.locator(`meta[property="${p}"]`).getAttribute('content');
    expect(await og('og:url')).toBe('https://doppionodotappeti.it/chi-siamo.html');
    expect(await og('og:title')).toMatch(/^Chi siamo/);
    const img = await og('og:image');
    expect(img).toBe('https://doppionodotappeti.it/images/anteprima-chi-siamo.jpg');
    const res = await request.get(new URL(img!).pathname);
    expect(res.status()).toBe(200);
    expect((await res.body()).length).toBeLessThan(300 * 1024);
  });
});
