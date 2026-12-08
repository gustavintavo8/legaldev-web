import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import { API_BASE } from '../lib/api';
import { RETRY_MS, RETRY_WINDOW_MS, useHealth } from './useHealth';

const ok = () => new Response(JSON.stringify({ status: 'ok', docs_indexed: 13756 }), { status: 200 });
const timeout = () => Promise.reject(new DOMException('timeout', 'TimeoutError'));
const down = () => Promise.resolve(new Response('{}', { status: 503 }));

/** /health answers with each of `answers` in turn, and with the last one from then on. */
function health(...answers: (() => Response | Promise<Response>)[]) {
  let i = 0;
  const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => answers[Math.min(i++, answers.length - 1)]());
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

/** Lets the pending /health answer reach the hook, then moves the clock. */
const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('si el servidor responde a la primera, no vuelve a preguntar', async () => {
  const fetchMock = health(ok);
  const { result } = renderHook(() => useHealth());
  expect(result.current.health).toEqual({ state: 'checking' });
  await advance(0);
  expect(result.current.health).toEqual({ state: 'online', chunks: 13756 });
  expect(fetchMock).toHaveBeenCalledWith(`${API_BASE}/health`, expect.anything());
  await advance(RETRY_WINDOW_MS * 2);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});

it('mientras arranca, vuelve a preguntar cada 5 s y pasa a «online» en cuanto responde', async () => {
  const fetchMock = health(timeout, timeout, ok);
  const { result } = renderHook(() => useHealth());
  await advance(0);
  expect(result.current.health).toEqual({ state: 'waking' });
  expect(fetchMock).toHaveBeenCalledTimes(1);

  await advance(RETRY_MS - 1);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  await advance(1);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(result.current.health).toEqual({ state: 'waking' });

  await advance(RETRY_MS);
  expect(fetchMock).toHaveBeenCalledTimes(3);
  expect(result.current.health).toEqual({ state: 'online', chunks: 13756 });

  await advance(RETRY_WINDOW_MS);
  expect(fetchMock).toHaveBeenCalledTimes(3);
});

it('si no se puede contactar, también insiste', async () => {
  const fetchMock = health(down, ok);
  const { result } = renderHook(() => useHealth());
  await advance(0);
  // Not «sin conexión» yet: the page is still asking.
  expect(result.current.health).toEqual({ state: 'checking' });
  await advance(RETRY_MS);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(result.current.health).toEqual({ state: 'online', chunks: 13756 });
});

// Review of the branch (R6). «Sin conexión» brings a button into the status
// line; when a later try timed out the line went back to «arrancando» and the
// button was unmounted with the focus on it. While the page keeps asking, the
// line only moves forward: «comprobando», «arrancando» once a try has timed
// out, and «sin conexión» only when it stops asking.
it('mientras insiste, el estado no va y viene entre «sin conexión» y «arrancando»', async () => {
  const fetchMock = health(down, timeout, down, timeout, down);
  const seen: string[] = [];
  const { result } = renderHook(() => {
    const h = useHealth();
    if (seen.at(-1) !== h.health.state) seen.push(h.health.state);
    return h;
  });
  await advance(0);
  expect(result.current.health).toEqual({ state: 'checking' });
  await advance(RETRY_MS);
  expect(result.current.health).toEqual({ state: 'waking' });
  await advance(RETRY_MS);
  // A failed try after a timed-out one: still asking, still «arrancando».
  expect(fetchMock).toHaveBeenCalledTimes(3);
  expect(result.current.health).toEqual({ state: 'waking' });

  await advance(RETRY_WINDOW_MS - 2 * RETRY_MS - 1);
  expect(result.current.health).toEqual({ state: 'waking' });
  await advance(1);
  expect(result.current.health).toEqual({ state: 'offline' });
  expect(seen).toEqual(['checking', 'waking', 'offline']);
  expect(vi.getTimerCount()).toBe(0);
});

it('si nunca se puede contactar, dice «comprobando» hasta que deja de insistir', async () => {
  const fetchMock = health(down);
  const { result } = renderHook(() => useHealth());
  await advance(RETRY_WINDOW_MS - 1);
  expect(result.current.health).toEqual({ state: 'checking' });
  await advance(1);
  expect(fetchMock).toHaveBeenCalledTimes(RETRY_WINDOW_MS / RETRY_MS + 1);
  expect(result.current.health).toEqual({ state: 'offline' });
});

it('a los dos minutos deja de insistir y ya no dice que está arrancando', async () => {
  const fetchMock = health(timeout);
  const { result } = renderHook(() => useHealth());
  await advance(RETRY_WINDOW_MS - 1);
  expect(result.current.health).toEqual({ state: 'waking' });
  await advance(1);
  // One try at 0 s and one every 5 s up to the 120 s mark.
  expect(fetchMock).toHaveBeenCalledTimes(RETRY_WINDOW_MS / RETRY_MS + 1);
  expect(result.current.health).toEqual({ state: 'offline' });
  expect(vi.getTimerCount()).toBe(0);

  await advance(RETRY_WINDOW_MS * 5);
  expect(fetchMock).toHaveBeenCalledTimes(RETRY_WINDOW_MS / RETRY_MS + 1);
});

it('al desmontar limpia el temporizador y aborta la petición', async () => {
  const fetchMock = health(timeout);
  const { unmount } = renderHook(() => useHealth());
  await advance(0);
  expect(vi.getTimerCount()).toBe(1);
  unmount();
  expect(vi.getTimerCount()).toBe(0);
  await advance(RETRY_WINDOW_MS);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it('al desmontar con una petición en curso, la aborta y no programa otra', async () => {
  let reject!: (e: unknown) => void;
  const fetchMock = vi.fn((_url: string, _init?: RequestInit) => new Promise<Response>((_, r) => (reject = r)));
  vi.stubGlobal('fetch', fetchMock);
  const { unmount } = renderHook(() => useHealth());
  const signal = fetchMock.mock.calls[0][1]!.signal as AbortSignal;
  expect(signal.aborted).toBe(false);
  unmount();
  expect(signal.aborted).toBe(true);
  reject(new DOMException('abortada', 'AbortError'));
  await advance(RETRY_WINDOW_MS);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});

describe('un análisis con éxito', () => {
  it('pasa el estado a «online» y deja de preguntar', async () => {
    const fetchMock = health(timeout);
    const { result } = renderHook(() => useHealth());
    await advance(RETRY_MS);
    expect(result.current.health).toEqual({ state: 'waking' });
    expect(vi.getTimerCount()).toBe(1);

    act(() => result.current.confirmOnline());
    // No fragment count: /health never gave one.
    expect(result.current.health).toEqual({ state: 'online', chunks: null });
    expect(vi.getTimerCount()).toBe(0);
    const calls = fetchMock.mock.calls.length;
    await advance(RETRY_WINDOW_MS);
    expect(fetchMock).toHaveBeenCalledTimes(calls);
    expect(result.current.health).toEqual({ state: 'online', chunks: null });
  });

  it('vale también cuando la página ya había dejado de insistir', async () => {
    health(down);
    const { result } = renderHook(() => useHealth());
    await advance(RETRY_WINDOW_MS);
    expect(result.current.health).toEqual({ state: 'offline' });
    act(() => result.current.confirmOnline());
    expect(result.current.health).toEqual({ state: 'online', chunks: null });
  });

  it('no pierde el número de fragmentos si /health ya había respondido', async () => {
    health(ok);
    const { result } = renderHook(() => useHealth());
    await advance(0);
    const before = result.current.health;
    act(() => result.current.confirmOnline());
    expect(result.current.health).toBe(before);
  });

  it('una respuesta tardía de /health no lo devuelve a «arrancando», pero sí puede traer los fragmentos', async () => {
    const pending: { resolve: (r: Response) => void; reject: (e: unknown) => void }[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>((resolve, reject) => pending.push({ resolve, reject }))),
    );
    const first = renderHook(() => useHealth());
    act(() => first.result.current.confirmOnline());
    pending[0].reject(new DOMException('timeout', 'TimeoutError'));
    await advance(RETRY_WINDOW_MS);
    expect(first.result.current.health).toEqual({ state: 'online', chunks: null });
    expect(pending).toHaveLength(1);
    first.unmount();

    const second = renderHook(() => useHealth());
    act(() => second.result.current.confirmOnline());
    pending[1].resolve(ok());
    await advance(0);
    expect(second.result.current.health).toEqual({ state: 'online', chunks: 13756 });
  });
});
