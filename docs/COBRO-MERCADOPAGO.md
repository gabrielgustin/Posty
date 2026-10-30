# Cobro con Mercado Pago: cómo funciona y cómo operarlo

> Estado al **2026-10-21**: en producción con credenciales reales, probado con un pago real de $1.000 (aprobado, webhook recibido, comisión guardada, baja cancelada). **Sin probar con una cuenta nueva: el primer mes gratis.**
> Resumen del proyecto: `docs/ESTADO.md`. Pasos manuales de Gabriel: `docs/PUESTA-A-PUNTO.md`.

## 1. Qué hace

- **Suscripción mensual automática** (sin plan asociado en Mercado Pago). La persona dueña de la cuenta la autoriza una sola vez con tarjeta; el cobro mensual es automático.
- **Primer mes gratis**: la primera cobranza se fija en el fin de la prueba (`pruebaHasta`, 30 días desde el alta). Si la persona se dio de baja con un período ya pagado y vuelve, el cobro nuevo empieza al terminar ese período (`vigente_hasta`).
- **El monto lo calcula siempre el servidor** (`lib/mp/monto.ts`): precio de Constante o Imparable (`ajustes.precios`, por defecto `PRECIO_PLAN` en `lib/precios.ts`: $30.000 y $45.000) o Multimarcas (`precioCm`: cantidad de marcas y reel). El navegador nunca manda un precio.
- **Baja automática**: «Pedir la baja» y «Eliminar mi cuenta» cancelan la suscripción en Mercado Pago. La cuenta sigue activa hasta el fin del período pagado.
- **Estados de la cuenta**: los decide `lib/mp/estado.ts` (ver §4).
- **Comisión real**: cada cobro aprobado guarda `comision` y `neto` (los lee `/admin/finanzas`).

- **Marca blanca (revendedores, p. ej. `tucontenido.com.ar`)**: sus cuentas (`perfil.revendedor`) nacen `activa`, sin prueba ni suscripción de Mercado Pago; el revendedor les cobra aparte. El Perfil no muestra el cobro ni la baja y `POST /api/mp/suscribir` las rechaza (403). Como no tienen suscripción, la tarea diaria no las toca; la administración las suspende a mano.

## 2. Piezas del código

| Qué | Dónde |
| --- | --- |
| Llamadas a la API de Mercado Pago (solo servidor) | `lib/mp/api.ts` |
| Verificación de la firma `x-signature` | `lib/mp/firma.ts` |
| Estados y reglas de suspensión/activación | `lib/mp/estado.ts` |
| Monto mensual | `lib/mp/monto.ts` |
| Fecha de inicio del cobro | `lib/mp/inicio.ts` |
| Guardar suscripción, cobros y comisión; aplicar el estado a la cuenta | `lib/mp/sincronizar.ts` |
| Comprobar «es la persona dueña de la cuenta» | `lib/mp/acceso.ts` |
| Llamadas desde el navegador | `lib/mp/cliente.ts` |
| Cliente de Supabase con clave secreta (solo servidor) | `lib/supabase/servidor.ts` |
| Crear suscripción (POST) y ver su estado (GET) | `app/api/mp/suscribir/route.ts` |
| Avisos de Mercado Pago (webhook) | `app/api/mp/webhook/route.ts` |
| Baja: cancelar en Mercado Pago | `app/api/mp/baja/route.ts` |
| Tarea diaria (red de seguridad) | `app/api/cron/suscripciones/route.ts` + `vercel.json` (09:00 UTC) |
| Pantalla: campo del correo + botón | `components/perfil/suscripcion.tsx` (Ajustes → Cobro mensual y pantalla de cuenta en pausa) |
| Último paso del alta (`PasoDebito`) y aviso del panel | `components/perfil/suscripcion.tsx`, `components/alta/alta.tsx` (`/alta?paso=debito`), `components/aviso-prueba.tsx`, `lib/mp/aviso.ts` |
| Ventana de confirmar la baja | `components/confirmacion.tsx` |
| Pruebas | `lib/__tests__/mercadopago.test.ts`, `supabase/tests/mercadopago.sql` |

## 3. Base de datos

- Migración `20261024000000_mercadopago`: completa `suscripciones` (monto, correo del pagador, enlace, `vigente_hasta`; una sola suscripción viva por cuenta), crea `eventos_cobro` (registro de avisos recibidos) y la función `registrar_cobro_mp` (un cobro por pago, idempotente; solo la ejecuta el servidor).
- Migración `20261025000000_registro_publico`: función pública `registro_esta_abierto()`.
- `cobros.referencia = 'mp-<id del pago>'`. `cobros.comision` y `cobros.neto` se completan solos desde `/v1/payments/<id>`.

## 4. Reglas de estado de la cuenta (`lib/mp/estado.ts`)

- Un **cobro aprobado** de Mercado Pago en los últimos **35 días** → la cuenta queda `activa`.
- Autorizar la tarjeta durante la prueba **no** activa la cuenta: la activa el primer cobro aprobado.
- Cuenta en `prueba` con la prueba vencida hace más de **3 días** y sin cobro → `suspendida`.
- Cuenta `activa` con suscripción pausada o cancelada y sin cobro al día → `suspendida`.
- Una suspensión puesta a mano desde `/admin` no se deshace sola, aunque haya un cobro al día (se reconoce porque `estados_cuenta.cambiado_por` tiene usuario). La tarea diaria también revisa las cuentas `activa` con suscripción cancelada.
- Cuenta `activa` **sin ninguna suscripción** = cobro manual desde `/admin`: no se toca.
- Las marcas extra del plan Multimarcas (`perfil.grupo`) cambian de estado junto con la cuenta principal.

## 5. Variables de entorno (solo servidor; nunca en el chat ni en archivos)

| Variable | Para qué |
| --- | --- |
| `MP_ACCESS_TOKEN` | Token de Mercado Pago (producción: de la cuenta real) |
| `MP_WEBHOOK_SECRET` | Clave secreta del webhook (cada ambiente de Mercado Pago tiene la suya) |
| `SUPABASE_SECRET_KEY` | Clave secreta de Supabase: se salta la seguridad por fila |
| `CRON_SECRET` | Protege `/api/cron/suscripciones` |
| `MP_EMAIL_PAGADOR_PRUEBA` | **Solo para pruebas**: fuerza el correo del pagador. En producción tiene que estar **borrada** |

Después de cambiar variables en Vercel hay que **redesplegar**. Marcar solo **Production**.

## 6. Webhook

- URL: `https://www.posty.com.ar/api/mp/webhook`. Eventos: *Planes y suscripciones* y *Pagos recurrentes de suscripciones*.
- Se confía solo en la firma; del aviso se toma el tipo y el id, y el estado real se vuelve a pedir a la API.
- Respuestas: `401` firma inválida; `200` ok o recurso que Mercado Pago no conoce (p. ej. «Simular notificación»); `500` error → Mercado Pago reintenta.
- Aunque el webhook falle, el estado se recupera solo: al abrir el Perfil (GET de `/api/mp/suscribir`) y con la tarea diaria.

## 7. Lo aprendido con Mercado Pago (trampas)

- `payer_email` es **obligatorio** y tiene que ser **el correo de la cuenta de Mercado Pago con la que se paga**, que puede ser distinto del de Posty. Por eso el Perfil pide ese correo (campo vacío y obligatorio). Si no coincide: «Tu e-mail no coincide con el de la suscripción».
- **No se puede pagarse a uno mismo**: la cuenta que paga tiene que ser distinta de la que cobra.
- Las suscripciones se pagan con **tarjeta**, no con «Dinero disponible».
- **Modo prueba**: quien cobra y quien paga tienen que ser los dos de prueba (o los dos reales) y del mismo país (Argentina). El correo de un usuario de prueba es `test_user_<números del TESTUSER…>@testuser.com` (el panel no lo muestra). Cuenta vendedora de prueba = dueña de la app y del token.
- En las cuentas de prueba el panel de Webhooks solo muestra el ambiente «Productivo» y los avisos reales de pagos de prueba no llegaron; con las credenciales reales sí llegan. El botón **Simular notificación** sirve para probar la URL.
- Un pago de $1.000 dejó **comisión de $18,89 (1,889 %)** y se acredita ~35 días después. Esa tarifa sale de una sola muestra: `ajustes.comision = 1,89` solo estima los cobros sin comisión cargada.

## 8. Cómo operar

Consultas y cambios en la base (editor SQL de Supabase o la herramienta de Supabase):

```sql
-- Estado de las suscripciones de una cuenta
select estado, monto, email_pagador, vigente_hasta, creada from public.suscripciones where cuenta_id = 'posty' order by creada desc;
-- Cobros de Mercado Pago
select referencia, monto, estado, comision, neto, fecha from public.cobros where referencia like 'mp-%' order by fecha desc;
-- Avisos recibidos
select tipo, recibido, procesado, error from public.eventos_cobro order by recibido desc limit 10;
-- Cambiar el precio de un plan (los precios de /admin no se guardan desde la pantalla, ver ESTADO.md)
update public.ajustes set precios = jsonb_set(precios, '{avanzado}', '45000') where id = 1;
-- Abrir o cerrar el registro al público
update public.ajustes set registro_abierto = true where id = 1;   -- false para cerrar
```

- **Cancelar una suscripción a mano**: `PUT https://api.mercadopago.com/preapproval/<id>` con `{"status":"cancelled"}` y el token (o desde Mercado Pago con la cuenta pagadora). El aviso actualiza Posty.
- **Probar un pago sin gastar**: precio temporal bajo en `ajustes.precios`, suscribirse con **otra** cuenta de Mercado Pago, cancelar y restituir el precio. Nunca abrir el registro con un precio temporal: cada suscripción nueva queda fija en el monto con el que se creó.
- **Si Vercel no despliega un commit** (pasó el 2026-10-21): revisar *Deployments*; un commit vacío (`git commit --allow-empty`) reenvía el aviso a Vercel.

## 9. Pendiente

1. **Primer mes gratis con una cuenta nueva** (Mercado Pago aceptó la fecha de inicio, pero no se vio completo).
2. **`/admin`**: los precios de los planes no se guardan desde la pantalla (falla en silencio al guardar desde el navegador; probablemente RLS). Pasar el guardado al servidor.
3. **Revisión legal** de términos y privacidad, y **Vercel Hobby** (uso no comercial).
4. Revisar que el hito `primer_cobro` de `posty` no haya quedado de las pruebas.
