# Puesta a punto de Posty (lo que se hace a mano)

> **Estado al 2026-10-22** (los casilleros de abajo no se tildaron uno por uno): **hechos** (a) direcciones y plantillas de mail en Supabase, (b) Resend con el dominio verificado, (c) SMTP de Resend en Supabase con «Confirm email» encendido y límites de gasto en OpenRouter y fal (e, f). **Decidido esperar**: Vercel Pro (d). **A confirmar**: regla de límite de pedidos (WAF) y la prueba (g) de recuperar contraseña (se probó el cambio de contraseña por mail y funcionó). Cobro con Mercado Pago: `docs/COBRO-MERCADOPAGO.md`.


Esta guía es para hacer en orden, a mano, en los paneles de cada servicio. Cada paso dice dónde se hace, qué escribir y cómo saber que quedó bien. Si algo no coincide con lo que ves en pantalla, las pantallas cambian: avisá antes de improvisar.

Lo que aparece como **a confirmar** no lo pudimos verificar en la documentación oficial. Confirmalo en el panel antes de tomarlo como cierto.

**Aviso importante: las claves nunca se pegan en chats, archivos ni capturas de pantalla.** Se copian del panel y se pegan directo en el lugar donde van. Si una clave se filtra, se revoca en el panel del servicio y se crea otra.

Convención: en los textos de abajo, `TU_CLAVE_AQUI` y `[clave de API]` son marcadores. Nunca los reemplaces en un chat con el valor real.

---

## (a) Supabase: direcciones y plantillas de mail

**Dónde se hace:** panel de Supabase, proyecto de Posty, menú **Authentication** > **URL Configuration**.

- [ ] **Site URL:** escribir `https://www.posty.com.ar`
  - Cómo sé que quedó bien: el campo muestra exactamente esa dirección, sin barra al final.
- [ ] **Redirect URLs:** agregar `https://www.posty.com.ar/**`
- [ ] (Opcional, para probar en tu compu) agregar también `http://localhost:3900/**`
  - Cómo sé que quedó bien: la lista muestra las dos direcciones y se guardó con el botón **Save**.

**Plantillas de mail:**

- [ ] Ir a **Authentication** > **Email Templates** (a confirmar: el nombre de esta pantalla puede cambiar).
- [ ] Abrir **Reset password**. Borrar el contenido y pegar el HTML de `docs/emails/recuperar-contrasena.html`. Poner como asunto: `Elegí una nueva contraseña para Posty`.
- [ ] Abrir **Confirm signup**. Pegar `docs/emails/confirmar-registro.html`. Asunto: `Confirmá tu cuenta de Posty`.
- [ ] Abrir **Change email address**. Pegar `docs/emails/cambiar-email.html`. Asunto: `Confirmá tu nuevo mail en Posty`.
- [ ] Guardar cada plantilla.
  - Cómo sé que quedó bien: en el mail de prueba del paso (g), el botón lleva a `www.posty.com.ar`, no a `localhost`.

---

## (b) Resend: cuenta, dominio y clave de API

Resend es el servicio que manda los mails. Sirve para que los mails salgan desde `posty.com.ar` y no terminen en spam.

**Dónde se hace:** https://resend.com

- [ ] Crear la cuenta con el mail del negocio. Usar contraseña fuerte y activar la verificación en dos pasos si la ofrece.
  - Cómo sé que quedó bien: entrás al panel de Resend sin errores.
- [ ] Ir a la sección **Domains** (https://resend.com/domains) y agregar `posty.com.ar`.
  - Cómo sé que quedó bien: el dominio aparece en la lista con estado **Pending** (pendiente).
- [ ] Cargar en el DNS del dominio (donde tengas el dominio, por ejemplo NIC Argentina o el proveedor de DNS) los registros que Resend muestra.
  - Qué suelen ser: un registro **SPF**, un registro **DKIM** y, si los pide, un registro **MX** para el envío. Copiá los valores exactos de la pantalla de Resend, no los de esta guía (a confirmar: los nombres exactos de los registros los muestra Resend).
  - **DMARC** (recomendado, no obligatorio): un registro TXT en `_dmarc.posty.com.ar` con un valor como `v=DMARC1; p=none; rua=mailto:[mail de Gabriel]`. Es el que le dice a los proveedores de mail qué hacer con los mails que no pasan la verificación. Arrancá con `p=none` (a confirmar: el valor que te recomiende Resend en su guía de DMARC).
  - Cómo sé que quedó bien: en Resend, el dominio pasa a **Verified** (puede tardar desde unos minutos hasta algunas horas).
- [ ] Ir a **API Keys** y crear una clave nueva, con el permiso de envío (**Sending access**), llamada `posty-produccion`.
  - Qué escribir: el nombre de la clave, nada más.
  - Cómo sé que quedó bien: la clave aparece una sola vez. Copiala y guardala en tu gestor de contraseñas. No la pegues en ningún chat ni archivo.

---

## (c) Supabase: envío de mails con Resend

Hacer este paso **antes** de encender la confirmación de mail.

**Dónde se hace:** Supabase > **Authentication** > **Emails** > **SMTP Settings** (a confirmar: la ruta exacta).

- [ ] Activar **Enable Custom SMTP** y completar:
  - **Host:** `smtp.resend.com`
  - **Port:** `465`
  - **Username:** `resend`
  - **Password:** `[clave de API de Resend]` (la del paso (b))
  - **Sender email:** `no-responder@posty.com.ar`
  - **Sender name:** `Posty`
- [ ] Guardar.
  - Cómo sé que quedó bien: con el botón de prueba o con el mail del paso (g), el mail llega desde `no-responder@posty.com.ar`.
- [ ] Ir a **Rate Limits** (en la misma sección de Authentication) y poner el límite de correos por hora en **30**.
  - Cómo sé que quedó bien: el valor queda guardado en 30. Supabase indica que el valor por defecto con SMTP propio es 30 por hora.
- [ ] **Recién ahora**, ir a **Authentication** > **Sign In / Providers** > **Email** (a confirmar: la ruta) y encender **Confirm email**.
  - Cómo sé que quedó bien: al registrar una cuenta de prueba, llega el mail de confirmación.

---

## (d) Vercel: plan, variables de entorno y límite de pedidos

**Dónde se hace:** https://vercel.com, proyecto de Posty.

**Plan Pro antes de cobrar:**

- [ ] Pasar la cuenta a **Pro** antes de empezar a cobrar.
  - Por qué: el plan Hobby es solo para uso personal y sin fines de lucro. Vercel lo dice así: los proyectos comerciales necesitan Pro o Enterprise. Posty cobra, así que no puede quedarse en Hobby.
  - Cómo sé que quedó bien: en **Settings** > **Billing** (o **Plans**) figura el plan Pro. El precio actual: a confirmar en la página de precios de Vercel.

**Variables de entorno:**

- [ ] Ir a **Settings** > **Environment Variables** (a confirmar: la ruta). Cargar las variables de `.env.example` que ya usás, separadas por entorno:
  - **Production:** las claves reales (OpenRouter de producción, fal.ai de producción, Supabase del proyecto de producción, `POSTY_SECRETO_SESION` nuevo).
  - **Preview:** las claves de desarrollo (paso e y f). Nunca las de producción.
  - Las variables que empiezan con `NEXT_PUBLIC_` se ven en el navegador: no pongas ahí secretos. Las demás son solo del servidor.
  - Cómo sé que quedó bien: cada variable tiene marcado solo el entorno que le corresponde, y el campo del valor aparece oculto.
- [ ] Cuando agregues `RESEND_API_KEY`, `CRON_SECRET`, `SUPABASE_SECRET_KEY`, `MP_ACCESS_TOKEN` o `MP_WEBHOOK_SECRET` (solo cuando el código las use): cargarlas en **Production** y, si hace falta, en **Preview**. `SUPABASE_SECRET_KEY` es **solo servidor**: nunca con prefijo `NEXT_PUBLIC_`.
- [ ] Después de cambiar variables, hacer un **Redeploy** para que tomen efecto.

**Regla de límite de pedidos (WAF Rate Limiting):**

- [ ] Ir al proyecto > **Firewall** > **Configure** > **+ New Rule**.
- [ ] Nombre: `Limite /api`.
- [ ] Condición (**If**): **Path** que **starts with** (empieza con) `/api/`.
- [ ] Acción (**Then**): **Rate Limit**, con el algoritmo **Fixed Window**.
  - **Time Window:** `60s`.
  - **Request Limit:** `60`.
  - **Key:** **IP**.
- [ ] Acción al pasar el límite: primero **Log** durante una semana (solo mide, no bloquea).
  - Cómo sé que quedó bien: en **Firewall**, al elegir la regla, se ve el tráfico que pasaría el límite, sin que nadie quede bloqueado.
- [ ] Después de una semana sin problemas, cambiar la acción a **Default (429)** o **Deny** (bloqueo) y publicar.
  - Cómo sé que quedó bien: si hacés muchos pedidos seguidos desde tu conexión, la respuesta pasa a ser **429** (demasiados pedidos).
- [ ] Publicar los cambios: **Review Changes** > **Publish**.
- Nota: Hobby permite una regla de rate limit por proyecto; Pro permite hasta 40. Con Pro no hay problema.

---

## (e) OpenRouter: claves de IA para texto

**Dónde se hace:** https://openrouter.ai/keys (cuenta de OpenRouter).

- [ ] Crear la clave de **producción**, llamarla `posty-produccion`.
  - Límite de crédito de la clave: **USD 10 por mes** para empezar.
  - Cómo sé que quedó bien: la clave muestra su límite, y el límite no tiene recarga automática.
  - Qué pegar: solo en la variable `OPENROUTER_API_KEY` de **Production** en Vercel.
- [ ] Crear la clave de **desarrollo**, llamarla `posty-desarrollo`, con límite de **USD 2**.
  - Qué pegar: solo en tu archivo `.env.local` de tu compu, nunca en el chat.
- [ ] En la cuenta, **sin recarga automática** (auto-recharge apagado).
- [ ] Activar un aviso de **saldo bajo** si la cuenta lo ofrece (a confirmar: la documentación oficial no confirma que exista esta función; revisá la sección de configuración de la cuenta).
  - Cómo sé que quedó bien: en la configuración de la cuenta, el aviso figura como activado.
- [ ] Probar: generar una pieza en el panel y ver que el uso aparece en la cuenta de OpenRouter.

---

## (f) fal.ai: claves para video

**Dónde se hace:** https://fal.ai/dashboard/keys

- [ ] Crear la clave de **producción** con el nombre `posty-produccion`. Preset recomendado: **API** (cubre las llamadas de generación).
  - Qué pegar: solo en la variable `FAL_KEY` de **Production** en Vercel.
- [ ] Crear la clave de **desarrollo** con el nombre `posty-desarrollo`.
  - Qué pegar: solo en `.env.local` de tu compu.
- [ ] Cargar **crédito prepago chico**, por ejemplo USD 10 para empezar (a confirmar: el monto mínimo y las opciones de pago en el panel de billing).
- [ ] Activar **alertas de gasto** si el panel las ofrece (a confirmar: la documentación oficial no menciona alertas de gasto).
  - Cómo sé que quedó bien: la alerta figura activa en la sección de facturación.
- [ ] Nunca usar la clave con preset **FULL** en la app. Es la que llega a todo.

---

## (g) Probar recuperar contraseña de punta a punta

Hacer esto al final, con una cuenta de prueba (no con tu cuenta real de cliente).

- [ ] Abrir https://www.posty.com.ar/ingresar (a confirmar: la ruta exacta del enlace "olvidé mi contraseña").
- [ ] Pedir recuperar contraseña con la cuenta de prueba.
  - Cómo sé que quedó bien: aparece el mensaje de la app diciendo que se envió el mail. Si no, revisar el paso (c).
- [ ] Revisar la bandeja de entrada y la de spam.
  - Cómo sé que quedó bien: el mail llega en pocos minutos, con el asunto **Elegí una nueva contraseña para Posty**, y figura como remitente `no-responder@posty.com.ar`.
- [ ] Tocar el botón del mail.
  - Cómo sé que quedó bien: el enlace va a `www.posty.com.ar` (no a `localhost`) y te deja elegir una contraseña nueva.
- [ ] Elegir una contraseña nueva y entrar con ella.
  - Cómo sé que quedó bien: entrás al panel con la nueva contraseña.
- [ ] Si algo falla: no reintentar muchas veces (el límite de 30 mails por hora te puede frenar). Anotar qué pasó y avisar.

---

## Lista de verificación final

- [ ] (a) Direcciones y plantillas cargadas en Supabase.
- [ ] (b) Dominio verificado en Resend y clave de API guardada.
- [ ] (c) SMTP de Resend en Supabase, límite de 30 por hora, y **Confirm email** encendido al final.
- [ ] (d) Vercel en Pro, variables por entorno y regla de rate limit publicada (en Log).
- [ ] (e) Claves de OpenRouter con límites, sin recarga automática.
- [ ] (f) Claves de fal.ai con crédito chico y alertas.
- [ ] (g) Recuperar contraseña probado de punta a punta.
