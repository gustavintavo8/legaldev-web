import { render, screen, within } from '@testing-library/react';
import { EJEMPLO } from '../data/example';
import HowItWorks from './HowItWorks';

it('tiene título y las tres frases del recorrido', () => {
  render(<HowItWorks />);
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Cómo llega a cada obligación');
  expect(screen.getByText('Primero, respondes al cuestionario.')).toBeInTheDocument();
  expect(screen.getByText('Después, busca en 13.756 fragmentos de los textos oficiales.')).toBeInTheDocument();
  expect(screen.getByText('Por último, el modelo redacta y se comprueba cada cita.')).toBeInTheDocument();
});

it('enseña la entrada real del ejemplo como código', () => {
  const { container } = render(<HowItWorks />);
  expect(container.querySelector('pre code')?.textContent).toContain('"tipo_proyecto": "saas"');
});

it('explica qué hacen las reglas con esa entrada', () => {
  render(<HowItWorks />);
  const excluded = screen.getByRole('list', { name: 'Normas descartadas' });
  const included = screen.getByRole('list', { name: 'Normas garantizadas' });
  for (const n of ['ENS', 'Ley de Propiedad Intelectual', 'Guía de IA agéntica']) expect(excluded).toHaveTextContent(n);
  for (const n of ['RGPD', 'AI Act', 'LSSI', 'Guía de cookies']) expect(included).toHaveTextContent(n);
});

it('muestra el embudo con sus cifras reales', () => {
  render(<HowItWorks />);
  const funnel = screen.getByRole('list', { name: 'Recuperación de fragmentos' });
  for (const n of ['100', '25', '12', '21']) expect(within(funnel).getByText(n)).toBeInTheDocument();
});

it('cierra con la verificación de citas', () => {
  render(<HowItWorks />);
  expect(screen.getAllByText(/10 de 13/).length).toBeGreaterThan(0);
});

// Review of 21/11/2026, W1: the last step showed the obligation drawn from recital 30 of the RGPD.
it('el último paso enseña una obligación del informe de ejemplo tal como está en el informe', () => {
  const { container } = render(<HowItWorks />);
  const panel = screen.getByText('Cita comprobada en el texto oficial').closest('[data-ui]')!;
  expect(panel).toHaveTextContent('Guía sobre uso de cookies – AEPD');
  const cita = panel.querySelector('blockquote span:last-child')!.textContent!;
  expect(cita).toMatch(/^«suministrarse esta información .* política privacidad\.» — Guía sobre uso de cookies - AEPD, p\. 22$/);
  const informe = EJEMPLO.respuesta.respuesta_completa;
  expect(informe).toContain(`> "${cita.slice(1, cita.indexOf('» — '))}" — Guía sobre uso de cookies - AEPD, p. 22`);
  expect(informe).toContain(`**Interpretación:** ${panel.querySelector('p:nth-of-type(2)')!.textContent!.replace('Interpretación: ', '')}`);
  expect(container.textContent).not.toMatch(/per files|perfiles|RGPD, p\. 6/);
});

it('nombra la tecnología en una línea', () => {
  render(<HowItWorks />);
  const stack = screen.getByText(/^Construido con/);
  for (const t of ['FastAPI', 'ChromaDB', 'LangChain', 'Groq (gpt-oss-120b)', 'sentence-transformers', 'Hugging Face Spaces'])
    expect(stack).toHaveTextContent(t);
});

// Review of the branch (R7): the page must come up even if a new example report lacks the quote.
it('sin esa obligación en el informe de ejemplo, el último paso se queda con el recuento de citas', () => {
  const { container } = render(<HowItWorks obligacion={null} />);
  expect(container.querySelector('blockquote')).toBeNull();
  expect(container.textContent).not.toContain('Interpretación:');
  expect(container.textContent).not.toContain('Cita comprobada en el texto oficial');
  expect(screen.getByText(/10 de 13 citas comprobadas en el texto oficial/)).toBeInTheDocument();
  expect(screen.getByText('Por último, el modelo redacta y se comprueba cada cita.')).toBeInTheDocument();
});
