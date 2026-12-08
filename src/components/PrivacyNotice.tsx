import { useEffect, useState } from 'react';
import { AUTOR, CONTACT_EMAIL, REPO } from '../data/site';
import styles from './Footer.module.css';

// Facts from legaldev-tfg/capitulos/20-requisitos.tex (data minimisation item).
// Any change in the backend's processing must be reflected here.
// MCP keys: legaldev app/mcp_guard.py (per-key counters in the process memory,
// under a digest of the key, which identifies nobody) and the user manual
// (31-manual-usuario.tex: the key is asked for in an issue and sent privately).
// The issue is public and outlives the key: revoking it deletes nothing on
// GitHub, so what the author keeps and what stays published are told apart.
// Portability is offered only «cuando proceda»: with legitimate interest as the
// basis it does not apply (art. 20.1.a RGPD).
export default function PrivacyNotice({ email = CONTACT_EMAIL }: { email?: string | null }) {
  const [open, setOpen] = useState(() => typeof window !== 'undefined' && window.location.hash === '#privacidad');

  useEffect(() => {
    const onHash = () => {
      if (window.location.hash === '#privacidad') setOpen(true);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const contact = email ? (
    <a href={`mailto:${email}`}>{email}</a>
  ) : (
    <a href={`${REPO}/issues`} target="_blank" rel="noopener">
      a través de las issues del repositorio
    </a>
  );

  return (
    <details id="privacidad" className={styles.privacy} open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>Información de privacidad</summary>
      <dl className={styles.privacyList}>
        <dt>Responsable</dt>
        <dd>
          {AUTOR}. Contacto: {contact}.
        </dd>
        <dt>Finalidad</dt>
        <dd>
          Generar el informe que pides, desde el formulario o desde el servidor MCP, y limitar el número de consultas
          para proteger el servicio: por dirección IP en la web y por clave en el servidor MCP. Además, la web comprueba
          el estado del servidor al cargar la página, y lo repite durante dos minutos si aún no responde, lo que envía
          tu dirección IP a Hugging Face aunque no envíes el formulario.
        </dd>
        <dt>Base jurídica</dt>
        <dd>
          El interés legítimo (art. 6.1.f del RGPD) del responsable en ofrecer una demostración pública de su Trabajo Fin
          de Grado y en proteger el servicio frente a abusos. Puedes oponerte a través del contacto.
        </dd>
        <dt>Datos</dt>
        <dd>
          El cuestionario que envías, incluida la descripción, y la dirección IP de cada petición. Si pides una clave
          del servidor MCP, también los datos del punto «Claves del servidor MCP».
        </dd>
        <dt>Claves del servidor MCP</dt>
        <dd>
          Si pides una clave, el responsable trata tu usuario de GitHub o el dato de contacto con el que la pides y la
          clave que te asigna, para dártela, aplicar el tope diario de análisis por clave y poder revocarla. Conserva
          la relación entre la clave y quien la pidió hasta que se revoque la clave. Si la pides en una issue, tu
          usuario de GitHub y lo que escribas quedan publicados en GitHub (GitHub, Inc., EE. UU.) y siguen ahí aunque
          se revoque la clave, hasta que se borre la issue; puedes pedir al responsable que la borre a través del
          contacto. El contador diario de cada clave está solo en la memoria del servidor
          y desaparece al reiniciarlo. Los análisis que pidas por MCP siguen el mismo camino que los de la web: el
          cuestionario se envía a Groq y la petición pasa por Hugging Face, en las condiciones del punto «Encargados
          del tratamiento».
        </dd>
        <dt>Encargados del tratamiento</dt>
        <dd>
          Groq, proveedor del modelo de lenguaje (EE. UU.), que puede conservar las entradas y salidas hasta 30 días para
          resolver incidencias o investigar abusos. Hugging Face, que aloja la API (EE. UU.) y registra la IP de cada
          petición. Vercel, que aloja esta web.
        </dd>
        <dt>Conservación</dt>
        <dd>
          LegalDev no almacena los cuestionarios. La respuesta se guarda en una caché en memoria durante una hora,
          asociada a un resumen SHA-256 del cuestionario, y desaparece al reiniciar el servidor.
        </dd>
        <dt>Transferencias internacionales</dt>
        <dd>A EE. UU., a través de los encargados citados.</dd>
        <dt>Derechos</dt>
        <dd>
          Acceso, rectificación, supresión, oposición, limitación y, cuando proceda, portabilidad, a través del
          contacto. También puedes reclamar ante la Agencia Española de Protección de Datos (AEPD, aepd.es).
        </dd>
        <dt>Cookies</dt>
        <dd>Sin cookies propias ni analítica. Las tipografías se sirven desde esta misma web.</dd>
      </dl>
    </details>
  );
}
