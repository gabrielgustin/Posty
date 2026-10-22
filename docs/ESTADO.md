# Estado del proyecto (traspaso de contexto)

> **Leé este archivo primero.** Es lo que una sesión nueva (otra cuenta, otra máquina o un chat nuevo) necesita para seguir sin preguntar de nuevo. Se actualiza al cerrar cada tanda de trabajo. Última actualización: **2026-10-22** (tarde).
> Reglas de trabajo y ahorro de tokens: `CLAUDE.md`. Arquitectura: `docs/ARQUITECTURA.md`. Pasos manuales de Gabriel: `docs/PUESTA-A-PUNTO.md`.

## 1. Qué es y con quién trabajás
- **Posty**: SaaS (Next.js 16 + Supabase) que arma el contenido mensual de redes de un emprendimiento o de un community manager (posts, carruseles, historias, reel). Público: Argentina. Voseo en toda la interfaz.
- **Dueño: Gabriel** (no programador). Se le explica en simple, sin jerga. Decide producto, precios y gastos.
- Reglas que ya dio (no hay que volver a preguntarlas):
  - Cambios **directo a `main`** (Vercel publica solo). Sin ramas ni PR salvo que los pida.
  - **No gastar plata ni tocar producción sin confirmar** (llamadas de IA reales, migraciones en la base real, etc.).
  - **Las claves nunca van por el chat, ni en archivos ni en capturas.** Las carga él en `.env.local` o en Vercel.
  - Los planes los arma **Opus**, lo pesado **Sonnet**, lo sencillo **Haiku** (ver `CLAUDE.md`).
  - Tareas grandes se reparten en tandas paralelas **sin archivos en común**; se verifica una vez al final.

## 2. Infraestructura
| Qué | Dato |
| --- | --- |
| Repositorio | `gabrielgustin/Posty` (GitHub), rama `main` = producción |
| Hosting | Vercel (despliega solo al hacer push a `main`), dominio `posty.com.ar`. Está en Hobby (Gabriel decidió no pasar a Pro por ahora; es de uso no comercial). **A veces los despliegues tardan o no arrancan** (ver trampas) |
| Base y login | Supabase, proyecto `zhsbwjdqwgbugnsdnpdp` (plan gratuito hasta 5 clientes) |
| IA de texto y visión | OpenRouter → Claude Haiku 5.5 (`anthropic/claude-haiku-5.5`). Variable `OPENROUTER_API_KEY` |
| Embeddings | voyage-4 por OpenRouter (fotos por tema y piezas repetidas) |
| Reel animado | fal.ai, Kling 2.5 Turbo Pro (≈ USD 0,70 cada uno). Variable `FAL_KEY` |
| Fondos con IA | fal.ai, Z-Image Turbo (`fal-ai/z-image/turbo`, ≈ USD 0,005 por imagen) |
| Variables | nombres en `.env.example` (valores solo en Vercel y `.env.local`) |
| Cobro | **Mercado Pago** (suscripción mensual automática, credenciales de **producción**). Detalle y operación: `docs/COBRO-MERCADOPAGO.md`. Variables `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`, `SUPABASE_SECRET_KEY` (solo servidor), `CRON_SECRET` |
| Correos | **Resend** (dominio `posty.com.ar` verificado) como SMTP de Supabase; remitente `no-responder@posty.com.ar`; plantillas en `docs/emails/` ya cargadas; «Confirm email» encendido |
| Tarea diaria | `vercel.json`: `/api/cron/suscripciones` a las 09:00 UTC (revisa suscripciones y suspende/activa cuentas) |
| Puertos locales | `pnpm dev` → 3900; vista previa de producción `next start` → **3902** (modo demo: no escribe en la base real) |
| ⚠️ `.env.local` | Apunta a la **base real**. Si se prueba con sesión, se escribe en producción |

Cuentas existentes en la base: `cambel` (Imparable, cuenta de prueba "Red Jurídica") y `posty` (propia). Las dos están en estado `activa`.

## 3. Lo que ya está hecho
- **Panel de clientes** (`/<cuenta>/…`): Calendario, Aprobación, Entrega, Historial, Perfil y **Corrector AI** (URL `/generador`: solo corrige piezas ya creadas; no crea piezas nuevas).
- **Responsive mobile** (2026-10-19): auditoría a 320/360/375/390 px y con fuente agrandada (`docs/AUDITORIA-MOBILE.md`): 0 desbordes, 0 campos <16 px (zoom de iOS), 0 áreas táctiles <40 px. Regla: *reubicar, no achicar* (ver `CLAUDE.md`). Pendiente: probar en un iPhone real y ver la barra fija de Aprobación con piezas a 320 px.
- **Regla de flujo**: el Calendario solo crea piezas y las manda a Aprobación; **solo se aprueba desde Aprobación** (que también abre "Editar diseño"). Ayuda está deshabilitada ("Pronto").
- **"Completar el mes"** en 3 pasos: Tu mes → Propuesta (editable, con historias) → **"¿Cómo querés tus placas?"** (fondos de diseño por estilo, tus fotos, color liso o fondos con IA) → Piezas una por una con progreso en vivo, pieza fija y entera con scroll independiente.
- **Modo ahorro de IA**: sin comparar con piezas anteriores, una sola redacción (el chequeo de cumplimiento siempre corre).
- **Placas** (etapas 1–5 hechas): documento de diseño y contraste, 35+ fondos de código, **editor manual** (portada libre, deshacer/rehacer, volver a la original), "¿Querés cambiar algo?" con patches y antes/después, **fondo con IA** (etapa 5, `/api/fondos`; **todavía sin probar en producción**).
- **Fondos animados gratis** (18) para historias y reels, con descarga de video MP4/WebM desde el navegador.
- **IA**: caché de prompts, pautas aprendidas de los cambios (`lib/ia/pautas.ts`), ejemplos de piezas aprobadas, historias sin repetir tipo, costo real y tokens en `uso_ia`.
- **Cuentas**: eliminar pieza, **Agregar marca** (Multimarcas, `/<cuenta>/marcas/nueva`), recuperar contraseña (`/ingresar/recuperar`; falta configurar Supabase, ver `PUESTA-A-PUNTO.md`), 404 propio.
- **Seguridad y topes** (migración `20261020000000_blindaje_ia.sql`, ya aplicada): ver sección 4.
- **Banco de calidad por rubro**: `scripts/evaluar-rubros.ts` (6 perfiles, 2 meses, métricas y juez con Haiku). Corrida simulada y gratis: `pnpm evaluar:rubros -- --simulado`.
- **Video de presentación** (9:16, 36 s, Remotion): proyecto **fuera del repo**, en `/Users/gabriel/Desktop/Claude/posty-video` (guion en `GUION.md`). Falta la versión 16:9 y el sonido.

- **Registro abierto al público (2026-10-21)**: `ajustes.registro_abierto = true`; `/alta` lo lee con `registro_esta_abierto()`; sin invitación se elige plan y se paga. Con código válido manda la invitación.
- **Cobro con Mercado Pago en producción (2026-10-21)**: suscripción, webhook con firma, tarea diaria, comisión real y neto por cobro, correo de la cuenta de Mercado Pago obligatorio en el Perfil, **baja automática** (pedir la baja y eliminar la cuenta cancelan en Mercado Pago). Probado con un pago real de $1.000. Guía completa: `docs/COBRO-MERCADOPAGO.md`.
- **Interfaz (2026-10-21)**: desplegables propios en lugar del `<select>` del navegador (`components/selector.tsx`, 11 lugares), ventana propia para confirmar (`components/confirmacion.tsx`), menú inferior del celular en una sola fila (entra desde 320 px) y tarjetas del Corrector AI del mismo tamaño y sin fondo.

- **Resumen (2026-10-22)**: sección nueva entre Entrega e Historial (`components/resumen/resumen.tsx`, lógica en `lib/resumen.ts` con pruebas): período, totales por formato, avance de publicadas, «Lo próximo», destacadas (piezas con área `Destacadas`), grilla del perfil, mezcla de temas, semana por semana con el texto para copiar y cómo medir.
- **Piezas con placas ya diseñadas (2026-10-22)**: `contenido.placas` (imágenes en orden) y `contenido.videoListo` (video final). Se dibujan y se descargan tal cual (`PlacaPropia` en `components/piezas/base.tsx`, `placasDe` en `lib/exportar`); no muestran «Editar diseño» ni el asistente. Archivos en el depósito `fotos`, carpeta `posty/plan-lanzamiento/<id de pieza>/`.
- **Plan de lanzamiento de @posty.ok cargado (2026-10-22)**: 44 piezas `posty-lf01…17` (feed), `posty-lr01` (reel con video), `posty-ls01…21` (historias) y `posty-ld1…5` (destacadas), del 21/10 al 27/11, ritmo lun/mié/vie para el feed. Publicadas el 21/10: «Hola. Somos Posty.» y las 5 destacadas. **Pendientes**: «Por qué hicimos Posty» (27/11, falta la historia de Gabriel en el texto) y la historia «Detrás de escena: sumá tu foto» (falta su foto). Las 30 piezas anteriores de `posty` quedaron `descartada` (ids `posty-p01…14`, `h01…14`, `r01`, `r02`). El script de carga no está en el repo (era de un solo uso).

- **Enlace para compartir el Resumen (2026-10-22)**: tarjeta «Compartir este plan» en el Resumen (crear, copiar, cambiar y apagar). Página pública `/compartido/<enlace>` (`app/compartido/[token]/page.tsx`, datos con clave secreta en `lib/resumen-publico.ts`): sin sesión, `noindex`, muestra todo menos las piezas descartadas. Tabla `enlaces_resumen` y funciones `crear_enlace_resumen` / `apagar_enlace_resumen` (migración `20261026000000_enlace_resumen`). El Resumen del panel y la página pública comparten el diseño (`components/resumen/pagina.tsx`): anclas, destacadas, grilla, semana por semana con todas las placas y el texto para copiar. Ojo: una cuenta con slug `compartido` quedaría tapada por esa ruta.
- **Calendario con muchas piezas (2026-10-22)**: cada día muestra hasta 3 piezas (en una línea si hay más de 2) y «+N más» abre la ventana del día (`components/calendario/dia-abierto.tsx`); las descartadas se ocultan salvo con «Ver descartadas».
- **Placas con video (2026-10-22)**: una placa propia puede ser un video (`.mp4`, `.webm`, `.mov`) y se reproduce en silencio y en bucle; la destacada «Ejemplos» de `posty` ya trae sus 2 videos.

- **Recorrido guiado de bienvenida (2026-10-22)**: tour interactivo de 8 pasos que resalta los botones reales del menú (lateral en pantallas grandes, inferior en el celular) y explica Perfil → Calendario → Aprobación → Corrector → Entrega → Resumen. Se abre solo una vez en cuentas en `prueba` con la prueba vigente (campo `recorridoVisto` en el perfil; no se abre si mira la administración) y se repite con «Ayuda: recorrido guiado» (menú lateral) o «Ver el recorrido guiado» en la tarjeta de primeros pasos. Código: `components/recorrido/recorrido.tsx`, pasos y regla en `lib/recorrido.ts` (con pruebas). **Sin ver abrirse solo con una cuenta nueva real**: probar con el próximo alta.
## 4. Base de datos
- Migraciones en `supabase/migrations/`, aplicadas hasta **`20261025000000_registro_publico`** (inclusive; después de `blindaje_ia` vinieron `registro_ia`, `finanzas`, `invitaciones`, `mercadopago` y `registro_publico`). Cada una trae su bloque "Para revertir".
- **Topes: única fuente de verdad en la base**: `privado.tope(plan, estado, perfil, categoria)`. Texto 100 (Constante) / 200 (Imparable); fotos 400; reel 2/mes (Multimarcas solo si contrató reel); fondos IA 20 aceptados y techo 60 intentos. Video, fondos y fotos **no descuentan** del tope de texto.
- Pedidos: `reservar_pedido` (atómico, 30/min por cuenta y 60/min por persona) → `cerrar_pedido` (costo y tokens). Video: `reservar_video`/`marcar_video`/`tomar_video` + tabla `trabajos_video`. Fondos: `reservar_fondo_ia`/`cerrar_fondo_ia`.
- **Estados de cuenta**: `prueba` (cuentas nuevas: texto sí; reels, fondos IA y fotos inteligentes no), `activa`, `suspendida`. Una cuenta por persona (salvo admin y `agregar_marca`). El fin de la prueba (`pruebaHasta`), `marcasContratadas`, `reelMensual` y `grupo` los fija o protege la base (un miembro no puede cambiarlos).
- **Registro cerrado con invitaciones** (migración `20261023000000_invitaciones`, aplicada y probada): tabla `invitaciones` (código `XXXXX-XXXXX`, un solo uso, vence, decide plan/marcas/reel/días de prueba), `crear_cuenta(p_slug, p_plan, p_perfil, p_invitacion)` exige invitación salvo administrador o `ajustes.registro_abierto` (apagado), `validar_invitacion` pública con freno contra adivinar, `crear_invitacion`/`revocar_invitacion`/`fijar_registro_abierto`/`registros_sin_cuenta` solo administración. Pantalla `/admin/invitaciones`; alta con `/alta?inv=CODIGO`. Tests: `supabase/tests/invitaciones.sql` y `blindaje.sql` (ajustado).
- **Registro para el admin** (migración `20261021000000_registro_ia`, aplicada y probada): tablas `errores_ia`, `hitos_cuenta` (mes armado, primera aprobada/publicada, segundo mes, primer cobro; con backfill), `estados_cuenta` (historial de prueba/activa/suspendida); columnas `cuentas.ultima_actividad`, `piezas.creada`, `uso_ia.duracion_ms` y `uso_ia.id_proveedor`; funciones `registrar_error_ia`, `marcar_actividad`, `salud_ia`, y `cerrar_pedido` con 2 parámetros opcionales. Cada pieza guarda `contenido.meta` = `{origen: ia|respaldo, instrucciones: <hash>, modelo}` (`lib/ia/version.ts`). Solo lectura para administración. Tests: `supabase/tests/registro.sql`.
- Pruebas SQL: `supabase/tests/blindaje.sql` (dentro de `BEGIN … ROLLBACK`, no deja nada). **No hay Docker ni Supabase CLI en la Mac de Gabriel**: las migraciones se revisan, se aplican con la herramienta de Supabase y se prueban con ese script.
- `uso_ia` guarda por llamada: operación, modelo, costo real, tokens y persona. Costos reales: texto ≈ USD 0,0006 por pieza; reel ≈ 0,70.

## 5. En curso y pendiente (en este orden)
**Tanda 2 (en curso):**
1. ~~*Calidad por rubro*~~ **Hecho (2026-10-19), falta medirlo con IA real**: `lib/rubros.ts` agrupa los 31 rubros en 7 tipos de negocio con reglas, tono, llamados y fondos propios; `lib/cumplimiento` devuelve alertas con nivel (`bloquea` | `avisa`); tipos de pieza (educa, producto, promo, detrás de escena, comunidad) con posts de 0 a 2 puntos; ejemplos de respaldo neutros fuera del rubro jurídico. En el banco simulado desaparecieron las fugas jurídicas y los falsos positivos de comercio, y Cambel no empeoró. Sin ver en pantalla: cartel amarillo de avisos y post sin puntos.
2. ~~*Costo real en `/admin`*~~ **Hecho (2026-10-19)**: `/admin` lee el gasto real con `resumen_uso_ia` (por categoría, con marca "estimado" si no hay datos) y tiene el botón **"Activar cuenta"** para `prueba` → `activa`. Sin verificar a ojo (requiere sesión de administrador).
3. ~~*Corrida real del banco de calidad*~~ **Hecha (2026-10-19, ≈ USD 0,6 de gasto total)**, 6 perfiles, 2 meses, antes y después de los arreglos, con IA real y juez de Haiku:
   - Largos fuera de formato: **-25 % a -40 %** en los seis perfiles (p. ej. Trama 17 → 10, Cambel 24 → 18).
   - Cumplimiento (juez): sube en 4 de 6 perfiles (Lumi 4,5; Ferrero 4,75; Cordón 4,5). Falsos bloqueos: 0. Las "fugas jurídicas" que aparecían eran la palabra "caso" (falso positivo de la métrica, ya quitada).
   - **Debilidad real que queda: el contenido es genérico.** El juez da ≈ 2,5/5 en *único* y ≈ 2/5 en *sin repetirse* en todos los perfiles ("podría publicarlo cualquier marca del rubro"). Cambel (control) bajó 2,6 → 2,0 en único: mismos motivos, no se debe a los arreglos de rubro.
   - **Mejora de contenido implementada (2026-10-19)**: la propuesta del mes ya no recicla temas, cada pieza exige un *ancla* del negocio y lista de muletillas prohibidas, y ve lo ya escrito en el mes (`mes`, `angulo`). Medida con IA real (6 perfiles): *sin repetirse* 2,11 → 2,46 (2,81 solo publicaciones), temas literales mes1→mes2 = 6 en total, 0 datos inventados; *único* 2,48 → 2,56 y *específico* 3,33 → 3,34 (sin cambio); *estética* −0,23 y *cumplimiento* −0,29 (borde del margen del juez ±0,3). Metas de único ≥ 3,2 **no alcanzadas**: falta material de la marca → siguiente paso: campos de perfil `preguntas`, `proceso`, `errores`, `datos` (opcionales, jsonb) y medir con perfiles enriquecidos.
   - **Siguiente mejora recomendada (Tanda 3B)**: exigir un dato concreto del negocio por pieza (servicio, proceso, zona, diferencial del perfil), ángulos distintos dentro del mes (pasar al modelo los títulos ya usados del mes, no solo la memoria vieja) y pedir al perfil más diferenciales. Medir con `npx pnpm evaluar:rubros` (≈ USD 0,2 por corrida real; correr en tandas de 2 perfiles en **primer plano**: las corridas largas en segundo plano pierden la conexión de red).
**Admin (plan de Opus aprobado el 2026-10-19; decisiones tomadas)**: impuestos = cuota de monotributo como costo fijo + % configurable; costos fijos en partes iguales entre clientes que pagan (Multimarcas = 1, pruebas aparte); dólar de tarjeta cargado a mano por mes; OpenRouter con clave de lectura solo en Vercel y fal **sin** clave Admin (gasto de la factura a mano); juez con botón manual mensual (≈ USD 0,002 por cliente) + pregunta opcional de satisfacción 1–5. Tanda 0 (**registrar datos YA**) hecha. **P1 Finanzas hecha (2026-10-19)**: migración `20261022000000_finanzas` aplicada y probada (tablas `costos_fijos`, `impuestos`, `cotizaciones`; `cobros.comision/impuestos/neto`; función `resumen_uso_ia_mensual`), cálculo puro en `lib/admin/finanzas.ts` (216 pruebas), datos en `lib/admin/finanzas-base.ts` y pantalla `/admin/finanzas` (tarjetas, 12 meses, ganancia por cliente, editores de costos fijos, impuestos y dólar). **Falta que Gabriel cargue sus costos fijos, impuestos y el dólar del mes**, y mirar la pantalla con su sesión de administrador (no se pudo ver con datos reales). Siguen P2 a P5. Siguen: P1 `/admin/finanzas` (ganancia neta = ingresos − comisión − impuestos − IA × dólar − costos fijos prorrateados; migración `finanzas.sql`: costos_fijos, impuestos, cotizaciones, consumo_proveedor), P2 `/admin/proveedores` (conciliación, alertas de gasto), P3 semáforo de salud + embudo + pruebas por vencer, P4 `/admin/calidad` (aprobación a la primera, cambios más pedidos, salud de la IA), P5 juez + cola de revisión + satisfacción. Pantallas y `lib/admin/*.ts` NUEVOS para no chocar con el otro chat que mantiene `/admin`.
**Tanda 3**: ~~emails (Resend + SMTP de Supabase)~~ **hecho (2026-10-21)**; quedan: aviso "tenés piezas por aprobar", aviso previo al primer cobro, tarea programada diaria; volver a evaluar rubros.
**Tanda 4: Mercado Pago (hecha, en producción desde 2026-10-21)**. Todo el detalle (piezas del código, reglas de estado, variables, webhook, trampas de Mercado Pago y cómo operar) está en **`docs/COBRO-MERCADOPAGO.md`**. Resumen: suscripción sin plan asociado, monto siempre calculado en el servidor, primer cobro al fin de la prueba (`start_date = pruebaHasta`), webhook firmado `x-signature`, tarea diaria como red de seguridad, comisión y neto guardados por cobro, baja automática. Probada con un pago real de $1.000 (aprobado, avisos recibidos, comisión $18,89, cancelada).
**Pendiente real de Mercado Pago y del lanzamiento**:
1. **Primer mes gratis con una cuenta nueva**: Mercado Pago acepta `start_date` y fija la primera cobranza ahí, pero no se vio completo (si cobrara ya, cancelar y avisar). Hacer también **un alta real de punta a punta** con un correo nuevo (la cuenta debe quedar en `prueba` con 30 días; al 2026-10-21 nadie se había registrado).
2. **`/admin` → Resumen**: los precios de los planes **no se guardan desde la pantalla** (el guardado usa el cliente del navegador, `guardarAjustesEnBase` en `lib/admin/base.ts`, y falla en silencio, probablemente por RLS; `usar-admin.ts` restaura el valor anterior sin avisar). Arreglo propuesto: avisar el error y pasar el guardado al servidor con la comprobación de administrador de `/admin`. Mientras tanto los precios se cambian por SQL (ver la guía de cobro).
3. **Revisión legal** de términos y privacidad (Gabriel decidió dejarla para después) y **Vercel Hobby** (uso no comercial; subir a Pro cuando haga falta).
4. Revisar que el hito `primer_cobro` de `posty` en `hitos_cuenta` no haya quedado de las pruebas.
5. La comisión de Mercado Pago (`ajustes.comision = 1,89 %`) sale de una sola muestra: confirmarla con los primeros cobros reales.
**Gabriel, a mano** (`docs/PUESTA-A-PUNTO.md`): hechos el 2026-10-21 la URL de redirección y plantillas de email en Supabase, el SMTP con Resend y los límites de gasto en OpenRouter y fal; Vercel Pro lo decidió esperar; falta confirmar la regla de WAF.
**Pruebas reales pendientes** (con su OK de gasto): fondos con IA en una cuenta Imparable activa (hasta 10 intentos, ≈ USD 0,10), caché de prompts, pautas, reel de 5 s (≈ 0,35).
**Lanzamiento cerrado** (hasta el 2026-10-21; hoy el registro está **abierto**): guía en `docs/LANZAMIENTO-CERRADO.md`, útil si se vuelve a cerrar (alta por enlace privado, cobros manuales desde `/admin`). Cambiar contraseña en Perfil → Mis datos **hecho** (pide la actual, cierra otras sesiones; sin probar con sesión real). El registro está cerrado por invitaciones: ver la guía.
**Otros**: video 16:9 y sonido, revisión legal de términos y privacidad, factura electrónica, publicación directa en Instagram (requiere app aprobada por Meta).

## 6. Decisiones ya tomadas (no reabrir sin motivo)
Una app y no monorepo · Supabase en vez de Neon · una base para todas las cuentas · perfil de la marca en `jsonb` · cuenta en la URL · plantillas React exportadas a PNG · Nano Banana Pro descartado por costo (65 % del gasto) · **topes por tipo en la base, no en el servidor** · cuentas nuevas en `prueba` · una cuenta por persona · rubros no regulados avisan en vez de bloquear · Mercado Pago al final. · registro abierto al público sin revisión legal y con Vercel Hobby (Gabriel, 2026-10-21) · baja automática cancelando en Mercado Pago

## 7. Cómo verificar y probar sin gastar
- `pnpm verificar` → lint, pruebas, tipos y build con **salida corta** (usar una sola vez al final de una tanda).
- Vista previa sin escribir en la base: `.claude/launch.json` → `posty-build` (puerto 3902, demo local con la cuenta `cambel` de `data/estudios.json`).
- Banco de calidad gratis: `pnpm evaluar:rubros -- --simulado` → `scripts/salida/informe.md`.
- La IA real **solo** en producción con la cuenta de prueba o con clave de desarrollo, y con confirmación de Gabriel.

## 8. Trampas conocidas
- `.env.local` apunta a producción (ver sección 2).
- Cuentas nuevas quedan en `prueba` hasta que la administración las active (botón en `/admin`).
- Las migraciones se aplican **antes** de desplegar el código que las usa (si falta la migración, las rutas de IA responden 503).
- `/admin` y `components/admin` los trabaja también otro chat; cambios ahí, chicos y quirúrgicos.
- Next.js 16: leer la guía en `node_modules/next/dist/docs/` antes de usar una API.
- **Mercado Pago**: el correo del pagador tiene que ser el de **su cuenta de Mercado Pago** y no se puede pagar con la misma cuenta que cobra; en modo prueba el correo es `test_user_<números de TESTUSER…>@testuser.com`. Nunca abrir el registro con un precio temporal de prueba (cada suscripción queda fija en su monto). Ver `docs/COBRO-MERCADOPAGO.md` §7.
- **Despliegues de Vercel**: el 2026-10-21 dos commits no llegaron a Vercel (la página no cambiaba). Se resolvió con un commit vacío (`git commit --allow-empty`). Para ver si un commit se desplegó: `gh api repos/gabrielgustin/Posty/commits/<sha>/statuses` (contexto `Vercel`). Si el navegador muestra algo viejo, `Cmd+Shift+R`.
- **Vista previa local (`posty-build`)**: si se vuelve a compilar con el servidor corriendo, las páginas salen vacías o con 500 de archivos: parar el servidor, `next build` y arrancar de nuevo. Usa `.env.local` (base real): con sesión escribe en producción.
- **Alta**: el registro abierto lo decide `ajustes.registro_abierto` y la variable `NEXT_PUBLIC_REGISTRO_REAL=1` (ya puesta en Vercel). Cerrar: `update public.ajustes set registro_abierto = false where id = 1;`.
