import { markCitations } from '../lib/citations';
import { renderMarkdown } from '../lib/markdown';
import { EJEMPLO, OBLIGACION_PORTADA, obligacionCon, obligacionSiExiste } from './example';
import { NORMAS, TOTAL_FRAGMENTOS } from './normas';
import { FRASE_CITADA, GUIA_COOKIES_PAGINA } from './guia-cookies';

it('hay 22 normas', () => {
  expect(NORMAS).toHaveLength(22);
});

it('los fragmentos suman 13.756', () => {
  expect(NORMAS.reduce((s, n) => s + n.fragmentos, 0)).toBe(13756);
  expect(TOTAL_FRAGMENTOS).toBe(13756);
});

it('cuenta las normas por grupo', () => {
  const count = (g: string) => NORMAS.filter((n) => n.grupo === g).length;
  expect([count('UE'), count('España'), count('Guías AEPD'), count('Deontología')]).toEqual([10, 4, 7, 1]);
});

it('los stems son únicos', () => {
  expect(new Set(NORMAS.map((n) => n.stem)).size).toBe(22);
});

describe('la página de la portada', () => {
  it('es la 22 de la guía de cookies y la frase citada es uno de sus párrafos, entero', () => {
    expect(GUIA_COOKIES_PAGINA.cabecera[0]).toBe('22');
    expect(GUIA_COOKIES_PAGINA.parrafos[0]).toBe(FRASE_CITADA);
    expect(GUIA_COOKIES_PAGINA.parrafos).toHaveLength(2);
  });

  it('la frase citada cierra, literal, una cita del informe de ejemplo', () => {
    expect(OBLIGACION_PORTADA!.cita.endsWith(FRASE_CITADA)).toBe(true);
    expect(OBLIGACION_PORTADA!.fuente).toBe('Guía sobre uso de cookies - AEPD, p. 22');
    expect(OBLIGACION_PORTADA!.norma).toBe('Guía sobre uso de cookies – AEPD');
    // The quote starts in the paragraph before, which the sheet leaves out.
    expect(OBLIGACION_PORTADA!.cita).toMatch(/^suministrarse esta información .* documento\. A fin de mantener/);
  });

  it('esa cita es una de las comprobadas, no de las tres que no lo están', () => {
    const div = document.createElement('div');
    div.innerHTML = renderMarkdown(EJEMPLO.respuesta.respuesta_completa);
    expect(markCitations(div, EJEMPLO.respuesta.citas)).toBe('marked');
    const cita = Array.from(div.querySelectorAll('blockquote')).filter((q) => q.textContent!.includes(FRASE_CITADA));
    expect(cita).toHaveLength(1);
    expect(cita[0].dataset.cita).toBe('verificada');
  });

  it('la obligación se lee del informe, con sus dos pasos de implementación', () => {
    const informe = EJEMPLO.respuesta.respuesta_completa;
    expect(informe).toContain(`**Interpretación:** ${OBLIGACION_PORTADA!.interpretacion}`);
    expect(OBLIGACION_PORTADA!.implementacion).toHaveLength(2);
    for (const paso of OBLIGACION_PORTADA!.implementacion) expect(informe).toContain(`- ${paso}`);
  });

  it('falla en vez de inventar si el informe no tiene esa cita', () => {
    expect(() => obligacionCon(EJEMPLO.respuesta.respuesta_completa, 'una frase que el informe no cita')).toThrow();
    // Cited, but in the list of unverified quotes at the end: that is not an obligation.
    expect(() => obligacionCon('## Verificación de citas\n- "frase"', 'frase')).toThrow();
  });

  // Review of the branch (R7). The cover reads the obligation when the module
  // loads and the deploy runs the build, not these tests: with another example
  // report that lacks this quote, a throw there left the whole page blank.
  it('para la portada, un informe sin esa cita deja la obligación en null en vez de lanzar', () => {
    expect(obligacionSiExiste(EJEMPLO.respuesta.respuesta_completa, 'una frase que el informe no cita')).toBeNull();
    expect(obligacionSiExiste('', FRASE_CITADA)).toBeNull();
    expect(obligacionSiExiste(undefined as unknown as string, FRASE_CITADA)).toBeNull();
  });

  it('el informe de ejemplo publicado sí la tiene', () => {
    expect(OBLIGACION_PORTADA).not.toBeNull();
    expect(OBLIGACION_PORTADA).toEqual(obligacionCon(EJEMPLO.respuesta.respuesta_completa, FRASE_CITADA));
  });
});

it('el informe de ejemplo es el real', () => {
  expect(EJEMPLO.respuesta.citas).toMatchObject({ total: 13, verificadas: 10 });
  expect(EJEMPLO.respuesta.citas?.no_verificadas).toHaveLength(3);
  expect(EJEMPLO.respuesta.chunks_utilizados).toBe(21);
});
