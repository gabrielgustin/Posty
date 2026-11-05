# Informe de pruebas previo al lanzamiento (2026-11-04)

Alcance: pruebas automáticas, rutas y respuestas del sitio publicado (solo lectura), recorrido de la demo a 320 px y escritorio, auditoría de la base (Supabase) y de las rutas de `/api`. No se gastó IA real ni se tocaron datos de clientes.

## Lo que está bien
- `pnpm verificar` pasa (lint, tipos, 352 pruebas, build). `pnpm audit --prod`: sin vulnerabilidades conocidas.
- Las 25 rutas de la demo responden 200; a 320 px ninguna pantalla tiene scroll horizontal.
- Las rutas de pago y cron se protegen solas: webhook sin firma → 401, baja sin sesión → 401, cron sin secreto → 401.
- Base: las funciones que el aviso de Supabase marca como llamables (`SECURITY DEFINER`) verifican identidad por dentro; las sensibles (`canjear_descuento`, `registrar_cobro_mp`, `archivar_piezas`) no son ejecutables por usuarios. `validar_invitacion` limita intentos (10 por 10 min por origen).
- `HSTS` activo en producción.

## Fallas y riesgos (ordenados)
1. **Migraciones sin aplicar en producción** (`20261027000000_colores_seguros.sql`, `20261031000000_marca_extra.sql`): son defensas extra en la base; el código ya valida. Las probé como consulta contra una fuente de 400 KB y contra valores malos, y ninguna de las 5 cuentas actuales las viola. El intento de aplicarlas fue bloqueado por permisos: falta tu OK explícito o una regla de permiso.
2. **Faltaban cabeceras de seguridad** (`nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`): agregadas en `next.config.ts` (commit local `298f4f3`, **sin publicar**). Sigue sin CSP a propósito.
3. **Páginas inexistentes responden 200** (`/inexistente`, `/zzz/perfil`, cuentas que no existen): el contenido es correcto pero el estado HTTP debería ser 404. Efecto: Google puede indexar basura; no es grave para el lanzamiento.
4. **Protección contra contraseñas filtradas desactivada** en Supabase Auth (Dashboard → Authentication → Password security). Recomendado activarla.
5. **Política de privacidad incompleta**: no mencionaba fal.ai ni la lectura del sitio. Corregido en `app/privacidad/page.tsx` (**sin publicar**).
6. **`/api/fuentes` es pública y sin límite de ritmo**: solo habla con Google Fonts y valida nombres, pero se puede usar para gastar invocaciones. Bajo riesgo; vigilar en Vercel.
7. **`/api/mp/descuento` sin límite de intentos**: un dueño de cuenta podría probar códigos de descuento. Bajo riesgo; agregar límite por cuenta.
8. Tres claves foráneas sin índice (`invitaciones.cuenta_id`, `suscripciones.descuento_id`, `trabajos_video.uso_id`): irrelevante con 5 cuentas, agregarlas antes de crecer.
9. `robots.txt` permite rastrear `/<cuenta>/…` y `/compartido/…`; conviene `Disallow` si no querés que aparezcan en buscadores.

## No probado (hay que probarlo a mano antes del lanzamiento)
- **Mes gratis con débito automático real** en Mercado Pago con una cuenta nueva (tarjeta, aviso, baja antes de la fecha).
- **IA real**: asistente de corrección, fondos con IA (falta `FAL_KEY` solo en local), lectura de sitio. Todo se probó solo con las reglas de la demo.
- Exportar PNG con tipografías propias o de Google y con el logo real de Grido.
- Cuenta de revendedor de punta a punta (Grido) en `tucontenido.com.ar`.
- Mail de recuperar clave y de invitación en bandeja real (spam).
- Carga: ráfaga de usuarios al mismo tiempo.

## Recomendaciones para que salga bien
1. Congelar funciones nuevas hoy; esta semana solo arreglos.
2. Aplicar las dos migraciones y publicar los commits pendientes (con tu OK).
3. Probar el cobro completo con una cuenta nueva y anotar el resultado en `docs/COBRO-MERCADOPAGO.md`.
4. Poner alertas: error rate de Vercel, tope de gasto de OpenRouter y fal.ai, y aviso de Supabase si se llena el plan gratuito (límite de 5 clientes según el plan actual).
5. Respaldo: activar copias diarias de Supabase (el plan gratuito no las incluye; considerar plan Pro antes de cobrar).
6. Tener una página de estado simple y un mail de soporte visible en la landing.
7. Primer cliente real acompañado: mirá su primera semana en Resumen y Historial antes de abrir al público.
