import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchHealth, type Health } from '../lib/api';

export type HealthView = Health | { state: 'checking' };

// After a cold start /health took 21 s (restart) and 52 s (rebuild) to answer
// (legaldev docs/mcp/latencia), far beyond one 8 s try. While the server is
// waking or unreachable the page asks again every RETRY_MS, counted from the
// previous answer, and stops insisting RETRY_WINDOW_MS after it loaded. Only
// then does it say «sin conexión».
export const RETRY_MS = 5_000;
export const RETRY_WINDOW_MS = 120_000;

interface Session {
  ac: AbortController;
  timer: number | undefined;
  /** An analysis has succeeded: the server is up whatever a late /health says. */
  confirmed: boolean;
  last: HealthView;
}

export function useHealth(): { health: HealthView; confirmOnline: () => void } {
  const [health, setHealth] = useState<HealthView>({ state: 'checking' });
  const session = useRef<Session | null>(null);

  useEffect(() => {
    const s: Session = { ac: new AbortController(), timer: undefined, confirmed: false, last: { state: 'checking' } };
    session.current = s;
    const deadline = Date.now() + RETRY_WINDOW_MS;
    const apply = (h: HealthView) => {
      s.last = h;
      setHealth(h);
    };

    const check = () => {
      s.timer = undefined;
      fetchHealth(s.ac.signal).then((h) => {
        if (s.ac.signal.aborted) return;
        if (h.state === 'online') return apply(h);
        if (s.confirmed) return;
        // Two minutes without an answer: «está arrancando» is no longer something
        // the page can say. It stops asking and offers the example instead.
        if (Date.now() + RETRY_MS > deadline) return apply({ state: 'offline' });
        // While it keeps asking the line only moves forward: «comprobando», then
        // «arrancando» once a try has timed out. A failed try is not shown as
        // «sin conexión» yet: that state brings a button into the line, and the
        // next timed-out try would take it away with the focus on it.
        if (h.state === 'waking' && s.last.state !== 'waking') apply(h);
        s.timer = window.setTimeout(check, RETRY_MS);
      });
    };
    check();

    return () => {
      s.ac.abort();
      window.clearTimeout(s.timer);
      if (session.current === s) session.current = null;
    };
  }, []);

  /** A successful analysis is proof enough that the server is up. */
  const confirmOnline = useCallback(() => {
    const s = session.current;
    if (!s) return;
    s.confirmed = true;
    window.clearTimeout(s.timer);
    s.timer = undefined;
    if (s.last.state === 'online') return;
    // /health has not said how many fragments are indexed, so the line doesn't either.
    s.last = { state: 'online', chunks: null };
    setHealth(s.last);
  }, []);

  return { health, confirmOnline };
}
