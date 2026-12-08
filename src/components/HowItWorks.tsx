import { type CSSProperties, useRef } from 'react';
import { EJEMPLO, OBLIGACION_PORTADA, type Obligacion } from '../data/example';
import { useSeen } from '../hooks/useSeen';
import styles from './HowItWorks.module.css';
import Reveal from './Reveal';

// What the deterministic rules (legaldev/app/rag.py:115-218) do with the example input.
const DESCARTADAS = [
  // Applies to the public sector and to its private contractors (art. 2 RD 311/2022); the form asks about neither.
  ['ENS', 'no se pregunta por el sector público'],
  ['Ley de Propiedad Intelectual', 'no publica contenido digital'],
  ['Guía de IA agéntica', 'la IA es generativa, no de agentes'],
];
const GARANTIZADAS = [
  ['RGPD', 'trata nombre, email y datos financieros'],
  ['AI Act', 'usa inteligencia artificial'],
  ['LSSI', 'usa cookies y es una SaaS pública'],
  ['Guía de cookies', 'usa cookies'],
];

// legaldev/app/config.py defaults, and the example's real total.
const EMBUDO: [string, string][] = [
  ['13.756', 'fragmentos indexados de los 22 textos'],
  ['100', 'candidatos más parecidos a tu proyecto'],
  ['25', 'como máximo, los que superan una similitud de 0,40'],
  ['12', 'tras reordenarlos con un cross-encoder, con 4 por norma como mucho'],
  ['21', 'en el ejemplo, al sumar los que garantizan las reglas'],
];

const ENTRADA = JSON.stringify(EJEMPLO.entrada, null, 2);

const STACK = ['FastAPI', 'ChromaDB', 'LangChain', 'Groq (gpt-oss-120b)', 'sentence-transformers', 'Hugging Face Spaces'];

/** `obligacion` is null when the example report has no such obligation: the last step keeps only the count. */
export default function HowItWorks({ obligacion = OBLIGACION_PORTADA }: { obligacion?: Obligacion | null } = {}) {
  const citas = EJEMPLO.respuesta.citas!;
  const rulesRef = useRef<HTMLDivElement>(null);
  const funnelRef = useRef<HTMLOListElement>(null);
  const rulesSeen = useSeen(rulesRef);
  const funnelSeen = useSeen(funnelRef);
  return (
    <section id="como-funciona" className={styles.section} aria-labelledby="como-funciona-title">
      <div className="wrap">
        <Reveal>
          <h2 id="como-funciona-title" className={`title ${styles.title}`}>
            Cómo llega a cada obligación
          </h2>
        </Reveal>

        <div className={styles.exchange}>
          <div className={styles.call}>
            <Reveal as="p" className={styles.step}>
              Primero, respondes al cuestionario.
            </Reveal>
            <Reveal delay={0.07}>
              <pre className={styles.code}>
                <code>{ENTRADA}</code>
              </pre>
            </Reveal>
          </div>
          <Reveal delay={0.14} className={styles.response}>
            <div className={styles.panel} data-ui>
              <p className={styles.panelTitle}>Antes de buscar, las reglas deciden qué normas entran seguro y cuáles no.</p>
              {/* The rules act in front of you: first the strike-throughs draw, then the marks. */}
              <div ref={rulesRef} className={styles.rules} data-draw data-seen={rulesSeen || undefined}>
                <div>
                  <p className={styles.rulesHead}>Descartadas</p>
                  <ul aria-label="Normas descartadas">
                    {DESCARTADAS.map(([n, why], i) => (
                      <li key={n} style={{ '--i': i } as CSSProperties}>
                        <s>{n}</s>
                        <span>{why}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className={styles.rulesHead}>Garantizadas</p>
                  <ul aria-label="Normas garantizadas">
                    {GARANTIZADAS.map(([n, why], i) => (
                      <li key={n} style={{ '--i': DESCARTADAS.length + i } as CSSProperties}>
                        <b>{n}</b>
                        <span>{why}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </Reveal>
        </div>

        <div className={styles.exchange}>
          <div className={styles.call}>
            <Reveal as="p" className={styles.step}>
              Después, busca en 13.756 fragmentos de los textos oficiales.
            </Reveal>
            <Reveal delay={0.07}>
              <p className={styles.quoteIn}>«{EJEMPLO.entrada.descripcion_breve}»</p>
            </Reveal>
          </div>
          <Reveal delay={0.14} className={styles.response}>
            {/* The funnel filters: every bar starts at full width and narrows to its own. */}
            <ol
              ref={funnelRef}
              className={styles.funnel}
              aria-label="Recuperación de fragmentos"
              data-ui
              data-seen={funnelSeen || undefined}
            >
              {EMBUDO.map(([n, label], i) => (
                <li key={n} style={{ '--w': `${100 - i * 14}%`, '--s': (100 - i * 14) / 100, '--i': i } as CSSProperties}>
                  <span className={styles.funnelNum}>{n}</span>
                  <span>{label}</span>
                </li>
              ))}
            </ol>
          </Reveal>
        </div>

        <div className={`${styles.exchange} ${styles.final}`}>
          <div className={styles.call}>
            <Reveal as="p" className={styles.step}>
              Por último, el modelo redacta y se comprueba cada cita.
            </Reveal>
            <Reveal delay={0.07}>
              <pre className={styles.code}>
                <code>{`modelo: ${EJEMPLO.respuesta.llm_model}\ntemperatura: 0\nfragmentos: ${EJEMPLO.respuesta.chunks_utilizados}`}</code>
              </pre>
            </Reveal>
          </div>
          <Reveal delay={0.14} className={styles.response}>
            <div className={styles.panel} data-ui>
              {/* An obligation of the example report, in the report's own words (data/example.ts). */}
              {obligacion && (
                <>
                  <p className={styles.panelTitle}>{obligacion.norma}</p>
                  <blockquote className={styles.quote}>
                    <span className={styles.quoteLabel}>Cita comprobada en el texto oficial</span>
                    <span className={styles.quoteText}>
                      «{obligacion.cita}» — {obligacion.fuente}
                    </span>
                  </blockquote>
                  <p>
                    <b>Interpretación:</b> {obligacion.interpretacion}
                  </p>
                </>
              )}
              <p className={styles.check}>
                {citas.verificadas} de {citas.total} citas comprobadas en el texto oficial. Las otras{' '}
                {citas.total - citas.verificadas} se marcan como no comprobadas.
              </p>
            </div>
          </Reveal>
        </div>

        <Reveal as="p" className={styles.stack}>
          Construido con{' '}
          {STACK.map((t, i) => (
            <span key={t}>
              <span className={styles.nowrap}>{t}</span>
              {i < STACK.length - 1 ? ' · ' : ''}
            </span>
          ))}
        </Reveal>
      </div>
    </section>
  );
}
