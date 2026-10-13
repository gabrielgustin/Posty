@AGENTS.md

# Posty

App por suscripción que planifica y arma el contenido mensual de redes de una marca (posts, carruseles, historias y reels). La arquitectura y las decisiones están en `docs/ARQUITECTURA.md`; leelo antes de tocar la estructura.

## Reglas del proyecto

- **Idioma**: interfaz, comentarios y nombres de código en español rioplatense, como el resto del repo. Sin jerga técnica en la interfaz.
- **Áreas**: la landing y el alta (`app/page.tsx`, `components/landing/`, `app/alta/`, `app/ingresar/`, `app/terminos/`, `app/privacidad/`), la consola del dueño (`app/admin/`, `components/admin/`, `lib/admin/`) y el panel de las cuentas (todo lo demás). Si en algún momento vuelven a trabajar dos chats a la vez, cada uno toca solo lo suyo y guarda con rutas explícitas, nunca con `git add -A`.
- **Dos marcas, no se mezclan**: la marca de **Posty** (la empresa: colores, tipografías y logo de la interfaz) está en `docs/marca/guia-de-marca.md`, en los tokens de `app/globals.css` y en `public/marca/`. La marca de **cada cuenta** (Cambel, etc.) es dato del cliente: vive en su perfil (`data/estudios.json`, `lib/marca.ts`) y solo se ve dentro de las piezas y de su vista previa. Nunca usar los colores de una cuenta en la interfaz ni al revés. El texto sobre Coral es siempre Tinta, nunca blanco.
- **Datos**: las pantallas hablan solo con `Repositorio` (`lib/datos`). No se lee ni escribe almacenamiento directo desde un componente.
- **IA**: se llama únicamente desde el servidor (`app/api/*` y `lib/ia`). La clave nunca llega al navegador.
- **URLs**: `/` landing, `/alta` inscripción, `/ingresar` ingreso, `/admin` consola del dueño, `/terminos` y `/privacidad` legales, `/<cuenta>/…` panel, `/api/…` servicios. No cambiar las URLs existentes sin avisar: la landing las usa.
- **Next.js 16**: antes de usar una API, leer la guía correspondiente en `node_modules/next/dist/docs/`.
- **Antes de dar algo por hecho**: `pnpm lint` y `pnpm build` tienen que pasar.

## Comandos

```bash
pnpm install
pnpm dev      # http://localhost:3900
pnpm lint
pnpm build
```

Si `pnpm` no responde, usar `npx pnpm …`.
