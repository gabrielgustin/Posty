# Posty · Tu contenido para redes, cada mes

Suscripción mensual que hace el trabajo de un community manager: planifica el mes según el plan, arma cada pieza (posts, carruseles, historias y reels) con la marca del cliente y se la entrega lista para aprobar y publicar. Producción: https://www.posty.com.ar

## Cómo correrla

Necesitás Node 20 o más nuevo.

```bash
pnpm install
pnpm dev      # http://localhost:3900
pnpm lint
pnpm build
```

Si `pnpm` no responde, usá `npx pnpm …`. Sin configurar nada abre la demo local (landing en `/`, panel de ejemplo en `/cambel/calendario`).

## Variables de entorno

Copiá `.env.example` como `.env.local`. Cada variable está explicada ahí: clave de IA, Supabase, registro real, secreto de la consola y cobro. Sin clave de IA se usan los textos de ejemplo.

## Mapa rápido (para no leer todo de cero)

- Landing y alta: `app/page.tsx`, `components/landing/`, `app/alta/`, `app/ingresar/`.
- Panel de cada cuenta: `app/[cuenta]/…`, `components/`, `lib/` (datos solo por `Repositorio` en `lib/datos`).
- Consola del dueño (`/admin`): `app/admin/` (resumen, `clientes/[slug]`, `finanzas`, `invitaciones`), `components/admin/`, `lib/admin/`.
- IA: solo en servidor, `app/api/*` y `lib/ia`.
- Base de datos: `supabase/migrations/` y pruebas en `supabase/tests/`.
- Mapa del código generado con Graphify en `graphify-out/` (no está en git): `graphify update . --force` lo refresca sin gastar cuota.

## Más información

- [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md): cómo está armado, datos, IA, entornos y lo pendiente.
- [`docs/ESTADO.md`](docs/ESTADO.md): **estado actual del proyecto** (qué está hecho, qué falta, trampas). Leer primero.
- [`docs/COBRO-MERCADOPAGO.md`](docs/COBRO-MERCADOPAGO.md): cómo funciona el cobro con Mercado Pago y cómo operarlo.
- [`LIMITACIONES.md`](LIMITACIONES.md): lo que el producto no hace hoy.
- [`docs/marca/guia-de-marca.md`](docs/marca/guia-de-marca.md): la marca de Posty.
- [`CLAUDE.md`](CLAUDE.md): reglas de trabajo del repositorio.
