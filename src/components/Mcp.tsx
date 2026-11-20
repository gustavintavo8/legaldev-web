import { REPO } from '../data/site';
import styles from './Mcp.module.css';
import Reveal from './Reveal';

// The tool design in legaldev-tfg/capitulos/23-detalle.tex (table tab:det-mcp-herramientas).
const TOOLS = [
  {
    name: 'analizar_proyecto',
    does: 'Analiza tu proyecto y devuelve el informe con sus citas comprobadas.',
    input: 'los 16 campos del cuestionario',
    output: ['informe', 'normativas_detectadas', 'fragmentos', 'citas'],
  },
  {
    name: 'listar_normativas',
    does: 'Lista las 22 normas del índice y la versión del corpus.',
    input: 'nada',
    output: ['normativas', 'corpus_version'],
  },
  {
    name: 'consultar_obligaciones',
    does: 'Devuelve los fragmentos de una norma para tu contexto, sin pasar por el modelo.',
    input: 'normativa y contexto (hasta 500 caracteres)',
    output: ['fragmentos'],
  },
];

export default function Mcp() {
  return (
    <section className={styles.section} aria-labelledby="mcp-title">
      <div className={`wrap ${styles.grid}`}>
        <div className={styles.copy}>
          <Reveal>
            <h2 id="mcp-title" className="title">
              Dentro de tu editor.
            </h2>
          </Reveal>
          <Reveal as="p" delay={0.07} className="lead">
            LegalDev también es un servidor MCP. Tu asistente de código puede usar estas tres herramientas sin salir del
            IDE y recibe el mismo informe con sus citas comprobadas.
          </Reveal>
          {/* In production on the Space since 06/11/2026 (legaldev docs/mcp/README.md, «Estado»). /mcp needs
              a key of its own (MCP_API_KEYS); the author decided it is asked for through an issue. */}
          <Reveal as="p" delay={0.14} className={styles.status}>
            Disponible desde noviembre de 2026
          </Reveal>
          <Reveal as="p" delay={0.21} className={styles.access}>
            Para conectarte al servidor publicado hace falta una clave: pídela{' '}
            <a href={`${REPO}/issues`}>abriendo una issue en el repositorio</a>.
          </Reveal>
        </div>

        <div className={styles.tools}>
          <ul aria-label="Herramientas MCP">
            {TOOLS.map((t, i) => (
              <Reveal as="li" key={t.name} delay={0.1 + i * 0.07} className={styles.tool}>
                <code className={styles.name}>{t.name}</code>
                <p className={styles.does}>{t.does}</p>
                <p className={styles.io}>
                  <span>Recibe {t.input}</span>
                  <span>
                    Devuelve{' '}
                    {t.output.map((o, j) => (
                      <span key={o}>
                        <code>{o}</code>
                        {j < t.output.length - 1 ? ', ' : ''}
                      </span>
                    ))}
                  </span>
                </p>
              </Reveal>
            ))}
          </ul>
          <p className={styles.caption}>Diseño de las herramientas según el capítulo 23 de la memoria.</p>
        </div>
      </div>
    </section>
  );
}
