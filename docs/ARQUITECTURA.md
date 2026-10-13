# Arquitectura de Posty

Posty es una suscripción mensual que reemplaza el trabajo de un community manager: planifica el mes según el plan, arma cada pieza con la marca del cliente y se la entrega lista para aprobar y publicar. Este documento dice cómo está armado hoy, hacia dónde va y por qué.

Estado: demo funcional con datos locales. Lo que sigue en "Hoja de ruta" todavía no existe.

## Principios

1. **Una sola aplicación.** Landing y panel viven en el mismo proyecto de Next.js: un repositorio, un despliegue, un dominio. Se separa solo si el volumen lo pide.
2. **Una sola base para todas las cuentas.** Cada fila lleva su `cuenta_id`; el aislamiento lo garantiza la base (RLS), no el código de las pantallas.
3. **La IA solo corre en el servidor** y cada llamada se mide y se atribuye a una cuenta.
4. **Nada se publica sin aprobación humana.** El chequeo de cumplimiento bloquea, no sugiere.
5. **Cualquier rubro.** El modelo, la voz y las reglas dependen de la cuenta, no del código.

## Mapa del repositorio

```
app/
  layout.tsx              html, fuentes y tema (compartido)
  page.tsx                landing de venta ........................ área Landing
  alta/                   inscripción: plan, marca, pago simulado . panel
  (panel)/                grupo de rutas: no cambia las URLs
    layout.tsx            carga los datos de la cuenta
    [estudio]/            /<cuenta>/perfil|calendario|generador|aprobacion|entrega|historial
  api/generar             redacta una pieza
  api/conversar           un turno del asistente del Generador
components/
  landing/                secciones de la landing ................. área Landing
  piezas/                 plantillas de post, carrusel, historia y reel (las usa también la landing)
  instagram/              vista previa tipo Instagram
  <pantalla>/             una carpeta por pantalla del panel
lib/
  datos/                  Repositorio (interfaz) + implementación local
  ia/                     generarTexto, conversar, perfil de la marca, banco de ejemplos
  cumplimiento/           reglas del chequeo, por rubro
  planificador.ts         qué falta del plan y dónde ubicarlo
  memoria.ts              no repetir contenido
  exportar/               PNG, ZIP y video
  tipos.ts                modelo de dominio y planes
data/                     datos de ejemplo (JSON)
docs/                     este documento
```

Dos áreas con dueños distintos: **Landing** (`app/page.tsx`, `components/landing/`) y **Panel** (todo lo demás). Los archivos compartidos (`app/layout.tsx`, `app/globals.css`, `package.json`, `next.config.ts`) admiten agregados, no cambios que rompan al otro lado.

## Marca

Hay dos marcas y no se mezclan:

| | Marca de Posty | Marca de la cuenta |
| --- | --- | --- |
| Es de | la empresa | el cliente (Cambel, etc.) |
| Dónde se ve | toda la interfaz, la landing y los íconos | dentro de las piezas y su vista previa |
| Dónde vive | `docs/marca/`, `public/marca/`, tokens en `app/globals.css` | el perfil de la cuenta (`data/estudios.json`) |
| Código | clases `bg-coral`, `text-tinta`, `font-titulo` | `lib/marca.ts` (`paleta`, `fuentes`) |

Posty usa Poppins Bold para títulos y botones e Inter para el resto. El botón principal es Coral con texto Tinta; los avisos usan Sol. El modo oscuro usa Tinta como fondo.

## Rutas

| Ruta | Qué es | Acceso (objetivo) |
| --- | --- | --- |
| `/` | Landing de venta | público |
| `/alta` | Inscripción: cuenta, plan y cobro | público |
| `/ingresar` | Ingreso con mail | público |
| `/<cuenta>/…` | Panel de la cuenta | miembros de esa cuenta |
| `/api/…` | Servicios | sesión + cuenta + tope de uso |

La cuenta va en el primer segmento de la URL. Para que nunca choque con una ruta fija, el alta valida el `slug` contra una lista reservada (`alta`, `api`, `ingresar`, `precios`, `ayuda`, `admin`, `app`, `_next`, etc.). Si más adelante el panel pasa a un subdominio (`app.<dominio>`), se resuelve con una reescritura sin tocar las pantallas.

## Cuentas y datos

**Hoy**: `lib/datos/local.ts` parte de `data/*.json` y guarda en el navegador. Las pantallas solo conocen `Repositorio` (`lib/datos/repositorio.ts`).

**Objetivo**: Supabase (Postgres, ingreso y archivos), con una implementación nueva de `Repositorio` y una línea cambiada en `lib/datos/index.ts`.

| Tabla | Contenido |
| --- | --- |
| `cuentas` | `id`, `slug` único, `plan`, `estado` (prueba, activa, suspendida), `perfil` (jsonb con marca, voz, público y contacto) |
| `miembros` | `cuenta_id`, `usuario_id`, `rol` (dueño, editor, aprobador) |
| `piezas` | `cuenta_id`, formato, área, tema, fecha, hora, estado, versión, comentario, `contenido` (jsonb) |
| `eventos` | historial: `cuenta_id`, `pieza_id`, acción, detalle, usuario, fecha |
| `uso_ia` | `cuenta_id`, fecha, operación, modelo, tokens de entrada, salida y caché, costo en USD |
| `suscripciones` | `cuenta_id`, proveedor, id externo, plan, estado, vigente hasta |

- El perfil va en `jsonb` porque cambia seguido; las piezas tienen columnas propias porque se filtran y ordenan.
- **RLS en todas las tablas**: se ve una fila solo si el usuario es miembro de su `cuenta_id`. La clave de servicio se usa únicamente en servidor (IA, webhooks).
- Los logos y las piezas exportadas van a Storage, en una carpeta por cuenta.

## IA

- `generarTexto()` y `conversar()` usan Claude si hay `ANTHROPIC_API_KEY`; si no, el banco de ejemplos. La demo nunca queda sin respuesta.
- El perfil completo de la marca y la memoria de piezas anteriores viajan en cada llamada (`lib/ia/perfil.ts`). Cuanto más completo el perfil, mejor el texto.
- El chequeo de cumplimiento corre sobre cada pieza; si el borrador no pasa, se pide una corrección. Las categorías activas dependen del rubro.
- Salida estructurada validada con Zod. La IA nunca devuelve texto libre que la app tenga que interpretar.

**Control de costo** (por construir): cada llamada guarda en `uso_ia` lo que informa la API y el costo calculado con una tabla de precios en el código. Cada plan tiene un tope mensual de llamadas, con aviso al 80% y freno al 100%. Palancas de ahorro, en orden: caché del perfil y la memoria, API por lotes para "Completar el mes" (50% menos) y modelo más barato para el chat, previa prueba de calidad.

Estimación de costo de IA por cuenta, **sin medir todavía**: unos USD 2 a 3 por mes con Opus 5.5 y la mitad con Sonnet 5.5. Se reemplaza por datos reales apenas exista `uso_ia`.

## Planes y cobro

Los cupos están en `lib/tipos.ts` (`PLANES`): **Constante** (2 publicaciones y 3 historias por semana) y **Imparable** (3 y 4, más 1 reel al mes). Los identificadores internos siguen siendo `inicial` y `avanzado`; solo cambió el nombre que se muestra. El calendario calcula lo que falta con `lib/planificador.ts`.

La landing suma un tercer plan, **Community Manager**, para quien lleva varias marcas. Todavía no es un valor de `Plan`: necesita usuarios con más de una cuenta y una cantidad de marcas incluidas, que no están definidas. Los botones de la landing llevan a `/alta?plan=inicial`, `/alta?plan=avanzado` o `/alta?plan=community-manager`; el alta tiene que aceptar esos tres valores.

Cobro previsto con Mercado Pago Suscripciones: un webhook actualiza `suscripciones` y la `cuenta` pasa a activa o suspendida. Los costos son en dólares y el cobro en pesos: hay que definir si el precio se ajusta cada mes o cada trimestre.

## Entornos

| Entorno | Datos | Para qué |
| --- | --- | --- |
| Local | JSON del repo, sin claves | desarrollo y demos |
| Preview (Vercel) | proyecto Supabase de desarrollo | revisar cambios antes de producción |
| Producción (Vercel) | proyecto Supabase de producción | clientes reales |

`main` es producción. El flujo de trabajo es el de los demás proyectos: cambios chicos directo a `main`, cambios grandes por pull request con su preview. La CI (`.github/workflows/ci.yml`) corre lint y build en cada push.

## Seguridad

- Claves solo en variables de entorno; `.env*` fuera de git y `.env.example` documentado.
- Autorización siempre en el servidor y en la base; nunca confiar en el `slug` que llega del navegador.
- Validar con Zod cada cuerpo que entra por `/api`. Ya se hace en `generar` y `conversar`.
- Límite de pedidos por cuenta en los servicios de IA, además del tope mensual.
- Datos personales de clientes finales: no se guardan. Solo marcas, textos y piezas.

## Hoja de ruta

1. **Validar con clientes reales** usando la demo con una clave de Claude: Cambel y 3 a 5 más, sin cobro automático.
2. **Backend**: proyecto Supabase, esquema y RLS, ingreso por mail, implementación de `Repositorio`, tabla `uso_ia` y topes por plan.
3. **Despliegue**: Vercel conectado al repositorio, dominio propio, variables de entorno.
4. **Cobro**: Mercado Pago Suscripciones y suspensión automática.
5. **Alta autoservicio** en `/alta` (hoy solo front, con pago simulado): guardar la cuenta en la base, cobrar de verdad con `procesarPago` y sumar prueba gratuita.
6. **Planificación automática** al inicio de cada mes y avisos por mail.
7. **Publicación directa en Instagram** (requiere aprobación de la app en Meta; iniciar el trámite temprano).
8. **Video en servidor** con Remotion, para pasar de la grabación en el navegador a un MP4 de calidad completa.

## Decisiones tomadas

| Decisión | Por qué |
| --- | --- |
| Una app, no monorepo | Un solo equipo; una sola cosa que desplegar |
| Supabase en vez de Neon | Ingreso, archivos y RLS incluidos; menos piezas que mantener |
| Una base para todas las cuentas | El costo no crece con cada cliente y las migraciones son una sola |
| Perfil de la marca en `jsonb` | El perfil evoluciona más rápido que el esquema |
| Cuenta en la URL (`/<cuenta>/…`) | Simple y compatible con subdominio más adelante |
| Plantillas en React exportadas a PNG | La vista previa y el archivo descargado son idénticos |
| IA con salida estructurada | El resultado se valida; no hay texto que interpretar |
