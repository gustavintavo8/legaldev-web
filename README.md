# LegalDev web

Demo pública de [LegalDev](https://github.com/gustavintavo8/legaldev), un Trabajo Fin de Grado del GIITIN (EPI Gijón, Universidad de Oviedo). Es una sola página: un formulario con el cuestionario del proyecto que llama a la API del servidor y pinta el informe con sus citas marcadas. También trae un informe de ejemplo que no necesita el servidor.

El informe es orientativo. No es asesoramiento legal.

## Órdenes

```sh
npm ci          # instala las dependencias de package-lock.json
npm run dev     # servidor de desarrollo de Vite
npm test        # pruebas con Vitest y jsdom
npm run build   # comprueba los tipos (tsc --noEmit) y genera dist/
npm run preview # sirve dist/ en el puerto 4173 con las cabeceras de vercel.json
```

Las pruebas no llaman al servidor: simulan `fetch`.

## Arquitectura

- React 19, Vite y TypeScript, con CSS Modules. Sin router: la página no tiene rutas propias, solo anclas (`#demo`, `#mcp`, `#privacidad`…).
- `src/lib/api.ts` habla con la API publicada en `https://gustavintavo8-legaldev.hf.space`: `GET /health` para la línea de estado y `POST /v1/analyze` para el análisis. Los mensajes de error también están ahí.
- `src/lib/markdown.ts` convierte el informe con marked y lo limpia con DOMPurify antes de pintarlo. Solo deja las etiquetas y los atributos de un informe en Markdown, y enlaces relativos o a las fuentes oficiales del corpus. Los títulos del informe bajan un nivel, porque el único `h1` de la página es el de la portada.
- `src/lib/citations.ts` marca cada cita del informe como comprobada o no, con la lista de citas no verificadas que devuelve el servidor.
- `src/data/` guarda el informe de ejemplo, los 22 textos del índice y los datos del sitio.
- Se publica en Vercel desde la rama `master` con `vercel.json`.

## Paridad de `normalize` con el servidor

Para saber qué cita del informe es cada una de las no verificadas, la página normaliza el texto igual que el servidor. `normalize` de `src/lib/citations.ts` copia a mano `_STRIP_RE` y `normalize` de `app/citations.py` del servidor. Aplica NFKC, quita comillas, guiones, espacios, caracteres invisibles, `|` y la barra invertida del saneado, y pasa a minúsculas.

Hay dos diferencias. El servidor usa `casefold()` y la web `toLocaleLowerCase('es')`. Dan distinto en pocos casos, como la «ß», que `casefold()` convierte en «ss». Además, ninguna prueba compara las dos funciones: las de `src/lib/citations.test.ts` fijan el comportamiento del servidor con ejemplos. Si cambia `_STRIP_RE` en el servidor, hay que cambiar `STRIP_RE` aquí. Lo mismo pasa con la lista de dominios oficiales de `src/lib/markdown.ts`, que es la de `tests/_pp18.py` del servidor.

## Cabeceras y CSP

`vercel.json` sirve en todas las rutas estas cabeceras:

```
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self' data:; connect-src 'self' https://gustavintavo8-legaldev.hf.space; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
X-Frame-Options: DENY
```

La página solo carga recursos propios y solo conecta consigo misma y con la API. Por eso `index.html` no lleva estilos ni scripts en línea. El servidor de desarrollo no aplica la CSP, porque React Fast Refresh necesita un script en línea. `npm run preview` sí la aplica, así que es la forma de ver en local lo que bloquearía en producción.

Los ficheros de `/assets/` llevan además `Cache-Control: public, max-age=31536000, immutable`, porque Vite pone un resumen del contenido en cada nombre. No hay reescritura a `index.html`: una ruta que no existe da 404.

`src/securityHeaders.test.ts` comprueba todo esto. Si cambia la CSP, hay que cambiar también esa prueba.

## Licencia

MIT. Ver [LICENSE](LICENSE).
