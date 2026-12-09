import { render } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import indexHtml from '../index.html?raw';
import App from './App';
import { EJEMPLO } from './data/example';
import { CONTACT_EMAIL } from './data/site';

// C-25 of the legal review (10/10/2026): what the site says about itself must be
// exact. The engine always excludes the ENS, the report orients rather than
// dictating "exactly" what to implement, the index has 22 documents (not 16) and
// llama-4-scout was retired on 17/07/2026. The MCP server is in production since
// 06/11/2026, so it is no longer something still to come. Seven of the 22 are AEPD
// guides and one is the CCII code, so they are not "22 normas" (C-15). There is no
// «capítulo 23»: 23-detalle.tex is a file of chapter 11 of the Documentos técnicos,
// and the Memoria has seven chapters (review of 21/11/2026, W4). The citation
// check guarantees nothing: it looks for the normalized quote, by segments and
// with a margin, in the retrieved fragments (review of the branch, R2).
const INEXACTAS = [
  /exactamente/i,
  /te dice qu[eé]/i,
  /llama-4|scout/i,
  /\b16 (documentos|normas)\b/i,
  /demo prevista|pasará a ser un servidor MCP|Pronto, dentro/i,
  /\b22 normas\b/i,
  /capítulo 23/i,
  /\bgarantiza\b/i,
];

afterEach(() => vi.unstubAllGlobals());

it('la descripción de la página no anuncia el ENS ni promete exactitud', () => {
  const doc = new DOMParser().parseFromString(indexHtml, 'text/html');
  const description = doc.querySelector('meta[name="description"]')?.getAttribute('content') ?? '';
  expect(description).not.toMatch(/\bENS\b/);
  expect(description).toContain('te orienta');
  const noscript = doc.querySelector('noscript')?.textContent ?? '';
  expect(noscript).toContain('22 textos oficiales');
  for (const re of INEXACTAS) {
    expect(description).not.toMatch(re);
    expect(noscript).not.toMatch(re);
  }
});

it('el texto visible no repite las afirmaciones inexactas', () => {
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})));
  render(<App />);
  const text = document.body.textContent ?? '';
  for (const re of INEXACTAS) expect(text).not.toMatch(re);
  expect(text).not.toContain('solo aplica al sector público');
  expect(text).toContain('Los 22 textos que lee');
});

it('la nota del informe de ejemplo tampoco las repite', () => {
  for (const re of INEXACTAS) expect(EJEMPLO.nota).not.toMatch(re);
});

it('remite al diseño de las herramientas MCP por su tabla, no por un capítulo que no existe', () => {
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})));
  render(<App />);
  expect(document.body.textContent).toContain(
    'Diseño de las herramientas según el diseño de detalle del TFG (tabla 11.2 de los Documentos técnicos).',
  );
});

// legaldev 0.5.3 (docs/mcp/README.md, «Tope diario por clave» and «Cupo de todas las
// herramientas»): MCP_DAILY_LIMIT=20/day on the Space, only for analizar_proyecto, and
// MCP_TOOLS_RATE_LIMIT=60/minute for every tools/call. The daily cap was 200 until 21/11/2026.
it('la sección MCP da los límites de la 0.5.3 y cómo conectarse', () => {
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})));
  render(<App />);
  const mcp = document.getElementById('mcp')!;
  const limites = Array.from(mcp.querySelectorAll('[aria-label="Límites por clave"] li')).map((li) => li.textContent);
  expect(limites).toEqual([
    '20 análisis al día por clave. Solo cuenta analizar_proyecto, también cuando la respuesta sale de la caché.',
    '60 llamadas por minuto y clave, entre las tres herramientas.',
  ]);
  expect(mcp.textContent).not.toMatch(/\b200 (análisis|llamadas)\b/);
  const ordenes = Array.from(mcp.querySelectorAll('pre')).map((p) => p.textContent);
  expect(ordenes).toEqual([
    'claude mcp add --transport http legaldev https://gustavintavo8-legaldev.hf.space/mcp --header "X-API-Key: TU_CLAVE"',
    'claude mcp add legaldev-local -- uv run --directory "<ruta del repositorio>" python -m app.mcp_stdio',
  ]);
  // The stdio start (18 to 73 s, legaldev docs/mcp/README.md, «Modo stdio») can pass Claude Code's default wait of 30 s.
  expect(mcp.textContent).toContain('MCP_TIMEOUT');
  expect(mcp.querySelector('a[href$="/blob/main/docs/mcp/README.md"]')).not.toBeNull();
  // Reachable from the menu and from the footer.
  expect(document.querySelectorAll('nav a[href="#mcp"]')).toHaveLength(2);
});

it('la página no publica más dato de contacto que el del aviso de privacidad', () => {
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})));
  render(<App />);
  const correos = Array.from(document.querySelectorAll('a[href^="mailto:"]')).map((a) => a.getAttribute('href'));
  expect(correos.length).toBeGreaterThan(0);
  expect(new Set(correos)).toEqual(new Set([`mailto:${CONTACT_EMAIL}`]));
  // And none written as plain text either, once the published one is taken out.
  expect(document.body.textContent!.replaceAll(CONTACT_EMAIL!, '')).not.toMatch(/[\w.+-]+@[\w-]+\.\w+/);
});
