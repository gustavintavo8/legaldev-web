import { readFileSync } from 'node:fs';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, vi } from 'vitest';
import App from './App';

// Review of 21/11/2026, accessibility: a way past the menu, a name for the
// report, one h1 on the page and menu links a finger can hit.
afterEach(() => vi.unstubAllGlobals());

const renderApp = () => {
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})));
  return render(<App />);
};

it('el primer tabulador lleva a «Saltar al contenido», que apunta al contenido principal', async () => {
  renderApp();
  await userEvent.tab();
  const skip = document.activeElement!;
  expect(skip).toHaveTextContent('Saltar al contenido');
  expect(skip).toHaveAttribute('href', '#contenido');
  // tabindex -1 lets the browser move the focus to <main> when the link is followed.
  const main = screen.getByRole('main');
  expect(main).toHaveAttribute('id', 'contenido');
  expect(main).toHaveAttribute('tabindex', '-1');
});

it('con el informe de ejemplo, el informe tiene nombre y la página un solo h1', async () => {
  renderApp();
  await userEvent.click(screen.getByRole('button', { name: /ejemplo/i }));
  const informe = await screen.findByRole('article', { name: 'Informe' });
  expect(within(informe).queryAllByRole('heading', { level: 1 })).toHaveLength(0);
  // The example's «##» sections are h3 now, under the page's h2.
  expect(within(informe).getByRole('heading', { level: 3, name: 'EU AI Act' })).toBeInTheDocument();
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
});

it('los enlaces del menú miden al menos 44 px de alto', () => {
  // jsdom computes no CSS Modules, so the rule is read from the sheet.
  const rule = readFileSync('src/components/Nav.module.css', 'utf8').match(/\.links a \{[^}]*\}/)![0];
  expect(rule).toContain('min-height: 44px');
  expect(rule).toContain('display: inline-flex');
});
