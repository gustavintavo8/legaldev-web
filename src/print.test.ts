import { readFileSync } from 'node:fs';

// jsdom applies no print styles, so these read the style sheets: enough to
// notice if a print rule is dropped. How it looks on paper is checked by hand.
const sheet = (path: string) => readFileSync(`src/${path}`, 'utf8');
const globalCss = sheet('styles/global.css');
const reportCss = sheet('components/Report.module.css');
const howItWorksCss = sheet('components/HowItWorks.module.css');
const shelfCss = sheet('components/Shelf.module.css');

/** The bodies of every `@media print { … }` block of a style sheet, on one line. */
function printRules(css: string): string {
  const out: string[] = [];
  let from = 0;
  for (;;) {
    const at = css.indexOf('@media print', from);
    if (at === -1) return out.join(' ').replace(/\s+/g, ' ');
    const open = css.indexOf('{', at);
    let depth = 1;
    let i = open + 1;
    for (; depth > 0 && i < css.length; i++) {
      if (css[i] === '{') depth++;
      else if (css[i] === '}') depth--;
    }
    out.push(css.slice(open + 1, i - 1));
    from = i;
  }
}

it('al imprimir se ocultan el menú, el formulario y el pie', () => {
  expect(printRules(globalCss)).toContain('#root > nav, #root > footer, #demo { display: none !important; }');
});

it('al imprimir se ve lo que esperaba a entrar en pantalla (Reveal)', () => {
  expect(printRules(globalCss)).toContain('[data-reveal] { opacity: 1 !important; transform: none !important; }');
});

it('con un informe en la página, se imprime el informe', () => {
  expect(printRules(globalCss)).toContain('main:has(#informe article) > :not(#informe) { display: none !important; }');
});

it('al imprimir, el informe sale entero: sin opacity 0, transform ni clip-path', () => {
  const print = printRules(reportCss);
  const reset = print.match(/\.output \*:not\(:global\(\.sr-only\)\), \.output \*::before, \.output \*::after \{([^}]*)\}/)?.[1] ?? '';
  for (const decl of ['opacity: 1 !important', 'transform: none !important', 'clip-path: none !important', 'animation: none !important']) {
    expect(reset).toContain(decl);
  }
  // The sticky summary scrolls inside itself on screen; on paper that would cut it.
  expect(print).toMatch(/\.summary \{[^}]*position: static;[^}]*max-height: none;[^}]*overflow: visible;/);
  expect(print).toContain('.copy { display: none; }');
});

it('al imprimir, los dibujos de «Cómo funciona» y los lomos salen terminados', () => {
  const how = printRules(howItWorksCss);
  expect(how).toContain('.rules s::after, .rules b::before { clip-path: none;');
  expect(how).toContain('.funnel li::before { transform: none;');
  expect(printRules(shelfCss)).toContain('.fill { clip-path: none !important;');
});

it('la etiqueta de las citas no se escribe con CSS: es texto de la página', () => {
  expect(reportCss).toContain('.cita-etiqueta');
  expect(reportCss).not.toMatch(/content:\s*['"](Cita|No encontrada)/);
});
