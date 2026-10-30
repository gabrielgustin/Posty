# Lanzamiento cerrado: cómo dar de alta a los primeros clientes

Guía para Gabriel. Voseo, paso a paso, sin código. Última revisión: 2026-10-20.
Todo lo que figura acá se comprobó contra el código y la base; lo que no se pudo comprobar está marcado **a confirmar**.

## 0. Cómo funciona hoy el alta
- **Para crear una cuenta hace falta una invitación tuya.** El cierre está en la base de datos (no se puede saltear llamando directo): sin invitación válida, nadie crea una cuenta, solo vos como administrador.
- Cada invitación es **de un solo uso**, vence (7 días por defecto) y **decide el plan, las marcas, el reel y los días de prueba**. El cliente no puede cambiarlos.
- La página `/alta` solo crea cuentas reales si en Vercel está `NEXT_PUBLIC_REGISTRO_REAL=1`. Apagada, es una demostración que no guarda nada.
- El interruptor **"Registro abierto a cualquiera"** (en `/admin/invitaciones`) está **apagado**. No lo enciendas hasta que esté el cobro automático y los emails.
- Al crear la cuenta queda en **`prueba`** con los días gratis de la invitación (30 por defecto). En `prueba` puede crear y aprobar textos, pero **no** tiene reels, fondos con IA ni fotos inteligentes hasta que vos toques **"Activar cuenta"**.
- Una persona puede tener **una sola cuenta** (el administrador queda exceptuado).
- El cobro es **manual** ("Registrar cobro" en el detalle del cliente). Mercado Pago se hace al final.
- Hoy **no hay emails automáticos**. El cliente puede **cambiar su contraseña** en Perfil → Mis datos (pide la actual), pero si la olvida, "recuperar contraseña" no le llega hasta configurar Resend.

## 1. Una sola vez, antes del primer cliente
- [ ] **Vercel en plan Pro** (el plan gratuito no permite uso comercial).
- [ ] **Límites de gasto** en OpenRouter y fal.ai (claves de producción con tope). Pasos en `docs/PUESTA-A-PUNTO.md`.
- [ ] **Límites de registros de Supabase** (Authentication → Rate Limits): dejá los valores bajos. Con el registro cerrado en la base igual puede crearse un usuario sin cuenta, que no sirve para nada; se cuentan en `/admin/invitaciones` ("Registros sin cuenta").
- [ ] **Precios en `/admin`** (ajustes) y en **`/admin/finanzas`** tu dólar del mes, costos fijos e impuestos.
- [ ] **Encender el registro real**: en Vercel → Environment Variables → `NEXT_PUBLIC_REGISTRO_REAL` = `1` (Production) y **Redeploy**. Con las invitaciones esto **ya no abre la puerta a cualquiera**.
- [ ] **Prueba completa con una invitación** (ver el paso 3): creá una invitación para un email nuevo (no el tuyo de administrador), abrila en una ventana privada, armá un mes, aprobá una pieza y descargá. Después pedime que borre esa cuenta de prueba.
- [ ] **Revisar los Términos y la Privacidad** con un profesional antes de cobrar.

## 2. Dar de alta a un cliente
1. Entrá a **`/admin/invitaciones`** (con `gabrielgustinm2@gmail.com`).
2. **Nueva invitación**: elegí el plan (Constante, Imparable o Multimarcas con sus marcas y reel), el email del cliente si querés atarla a él (opcional), cuánto vence (7 días por defecto), los días de prueba (30) y una nota para acordarte quién es.
3. Tocá **"Copiar mensaje de WhatsApp"** y mandáselo al cliente. Trae el enlace `https://www.posty.com.ar/alta?inv=XXXXX-XXXXX` y la fecha de vencimiento.
4. **El cliente** abre el enlace: ve su plan ya fijado, completa los datos de su marca y **elige su email y contraseña** (pedile que la anote). Termina en su panel con los días gratis.
5. **Verificá en `/admin/invitaciones`** que la invitación figure **"Usada por …"** y en **`/admin`** que el cliente aparezca **"En prueba"**.
6. **Escribile** desde el botón de WhatsApp del detalle: perfil → "Completar el mes" → **Aprobación** → **Entrega**.
7. **Decidí si lo activás ya**: **"Activar cuenta"** habilita reels, fondos con IA y fotos inteligentes (costo máximo por cuenta, en el peor caso: unos USD 1,5 al mes).
8. **Cuando termina el mes gratis**: cobrale por tu medio habitual y tocá **"Registrar cobro"**. Si no paga, **"Marcar vencido"** y, si corresponde, **"Dar de baja"** (suspende; **"Dar de alta"** reactiva).

## 3. Si un cliente llega sin invitación o con una que no sirve
| Lo que ve | Qué significa | Qué hacer |
| --- | --- | --- |
| "Posty está en lanzamiento cerrado…" | Abrió `/alta` sin código | Mandale una invitación |
| "Esta invitación venció" | Pasó el plazo | Creá otra y revocá la vieja |
| "Esta invitación ya se usó" | Ya creó su cuenta | Que ingrese desde Iniciar sesión |
| "Ese código no es válido" | Está mal copiado o fue revocada | Revisá el enlace; si hace falta, creá otra |
| "Probaste muchas veces" | El freno contra adivinar códigos | Que espere unos minutos |
| "Esta invitación es para otro email" | La ataste a un email y usó otro | Que use ese email, o creá otra sin email |

## 4. Rutina para los primeros clientes
- **Todos los días (2 minutos)**: `/admin` → ¿clientes nuevos? ¿alguien en rojo? ¿gasto raro? En `/admin/invitaciones`: ¿invitaciones por vencer?
- **Primeros días de cada mes**: que cada cliente haya hecho "Completar el mes".
- **Cada semana**: `/admin/finanzas` y el gasto de OpenRouter y fal contra lo que muestra el admin.
- **Si un cliente se queja de un texto**: que lo corrija con el asistente desde Aprobación (corrige piezas ya creadas).

## 5. Si algo sale mal
| Problema | Qué hacer |
| --- | --- |
| Se filtró un enlace de invitación | En `/admin/invitaciones`, **Revocar** esa invitación y creá otra |
| Apareció una cuenta que no invitaste | No debería poder pasar: avisame y lo revisamos; mientras tanto "Dar de baja" |
| Querés cortar todo ya | `NEXT_PUBLIC_REGISTRO_REAL` = `0` y Redeploy |
| El cliente olvidó la contraseña | Hasta que estén los emails, el "¿Olvidaste tu contraseña?" no le llega: pedime que se la restablezca desde la base |
| El gasto de IA sube de golpe | `/admin/finanzas` y el costo por cliente; "Dar de baja" a la cuenta; avisame |
| Un cliente quiere irse | Pedirá la baja desde su Perfil o por WhatsApp; vos "Dar de baja". Para borrar sus datos, pedime que lo haga |

## 6. Lo que todavía no está
- Cobro automático con Mercado Pago (al final).
- Emails de bienvenida, avisos y recuperar contraseña (Resend; guía en `docs/PUESTA-A-PUNTO.md`).
- Pantallas de Proveedores, Salud del cliente y Calidad del admin.
- Revisión legal de Términos y Privacidad.
- Captcha y alta del lado del servidor (más adelante, si aparecen registros basura).
