// Page 22 of the AEPD's «Guía sobre el uso de las cookies», extracted from
// legaldev/docs/Guía sobre uso de cookies - AEPD.pdf (page index 21): its last
// two paragraphs, which close item b) of «3.1.2.3. Otras formas de mostrar la
// información». Only the hyphens and line breaks of the extraction are
// corrected; «política privacidad» is how the guide has it. What the page has
// above them is not shown, and the sheet says so with «[…]».
//
// The cover shows this page because the example report draws from it an
// obligation that the author's review rates as correct and backed by its quote
// (Anexos del TFG, tabla A.1: «Política de cookies visible y separada», C and
// R, provisional). Until 2026-12 it showed recital 30 of the RGPD, whose
// obligation the same table rates as over-applied (review of 21/11/2026, W1).

/** The sentence the cover highlights: a whole paragraph of the page and the end of the report's quote. */
export const FRASE_CITADA =
  'A fin de mantener la visibilidad de la información sobre las cookies, esta deberá estar destacada y separada (mediante un hiperenlace distinto, por ejemplo) del resto de la información sobre términos y condiciones de uso o política privacidad.';

export const GUIA_COOKIES_PAGINA: {
  /** The page's running head. */
  cabecera: readonly [pagina: string, guia: string, capitulo: string, autor: string];
  /** The end of the page, in its order. */
  parrafos: readonly string[];
} = {
  cabecera: ['22', 'Guía de cookies', 'Obligaciones', 'AEPD'],
  parrafos: [
    FRASE_CITADA,
    'En estos supuestos también será posible suministrar la información y obtener el consentimiento a través de medios convencionales (off-line), siempre y cuando, quede constancia de que los usuarios han sido informados individualmente y han facilitado su consentimiento (tarjetas de fidelización, por ejemplo).',
  ],
};
