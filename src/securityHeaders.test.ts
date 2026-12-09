import { readFileSync } from 'node:fs';
import indexHtml from '../index.html?raw';
import vercel from '../vercel.json';
import { API_BASE } from './lib/api';

// Hardening asked for by the server's README (legaldev 0.5.1, «Salida segura»):
// even if something got into the report, the page loads nothing from elsewhere
// and talks only to itself and to the API.
const rule = (source: string): Record<string, string> =>
  Object.fromEntries(
    vercel.headers
      .filter((r) => r.source === source)
      .flatMap((r) => r.headers.map(({ key, value }) => [key, value])),
  );
const headers = rule('/(.*)');

function directives(csp: string): Record<string, string[]> {
  return Object.fromEntries(
    csp
      .split(';')
      .map((d) => d.trim().split(/\s+/))
      .filter(([name]) => name)
      .map(([name, ...values]) => [name, values]),
  );
}

it('las cabeceras de seguridad valen para todas las rutas, y la caché larga solo para /assets/', () => {
  expect(vercel.headers.map((r) => r.source)).toEqual(['/(.*)', '/assets/(.*)']);
  expect(headers['Cache-Control']).toBeUndefined();
  // Vite puts a hash of the content in every file name under /assets/: a new build is a new name.
  expect(rule('/assets/(.*)')).toEqual({ 'Cache-Control': 'public, max-age=31536000, immutable' });
});

it('no reescribe las rutas a index.html: la página no tiene rutas propias y una que no existe da 404', () => {
  expect(Object.keys(vercel)).not.toContain('rewrites');
  expect(Object.keys(vercel)).not.toContain('routes');
});

it('el favicon es un SVG propio, sin estilos ni scripts, que la CSP deja cargar', () => {
  const doc = new DOMParser().parseFromString(indexHtml, 'text/html');
  expect(doc.querySelector('link[rel="icon"]')?.getAttribute('href')).toBe('/favicon.svg');
  const svg = readFileSync('public/favicon.svg', 'utf8');
  expect(svg).toMatch(/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg"/);
  expect(svg).not.toMatch(/<(script|style|image|use)\b|href=|on\w+=/i);
  // Same origin: img-src 'self' covers it.
  expect(directives(headers['Content-Security-Policy'])['img-src']).toContain("'self'");
  // core.autocrlf may check it out with CRLF on Windows.
  expect(readFileSync('public/robots.txt', 'utf8').replace(/\r\n/g, '\n')).toBe('User-agent: *\nAllow: /\n');
});

it('la CSP solo carga de la propia web y solo conecta con ella y con la API', () => {
  const csp = directives(headers['Content-Security-Policy']);
  expect(csp['default-src']).toEqual(["'self'"]);
  expect(csp['script-src']).toEqual(["'self'"]);
  expect(csp['style-src']).toEqual(["'self'"]);
  // data: covers the fonts Vite inlines and the select's chevron; neither can send anything.
  expect(csp['img-src']).toEqual(["'self'", 'data:']);
  expect(csp['font-src']).toEqual(["'self'", 'data:']);
  expect(csp['connect-src']).toEqual(["'self'", new URL(API_BASE).origin]);
  expect(csp['object-src']).toEqual(["'none'"]);
  expect(csp['frame-ancestors']).toEqual(["'none'"]);
  expect(headers['Content-Security-Policy']).not.toMatch(/unsafe-/);
});

it('no deja adivinar tipos, ni enviar la página de origen, ni enmarcarla', () => {
  expect(headers['X-Content-Type-Options']).toBe('nosniff');
  expect(headers['Referrer-Policy']).toBe('no-referrer');
  expect(headers['X-Frame-Options']).toBe('DENY');
});

it('index.html no lleva estilos ni scripts en línea, que la CSP bloquearía', () => {
  // DOMParser runs without scripting, so the <noscript> content is parsed as markup too.
  const doc = new DOMParser().parseFromString(indexHtml, 'text/html');
  expect(doc.querySelectorAll('[style], style')).toHaveLength(0);
  expect(Array.from(doc.querySelectorAll('script')).filter((s) => !s.getAttribute('src'))).toHaveLength(0);
});
