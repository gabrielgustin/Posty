# Posty · Tu contenido para redes, cada mes

Demo de una aplicación por suscripción que hace el trabajo de un community manager: planifica el mes según el plan contratado, arma cada pieza (posts, carruseles, historias y reels) con la marca del cliente y se la entrega lista para publicar. Una persona de la marca revisa y aprueba cada pieza antes de que salga.

Sirve para cualquier rubro. La demo trae una cuenta cargada, un estudio jurídico: **Cambel** (con su marca pública, plan Imparable). Las cuentas nuevas se crean desde `/alta`. Todo el contenido de ejemplo es inventado y nada se publica en redes.

## Planes

| Plan | Publicaciones | Historias | Reels |
| --- | --- | --- | --- |
| Constante | 2 por semana | 3 por semana | — |
| Imparable | 3 por semana | 4 por semana | 1 por mes |
| Community Manager | Para quien lleva las redes de varias marcas. Está en la landing; el modelo y el panel todavía no lo contemplan |  |  |

Los cupos están en `lib/tipos.ts` (`PLANES`). El calendario muestra cuánto del plan está cubierto y el botón "Completar el mes" genera lo que falta.

## Cómo correrla

Necesitás Node 20 o más nuevo.

```bash
pnpm install
pnpm dev
```

Abrí http://localhost:3900 para ver la landing de venta, o http://localhost:3900/cambel/calendario para entrar al panel. Si `pnpm` no te funciona, usá `npx pnpm install` y `npx pnpm dev`.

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

1. **Perfil de la marca**: es lo primero que completa el cliente. Mostrá la voz (trato, escalas, palabras propias) y cambiá un color o una tipografía para ver cómo cambian las piezas.
2. **Calendario**: el plan, cuánto está cubierto esta semana y "Completar el mes", que genera las piezas que faltan. Tocá una pieza para verla y reprogramarla.
3. **Generador**: pedile una pieza al asistente por chat y ajustala ("hacelo más corto", "pasalo a carrusel", "otro título").
4. **Aprobación**: la pieza "Indemnización por despido" trae frases prohibidas a propósito. Se ve la alerta y Aprobar queda bloqueado hasta pedir cambios.
5. **Entrega**: qué toca publicar hoy y esta semana, con descargas (imagen, ZIP, video) y "Ya la publiqué".
6. **Primeros pasos**: creá una cuenta desde `/alta` y mirá cómo el calendario te guía en 4 pasos hasta la primera descarga.

Antes de cada reunión: Perfil → "Restaurar datos de ejemplo". Las fechas de los ejemplos se acomodan solas alrededor del día en que se cargan.

## Cómo está armada

| Carpeta | Qué hay |
| --- | --- |
| `app/page.tsx` y `components/landing` | La landing de venta (`/`). Los datos que faltan definir (precios, WhatsApp y condiciones) se completan en `components/landing/contenido.ts`. |
| `app/(panel)/[estudio]/…` | Las seis pantallas. Cada cuenta tiene su propia dirección (`/cambel/…`). En el código una cuenta se llama `Estudio`. El grupo `(panel)` no cambia las URLs: sirve para que solo el panel cargue los datos. |
| `app/alta`, `components/alta`, `lib/alta.ts` | Inscripción de punta a punta, solo en el navegador: plan, marca con vista previa, pago simulado y cuenta lista. La cuenta nueva se guarda en este navegador. `procesarPago` (en `lib/alta.ts`) es el único punto a cambiar para cobrar con Mercado Pago. |
| `lib/sitio.ts` | Dominio público (`SITIO`) del que salen los enlaces absolutos, el sitemap y los metadatos. |
| `app/api/generar` | Servicio que redacta el contenido de una pieza. |
| `app/api/conversar` | Servicio del asistente del Generador (un turno de chat). |
| `components/piezas` | Plantillas con la marca del estudio (post, carrusel, historia y reel). |
| `components/instagram` | Vista previa de cada pieza como se vería en Instagram. |
| `lib/datos` | Capa de datos. Las pantallas solo usan la interfaz `Repositorio`. |
| `lib/ia` | `generarTexto()` y `conversar()` (Claude o ejemplos), el perfil que se le pasa a la IA y el banco de textos. |
| `lib/planificador.ts` | Qué falta planificar según el plan y dónde ubicarlo. |
| `lib/memoria.ts` | Memoria de contenido para no repetir piezas. |
| `lib/cumplimiento` | Reglas del chequeo automático, según el rubro. |
| `lib/exportar` | Descargas en PNG, ZIP y video. |
| `data` | Datos de ejemplo en JSON. |

## Qué es demo y qué falta para producción

| Parte | En la demo | Para producción |
| --- | --- | --- |
| Datos | Arrancan de `data/*.json` y los cambios se guardan en el navegador | Base de datos (Neon o Supabase): escribir otra implementación de `Repositorio` y cambiar una línea en `lib/datos/index.ts` |
| Usuarios | Ingreso de demostración; el panel de una cuenta se abre por su dirección | Ingreso, permisos por cuenta y roles (quién genera, quién aprueba) |
| Alta y planes | `/alta` crea la cuenta en el navegador con un pago simulado; el plan se cambia a mano en el Perfil | Guardar la cuenta en la base, cobro real y límites por plan |
| Textos | Claude si hay clave; si no, ejemplos | Clave propia del servicio, control de gasto por estudio |
| Planificación | "Completar el mes" a pedido | Generación automática al inicio de cada mes y avisos al cliente |
| Otros rubros | El modelo y el chequeo los contemplan; los textos de ejemplo son jurídicos | Bancos de ejemplo y reglas por rubro |
| Publicación | No publica: se descarga y se sube a mano | Conexión con Instagram para programar |
| Video | Se graba en el navegador a partir de las escenas | Render en servidor con Remotion (ver `LIMITACIONES.md`) |
| Cumplimiento | Reglas por frases, completas para rubros regulados | Segunda revisión con IA y reglas por jurisdicción |

El detalle de lo que la demo no hace está en [`LIMITACIONES.md`](LIMITACIONES.md). Las decisiones de arquitectura y la hoja de ruta hacia producción están en [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md).
