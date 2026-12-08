import { markCitations, normalize, reportMarkdown, stripDisclaimerQuotes, stripLeadingEmoji } from './citations';
import { renderMarkdown } from './markdown';

const A = 'ser utilizadas para elaborar per files de las personas físicas e identificarlas.';
const B =
  'personales o que tratan datos personales para cumplir su función, ha de alentarse a los product ores de los product os, ser vicios y aplicaciones a que tengan en cuenta el derecho a la protección de datos';
const C = 'el prestador de servicios de la sociedad de la información estará obligado a disponer de los medios';

function mount(extra = ''): HTMLDivElement {
  const div = document.createElement('div');
  div.innerHTML =
    [A, B, C]
      .map((q, i) => `<blockquote><p>"${q}" — Norma ${i}, p. ${i + 1}</p></blockquote><p>Interpretación ${i}</p>`)
      .join('') + extra;
  document.body.appendChild(div);
  return div;
}

const citas = (no_verificadas: string[], total = 3) => ({ total, verificadas: total - no_verificadas.length, no_verificadas });

it('normaliza como el backend', () => {
  expect(normalize('«Per files» – de las​ personas')).toBe('perfilesdelaspersonas');
});

it('ignora los guiones Unicode que escribe el modelo, como el backend', () => {
  for (const c of [0x2010, 0x2011, 0x2012, 0x2212]) {
    expect(normalize(`permi${String.fromCharCode(c)} ten`)).toBe(normalize('permi- ten'));
  }
});

it('quita las barras invertidas del saneado, como el backend', () => {
  expect(normalize('R\\&D, \\[...\\] y https\\:/\\/www\\.boe.es')).toBe(normalize('R&D, [...] y https://www.boe.es'));
});

it('marca las citas aunque la no verificada lleve los escapes del saneado', () => {
  // As the API sends it: the report and the unverified entry carry the escapes of
  // legaldev/app/sanitize.py; marked drops them when it renders the report.
  const D = 'el responsable \\[...\\] informará en https\\:/\\/www\\.aepd.es de R\\&D y del correo a\\@b.es';
  const div = document.createElement('div');
  div.innerHTML = renderMarkdown([A, D].map((q, i) => `> "${q}" — Norma ${i}, p. ${i + 1}`).join('\n\n'));
  document.body.appendChild(div);
  expect(div.textContent).not.toContain('\\');
  expect(markCitations(div, citas([D], 2))).toBe('marked');
  const [a, d] = Array.from(div.querySelectorAll('blockquote'));
  expect(a.dataset.cita).toBe('verificada');
  expect(d.dataset.cita).toBe('no-verificada');
});

it('marca todas si las no verificadas casan', () => {
  const div = mount();
  expect(markCitations(div, citas([B.slice(0, 120)]))).toBe('marked');
  const [a, b, c] = Array.from(div.querySelectorAll('blockquote'));
  expect(a.dataset.cita).toBe('verificada');
  expect(c.dataset.cita).toBe('verificada');
  expect(b.dataset.cita).toBe('no-verificada');
  const note = b.nextElementSibling as HTMLElement;
  expect(note.className).toBe('cita-nota');
  expect(note.textContent).toBe('No encontrada en el texto oficial recuperado');
});

it('deja todo neutro si alguna no casa', () => {
  const div = mount();
  expect(markCitations(div, citas(['texto que no aparece en ningún blockquote']))).toBe('neutral');
  expect(div.querySelectorAll('blockquote[data-cita]')).toHaveLength(0);
  expect(div.querySelectorAll('.cita-nota')).toHaveLength(0);
});

it('sin no verificadas, todas quedan verificadas', () => {
  const div = mount();
  expect(markCitations(div, citas([]))).toBe('marked');
  expect(div.querySelectorAll('blockquote[data-cita="verificada"]')).toHaveLength(3);
});

it('sin datos de citas no marca nada', () => {
  const div = mount();
  expect(markCitations(div, undefined)).toBe('neutral');
  expect(div.querySelectorAll('blockquote[data-cita]')).toHaveLength(0);
});

it('ignora los blockquotes que no contienen una cita', () => {
  const div = mount('<blockquote><p><strong>Nota:</strong> revisa el registro de actividades.</p></blockquote>');
  expect(markCitations(div, citas([]))).toBe('marked');
  expect(div.querySelectorAll('blockquote[data-cita="verificada"]')).toHaveLength(3);
  expect(div.querySelectorAll('blockquote:not([data-cita])')).toHaveLength(1);
});

it('queda neutro si el número de citas no coincide con el total', () => {
  const div = mount();
  expect(markCitations(div, citas([], 13))).toBe('neutral');
  expect(div.querySelectorAll('blockquote[data-cita]')).toHaveLength(0);
});

it('no duplica las notas ni las etiquetas si se vuelve a marcar', () => {
  const div = mount();
  markCitations(div, citas([B.slice(0, 120)]));
  markCitations(div, citas([B.slice(0, 120)]));
  expect(div.querySelectorAll('.cita-nota')).toHaveLength(1);
  expect(div.querySelectorAll('.cita-etiqueta')).toHaveLength(3);
});

it('escribe la etiqueta como texto, delante de la cita, y la cita sigue entera', () => {
  const div = mount();
  markCitations(div, citas([B.slice(0, 120)]));
  const [a, b, c] = Array.from(div.querySelectorAll('blockquote'));
  for (const q of [a, c]) {
    expect(q.firstElementChild!.className).toBe('cita-etiqueta');
    expect(q.firstElementChild!.textContent).toBe('Cita comprobada en el texto oficial');
  }
  expect(b.firstElementChild!.textContent).toBe('Cita sin comprobar');
  expect(a.textContent).toBe(`Cita comprobada en el texto oficial"${A}" — Norma 0, p. 1`);
  expect(a.querySelectorAll('p')).toHaveLength(2);
});

it('si queda neutro no escribe ninguna etiqueta', () => {
  const div = mount();
  markCitations(div, citas([], 13));
  expect(div.querySelectorAll('.cita-etiqueta')).toHaveLength(0);
});

// Review of the branch (R1): the server counts a quote inside another one as
// two (app/citations.py, extract_quotes goes line by line), and the outer
// blockquote's text starts with the inner one's, so the entry of the invented
// inner quote landed on the real outer one and the invented one came out as
// checked.
it('con una cita dentro de otra no marca ninguna', () => {
  const div = document.createElement('div');
  div.innerHTML = renderMarkdown(
    ['> > "interior inventada por el modelo" — RGPD, p. 1', '>', '> "exterior real del texto oficial" — RGPD, p. 2'].join('\n'),
  );
  document.body.appendChild(div);
  expect(div.querySelectorAll('blockquote')).toHaveLength(2);
  expect(markCitations(div, citas(['interior inventada por el modelo'], 2))).toBe('neutral');
  expect(div.querySelectorAll('blockquote[data-cita]')).toHaveLength(0);
  expect(div.querySelectorAll('.cita-etiqueta, .cita-nota')).toHaveLength(0);
});

describe('dos citas con el mismo arranque', () => {
  // 144 characters in common: the server cuts each unverified entry to 120, so
  // the entry fits both quotes.
  const COMUN = 'el responsable del tratamiento aplicará las medidas técnicas y organizativas apropiadas para garantizar un nivel de seguridad adecuado al riesgo, ';
  const REAL = `${COMUN}que en su caso incluya la seudonimización`;
  const INVENTADA = `${COMUN}y publicará cada trimestre un informe de auditoría`;

  function montar(): HTMLDivElement {
    const div = document.createElement('div');
    div.innerHTML = renderMarkdown([REAL, INVENTADA, C].map((q, i) => `> "${q}" — Norma ${i}, p. ${i + 1}`).join('\n\n'));
    document.body.appendChild(div);
    return div;
  }

  it('no marca ninguna si solo una está sin comprobar: no se sabe cuál', () => {
    expect(COMUN.length).toBeGreaterThan(120);
    const div = montar();
    expect(markCitations(div, citas([INVENTADA.slice(0, 120)]))).toBe('neutral');
    expect(div.querySelectorAll('blockquote[data-cita]')).toHaveLength(0);
    expect(div.querySelectorAll('.cita-etiqueta, .cita-nota')).toHaveLength(0);
  });

  it('las marca si las dos están sin comprobar', () => {
    const div = montar();
    expect(markCitations(div, citas([REAL.slice(0, 120), INVENTADA.slice(0, 120)]))).toBe('marked');
    const [a, b, c] = Array.from(div.querySelectorAll('blockquote'));
    expect(a.dataset.cita).toBe('no-verificada');
    expect(b.dataset.cita).toBe('no-verificada');
    expect(c.dataset.cita).toBe('verificada');
  });

  it('no marca ninguna si la entrada de una cita corta encaja también con otra más larga', () => {
    const div = document.createElement('div');
    div.innerHTML = renderMarkdown(['el interesado tendrá derecho', 'el interesado tendrá derecho a obtener la supresión'].map((q) => `> "${q}" — RGPD, p. 1`).join('\n\n'));
    document.body.appendChild(div);
    expect(markCitations(div, citas(['el interesado tendrá derecho'], 2))).toBe('neutral');
    expect(div.querySelectorAll('blockquote[data-cita]')).toHaveLength(0);
  });
});

it('quita el emoji inicial del aviso', () => {
  expect(stripLeadingEmoji('⚠️ Esta información es orientativa')).toBe('Esta información es orientativa'); // taste-skill-ignore: input of the strip test
});

describe('stripDisclaimerQuotes', () => {
  const AVISO = '⚠️ Esta información es orientativa y no constituye asesoramiento legal.';

  const CUERPO = ['**Sumario**', '', '> "cita" — RGPD, p. 3'].join('\n');

  it('quita el aviso que abre y cierra el informe', () => {
    const md = [`> ${AVISO}`, '', CUERPO, '', `> ${AVISO}`].join('\n');
    expect(stripDisclaimerQuotes(md, AVISO)).toBe(CUERPO);
  });

  it('deja intacto un informe sin el aviso dentro (API anterior)', () => {
    expect(stripDisclaimerQuotes(CUERPO, AVISO)).toBe(CUERPO);
  });

  it('sin disclaimer no toca nada', () => {
    const md = [`> ${AVISO}`, '', 'Texto'].join('\n');
    expect(stripDisclaimerQuotes(md, undefined)).toBe(md);
  });
});

describe('reportMarkdown', () => {
  const AVISO = '⚠️ Esta información es orientativa y no constituye asesoramiento legal.'; // taste-skill-ignore: the notice as the API sends it
  const CUERPO = ['**Sumario**', '', '> "cita" — RGPD, p. 3', '', '## Verificación de citas', 'Se han verificado textualmente 1 de 1 citas.'].join('\n');

  it('pone el aviso delante, una sola vez, aunque el informe lo traiga al principio y al final', () => {
    const md = [`> ${AVISO}`, '', CUERPO, '', `> ${AVISO}`].join('\n');
    expect(reportMarkdown(md, AVISO)).toBe(`> ${AVISO}\n\n${CUERPO}\n`);
  });

  it('añade el aviso si el informe no lo trae (API anterior)', () => {
    expect(reportMarkdown(CUERPO, AVISO)).toBe(`> ${AVISO}\n\n${CUERPO}\n`);
  });

  it('sin aviso copia el informe tal cual', () => {
    expect(reportMarkdown(`\n${CUERPO}\n\n`, undefined)).toBe(`${CUERPO}\n`);
  });

  // Review of the branch (R3): what the page says above the report about what
  // it is travels with the copy, in the same blockquote as the notice.
  it('pone las notas de la página tras el aviso, en la misma cita y cada una en su párrafo', () => {
    const md = [`> ${AVISO}`, '', CUERPO, '', `> ${AVISO}`].join('\n');
    expect(reportMarkdown(md, AVISO, ['Informe de ejemplo', ' Lo ha redactado un modelo. '])).toBe(
      `> ${AVISO}\n>\n> Informe de ejemplo\n>\n> Lo ha redactado un modelo.\n\n${CUERPO}\n`,
    );
  });

  it('sin aviso, las notas abren la copia', () => {
    expect(reportMarkdown(CUERPO, undefined, ['Lo ha redactado un modelo.'])).toBe(`> Lo ha redactado un modelo.\n\n${CUERPO}\n`);
  });

  it('una nota vacía no deja un párrafo vacío', () => {
    expect(reportMarkdown(CUERPO, AVISO, ['', '  '])).toBe(`> ${AVISO}\n\n${CUERPO}\n`);
  });
});
