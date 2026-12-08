import type { CitationStats } from './types';

// Same rules as legaldev/app/citations.py (_STRIP_RE + normalize): ignore case,
// quotes, dashes, soft hyphens, "|", whitespace and invisible characters, which
// the PDF extraction scatters inside words ("per files"), the Unicode hyphens
// (U+2010-U+2012, U+2212, U+2043) the model writes where the PDF has "-", and
// the backslash. The server escapes «<», «[», «@», «://», «//», «www.» and the
// «&» of a reference in the model's text (app/sanitize.py, RNF-20), so the
// unverified quotes it lists carry those backslashes, while the page shows the
// text without them. Keeping them, one such quote matched no blockquote and the
// whole report stayed unmarked.
const STRIP_RE = /[\s"“”«»'‘’\-‐‑‒−⁃–—­|​‌‍⁠﻿\\]+/gu;

export function normalize(text: string): string {
  return text.normalize('NFKC').replace(STRIP_RE, '').toLocaleLowerCase('es');
}

const OPENING = ['"', '“', '«'];
const CLOSING = ['"', '”', '»'];

/** The text between the first opening and the last closing quote, or null if there is no quote. */
function quotedText(text: string): string | null {
  const open = Math.min(...OPENING.map((q) => text.indexOf(q)).filter((i) => i >= 0));
  const close = Math.max(...CLOSING.map((q) => text.lastIndexOf(q)));
  if (!Number.isFinite(open) || close <= open) return null;
  return text.slice(open + 1, close);
}

export const ETIQUETA_VERIFICADA = 'Cita comprobada en el texto oficial';
export const ETIQUETA_NO_VERIFICADA = 'Cita sin comprobar';
const NOTE = 'No encontrada en el texto oficial recuperado';

/**
 * The label is real text, the first paragraph of the quote: a CSS `::before`
 * is not copied with the report and not every screen reader reads it. The
 * sanitizer drops any class from the report (markdown.ts), so only this
 * function writes `cita-etiqueta`.
 */
function label(text: string): HTMLParagraphElement {
  const p = document.createElement('p');
  p.className = 'cita-etiqueta';
  p.textContent = text;
  return p;
}

/**
 * Marks each report quote as verified or not. The API lists only the
 * unverified quotes (cut to 120 chars), so the verified ones can be named only
 * when the quotes on the page are exactly the ones the backend counted and
 * every unverified entry is matched to its own blockquote. Otherwise nothing
 * is marked: the page never claims a quote was checked when it can't tell
 * which one. Two cases where it can't: a quote inside another (the server
 * counts both, and the outer blockquote's text starts with the inner one's),
 * and an entry that fits more quotes than the entries that say so (two quotes
 * that share their first 120 chars, one found and one not).
 */
export function markCitations(root: HTMLElement, citas: CitationStats | undefined): 'marked' | 'neutral' {
  if (!citas) return 'neutral';
  if (root.querySelector('blockquote blockquote')) return 'neutral';
  const candidates = Array.from(root.querySelectorAll('blockquote')).filter((q) => !q.dataset.cita);
  const quotes = candidates.filter((q) => quotedText(q.textContent ?? '') !== null);
  if (quotes.length !== citas.total) return 'neutral';
  const normalized = quotes.map((q) => normalize(quotedText(q.textContent ?? '') ?? ''));
  const unverifiedIdx = new Set<number>();

  const needles = citas.no_verificadas.map(normalize);
  for (const needle of new Set(needles)) {
    if (needle.length === 0) return 'neutral';
    const matches = normalized.flatMap((n, i) => (n.startsWith(needle) ? [i] : []));
    // As many quotes start like this as entries say so: all of them are
    // unverified. Any other count, and the entry has no blockquote of its own.
    if (matches.length !== needles.filter((n) => n === needle).length) return 'neutral';
    for (const i of matches) unverifiedIdx.add(i);
  }

  quotes.forEach((q, i) => {
    if (unverifiedIdx.has(i)) {
      q.dataset.cita = 'no-verificada';
      q.prepend(label(ETIQUETA_NO_VERIFICADA));
      const note = document.createElement('p');
      note.className = 'cita-nota';
      note.textContent = NOTE;
      q.after(note);
    } else {
      q.dataset.cita = 'verificada';
      q.prepend(label(ETIQUETA_VERIFICADA));
    }
  });
  return 'marked';
}

export function stripLeadingEmoji(s: string): string {
  return s.replace(/^[\p{Extended_Pictographic}️‍\s]+/u, '');
}

/**
 * The API opens and closes `respuesta_completa` with the disclaimer as a
 * blockquote ("> <disclaimer>"), so the notice travels with the report when it
 * is copied or shown by other clients. The page already shows the disclaimer
 * in its own box, so it drops those two copies to avoid repeating it three
 * times. Anything else in the report is left untouched.
 */
export function stripDisclaimerQuotes(markdown: string, disclaimer: string | undefined): string {
  if (!disclaimer) return markdown;
  const quote = `> ${disclaimer.trim()}`;
  let out = markdown.trim();
  if (out.startsWith(quote)) out = out.slice(quote.length).trimStart();
  if (out.endsWith(quote)) out = out.slice(0, out.length - quote.length).trimEnd();
  return out;
}

/**
 * What «Copiar informe (Markdown)» puts on the clipboard: the Markdown the page
 * shows, under the same notice the page shows above it, once. The notice goes
 * as a blockquote, the way the API itself writes it, so the copy never travels
 * without it. `notas` is what the page says of the report above it (that a
 * language model wrote it; for the example, its label and the note on its
 * errors): each one a paragraph of that same blockquote, after the notice.
 */
export function reportMarkdown(markdown: string, disclaimer: string | undefined, notas: readonly string[] = []): string {
  const body = stripDisclaimerQuotes(markdown, disclaimer).trim();
  const cabecera = [disclaimer ?? '', ...notas]
    .map((p) => p.trim())
    .filter((p) => p.length > 0)
    .map((p) => `> ${p}`)
    .join('\n>\n');
  return cabecera ? `${cabecera}\n\n${body}\n` : `${body}\n`;
}
