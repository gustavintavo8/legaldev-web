import { useReducedMotion } from 'motion/react';
import { OBLIGACION_PORTADA, type Obligacion } from '../data/example';
import CitedPage from './CitedPage';
import styles from './Hero.module.css';

// The signature move runs once at load, when the main thread is busiest, so it
// is plain CSS (Hero.module.css): field 0–0.7 s, sheet from 0.25 s, highlight
// from 0.75 s, margin note at 1.55 s.
export default function Hero({
  onExample,
  obligacion = OBLIGACION_PORTADA,
}: {
  onExample: () => void;
  /** Null when the example report has no such obligation: the sheet goes without its note. */
  obligacion?: Obligacion | null;
}) {
  const reduce = useReducedMotion();
  const goToDemo = () =>
    document.getElementById('demo')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });

  return (
    <header className={styles.hero}>
      <div className={`wrap ${styles.copy}`}>
        <h1 className={styles.headline}>Tu código, frente a la ley.</h1>
        <p className={styles.sub}>
          Describe tu proyecto y LegalDev te orienta sobre lo que te pide el RGPD, la AI Act o la LSSI, y subraya cada cita
          que encuentra en el texto oficial.
        </p>
        <div className={styles.actions}>
          <button type="button" className={styles.primary} onClick={goToDemo}>
            Analizar mi proyecto
          </button>
          <button type="button" className={styles.secondary} onClick={onExample}>
            o ver un informe de ejemplo
          </button>
        </div>
      </div>

      <div className={styles.stage}>
        {/* The shutter: the yellow field opens from the left, then the page arrives on it. */}
        <div className={styles.field} aria-hidden="true" />
        <div className={styles.sheetWrap}>
          <CitedPage
            note={
              // Words of the example report, not of this page: the quote's source as the model
              // wrote it, its reading and what it tells the developer to do (data/example.ts).
              obligacion && (
                <aside className={styles.note}>
                  <p className={styles.noteTitle}>Cita comprobada · {obligacion.fuente}</p>
                  <p>{obligacion.interpretacion}</p>
                  <ul>
                    {obligacion.implementacion.map((paso) => (
                      <li key={paso}>{paso}</li>
                    ))}
                  </ul>
                  <p className={styles.noteSource}>Del informe de ejemplo.</p>
                </aside>
              )
            }
          />
        </div>
      </div>
    </header>
  );
}
