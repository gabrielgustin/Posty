# Arquitectura de Posty

Posty es una suscripción mensual que reemplaza el trabajo de un community manager: planifica el mes según el plan, arma cada pieza con la marca del cliente y se la entrega lista para aprobar y publicar. Este documento dice cómo está armado hoy y qué falta.

Estado: en producción en www.posty.com.ar (Vercel + Supabase) con Cambel y la cuenta propia de Posty. El cobro todavía es manual.

## Principios

1. **Una sola aplicación.** Landing, consola del dueño y panel viven en un proyecto de Next.js: un repositorio, un despliegue, un dominio.
2. **Una sola base para todas las cuentas.** Cada fila lleva su `cuenta_id`; el aislamiento lo garantiza la base (RLS), no las pantallas.
3. **La IA solo corre en el servidor** y cada llamada se mide y se atribuye a una cuenta.
4. **Nada se publica sin aprobación humana.** El chequeo de cumplimiento bloquea, no sugiere.
5. **Cualquier rubro.** El modelo, la voz y las reglas dependen de la cuenta, no del código.

## Mapa del repositorio

```
app/
  page.tsx                landing de venta
  alta/  ingresar/        inscripción (plan, marca, pago simulado) e ingreso
  terminos/  privacidad/  legales
  (panel)/[estudio]/      /<cuenta>/perfil|calendario|generador|aprobacion|entrega|historial
  admin/                  consola del dueño (clientes, ajustes, consumo)
  api/generar             redacta una pieza
  api/conversar           un turno del asistente del Generador
components/
  landing/ alta/ admin/   secciones de cada área
  piezas/ instagram/      plantillas con la marca de la cuenta y vista previa tipo Instagram
  <pantalla>/             una carpeta por pantalla del panel
lib/
  datos/                  Repositorio (interfaz) + implementación local y de Supabase
  supabase/               cliente (publicable; no hay clave de servicio en el código)
  ia/                     generarTexto, conversar, acceso (sesión y tope), banco de ejemplos
  admin/                  sesión firmada del dueño, métricas, acceso a la base de la consola
  cumplimiento/           reglas del chequeo, por rubro
  planificador.ts  memoria.ts  precios.ts  tipos.ts  auth.ts  alta.ts
  exportar/               PNG, ZIP y video
data/                     datos de ejemplo de la demo (JSON)
supabase/migrations/      esquema, RLS y funciones
docs/                     este documento y la guía de marca
```

## Marca

Hay dos marcas y no se mezclan:

| | Marca de Posty | Marca de la cuenta |
| --- | --- | --- |
| Es de | la empresa | el cliente (Cambel, etc.) |
| Dónde se ve | toda la interfaz, la landing y los íconos | dentro de las piezas y su vista previa |
| Dónde vive | `docs/marca/`, `public/marca/`, tokens en `app/globals.css` | el perfil de la cuenta |
| Código | clases `bg-coral`, `text-tinta`, `font-titulo` | `lib/marca.ts` (`paleta`, `fuentes`) |

## Rutas

| Ruta | Qué es | Acceso |
| --- | --- | --- |
| `/` | Landing de venta | público |
| `/alta` | Inscripción: cuenta, plan y cobro | público |
| `/ingresar` | Ingreso con email y contraseña | público |
| `/terminos`, `/privacidad` | Legales | público |
| `/<cuenta>/…` | Panel de la cuenta | miembros de esa cuenta |
| `/admin` | Consola del dueño | administrador de Posty (cookie firmada) |
| `/api/…` | Servicios de IA | sesión + cuenta propia + tope mensual |

La cuenta va en el primer segmento de la URL; el alta valida el `slug` contra una lista reservada (`alta`, `api`, `ingresar`, `admin`, etc.).

## Cuentas y datos

**Modo dual** (`lib/datos/index.ts`): con sesión de Supabase usa la base real; sin sesión, o sin base configurada, usa la demo local (`data/*.json` + `localStorage`, claves `posty:v1:*`). Las pantallas solo conocen `Repositorio`.

| Tabla | Contenido |
| --- | --- |
| `cuentas` | `id` (= slug), `plan` (`inicial`/`avanzado`), `estado` (prueba, activa, suspendida), `perfil` jsonb |
| `miembros` | `cuenta_id`, `usuario_id`, `rol` (dueno, editor, aprobador) |
| `piezas` | formato, área, tema, fecha, hora, estado, versión, comentario, `contenido` jsonb |
| `eventos` | historial por cuenta y pieza |
| `memoria` | piezas de más de 3 meses: quedan tema, título y fecha para no repetir contenido; las originales se borran (cron mensual `archivar_piezas`) |
| `uso_ia` | llamadas de IA por cuenta (operación, modelo, costo estimado) |
| `suscripciones`, `cobros` | estado de suscripción y cobros cargados a mano |
| `administradores`, `notas_internas`, `ajustes` | consola del dueño (solo administradores) |

- Funciones: `crear_cuenta` (alta atómica), `uso_del_mes`, `registrar_uso`, `archivar_piezas`. Las de apoyo viven en el esquema `privado`.
- **RLS en todas las tablas**: se ve una fila solo si la persona es miembro de su `cuenta_id` o administradora. Un trigger impide que el cliente cambie su plan o estado.
- No hay clave de servicio en el código: la consola del dueño usa el JWT del administrador y la RLS.
- El plan `community-manager` es solo de la landing y el alta: la cuenta se crea con un `Plan` base y guarda `marcasContratadas` en el perfil.
- Los logos subidos van dentro del perfil (jsonb); no se usa Supabase Storage.

## IA

- `generarTexto()`, `conversar()` y `planificar()` hablan con OpenRouter a través de `lib/ia/openrouter.ts` (Claude Haiku 5.5 por defecto, `OPENROUTER_MODELO_TEXTO` lo cambia) si hay `OPENROUTER_API_KEY`; si no, el banco de ejemplos. Cada llamada registra su costo real en `uso_ia`.
- `lib/ia/acceso.ts` autoriza cada llamada: sesión válida, cuenta propia y no suspendida, tope mensual (Constante 100, Imparable 200). Sin clave de IA, el banco de ejemplos es libre.
- Los topes de video, de fondos con IA y de fotos son propios: no descuentan del tope de texto. Esto se implementa en la migración de blindaje en curso.
- Cada llamada registra en `uso_ia` un costo **estimado por formato**; los tokens reales todavía no se miden.
- El perfil de la marca y la memoria viajan en cada llamada (`lib/ia/perfil.ts`). El chequeo de cumplimiento corre sobre cada pieza.
- La salida del modelo se valida con Zod. El cuerpo de las solicitudes se valida con guardas manuales.

## Planes y cobro

Cupos en `lib/tipos.ts` (`PLANES`): **Constante** (`inicial`: 2 publicaciones y 2 historias por semana) e **Imparable** (`avanzado`: 2 y 3, más 1 reel al mes). **Multimarcas** (varias marcas) se cobra con `precioCm()` en `lib/precios.ts`.

Hoy el cobro y los cambios de plan o bajas son **manuales**: el cliente los pide por WhatsApp o con "Pedir la baja", y el dueño los carga desde `/admin`.

## Entornos

| Entorno | Datos | Para qué |
| --- | --- | --- |
| Local sin sesión | JSON del repo | demo y desarrollo |
| Local, vista previa y producción con sesión | el **mismo** proyecto de Supabase | clientes reales |

`main` es producción (Vercel despliega solo). Cambios por rama y PR con vista previa; la CI (`.github/workflows/ci.yml`) corre lint y build. `respaldo.yml` hace un volcado diario si existe el secreto `SUPABASE_DB_URL`. Las variables están documentadas en `.env.example`.

## Seguridad

- Claves solo en variables de entorno; `.env*` fuera de git. `NEXT_PUBLIC_*` se inlinea al compilar.
- La cookie de administración (`posty_admin`) está firmada con `POSTY_SECRETO_SESION` (obligatoria en producción) y se abre solo tras verificar la fila en `administradores`.
- Autorización siempre en el servidor y en la base; nunca confiar en el `slug` del navegador.
- Datos personales de clientes finales: no se guardan. Solo marcas, textos y piezas.

## Pendiente

1. **Cobro automático** con Mercado Pago Suscripciones y suspensión automática (hoy `cobros` y `suscripciones` se cargan a mano). El **primer mes es gratis**: la cuenta guarda `pruebaHasta` en el perfil y el aviso previo al primer cobro es manual (WhatsApp o email desde `/admin`).
2. **Medir tokens reales** en `uso_ia` y ajustar el costo; límite de pedidos por minuto además del tope mensual.
3. **"Agregar marca"** para el plan Multimarcas en el panel (el contador existe en la landing y el alta).
4. **Emails** transaccionales y recuperación de contraseña (confirmación por email apagada hoy).
5. **Planificación automática** al inicio de cada mes y avisos.
6. **Pruebas automáticas** (hoy se verifica a mano) y revisión legal de términos y privacidad.
7. **Publicación directa en Instagram** (requiere aprobación de la app en Meta).
8. **Video en servidor** con Remotion para un MP4 de calidad completa.
9. Ajustar precios cuando haya impuestos y al pasar a Supabase/Vercel Pro (5 clientes).

## Decisiones tomadas

| Decisión | Por qué |
| --- | --- |
| Una app, no monorepo | Un solo equipo; una sola cosa que desplegar |
| Supabase en vez de Neon | Ingreso y RLS incluidos; menos piezas que mantener |
| Plan gratuito hasta 5 clientes | Con el respaldo diario y el cron se evita la pausa por inactividad; luego Pro |
| Una base para todas las cuentas | El costo no crece con cada cliente y las migraciones son una sola |
| Perfil de la marca en `jsonb` | Evoluciona más rápido que el esquema |
| Cuenta en la URL (`/<cuenta>/…`) | Simple y compatible con subdominio más adelante |
| Plantillas en React exportadas a PNG | La vista previa y el archivo descargado son idénticos |
| Memoria de contenido tras 3 meses | Se libera espacio sin perder el "no repetir" |

## Fotos y reel con IA (plan Imparable y Multimarcas)

- **Texto y visión** (OpenRouter, `lib/ia/openrouter.ts`): Claude Haiku 5.5. Describe cada foto al subirla (`/api/fotos`, `lib/ia/vision.ts`).
- **Embeddings** (voyage-4 por OpenRouter, `lib/ia/similitud.ts`): ordena las fotos de la marca por cercanía al tema y detecta piezas que repiten algo ya publicado (`UMBRAL_REPETIDO`).
- **Video** (fal.ai, `lib/ia/fal.ts`, ruta `/api/medios`): Kling 2.5 Turbo Pro anima una imagen en un clip de 10 s. La imagen es una foto de la marca o, si la pieza no tiene, su fondo sin texto armado en el navegador (`fondoDeMarca`). Es una cola: `crear` envía el trabajo y `estado` lo consulta; al terminar, el clip se sube a la carpeta de la cuenta del bucket `fotos`.
- **Imágenes generadas, solo fondos**: se descartó Nano Banana Pro (fondos y edición de fotos) por costo: era el 65 % del gasto de una cuenta. Hoy solo hay fondos de portada con Z-Image Turbo (fal.ai, `fal-ai/z-image/turbo`, ≤ 1 MP, ≈ USD 0,005 por imagen), revisados con Haiku 5.5 y exclusivos de Imparable. Ruta `/api/fondos`; tope de 20 fondos aceptados al mes y techo de 60 intentos (3× el tope), reservados de forma atómica con `reservar_fondo_ia` (migración `20261016000000_fondos_ia.sql`). Las fotos propias siguen siendo lo que marca la diferencia.
- **Topes**: `TOPE_MENSUAL` (100 pedidos de texto en Constante, 200 en Imparable) y `TOPE_VIDEOS` (2 al mes) en `lib/ia/acceso.ts`, contados con `uso_de_medios_del_mes`. Cada pedido anota su costo en `uso_ia`.
- **Reel**: `contenido.video` guarda el clip; al exportar, `videoDe` lo dibuja de fondo y superpone las escenas sin fondo (`EscenaVertical sobreVideo`).
- **Migración**: `supabase/migrations/20261015000000_medios_con_ia.sql` (bucket con mp4 y función de conteo).
