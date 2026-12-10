// Server statico che imita GitHub Pages:
// - serve i file così come sono (niente PHP: GitHub Pages non lo esegue)
// - "/" e le cartelle -> index.html
// - file mancanti -> 404.html con stato 404 (se esiste), altrimenti 404 vuoto
// Uso: npm run serve   (poi apri http://localhost:8080)
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const PORT = Number(process.env.PORT || 8080);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
};

// Cartelle che non fanno parte del sito pubblicato
const PRIVATE = /^\/(node_modules|tests|test-results|playwright-report|\.git)(\/|$)/;

async function tryFile(path) {
  try {
    const s = await stat(path);
    if (s.isDirectory()) return tryFile(join(path, 'index.html'));
    return path;
  } catch {
    return null;
  }
}

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  let pathname = decodeURIComponent(url.pathname);
  const safe = normalize(pathname).replace(/^(\.\.[/\\])+/, '');
  let file = PRIVATE.test(safe) ? null : await tryFile(join(ROOT, safe));
  // GitHub Pages: /pagina -> /pagina.html
  if (!file && !extname(safe)) file = await tryFile(join(ROOT, safe + '.html'));

  if (file) {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream' });
    return res.end(body);
  }
  const notFound = await tryFile(join(ROOT, '404.html'));
  res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
  res.end(notFound ? await readFile(notFound) : '');
}).listen(PORT, () => {
  console.log(`Sito Doppio Nodo su http://localhost:${PORT}`);
});
