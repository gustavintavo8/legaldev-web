import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { EJEMPLO } from '../data/example';
import type { AnalysisState } from '../hooks/useAnalysis';
import Report from './Report';

const ok = (data = EJEMPLO.respuesta, ejemplo = false): AnalysisState => ({ kind: 'success', data, ejemplo });

it('muestra las normas detectadas como chips', () => {
  render(<Report state={ok()} />);
  const list = screen.getByRole('list', { name: 'Normas detectadas' });
  expect(within(list).getAllByRole('listitem').map((li) => li.textContent)).toEqual(
    EJEMPLO.respuesta.normativas_detectadas,
  );
});

it('muestra la cifra de citas comprobadas', async () => {
  render(<Report state={ok()} />);
  await waitFor(() =>
    expect(screen.getByText(/de 13 citas comprobadas en el texto oficial/)).toHaveTextContent(
      '10 de 13 citas comprobadas en el texto oficial',
    ),
  );
});

it('avisa de que lo ha redactado un modelo de lenguaje', () => {
  render(<Report state={ok()} />);
  expect(screen.getByText(/redactado un modelo de lenguaje \(openai\/gpt-oss-120b\)/)).toBeInTheDocument();
  const article = screen.getByRole('article');
  expect(article).toHaveAttribute('data-ai-generated', 'true');
  expect(article).toHaveAttribute('data-ai-model', 'openai/gpt-oss-120b');
});

it('muestra el disclaimer sin emoji', () => {
  render(<Report state={ok()} />);
  const disclaimer = screen.getByText(/^Esta información es orientativa/);
  expect(disclaimer.textContent).not.toContain('⚠'); // taste-skill-ignore: asserts the emoji is stripped
});

it('pone el aviso de no asesoramiento encima del informe, una sola vez (C-03)', () => {
  const aviso = EJEMPLO.respuesta.disclaimer!;
  // The API opens and closes the report with the notice; the page keeps one copy.
  const data = { ...EJEMPLO.respuesta, respuesta_completa: `> ${aviso}\n\n${EJEMPLO.respuesta.respuesta_completa}\n\n> ${aviso}` };
  const { container } = render(<Report state={ok(data)} />);
  const note = screen.getByRole('note');
  expect(note).toHaveTextContent(/^Aviso\s*Esta información es orientativa y no constituye asesoramiento legal/);
  expect(screen.getAllByText(/no constituye asesoramiento legal/)).toHaveLength(1);
  const firstOfReport = container.querySelector('article > div > div:not([role="note"]) > *')!;
  expect(note.compareDocumentPosition(firstOfReport) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

it('marca las 10 citas comprobadas del informe real', () => {
  const { container } = render(<Report state={ok()} />);
  expect(container.querySelectorAll('blockquote[data-cita="verificada"]')).toHaveLength(10);
  expect(container.querySelectorAll('blockquote[data-cita="no-verificada"]')).toHaveLength(3);
});

it('pinta el subrayado de cada cita comprobada cuando se ve, y nunca el de las no comprobadas', async () => {
  // Without IntersectionObserver every verified quote is swept at once.
  vi.stubGlobal('IntersectionObserver', undefined);
  const { container } = render(<Report state={ok()} />);
  await waitFor(() => expect(container.querySelectorAll('blockquote[data-swept]')).toHaveLength(10));
  expect(container.querySelectorAll('blockquote[data-cita="no-verificada"][data-swept]')).toHaveLength(0);
  vi.unstubAllGlobals();
});

it('el barrido va sobre un bloque que contiene la cita entera, no sobre el párrafo en línea', () => {
  const { container } = render(<Report state={ok()} />);
  const q = container.querySelector('blockquote[data-cita="verificada"]')!;
  const wrapper = q.querySelector(':scope > div');
  expect(wrapper).not.toBeNull();
  // The whole quote: everything in the blockquote but the label before it.
  const label = q.querySelector(':scope > .cita-etiqueta')!;
  expect(wrapper!.querySelectorAll('.cita-etiqueta')).toHaveLength(0);
  const sinEspacios = (t: string | null) => (t ?? '').replace(/\s+/g, '');
  expect(sinEspacios(label.textContent) + sinEspacios(wrapper!.querySelector(':scope > p')!.textContent)).toBe(sinEspacios(q.textContent));
  expect(wrapper!.querySelector(':scope > p')!.textContent).toMatch(/^["“«]/);
});

it('la etiqueta de cada cita es texto de la página, una sola vez, y va delante de la cita', () => {
  const { container } = render(<Report state={ok()} />);
  const etiquetas = (sel: string) =>
    Array.from(container.querySelectorAll(sel)).map((q) => Array.from(q.querySelectorAll('.cita-etiqueta')).map((e) => e.textContent));
  expect(etiquetas('blockquote[data-cita="verificada"]')).toEqual(Array(10).fill(['Cita comprobada en el texto oficial']));
  expect(etiquetas('blockquote[data-cita="no-verificada"]')).toEqual(Array(3).fill(['Cita sin comprobar']));
  for (const q of container.querySelectorAll('blockquote[data-cita]')) {
    expect(q.firstElementChild).toHaveClass('cita-etiqueta');
    // Real text, so it is copied and read aloud: nothing hides it from assistive technology.
    expect(q.firstElementChild).not.toHaveAttribute('aria-hidden');
  }
  for (const q of container.querySelectorAll('blockquote[data-cita="no-verificada"]')) {
    expect(q.nextElementSibling).toHaveTextContent('No encontrada en el texto oficial recuperado');
  }
  expect(container.querySelectorAll('.cita-etiqueta')).toHaveLength(13);
  expect(container.querySelectorAll('blockquote:not([data-cita]) .cita-etiqueta')).toHaveLength(0);
});

it('no marca nada si no puede casar las no verificadas', () => {
  const data = { ...EJEMPLO.respuesta, citas: { total: 13, verificadas: 12, no_verificadas: ['frase que no aparece'] } };
  const { container } = render(<Report state={ok(data)} />);
  expect(container.querySelectorAll('blockquote[data-cita]')).toHaveLength(0);
});

it('etiqueta el informe de ejemplo', () => {
  render(<Report state={ok(EJEMPLO.respuesta, true)} />);
  expect(screen.getByText(EJEMPLO.etiqueta)).toBeInTheDocument();
});

// Review of 21/11/2026, W1 and W9. No counts of the author's review here or in the note: it is provisional.
it('bajo la etiqueta del ejemplo dice qué es y qué no garantiza la cita comprobada', () => {
  render(<Report state={ok(EJEMPLO.respuesta, true)} />);
  const nota = screen.getByText(EJEMPLO.etiqueta).nextElementSibling!;
  expect(nota).toHaveTextContent(EJEMPLO.nota);
  for (const t of [
    /^Informe real, sin editar\./,
    /revisión del autor \(Anexos del TFG, tabla A\.1; valoración provisional\) encuentra errores/,
    // The summary says it of «la IA generativa que elabora propuestas comerciales», not of the project.
    /clasifica el asistente de IA como sistema de IA de alto riesgo/,
    // What the server checks (legaldev app/citations.py): the quote, normalized
    // and split at its ellipses, against the retrieved fragments, with
    // BOUNDARY_TOLERANCE at each end of a segment. It does not guarantee a
    // literal quote (review of the branch, R2).
    /«Cita comprobada» indica que el texto citado se ha encontrado en los fragmentos del texto oficial recuperados para el informe/,
    /sin distinguir mayúsculas, comillas, guiones ni espacios/,
    /por tramos si lleva puntos suspensivos/,
    /con un margen de hasta el 10 % en los extremos de cada tramo/,
    /no que respalde la obligación/,
    /ni que la norma y la página que le atribuye el modelo sean correctas/,
  ])
    expect(nota.textContent).toMatch(t);
  expect(nota.textContent).not.toMatch(/\d+ de \d+/);
  expect(nota.textContent).not.toMatch(/garantiza|es literal|clasifica el proyecto/);
});

it('esa nota es solo del ejemplo: un informe propio no la lleva', () => {
  render(<Report state={ok(EJEMPLO.respuesta, false)} />);
  expect(screen.queryByText(EJEMPLO.nota)).not.toBeInTheDocument();
  expect(screen.queryByText(/Informe real, sin editar/)).not.toBeInTheDocument();
});

it('el error que la nota reconoce está de verdad en el informe de ejemplo', () => {
  expect(EJEMPLO.respuesta.respuesta_completa).toContain('está catalogada como sistema de IA de alto riesgo');
});

it('renderiza una respuesta mínima de un backend antiguo', () => {
  render(
    <Report state={ok({ respuesta_completa: '## RGPD\n\ntexto', normativas_detectadas: [], chunks_utilizados: 0 })} />,
  );
  expect(screen.getByRole('heading', { name: 'RGPD' })).toBeInTheDocument();
  expect(screen.queryByText(/citas encontradas/)).not.toBeInTheDocument();
  expect(screen.queryByText(/modelo de lenguaje/)).not.toBeInTheDocument();
  expect(screen.queryByText(/orientativa/)).not.toBeInTheDocument();
});

it('sin citas no muestra «0 de 0»', () => {
  const data = { ...EJEMPLO.respuesta, citas: { total: 0, verificadas: 0, no_verificadas: [] } };
  render(<Report state={ok(data)} />);
  expect(screen.getByText('Este informe no contiene citas literales')).toBeInTheDocument();
  expect(screen.queryByText(/0 de 0/)).not.toBeInTheDocument();
});

it('pluraliza con una sola cita y un solo fragmento', async () => {
  const data = { respuesta_completa: '## RGPD', normativas_detectadas: ['RGPD'], chunks_utilizados: 1, citas: { total: 1, verificadas: 1, no_verificadas: [] } };
  render(<Report state={ok(data)} />);
  await waitFor(() => expect(screen.getByText(/de 1 cita comprobada en el texto oficial$/)).toHaveTextContent('1 de 1 cita'));
  expect(screen.getByText(/^1 fragmento de texto oficial usado/)).toBeInTheDocument();
});

it('avisa si el informe llega sin texto', () => {
  const data = { respuesta_completa: '  ', normativas_detectadas: [], chunks_utilizados: 0 };
  render(<Report state={ok(data)} />);
  expect(screen.getByText('El servidor no ha devuelto el texto del informe.')).toBeInTheDocument();
});

it('con citas.total 0 no marca ninguna cita como comprobada', () => {
  const data = { ...EJEMPLO.respuesta, citas: { total: 0, verificadas: 0, no_verificadas: [] } };
  const { container } = render(<Report state={ok(data)} />);
  expect(container.querySelectorAll('blockquote[data-cita]')).toHaveLength(0);
});

it('sin datos de citas no marca ninguna cita', () => {
  const data = { respuesta_completa: '> "datos personales" — RGPD, p. 1', normativas_detectadas: ['RGPD'], chunks_utilizados: 1 };
  const { container } = render(<Report state={ok(data)} />);
  expect(container.querySelectorAll('blockquote[data-cita]')).toHaveLength(0);
});

it('anuncia el resultado en una frase, no el informe entero', () => {
  const { container } = render(<Report state={ok()} />);
  expect(container.querySelector('#informe')).not.toHaveAttribute('aria-live');
  expect(screen.getByRole('status')).toHaveTextContent('Informe listo: 10 de 13 citas comprobadas.');
});

it('el contador de segundos no se anuncia', () => {
  render(<Report state={{ kind: 'loading', startedAt: Date.now() }} />);
  expect(screen.getByText('0 s')).toHaveAttribute('aria-hidden', 'true');
  expect(screen.getByRole('status')).toHaveTextContent('Analizando normativa…');
});

it('el error de red ofrece el informe de ejemplo', async () => {
  const user = userEvent.setup();
  const onExample = vi.fn();
  render(<Report state={{ kind: 'error', message: 'No se ha podido contactar con el servidor.', offerExample: true }} onExample={onExample} />);
  await user.click(screen.getByRole('button', { name: 'Ver un informe de ejemplo' }));
  expect(onExample).toHaveBeenCalledTimes(1);
});

it('espera al siguiente frame para desplazarse y lleva el foco al informe', async () => {
  const scroll = vi.mocked(Element.prototype.scrollIntoView);
  const { rerender } = render(<Report state={{ kind: 'idle' }} />);
  scroll.mockClear();
  rerender(<Report state={ok()} />);
  expect(scroll).not.toHaveBeenCalled();
  await waitFor(() => expect(scroll).toHaveBeenCalled());
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('article')));
});

it('vuelve a llevar al informe si se pide otra vez el mismo resultado', async () => {
  const scroll = vi.mocked(Element.prototype.scrollIntoView);
  const { rerender } = render(<Report state={ok(EJEMPLO.respuesta, true)} />);
  await waitFor(() => expect(scroll).toHaveBeenCalled());
  scroll.mockClear();
  rerender(<Report state={ok(EJEMPLO.respuesta, true)} />);
  await waitFor(() => expect(scroll).toHaveBeenCalled());
});

it('muestra el error sin emoji', () => {
  render(<Report state={{ kind: 'error', message: 'Demasiadas consultas: espera un minuto y vuelve a intentarlo.', offerExample: false }} />);
  const alert = screen.getByRole('alert');
  expect(alert).toHaveTextContent('Demasiadas consultas');
  expect(alert.textContent).not.toContain('⚠'); // taste-skill-ignore: asserts the emoji is stripped
});

it('muestra el progreso mientras carga', () => {
  render(<Report state={{ kind: 'loading', startedAt: Date.now() }} />);
  expect(screen.getByText('Analizando normativa…')).toBeInTheDocument();
  expect(screen.getByText('0 s')).toBeInTheDocument();
});

describe('copiar el informe', () => {
  const AVISO = EJEMPLO.respuesta.disclaimer!;
  const AVISO_IA =
    'Este informe lo ha redactado un modelo de lenguaje (openai/gpt-oss-120b) a partir de fragmentos de textos oficiales recuperados por LegalDev. Las citas se comprueban de forma automática; la interpretación, no.';

  it('copia el Markdown que se muestra, con el aviso una sola vez y delante', async () => {
    const user = userEvent.setup();
    const write = vi.spyOn(navigator.clipboard, 'writeText');
    // As the API sends it: the notice opens and closes the report.
    const data = { ...EJEMPLO.respuesta, respuesta_completa: `> ${AVISO}\n\n${EJEMPLO.respuesta.respuesta_completa}\n\n> ${AVISO}` };
    render(<Report state={ok(data)} />);
    await user.click(screen.getByRole('button', { name: 'Copiar informe (Markdown)' }));
    expect(write).toHaveBeenCalledTimes(1);
    const copiado = write.mock.calls[0][0];
    expect(copiado).toBe(`> ${AVISO}\n>\n> ${AVISO_IA}\n\n${EJEMPLO.respuesta.respuesta_completa.trim()}\n`);
    // An analysis of one's own is not the example: it does not carry its label or its note.
    expect(copiado).not.toContain('Informe de ejemplo');
    expect(copiado).not.toContain('Informe real, sin editar');
    expect(copiado.split('no constituye asesoramiento legal')).toHaveLength(2);
    expect(copiado).toContain('## Verificación de citas');
    expect(await navigator.clipboard.readText()).toBe(copiado);
  });

  it('copia también el aviso cuando el informe no lo trae dentro', async () => {
    const user = userEvent.setup();
    const write = vi.spyOn(navigator.clipboard, 'writeText');
    render(<Report state={ok(EJEMPLO.respuesta, true)} />);
    await user.click(screen.getByRole('button', { name: 'Copiar informe (Markdown)' }));
    expect(write.mock.calls[0][0]).toContain(`\n\n**Sumario ejecutivo**`);
    expect(write.mock.calls[0][0].startsWith(`> ${AVISO}\n>\n> `)).toBe(true);
  });

  // Review of the branch (R3): the copy of the example left out the label and
  // the note that warns of its errors, which the printed page does carry.
  it('la copia del ejemplo lleva su etiqueta, la nota de sus errores y quién lo ha redactado', async () => {
    const user = userEvent.setup();
    const write = vi.spyOn(navigator.clipboard, 'writeText');
    render(<Report state={ok(EJEMPLO.respuesta, true)} />);
    await user.click(screen.getByRole('button', { name: 'Copiar informe (Markdown)' }));
    const copiado = write.mock.calls[0][0];
    expect(copiado.startsWith(`> ${AVISO}\n>\n> ${EJEMPLO.etiqueta}\n>\n> ${EJEMPLO.nota}\n>\n> ${AVISO_IA}\n\n**Sumario ejecutivo**`)).toBe(true);
    // The same words the page shows above the report.
    expect(screen.getByText(AVISO_IA)).toBeInTheDocument();
  });

  it('sin modelo conocido la copia no dice quién lo ha redactado', async () => {
    const user = userEvent.setup();
    const write = vi.spyOn(navigator.clipboard, 'writeText');
    render(<Report state={ok({ ...EJEMPLO.respuesta, llm_model: undefined })} />);
    await user.click(screen.getByRole('button', { name: 'Copiar informe (Markdown)' }));
    expect(write.mock.calls[0][0].startsWith(`> ${AVISO}\n\n**Sumario ejecutivo**`)).toBe(true);
    expect(write.mock.calls[0][0]).not.toContain('modelo de lenguaje');
  });

  it('anuncia el resultado en la región viva del informe y lo muestra junto al botón sin repetirlo', async () => {
    const user = userEvent.setup();
    const { container } = render(<Report state={ok()} />);
    expect(screen.getByRole('status')).toHaveTextContent('Informe listo: 10 de 13 citas comprobadas.');
    await user.click(screen.getByRole('button', { name: 'Copiar informe (Markdown)' }));
    const MENSAJE = 'Informe copiado al portapapeles en Markdown, con su aviso.';
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(MENSAJE));
    const visibles = Array.from(container.querySelectorAll('header p')).filter((p) => p.textContent === MENSAJE);
    expect(visibles).toHaveLength(1);
    expect(visibles[0]).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getAllByRole('status')).toHaveLength(1);
  });

  it('si el navegador no deja copiar, lo dice y no finge que ha copiado', async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new DOMException('denegado', 'NotAllowedError'));
    render(<Report state={ok()} />);
    await user.click(screen.getByRole('button', { name: 'Copiar informe (Markdown)' }));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('No se ha podido copiar el informe. Selecciona el texto y cópialo a mano.'),
    );
    expect(screen.queryByText(/Informe copiado/)).not.toBeInTheDocument();
  });

  // Without user-event, which brings its own clipboard: the page sees what is put here.
  const conPortapapeles = (clipboard: unknown) => {
    Object.defineProperty(navigator, 'clipboard', { value: clipboard, configurable: true });
    return () => {
      delete (navigator as { clipboard?: unknown }).clipboard;
    };
  };

  it('sin portapapeles (contexto no seguro) también avisa del fallo', async () => {
    const restore = conPortapapeles(undefined);
    render(<Report state={ok()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Copiar informe (Markdown)' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/^No se ha podido copiar el informe/));
    restore();
  });

  it('el mensaje visible se retira solo y el temporizador se limpia al desmontar', async () => {
    const restore = conPortapapeles({ writeText: vi.fn().mockResolvedValue(undefined) });
    const { container, unmount } = render(<Report state={ok()} />);
    const copiar = screen.getByRole('button', { name: 'Copiar informe (Markdown)' });
    const visible = () => container.querySelector('header [data-state="copied"]');
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      fireEvent.click(copiar);
      await act(async () => {});
      expect(visible()).not.toBeNull();
      act(() => {
        vi.advanceTimersByTime(5999);
      });
      expect(visible()).not.toBeNull();
      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(visible()).toBeNull();
      // The announcement stays: emptying it would make the region say «Informe listo» again.
      expect(screen.getByRole('status')).toHaveTextContent(/^Informe copiado/);

      fireEvent.click(copiar);
      // Emptied while it copies, so the same sentence is announced a second time.
      expect(screen.getByRole('status')).toBeEmptyDOMElement();
      await act(async () => {});
      expect(screen.getByRole('status')).toHaveTextContent(/^Informe copiado/);
      expect(visible()).not.toBeNull();
      expect(vi.getTimerCount()).toBe(1);
      unmount();
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
      restore();
    }
  });

  it('no ofrece copiar un informe sin texto ni mientras carga o falla', () => {
    const { rerender } = render(<Report state={ok({ respuesta_completa: '  ', normativas_detectadas: [], chunks_utilizados: 0 })} />);
    expect(screen.queryByRole('button', { name: /Copiar/ })).not.toBeInTheDocument();
    rerender(<Report state={{ kind: 'loading', startedAt: Date.now() }} />);
    expect(screen.queryByRole('button', { name: /Copiar/ })).not.toBeInTheDocument();
  });
});
