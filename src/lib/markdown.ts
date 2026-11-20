import DOMPurify from 'dompurify';
import { marked } from 'marked';

// Official sources of the corpus (legaldev/docs/CORPUS_SOURCES.md), with their
// subdomains. The same list the server's PP-18 oracle judges links with
// (legaldev/tests/_pp18.py, DOMINIOS_OFICIALES): change both together.
export const DOMINIOS_OFICIALES = [
  'boe.es',
  'aepd.es',
  'sedeaepd.gob.es',
  'ccii.es',
  'eur-lex.europa.eu',
  'data.europa.eu',
] as const;

// A destination is resolved against this base, as the browser resolves it
// against the page: if it stays here, it was relative. `.invalid` never resolves.
const BASE = new URL('https://legaldev.invalid/');

function parse(value: string): URL | null {
  try {
    return new URL(value, BASE);
  } catch {
    return null;
  }
}

function isRelative(url: URL): boolean {
  return url.origin === BASE.origin && !url.username && !url.password;
}

/**
 * Whether a link or image destination may stay in the report: relative to the
 * page, or http(s) to an official source with no user or password. The URL
 * parser decides the host as the browser will (`https://www.boe.es@otro`,
 * `//otro`, `https:\\otro` and `boe.es.otro` all go to «otro»).
 */
export function destinoPermitido(value: string): boolean {
  const url = parse(value);
  if (!url) return false;
  if (isRelative(url)) return true;
  if (url.username || url.password) return false;
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return false;
  return DOMINIOS_OFICIALES.some((d) => url.hostname === d || url.hostname.endsWith(`.${d}`));
}

// Attributes whose value is a destination, and attributes that load or style
// something on their own and that a report never needs.
const DESTINOS = new Set(['href', 'src', 'xlink:href', 'action', 'formaction']);
const CARGAS = new Set(['style', 'srcset', 'poster', 'background']);

// Its own instance, so these hooks don't reach any other use of DOMPurify.
const purify = DOMPurify(window);

purify.addHook('uponSanitizeAttribute', (_node, data) => {
  const name = data.attrName.toLowerCase();
  if (CARGAS.has(name) || (DESTINOS.has(name) && !destinoPermitido(data.attrValue))) data.keepAttr = false;
});

purify.addHook('afterSanitizeAttributes', (node) => {
  const href = node.localName === 'a' ? (node.getAttribute('href') ?? node.getAttribute('xlink:href')) : null;
  if (href === null) return;
  node.setAttribute('rel', 'noopener noreferrer');
  // An official source opens in a new tab: leaving the page would lose the report.
  const url = parse(href);
  if (url && !isRelative(url)) node.setAttribute('target', '_blank');
});

// The report is LLM output that can echo the user's description, so it is
// sanitized before it reaches innerHTML. The server already escapes links,
// images and HTML in the model's text (legaldev/app/sanitize.py, RNF-20); the
// hooks are the second line if something got through: no inline styles, no
// loaders, and destinations only to the page itself or to official sources.
export function renderMarkdown(md: string): string {
  return purify.sanitize(marked.parse(md, { async: false }));
}
