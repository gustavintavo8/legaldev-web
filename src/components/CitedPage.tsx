import { type CSSProperties, Fragment, type ReactNode } from 'react';
import { FRASE_CITADA, GUIA_COOKIES_PAGINA } from '../data/guia-cookies';
import styles from './Hero.module.css';

const [PAGINA, GUIA, CAPITULO, AUTOR] = GUIA_COOKIES_PAGINA.cabecera;

/**
 * The cited sentence, highlighted word by word so the marker sweeps across line
 * breaks. Each word's ink is a CSS animation delayed by its index (--i).
 */
function Highlight() {
  const words = FRASE_CITADA.split(' ');
  return (
    <mark className={styles.mark}>
      {words.map((w, i) => (
        <span key={i}>
          <span className={styles.word}>
            <span className={styles.ink} aria-hidden="true" style={{ '--i': i } as CSSProperties} />
            {w}
          </span>
          {i < words.length - 1 ? ' ' : ''}
        </span>
      ))}
    </mark>
  );
}

interface Props {
  /** Margin note, anchored right under the cited paragraph so it never covers the sentence. */
  note?: ReactNode;
}

/** The page of the official text the cover's quote comes from (data/guia-cookies.ts). */
export default function CitedPage({ note }: Props) {
  return (
    <div className={styles.sheet} data-ui>
      <div className={styles.sheetHead}>
        <span>{PAGINA}</span>
        <span className={styles.sheetTitle}>
          <span className={styles.lang}>{AUTOR}</span>
          {GUIA}
        </span>
        <span>{CAPITULO}</span>
      </div>
      {GUIA_COOKIES_PAGINA.parrafos.map((texto, i) => {
        const cited = texto === FRASE_CITADA;
        return (
          <Fragment key={i}>
            <p className={styles.recital} data-cited={cited || undefined}>
              {cited ? (
                <>
                  {/* The page has more above: the sheet starts at the cited paragraph and says so. */}
                  <span className={styles.omitted}>
                    <span aria-hidden="true">[…]</span>
                    <span className="sr-only">Se omite el texto anterior de la página.</span>
                  </span>{' '}
                  <Highlight />
                </>
              ) : (
                texto
              )}
            </p>
            {cited && note && <div className={styles.anchor}>{note}</div>}
          </Fragment>
        );
      })}
    </div>
  );
}
