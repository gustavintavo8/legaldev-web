import { AnimatePresence, animate, motion, stagger, useReducedMotion } from 'motion/react';
import { type RefObject, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { EJEMPLO } from '../data/example';
import type { AnalysisState } from '../hooks/useAnalysis';
import { markCitations, reportMarkdown, stripDisclaimerQuotes, stripLeadingEmoji } from '../lib/citations';
import { renderMarkdown } from '../lib/markdown';
import { observeOnce } from '../lib/observeOnce';
import type { CitationStats, RAGResponse } from '../lib/types';
import CountUp from './CountUp';
import styles from './Report.module.css';

const EASE = [0.22, 1, 0.36, 1] as const;

function Elapsed({ startedAt }: { startedAt: number }) {
  const [now, setNow] = useState(startedAt);
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  // Visual only: a ticking number would be re-announced every second.
  return (
    <span className={styles.elapsed} aria-hidden="true">
      {Math.max(0, Math.floor((now - startedAt) / 1000))} s
    </span>
  );
}

const nextFrame = (fn: () => void) =>
  typeof requestAnimationFrame === 'function' ? requestAnimationFrame(fn) : window.setTimeout(fn, 16);

/**
 * Brings a freshly mounted result into view and gives it focus. Waits two
 * frames so the scroll starts after the commit that mounted it. Nothing on the
 * page may animate `height: 'auto'` with Motion: measuring it restores the
 * window scroll and cancels this smooth scroll.
 */
function useArrive<T extends HTMLElement>(ref: RefObject<T | null>, focus: boolean, arrival: object) {
  const reduce = useReducedMotion();
  useEffect(() => {
    let cancelled = false;
    nextFrame(() =>
      nextFrame(() => {
        const el = ref.current;
        if (cancelled || !el) return;
        el.closest('#informe')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
        if (focus) el.focus({ preventScroll: true });
      }),
    );
    return () => {
      cancelled = true;
    };
    // Every new state object is a new arrival, even with the same result (the example asked for again).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrival]);
}

function Body({ markdown, citas }: { markdown: string; citas: CitationStats | undefined }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const html = useMemo(() => renderMarkdown(markdown), [markdown]);

  useLayoutEffect(() => {
    if (ref.current) markCitations(ref.current, citas);
  }, [html, citas]);

  useEffect(() => {
    if (reduce || !ref.current) return;
    const blocks = Array.from(ref.current.children).slice(0, 14);
    animate(
      blocks,
      { opacity: [0, 1], transform: ['translateY(14px)', 'translateY(0px)'] },
      { duration: 0.45, ease: EASE, delay: stagger(0.045) },
    );
  }, [html, reduce]);

  // The hero's gesture, on the real output: each verified quote is highlighted
  // as it comes on screen (CSS in Report.module.css, keyed on data-swept).
  useEffect(() => {
    if (!ref.current) return;
    const verified = Array.from(ref.current.querySelectorAll('blockquote[data-cita="verificada"]'));
    // clip-path on the inline, multi-line highlighted <p> clips to its first
    // line in Chromium, so the sweep runs on a block wrapper around it.
    for (const q of verified) {
      // The quote's own paragraph, not the label markCitations puts before it.
      const p = q.querySelector(':scope > p:not(.cita-etiqueta)');
      if (!p) continue;
      const trazo = document.createElement('div');
      trazo.className = styles.trazo;
      p.replaceWith(trazo);
      trazo.append(p);
    }
    // Starts once a third of the quote is in view, so its empty box never shows for long.
    return observeOnce(
      verified,
      (batch) =>
        batch.forEach((q, i) => {
          (q as HTMLElement).style.setProperty('--sweep-delay', `${i * 90}ms`);
          (q as HTMLElement).dataset.swept = '';
        }),
      0.35,
    );
  }, [html, citas]);

  return <div ref={ref} className={styles.prose} dangerouslySetInnerHTML={{ __html: html }} />;
}

type CopyState = 'idle' | 'copied' | 'failed';

const COPY_MESSAGE: Record<Exclude<CopyState, 'idle'>, string> = {
  copied: 'Informe copiado al portapapeles en Markdown, con su aviso.',
  failed: 'No se ha podido copiar el informe. Selecciona el texto y cópialo a mano.',
};

/**
 * Copies the report as Markdown. The result is said twice on purpose: next to
 * the button for whoever sees it, and through `announce` in the article's one
 * live region for whoever doesn't. The visible line is not a second live
 * region, so it is never read twice.
 */
function CopyButton({ text, announce }: { text: string; announce: (message: string) => void }) {
  const [state, setState] = useState<CopyState>('idle');
  const timer = useRef<number | undefined>(undefined);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      window.clearTimeout(timer.current);
    };
  }, []);

  const copy = async () => {
    window.clearTimeout(timer.current);
    // Emptied first, so a second copy is announced again.
    announce('');
    let next: Exclude<CopyState, 'idle'> = 'copied';
    try {
      // Undefined outside a secure context and in old browsers: that throws, and is reported like a refusal.
      await navigator.clipboard.writeText(text);
    } catch {
      next = 'failed';
    }
    if (!alive.current) return;
    setState(next);
    announce(COPY_MESSAGE[next]);
    timer.current = window.setTimeout(() => setState('idle'), 6000);
  };

  return (
    <div className={styles.copy}>
      <button type="button" className={styles.copyButton} onClick={copy}>
        Copiar informe (Markdown)
      </button>
      {state !== 'idle' && (
        <p className={styles.copyResult} data-state={state} aria-hidden="true">
          {COPY_MESSAGE[state]}
        </p>
      )}
    </div>
  );
}

function Success({ data, ejemplo, arrival }: { data: RAGResponse; ejemplo: boolean; arrival: object }) {
  const { citas, llm_model: model, corpus_version: corpus, disclaimer } = data;
  const ref = useRef<HTMLElement>(null);
  useArrive(ref, true, arrival);
  const ready =
    citas && citas.total > 0
      ? `Informe listo: ${citas.verificadas} de ${citas.total} citas comprobadas.`
      : 'Informe listo.';
  // One live region for the article: first the arrival, later the result of copying.
  const [copyMessage, setCopyMessage] = useState<string | null>(null);
  const hasText = data.respuesta_completa.trim().length > 0;
  const avisoIA = model
    ? `Este informe lo ha redactado un modelo de lenguaje (${model}) a partir de fragmentos de textos oficiales recuperados por LegalDev. Las citas se comprueban de forma automática; la interpretación, no.`
    : null;
  // What the header says of the report goes with the copy too: the example
  // must not travel without the note on its errors, nor any report without
  // saying a language model wrote it.
  const notas = [...(ejemplo ? [EJEMPLO.etiqueta, EJEMPLO.nota] : []), ...(avisoIA ? [avisoIA] : [])];
  return (
    <article
      ref={ref}
      tabIndex={-1}
      aria-label="Informe"
      className={styles.article}
      data-ui
      data-ai-generated="true"
      data-ai-model={model ?? 'desconocido'}
    >
      <p role="status" className="sr-only">
        {copyMessage ?? ready}
      </p>
      <header className={styles.summary}>
        {ejemplo && (
          <>
            <p className={styles.example}>{EJEMPLO.etiqueta}</p>
            <p className={styles.exampleNote}>{EJEMPLO.nota}</p>
          </>
        )}

        {citas &&
          (citas.total > 0 ? (
            <p className={styles.figure}>
              <CountUp value={citas.verificadas} /> de {citas.total}{' '}
              {citas.total === 1 ? 'cita comprobada' : 'citas comprobadas'} en el texto oficial
            </p>
          ) : (
            <p className={styles.figure}>Este informe no contiene citas literales</p>
          ))}

        {data.normativas_detectadas.length > 0 && (
          <ul className={styles.chips} aria-label="Normas detectadas">
            {data.normativas_detectadas.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        )}

        <p className={styles.meta}>
          {data.chunks_utilizados}{' '}
          {data.chunks_utilizados === 1 ? 'fragmento de texto oficial usado' : 'fragmentos de texto oficial usados'}
          {corpus && <> · corpus {corpus}</>}
        </p>

        {avisoIA && <p className={styles.aiNotice}>{avisoIA}</p>}

        {hasText && <CopyButton text={reportMarkdown(data.respuesta_completa, disclaimer, notas)} announce={setCopyMessage} />}
      </header>

      <div className={styles.content}>
        {/* C-03 of the legal review: the not-legal-advice notice goes above the report, once. */}
        {disclaimer && (
          <div role="note" className={styles.disclaimer}>
            <p className={styles.disclaimerLabel}>Aviso</p>
            <p>{stripLeadingEmoji(disclaimer)}</p>
          </div>
        )}
        {hasText ? (
          <Body markdown={stripDisclaimerQuotes(data.respuesta_completa, disclaimer)} citas={citas} />
        ) : (
          <p className={styles.emptyBody}>El servidor no ha devuelto el texto del informe.</p>
        )}
      </div>
    </article>
  );
}

function ErrorBlock({ message, onExample, arrival }: { message: string; onExample?: () => void; arrival: object }) {
  const ref = useRef<HTMLDivElement>(null);
  useArrive(ref, false, arrival);
  return (
    <div ref={ref} role="alert" className={styles.error}>
      <p>{message}</p>
      {onExample && (
        <button type="button" className={styles.errorAction} onClick={onExample}>
          Ver un informe de ejemplo
        </button>
      )}
    </div>
  );
}

interface Props {
  state: AnalysisState;
  onExample?: () => void;
}

export default function Report({ state, onExample }: Props) {
  const reduce = useReducedMotion();
  const key = state.kind === 'success' ? `ok-${state.ejemplo}-${state.data.respuesta_completa.length}` : state.kind;

  return (
    <div id="informe" className={`wrap ${styles.output}`}>
      <AnimatePresence mode="wait" initial={false}>
        {state.kind !== 'idle' && (
          <motion.div
            key={key}
            initial={reduce ? false : { opacity: 0, transform: 'translateY(16px)' }}
            animate={{ opacity: 1, transform: 'translateY(0px)' }}
            // The system answers: the old state leaves fast so the new one isn't kept waiting (mode="wait").
            exit={{ opacity: 0, transition: { duration: 0.12, ease: EASE } }}
            transition={{ duration: 0.3, ease: EASE }}
          >
            {state.kind === 'loading' && (
              <div role="status" className={styles.loading}>
                <p className={styles.loadingText}>Analizando normativa…</p>
                <Elapsed startedAt={state.startedAt} />
                <div className={styles.bar} aria-hidden="true">
                  <span />
                </div>
              </div>
            )}
            {state.kind === 'error' && (
              <ErrorBlock message={state.message} onExample={state.offerExample ? onExample : undefined} arrival={state} />
            )}
            {state.kind === 'success' && <Success data={state.data} ejemplo={state.ejemplo} arrival={state} />}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
