import DOMPurify from 'dompurify';
import { Marked } from 'marked';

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

// A scheme written out, once the URL parser's own cleaning is done: it drops
// tabs and line breaks anywhere and the leading spaces and control characters.
const ESQUEMA = /^[a-z][a-z0-9+.-]*:/i;

function conEsquema(value: string): boolean {
  return ESQUEMA.test(value.replace(/[\t\n\r]/g, '').replace(/^[\u0000- ]+/, ''));
}

// With its scheme written out, a destination is judged on its own. Against a
// base, `https:otro.example` and `https:/otro.example` are a relative path only
// when the base has that same scheme: under this https base they stayed
// «here», and on a page served over http the browser takes them to «otro».
function parse(value: string): URL | null {
  try {
    return conEsquema(value) ? new URL(value) : new URL(value, BASE);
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

// Attributes whose value is a destination.
const DESTINOS = new Set(['href', 'src', 'xlink:href', 'action', 'formaction']);

// Closed lists: what marked writes for a report, and nothing else. Any other
// tag (style, form, input, svg, img, iframe…) is dropped; its text stays where
// DOMPurify keeps it. `rel` and `target` are not on the list on purpose: only
// the hook below writes them, so the report can't choose them.
export const ETIQUETAS = [
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'p',
  'ul',
  'ol',
  'li',
  'blockquote',
  'strong',
  'em',
  'del',
  'code',
  'pre',
  'hr',
  'br',
  'a',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
] as const;
export const ATRIBUTOS = ['href', 'start', 'align'] as const;

// The page's only h1 is the hero's. Each heading of the report goes one level
// down («#» is an h2, «######» stays h6), and an h1 written as raw HTML is not
// on the list above: it loses its tag and keeps its text. Its own instance, so
// the renderer doesn't reach any other use of marked.
const marked = new Marked({
  renderer: {
    heading({ tokens, depth }) {
      const level = Math.min(depth + 1, 6);
      return `<h${level}>${this.parser.parseInline(tokens)}</h${level}>\n`;
    },
  },
});

// Its own instance, so these hooks don't reach any other use of DOMPurify.
const purify = DOMPurify(window);

purify.addHook('uponSanitizeAttribute', (_node, data) => {
  const name = data.attrName.toLowerCase();
  // Said twice, here and in the lists: the page's own marks (data-cita,
  // data-swept, class="cita-nota", ids used as anchors) and inline styles never
  // come from the report, whatever the configuration below ends up allowing.
  const marca = name.startsWith('data-') || name === 'class' || name === 'id' || name === 'style';
  if (marca || (DESTINOS.has(name) && !destinoPermitido(data.attrValue))) {
    data.keepAttr = false;
    data.forceKeepAttr = false;
  }
});

purify.addHook('afterSanitizeAttributes', (node) => {
  if (node.localName !== 'a') return;
  node.removeAttribute('rel');
  node.removeAttribute('target');
  const href = node.getAttribute('href');
  if (href === null) return;
  node.setAttribute('rel', 'noopener noreferrer');
  // An official source opens in a new tab: leaving the page would lose the report.
  const url = parse(href);
  if (url && !isRelative(url)) node.setAttribute('target', '_blank');
});

// The report is LLM output that can echo the user's description, so it is
// sanitized before it reaches innerHTML. The server already escapes links,
// images and HTML in the model's text (legaldev/app/sanitize.py, RNF-20); this
// is the second line if something got through: only the tags and attributes of
// a Markdown report, no data-*, class, id or style from the input (so only the
// page can mark a quote as checked), and destinations only to the page itself
// or to official sources.
export function renderMarkdown(md: string): string {
  return purify.sanitize(marked.parse(md, { async: false }), {
    ALLOWED_TAGS: [...ETIQUETAS],
    ALLOWED_ATTR: [...ATRIBUTOS],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  });
}
