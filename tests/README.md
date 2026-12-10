# Ambiente di test del sito Doppio Nodo

## Prima volta

```bash
npm install
npx playwright install chromium
npm run test:update   # crea gli screenshot di riferimento per il tuo sistema
```

## Uso quotidiano

| Comando | Cosa fa |
|---|---|
| `npm run serve` | Avvia il sito su http://localhost:8080, come lo servirebbe GitHub Pages |
| `npm test` | Esegue tutti i test (desktop 1440×900 e mobile Pixel 7) |
| `npm run test:ui` | Interfaccia grafica: lanci i test uno a uno e vedi cosa succede nel browser |
| `npm run report` | Apre il report dell'ultima esecuzione, con screenshot e confronti visivi |
| `npm run test:update` | Accetta come nuovo riferimento l'aspetto attuale delle pagine |

Il flusso consigliato è questo:

1. Lancia `npm test` prima di modificare: deve essere tutto verde.
2. Fai le modifiche.
3. Rilancia `npm test`. Se qualcosa diventa rosso, apri `npm run report`.
4. Se un cambiamento visivo è voluto, lancia `npm run test:update` e fai il commit degli screenshot nuovi.

## Cosa contiene

- `funzionali.spec.ts` descrive come il sito deve comportarsi: pagine senza errori JS né risorse mancanti, contenuti e contatti, link e ancore esistenti, menu (anche quello mobile), carosello, immagini caricate con `alt`. Questi test devono passare sempre.
- `bug-noti.spec.ts` raccoglie i bug già individuati, segnati con `test.fail()`. Oggi falliscono "come previsto". Quando ne correggi uno, Playwright risponde *"Expected to fail, but passed"*: a quel punto togli `test.fail()`, e il test diventa una protezione contro le regressioni.
- `visivi.spec.ts` confronta gli screenshot di home e policy con quelli in `__screenshots__/<sistema>/`. Il carosello è coperto da una maschera perché cambia da solo.
- `server.mjs` è un server statico che imita GitHub Pages: niente PHP, `/pagina` diventa `/pagina.html`, e i file mancanti restituiscono `404.html` con stato 404.
- `fixtures.ts` serve Bootstrap, jQuery, Popper e Font Awesome dalle copie npm (stessi byte delle CDN, verificati con gli hash SRI) e sostituisce Google Fonts con i font di sistema. I test non dipendono dalla rete. Con `LIVE_CDN=1 npm test` usano invece le CDN vere.

## CI

`.github/workflows/test.yml` esegue i test funzionali su ogni push e pull request. I test visivi restano locali, perché gli screenshot dipendono dal sistema operativo.

Se Chromium di Playwright non è installato puoi usare Chrome: `PW_CHANNEL=chrome npm test`.
