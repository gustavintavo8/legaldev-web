import indexHtml from '../index.html?raw';
import vercel from '../vercel.json';
import { API_BASE } from './lib/api';

// Hardening asked for by the server's README (legaldev 0.5.1, «Salida segura»):
// even if something got into the report, the page loads nothing from elsewhere
// and talks only to itself and to the API.
const headers: Record<string, string> = Object.fromEntries(
  vercel.headers.flatMap((rule) => rule.headers.map(({ key, value }) => [key, value])),
);

function directives(csp: string): Record<string, string[]> {
  return Object.fromEntries(
    csp
      .split(';')
      .map((d) => d.trim().split(/\s+/))
      .filter(([name]) => name)
      .map(([name, ...values]) => [name, values]),
  );
}

it('las cabeceras valen para todas las rutas', () => {
  expect(vercel.headers.map((rule) => rule.source)).toEqual(['/(.*)']);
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
