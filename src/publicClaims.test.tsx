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

it('la página no publica más dato de contacto que el del aviso de privacidad', () => {
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})));
  render(<App />);
  const correos = Array.from(document.querySelectorAll('a[href^="mailto:"]')).map((a) => a.getAttribute('href'));
  expect(correos.length).toBeGreaterThan(0);
  expect(new Set(correos)).toEqual(new Set([`mailto:${CONTACT_EMAIL}`]));
  // And none written as plain text either, once the published one is taken out.
  expect(document.body.textContent!.replaceAll(CONTACT_EMAIL!, '')).not.toMatch(/[\w.+-]+@[\w-]+\.\w+/);
});
