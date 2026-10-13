# Foja · Contenido para estudios jurídicos (demo)

Demo de un sistema que le arma a un estudio jurídico su calendario mensual de publicaciones para redes (posts, carruseles, historias y reels) con su marca. El abogado revisa y aprueba cada pieza antes de que salga.

"Foja" es un nombre provisorio. La demo trae dos estudios cargados: **Cambel** (con su marca pública) y **Estudio Quebracho** (ficticio). Todo el contenido es inventado y nada se publica en redes.

## Cómo correrla

Necesitás Node 20 o más nuevo.

```bash
pnpm install
pnpm dev
```

Abrí http://localhost:3900. Si `pnpm` no te funciona, usá `npx pnpm install` y `npx pnpm dev`.

No hace falta configurar nada: la demo abre con datos de ejemplo y funciona sin internet.

## Conectar la IA de Claude (opcional)

Sin clave, los textos salen de un banco de ejemplos. Para que se redacten en vivo:

1. Creá una clave en https://platform.claude.com.
2. Copiá `.env.example` como `.env.local` y pegá la clave en `ANTHROPIC_API_KEY`.
3. Reiniciá `pnpm dev`.

En el Generador vas a ver "IA conectada". Si la clave falla o no hay conexión, la app avisa y usa el texto de ejemplo, así la demo nunca se queda sin respuesta. Cada pieza generada consume créditos de esa clave.

## Desplegar en Vercel

Importá el repositorio en Vercel; no necesita configuración. Si querés IA en vivo, cargá `ANTHROPIC_API_KEY` en las variables de entorno del proyecto.

## Recorrido sugerido para mostrarla

1. **Aprobación**: la pieza "Indemnización por despido" trae frases prohibidas a propósito. Se ve la alerta y el botón Aprobar bloqueado.
2. **Pedir cambios** en esa pieza: se rehace, pasa el chequeo y se puede aprobar.
3. **Entrega**: descargá la imagen, el ZIP de un carrusel o el video de un reel, y copiá el texto.
4. **Generador**: creá una pieza nueva desde un tema y mandala a aprobación.
5. **Selector de estudio**: pasá a Estudio Quebracho y mirá cómo cambian la marca y el tono.
6. **Perfil**: cambiá un color o la tipografía y volvé al calendario.

Antes de cada reunión: Perfil → "Restaurar datos de ejemplo".

## Cómo está armada

| Carpeta | Qué hay |
| --- | --- |
| `app/[estudio]/…` | Las seis pantallas. Cada estudio tiene su propia dirección (`/cambel/…`). |
| `app/alta` | Lugar reservado para la inscripción de nuevos estudios. |
| `app/api/generar` | Servicio que redacta el contenido de una pieza. |
| `components/piezas` | Plantillas con la marca del estudio (post, carrusel, historia y reel). |
| `components/instagram` | Vista previa de cada pieza como se vería en Instagram. |
| `lib/datos` | Capa de datos. Las pantallas solo usan la interfaz `Repositorio`. |
| `lib/ia` | `generarTexto()` (Claude o ejemplos) y el banco de textos. |
| `lib/cumplimiento` | Reglas del chequeo automático. |
| `lib/exportar` | Descargas en PNG, ZIP y video. |
| `data` | Datos de ejemplo en JSON. |

## Qué es demo y qué falta para producción

| Parte | En la demo | Para producción |
| --- | --- | --- |
| Datos | Arrancan de `data/*.json` y los cambios se guardan en el navegador | Base de datos (Neon o Supabase): escribir otra implementación de `Repositorio` y cambiar una línea en `lib/datos/index.ts` |
| Usuarios | No hay ingreso; cualquiera cambia de estudio con el selector | Cuentas, permisos por estudio y roles (quién genera, quién aprueba) |
| Alta de estudios | Página de aviso en `/alta` | Inscripción, planes y cobro |
| Textos | Claude si hay clave; si no, ejemplos | Clave propia del servicio, control de gasto por estudio |
| Calendario mensual | Viene cargado en los datos de ejemplo | Generación automática del mes a partir del perfil |
| Publicación | No publica: se descarga y se sube a mano | Conexión con Instagram para programar |
| Video | Se graba en el navegador a partir de las escenas | Render en servidor con Remotion (ver `LIMITACIONES.md`) |
| Cumplimiento | Reglas por frases | Segunda revisión con IA y reglas por colegio de abogados |

El detalle de lo que la demo no hace está en [`LIMITACIONES.md`](LIMITACIONES.md).

El contenido es orientativo y no reemplaza el asesoramiento legal.
