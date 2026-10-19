# Lanzamiento cerrado: cómo dar de alta a los primeros clientes

Guía para Gabriel. Voseo, paso a paso, sin código. Última revisión: 2026-10-19.
Todo lo que figura acá se comprobó contra el código y la base; lo que no se pudo comprobar está marcado **a confirmar**.

## 0. Cómo funciona hoy el alta (lo que conviene saber)
- La página `/alta` **solo crea cuentas reales si en Vercel está `NEXT_PUBLIC_REGISTRO_REAL=1`**. Apagada, es una demostración que no guarda nada.
- Cuando el cliente completa el alta: se crea su usuario (email y contraseña), su cuenta queda en estado **`prueba`** y con **30 días gratis** (`pruebaHasta`).
- En `prueba` la cuenta puede **crear y aprobar textos** (hasta 100 pedidos de texto al mes en Constante, 200 en Imparable), pero **no** tiene reels, fondos con IA ni fotos inteligentes. Eso se habilita cuando vos tocás **"Activar cuenta"** en `/admin`.
- Una persona puede tener **una sola cuenta** (el administrador queda exceptuado).
- El cobro es **manual**: lo registrás vos desde el detalle del cliente en `/admin` ("Registrar cobro"; cada cobro cubre 30 días). Mercado Pago se hace al final.
- Hoy **no hay emails automáticos**: ni de bienvenida ni de recuperar contraseña (falta Resend y la configuración de Supabase). Con la confirmación de email apagada, el cliente entra apenas se registra.

## 1. Una sola vez, antes del primer cliente
Marcá cada paso.
- [ ] **Vercel en plan Pro** (el plan gratuito no permite uso comercial).
- [ ] **Límites de gasto**: una clave de OpenRouter de producción con tope de crédito (por ejemplo USD 10 por mes) y lo mismo en fal.ai. Pasos en `docs/PUESTA-A-PUNTO.md`.
- [ ] **Precios en `/admin`**: en el resumen, sección de ajustes, cargá el precio de cada plan, la comisión de cobro y el margen mínimo. En **`/admin/finanzas`** cargá el dólar del mes, tus costos fijos e impuestos.
- [ ] **Prueba completa con un email nuevo** (no el tuyo de administrador): registrate en `/alta` como si fueras un cliente, armá un mes, aprobá una pieza y descargá. Anotá cualquier cosa rara. Después pedime que borre esa cuenta de prueba.
- [ ] **Encender el registro real**: en Vercel → Environment Variables → `NEXT_PUBLIC_REGISTRO_REAL` = `1` (en Production) y **Redeploy**.
- [ ] **Revisar los Términos y la Privacidad** con un profesional antes de cobrar (hoy no los vio un abogado).

## 2. Dar de alta a un cliente (modo recomendado: enlace privado)
Como el registro queda abierto, el "cierre" lo hacés vos: **compartís el enlace solo con quien elegís**, y revisás `/admin` todos los días.

1. **Mandale el enlace de su plan** por WhatsApp:
   - Constante: `https://www.posty.com.ar/alta?plan=inicial`
   - Imparable: `https://www.posty.com.ar/alta?plan=avanzado`
   - Multimarcas (por ejemplo 3 marcas con reel): `https://www.posty.com.ar/alta?plan=community-manager&marcas=3&reel=1`
2. **El cliente completa el alta**: elige o confirma su plan, cuenta de su marca (nombre, rubro, colores, voz), y crea su email y contraseña. Termina en su panel con 30 días gratis. Pedile que **anote la contraseña**: hoy no hay mail para recuperarla.
3. **Aparece en `/admin`** (con tu usuario `gabrielgustinm2@gmail.com`), en "Tus clientes", con la etiqueta **"En prueba"**. Entrá a su detalle y revisá: plan, datos de contacto y perfil.
4. **Escribile** con el botón de WhatsApp del detalle para darle la bienvenida y explicarle los pasos: completar el perfil → "Completar el mes" → aprobar en **Aprobación** → descargar en **Entrega**.
5. **Decidí si lo activás ya**: **"Activar cuenta"** habilita reels, fondos con IA y fotos inteligentes. Para los primeros clientes conviene activarlos desde el día uno si querés que vean todo lo que ofrecés. Costo máximo por cuenta, en el peor caso: unos USD 1,5 al mes (2 reels + fondos).
6. **Cuando termina el mes gratis** (el detalle te avisa la fecha y te marca "coordiná el cobro"), cobrale por tu medio habitual y tocá **"Registrar cobro"**. Si no paga, **"Marcar vencido"** y, si corresponde, **"Dar de baja"** (suspende la cuenta; "Dar de alta" la reactiva).

## 3. Modo alternativo: alta asistida (para quien no quiere hacerlo solo)
Hacés el alta con el cliente en una videollamada o en persona, **con la pantalla compartida: el cliente escribe él mismo su email y su contraseña** y vos completás con él los datos de su marca. Sirve para los primeros 2 o 3 clientes.
⚠️ **Hoy no existe "cambiar contraseña" dentro del panel** (el Perfil no lo tiene), y sin los emails de Supabase configurados tampoco funciona "recuperar contraseña". Por eso **no le pongas una contraseña temporal tuya**: que elija la definitiva. Está anotado como mejora pendiente.

## 4. Rutina para los primeros clientes
- **Todos los días (2 minutos)**: `/admin` → ¿clientes nuevos? ¿alguien en rojo? ¿algún gasto raro?
- **Primeros días de cada mes**: que cada cliente haya hecho "Completar el mes"; escribile a los que no.
- **Cada semana**: `/admin/finanzas` (ganancia neta real) y los costos de OpenRouter y fal contra lo que muestra el admin.
- **Si un cliente se queja de un texto**: que use **Corrector AI** (corrige piezas ya creadas); si es un problema de fondo, anotalo para ajustar las instrucciones.

## 5. Si algo sale mal
| Problema | Qué hacer |
| --- | --- |
| Entra alguien que no invitaste | En `/admin`, "Dar de baja" a esa cuenta. Si se repite, apagá el registro: `NEXT_PUBLIC_REGISTRO_REAL` = `0` y Redeploy |
| El cliente olvidó la contraseña | Mientras no estén los emails, el flujo "¿Olvidaste tu contraseña?" no le llega. Pedime que se la restablezca desde la base, o en Supabase → Authentication → Users → su usuario (**a confirmar** qué opciones de contraseña ofrece tu versión del panel) |
| El gasto de IA sube de golpe | `/admin/finanzas` y el costo por cliente; "Dar de baja" a la cuenta; avisame |
| Un cliente quiere irse | Pedirá la baja desde su Perfil o por WhatsApp; vos "Dar de baja". Para borrar sus datos, pedime que lo haga |
| Algo no carga o da error | Mandame captura y el modelo del teléfono; revisamos `uso_ia`, los errores registrados y los registros de Vercel |

## 6. Lo que todavía no está (y cuándo se suma)
- Cobro automático con Mercado Pago (al final).
- Emails de bienvenida, avisos y recuperar contraseña (Resend; guía en `docs/PUESTA-A-PUNTO.md`).
- **Cambiar contraseña dentro del Perfil** (hoy no existe).
- Pantallas de Proveedores, Salud del cliente y Calidad del admin.
- Revisión legal de Términos y Privacidad.
