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
  const fetchMock = vi.fn(async () => new Response('{}', { status: 503 }));
  vi.stubGlobal('fetch', fetchMock);
  render(<App />);
  const estado = () => document.querySelector('#demo [role="status"]')!;
  await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  await user.click(screen.getByRole('button', { name: '¿Sin tiempo? Mira un informe real' }));
  await screen.findByRole('article');
  // Still asking, so neither «activo» (the example proves nothing) nor «sin conexión».
  expect(estado()).toHaveAttribute('data-state', 'checking');
});

// Review of the branch (R6): the status line's button to the example came and
// went with each try, and took the focus with it when it was unmounted.
it('mientras vuelve a preguntar por el servidor, la línea de estado no ofrece un botón que luego desaparezca', async () => {
  const fetchMock = vi.fn(async () => {
    throw new TypeError('Failed to fetch');
  });
  vi.stubGlobal('fetch', fetchMock);
  render(<App />);
  const estado = () => document.querySelector('#demo [role="status"]')!;
  await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  await Promise.resolve();
  expect(estado()).toHaveAttribute('data-state', 'checking');
  expect(estado().querySelector('button')).toBeNull();
  expect(estado()).toHaveTextContent('Comprobando el servidor…');
});
