import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, vi } from 'vitest';
import App from './App';
import { API_BASE } from './lib/api';

afterEach(() => vi.unstubAllGlobals());

it('renderiza el contenedor principal', () => {
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})));
  render(<App />);
  expect(document.querySelector('main#contenido')).toBeInTheDocument();
});

it('un análisis con éxito pasa la línea de estado a «Servidor activo» aunque /health no haya respondido', async () => {
  const user = userEvent.setup();
  const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
    if (url === `${API_BASE}/health`) throw new DOMException('timeout', 'TimeoutError');
    return new Response(JSON.stringify({ respuesta_completa: '## RGPD\n\ntexto', normativas_detectadas: ['RGPD'], chunks_utilizados: 1 }));
  });
  vi.stubGlobal('fetch', fetchMock);
  render(<App />);
  const estado = () => document.querySelector('#demo [role="status"]')!;
  await waitFor(() => expect(estado()).toHaveAttribute('data-state', 'waking'));

  await user.click(screen.getByRole('button', { name: 'Analizar proyecto' }));
  await screen.findByRole('heading', { name: 'RGPD' });
  await waitFor(() => expect(estado()).toHaveAttribute('data-state', 'online'));
  expect(estado()).toHaveTextContent('Servidor activo. Un análisis tarda unos 20 s.');
});

it('el informe de ejemplo no dice nada sobre el servidor', async () => {
  const user = userEvent.setup();
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 503 })));
  render(<App />);
  const estado = () => document.querySelector('#demo [role="status"]')!;
  await waitFor(() => expect(estado()).toHaveAttribute('data-state', 'offline'));
  await user.click(screen.getByRole('button', { name: '¿Sin tiempo? Mira un informe real' }));
  await screen.findByRole('article');
  expect(estado()).toHaveAttribute('data-state', 'offline');
});
