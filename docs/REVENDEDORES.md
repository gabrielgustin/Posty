# Revendedores (marca blanca)

Un cliente de Posty revende la app a sus propios clientes con su dominio y su nombre. Es el mismo sistema, la misma base y los mismos planes: Gabriel controla esas cuentas desde `/admin` como al resto. Quien usa una cuenta de revendedor no ve nada de Posty.

Primer revendedor: **Tu Contenido**, en `tucontenido.com.ar`.

## Cómo funciona

- **Configuración**: `lib/plataforma.ts` (nombre, dominio y logo de cada revendedor). Sin logo se muestra el nombre escrito y el ícono de `public/plataformas/<id>/icono.svg`.
- **Cuenta**: `perfil.revendedor = "<id>"`. Lo fija solo la administración. La base lo protege (`supabase/migrations/20261028000000_revendedores.sql`): una persona no puede ponérselo ni sacárselo, y las marcas extra heredan el de su cuenta principal.
- **Dominio**: `proxy.ts` reconoce el dominio. En el del revendedor:
  - `/`, `/alta`, `/terminos`, `/privacidad`, `/admin` y recuperar la clave mandan a `/ingresar`.
  - El robots no deja indexar, y no hay sitemap ni imagen de Posty para compartir.
  - El ícono de la pestaña es el del revendedor.
- **Panel**: logo, título y textos con el nombre del revendedor (`components/plataforma.tsx`, `conNombre`). No aparecen el cobro con Mercado Pago, la baja, los WhatsApp de Posty ni la firma "Plan armado con Posty". El enlace para compartir el plan usa su dominio.
- **Cada cuenta en su dominio**: en los dominios reales, una cuenta de revendedor abierta en posty.com.ar se manda a su dominio, y al revés. El administrador las ve en cualquiera. En la compu y en las vistas previas de Vercel no se redirige.
- **Sin mails**: el alta crea el usuario ya confirmado y la clave la cambia la administración. No hay "¿Olvidaste tu contraseña?".

## Operar

1. **Alta**: `/admin` → **Revendedores** → Nueva cuenta (revendedor, plan, marca, email y contraseña). Nace `activa`, sin prueba ni cobro. El revendedor cobra a sus clientes; vos le cobrás al revendedor aparte.
2. **Contraseña olvidada**: misma pantalla → Cambiar contraseña, y se la pasás al revendedor.
3. **Ver y eliminar**: las cuentas de revendedor aparecen en la lista de `/admin` como cualquier cliente, con la columna **Origen** (Posty o el revendedor). En el detalle de cada cuenta, **Eliminar cuenta** la borra con todo lo suyo, cancela antes su suscripción en Mercado Pago (si falla, no borra nada) y borra el usuario si no le quedan otras cuentas. Una cuenta con marcas asociadas (Multimarcas) pide borrar primero esas marcas. No se puede deshacer.
4. **Suspender o reactivar**: igual que cualquier cuenta, desde `/admin`. La pantalla de pausa le dice que hable con quien le dio el acceso.

## Puesta en marcha (una sola vez por revendedor)

1. Vercel → proyecto de Posty → Settings → Domains → agregar `tucontenido.com.ar` y `www.tucontenido.com.ar` (los DNS ya apuntan a Vercel).
2. Supabase → Authentication → URL Configuration → sumar `https://tucontenido.com.ar/**` a las Redirect URLs (por las dudas; el ingreso con contraseña no lo necesita).
3. Aplicar la migración `20261028000000_revendedores.sql` y correr `supabase/tests/revendedores.sql` (tiene que decir "REVENDEDORES OK").
4. Probar en la compu con `http://tucontenido.localhost:3900`.

## Límites conocidos

- Algunos nombres internos dicen "posty" (claves del navegador como `posty:tema`, la cookie de admin). Solo se ven con las herramientas de desarrollador.
- `/admin` (resumen y finanzas) suma estas cuentas como si pagaran el precio de Posty. Falta separarlas si el revendedor paga otro precio.
- Multimarcas no se ofrece en el alta de revendedores (solo Constante e Imparable).
