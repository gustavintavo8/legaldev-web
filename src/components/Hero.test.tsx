import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { EJEMPLO, OBLIGACION_PORTADA } from '../data/example';
import { FRASE_CITADA } from '../data/guia-cookies';
import { REPO } from '../data/site';
import Hero from './Hero';
import Nav from './Nav';

it('el titular dice qué es', () => {
  render(<Hero onExample={() => {}} />);
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Tu código, frente a la ley.');
});

it('la hoja es la página 22 de la guía de cookies de la AEPD', () => {
  const { container } = render(<Hero onExample={() => {}} />);
  const head = container.querySelector('[data-ui] > div')!;
  expect(head).toHaveTextContent(/^22\s*AEPD\s*Guía de cookies\s*Obligaciones$/);
  // The page has more text above: the sheet shows its last two paragraphs and marks the omission.
  const [citado, ultimo, ...resto] = Array.from(container.querySelectorAll('[data-ui] > p'));
  expect(resto).toHaveLength(0);
  expect(citado).toHaveAttribute('data-cited');
  expect(citado).toHaveTextContent(/^\[…\]\s*Se omite el texto anterior de la página\.\s*A fin de mantener/);
  expect(citado.querySelector('[aria-hidden="true"]')).toHaveTextContent('[…]');
  expect(ultimo).toHaveTextContent(/^En estos supuestos también será posible .* \(tarjetas de fidelización, por ejemplo\)\.$/);
});

it('subraya la frase citada, un párrafo entero de la página', () => {
  const { container } = render(<Hero onExample={() => {}} />);
  const mark = container.querySelector('mark')!;
  expect(mark.textContent).toBe(FRASE_CITADA);
  expect(mark.closest('p')).toHaveAttribute('data-cited');
  expect(container.querySelectorAll('mark')).toHaveLength(1);
});

it('anota al margen una obligación del informe de ejemplo, con las palabras del informe', () => {
  const { container } = render(<Hero onExample={() => {}} />);
  const note = container.querySelector('aside')!;
  expect(note).toHaveTextContent('Cita comprobada · Guía sobre uso de cookies - AEPD, p. 22');
  expect(note).toHaveTextContent('Del informe de ejemplo.');
  // Every line of the note is in the report as it is, so the cover promises nothing the example doesn't show.
  const informe = EJEMPLO.respuesta.respuesta_completa;
  expect(informe).toContain(`— ${OBLIGACION_PORTADA!.fuente}`);
  const lineas = [note.querySelector('p:nth-of-type(2)')!, ...note.querySelectorAll('li')].map((el) => el.textContent!);
  expect(lineas).toHaveLength(3);
  for (const linea of lineas) expect(informe).toContain(linea);
});

// Review of 21/11/2026, W1: that obligation is rated as over-applied in table A.1 of the Anexos.
it('no presenta como modelo la obligación del considerando 30', () => {
  const { container } = render(<Hero onExample={() => {}} />);
  expect(container.textContent).not.toMatch(/[SsPp]eudonimiza|perfilado|perfiles|RGPD, p\. 6/);
});

it('«Analizar mi proyecto» lleva al formulario', async () => {
  const user = userEvent.setup();
  const demo = document.createElement('div');
  demo.id = 'demo';
  document.body.appendChild(demo);
  const spy = vi.spyOn(demo, 'scrollIntoView');
  render(<Hero onExample={() => {}} />);
  await user.click(screen.getByRole('button', { name: 'Analizar mi proyecto' }));
  expect(spy).toHaveBeenCalled();
  demo.remove();
});

it('el enlace de ejemplo carga el informe', async () => {
  const user = userEvent.setup();
  const onExample = vi.fn();
  render(<Hero onExample={onExample} />);
  await user.click(screen.getByRole('button', { name: 'o ver un informe de ejemplo' }));
  expect(onExample).toHaveBeenCalledTimes(1);
});

it('la navegación enlaza a las secciones y al repositorio', () => {
  render(<Nav />);
  const hrefs = screen.getAllByRole('link').map((a) => a.getAttribute('href'));
  expect(hrefs).toEqual(expect.arrayContaining(['#como-funciona', '#normas', '#demo', REPO]));
});

// Review of the branch (R7): the page must come up even if a new example report lacks the quote.
it('sin esa obligación en el informe de ejemplo, la portada enseña la hoja sin la nota', () => {
  const { container } = render(<Hero onExample={() => {}} obligacion={null} />);
  expect(container.querySelector('aside')).toBeNull();
  expect(container.textContent).not.toContain('Cita comprobada');
  expect(container.textContent).not.toContain('Del informe de ejemplo.');
  expect(container.querySelector('mark')!.textContent).toBe(FRASE_CITADA);
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Tu código, frente a la ley.');
});
