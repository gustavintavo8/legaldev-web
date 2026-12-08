// Real production output from legaldev-tfg/datos/informe_ejemplo*.json
// (2026-09-18). Shown unedited, artefacts included.
import type { Questionnaire, RAGResponse } from '../lib/types';
import { FRASE_CITADA } from './guia-cookies';
import respuesta from './informe-ejemplo.json';
import entrada from './informe-ejemplo-entrada.json';

export const EJEMPLO: { entrada: Questionnaire; respuesta: RAGResponse; etiqueta: string; nota: string } = {
  entrada: entrada as Questionnaire,
  respuesta: respuesta as RAGResponse,
  etiqueta: 'Informe de ejemplo · SaaS para autónomos con IA generativa · Asturias · generado el 18-09-2026',
  // Under the label (review of 21/11/2026, W1 and W9). The report is not a model
  // answer: the author's own review (legaldev-tfg capitulos/25-apendice-informe.tex,
  // table A.1 of the Anexos) finds errors in it, and the memoir owns up to the
  // high-risk one (06-resultados.tex). No counts here: that review is provisional.
  // «Cita comprobada» says only what the server checks (legaldev app/citations.py:
  // normalize, the split at the ellipses, BOUNDARY_TOLERANCE and the retrieved
  // fragments as the text to look in), which is not a guarantee of a literal quote.
  nota:
    'Informe real, sin editar. La revisión del autor (Anexos del TFG, tabla A.1; valoración provisional) encuentra errores, entre ellos que clasifica el asistente de IA como sistema de IA de alto riesgo. «Cita comprobada» indica que el texto citado se ha encontrado en los fragmentos del texto oficial recuperados para el informe (sin distinguir mayúsculas, comillas, guiones ni espacios; por tramos si lleva puntos suspensivos, y con un margen de hasta el 10 % en los extremos de cada tramo), no que respalde la obligación ni que la norma y la página que le atribuye el modelo sean correctas.',
};

export interface Obligacion {
  /** The `##` heading of the report it sits under. */
  norma: string;
  cita: string;
  /** What the model wrote after the quote: «Norma, p. N». */
  fuente: string;
  interpretacion: string;
  implementacion: string[];
}

/**
 * The obligation of a report whose quote contains `frase`, with the report's
 * own words: nothing shown on the cover or in «Cómo funciona» is retyped.
 */
export function obligacionCon(markdown: string, frase: string): Obligacion {
  const bloques = markdown.split(/\n\s*\n/).map((b) => b.trim());
  const i = bloques.findIndex((b) => b.startsWith('>') && b.includes(frase));
  const cita = bloques[i]?.match(/^>\s*"([\s\S]*)"\s*—\s*(.+)$/);
  const interpretacion = bloques[i + 1]?.match(/^\*\*Interpretación:\*\*\s*([\s\S]+)$/);
  const implementacion = bloques[i + 2]?.match(/^\*\*Implementación:\*\*\s*\n([\s\S]+)$/);
  const norma = bloques
    .slice(0, Math.max(i, 0))
    .reverse()
    .find((b) => b.startsWith('## '));
  if (!cita || !interpretacion || !implementacion || !norma) throw new Error(`El informe no tiene una obligación con la cita «${frase}»`);
  return {
    norma: norma.slice(3).trim(),
    cita: cita[1],
    fuente: cita[2].trim(),
    interpretacion: interpretacion[1].trim(),
    implementacion: implementacion[1].split('\n').map((l) => l.replace(/^-\s*/, '').trim()),
  };
}

/** The same, or null where `obligacionCon` would throw. */
export function obligacionSiExiste(markdown: string, frase: string): Obligacion | null {
  try {
    return obligacionCon(markdown, frase);
  } catch {
    return null;
  }
}

/**
 * The obligation the cover and «Cómo funciona» show: the cookie policy kept
 * visible and apart (AEPD cookie guide, p. 22). Its quote is one of the
 * verified ones and the author's review rates it correct and backed (C and R
 * in table A.1 of the Anexos, with the provisos the note above tells).
 *
 * Null if the example report has no such obligation. This runs when the module
 * loads and the deploy runs `npm run build`, which does not run the tests: with
 * another informe-ejemplo.json a throw here would leave the whole page blank.
 * The cover and «Cómo funciona» then go without it, and data.test.ts fails.
 */
export const OBLIGACION_PORTADA: Obligacion | null = obligacionSiExiste(EJEMPLO.respuesta.respuesta_completa, FRASE_CITADA);
