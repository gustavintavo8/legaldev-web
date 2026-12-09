import { CONTACT_EMAIL, REPO } from '../data/site';
import { API_BASE } from '../lib/api';
import styles from './Mcp.module.css';
import Reveal from './Reveal';

// The tool design in legaldev-tfg/capitulos/23-detalle.tex (tab:det-mcp-herramientas): table 11.2 of the
// Documentos técnicos, chapter 11 «Diseño: arquitectura y detalle». The file number is not a chapter number.
const TOOLS = [
  {
    name: 'analizar_proyecto',
    does: 'Analiza tu proyecto y devuelve el informe con sus citas comprobadas.',
    input: 'los 16 campos del cuestionario',
    output: ['informe', 'normativas_detectadas', 'fragmentos', 'citas'],
  },
  {
    name: 'listar_normativas',
    does: 'Lista los 22 textos del índice y la versión del corpus.',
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

// The two orders of «Configuración de clientes → Claude Code» in legaldev docs/mcp/README.md,
// with a placeholder where the doc reads an environment variable (%LEGALDEV_API_KEY%, %LEGALDEV_DIR%).
const CMD_HTTP = `claude mcp add --transport http legaldev ${API_BASE}/mcp --header "X-API-Key: TU_CLAVE"`;
const CMD_STDIO = 'claude mcp add legaldev-local -- uv run --directory "<ruta del repositorio>" python -m app.mcp_stdio';
export const MCP_DOC = `${REPO}/blob/main/docs/mcp/README.md`;

// `email` is the contact of the privacy notice (PrivacyNotice.tsx): the same one, never another.
export default function Mcp({ email = CONTACT_EMAIL }: { email?: string | null }) {
  return (
    <section id="mcp" className={styles.section} aria-labelledby="mcp-title">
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
          {/* Review of 21/11/2026, W6: the issue exposes the GitHub user of whoever asks. */}
          <Reveal as="p" delay={0.28} className={styles.access}>
            La issue es pública: cualquiera puede ver tu usuario de GitHub y lo que escribas en ella.
            {email && (
              <>
                {' '}
                Si prefieres que no lo sea, pídela por correo a <a href={`mailto:${email}`}>{email}</a>.
              </>
            )}{' '}
            Qué datos se tratan al darte una clave está en la <a href="#privacidad">información de privacidad</a>.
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
          {/* Not «capítulo 23»: 23-detalle.tex is a file name. The table is 11.2 of the Documentos técnicos. */}
          <p className={styles.caption}>
            Diseño de las herramientas según el diseño de detalle del TFG (tabla 11.2 de los Documentos técnicos).
          </p>
        </div>

        <div className={styles.connect}>
          <div className={styles.connectPart}>
            <h3 className={styles.subtitle}>Conéctalo a Claude Code</h3>
            <p className={styles.access}>Por HTTP, con tu clave en lugar de TU_CLAVE:</p>
            <pre className={styles.cmd}>
              <code>{CMD_HTTP}</code>
            </pre>
            {/* «Modo stdio» of the same doc: the local index (make ingest) and GROQ_API_KEY in .env;
                no key, no Origin and no limits. */}
            <p className={styles.access}>
              O en tu máquina, por stdio, sobre una copia del repositorio. Necesita el índice construido (
              <code>make ingest</code>) y tu propia <code>GROQ_API_KEY</code> en el <code>.env</code>. Así no hace
              falta clave ni hay límites.
            </p>
            <pre className={styles.cmd}>
              <code>{CMD_STDIO}</code>
            </pre>
            {/* «Modo stdio» of the same doc: the first answer took 18 to 73 s on the development laptop, and Claude Code
                2.1.268 waits MCP_TIMEOUT ms (30 000 if unset); the doc suggests 120000. */}
            <p className={styles.access}>
              El arranque por stdio puede tardar más de los 30 s que Claude Code espera por defecto. Si no conecta,
              sube esa espera con la variable de entorno <code>MCP_TIMEOUT</code>, en milisegundos (por ejemplo,
              120000).
            </p>
          </div>
          {/* legaldev 0.5.3: MCP_DAILY_LIMIT=20/day on the Space (since 21/11/2026), only for
              analizar_proyecto, and MCP_TOOLS_RATE_LIMIT=60/minute (default) for every tools/call. */}
          <div className={styles.connectPart}>
            <h3 className={styles.subtitle}>Límites del servidor publicado</h3>
            <ul className={styles.limits} aria-label="Límites por clave">
              <li>20 análisis al día por clave. Solo cuenta analizar_proyecto, también cuando la respuesta sale de la caché.</li>
              <li>60 llamadas por minuto y clave, entre las tres herramientas.</li>
            </ul>
            <p className={styles.access}>
              Al pasar de uno de ellos, el servidor responde 429 y dice cuándo puedes volver a llamar. Los demás
              clientes y todos los detalles están en la{' '}
              <a href={MCP_DOC} target="_blank" rel="noopener">
                documentación del servidor MCP
              </a>
              .
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
