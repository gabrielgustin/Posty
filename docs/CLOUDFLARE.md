# Cloudflare Workers (OpenNext) — rama `claude/cloudflare`

## Qué se cambió
- `@opennextjs/cloudflare` y `wrangler` agregados; Next subido a 16.5.1 (antes fijo en 16.4.5). `pnpm-workspace.yaml`: `workerd: true` en `allowBuilds`.
- `open-next.config.ts` (caché KV), `wrangler.jsonc` (sin `routes`), `public/_headers`, `.gitignore`, scripts `cf:probar` y `cf:publicar`.
- `custom-worker.js`: reexporta el Worker de OpenNext y agrega `scheduled()`, que llama a `/api/cron/suscripciones` con `Authorization: Bearer CRON_SECRET` (la tarea de `vercel.json`). En `wrangler.jsonc` el Cron Trigger está **desactivado** (`"crons": []`, con la línea para activarlo): activarlo recién cuando se apague el de Vercel. La ruta es segura si corre dos veces.
- `app/opengraph-image.tsx`: en Cloudflare lee la tipografía y el logo desde los archivos públicos (`ASSETS`); en Vercel sigue leyendo del disco. Se sumó una copia de la tipografía en `public/marca/poppins-700.woff`.
- No hay base propia: Supabase va por HTTP, no hizo falta tocar conexiones.

## Qué se probó
- `tsc --noEmit`, 358 pruebas, `next build` y `opennextjs-cloudflare build`: ok.
- `wrangler dev` (modo demo, sin Supabase): landing, alta, ingresar, términos, privacidad, admin, panel de demo, robots, sitemap y `/opengraph-image` (PNG) responden 200; el cron responde 503 sin `CRON_SECRET`, como corresponde.

## No se pudo probar
- Supabase real (sesión, cuentas, invitaciones), IA (OpenRouter/fal: cuestan), Mercado Pago y su aviso (webhook), el cron programado, exportar a ZIP con datos reales.
- `cacheComponents` + `partialPrefetching` sobre OpenNext: compila y renderiza, pero apareció una vez en el registro «Expected the resume to render…» (aviso de React que cae a render en el navegador); no se reprodujo al repetir. Mirar en una vista previa.
- El middleware (`proxy.ts`, Node) está marcado experimental por OpenNext.
- `pnpm audit --prod`: 1 aviso moderado, sin resolver.

## Claves a cargar (solo nombres)
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_REGISTRO_REAL` (estas tres se inlinean al compilar, deben estar al hacer `cf:publicar`), `SUPABASE_SECRET_KEY`, `POSTY_SECRETO_SESION`, `OPENROUTER_API_KEY`, `OPENROUTER_MODELO_TEXTO`, `OPENROUTER_MODELO_EMBEDDINGS`, `OPENROUTER_PRECIO_ENTRADA`, `OPENROUTER_PRECIO_SALIDA`, `FAL_KEY`, `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`, `MP_EMAIL_PAGADOR_PRUEBA`, `CRON_SECRET`.

## Riesgos
- La URL del webhook de Mercado Pago y las de retorno cambian con el dominio: revisar antes de mudar.
- Las llamadas de IA largas (`maxDuration` en Vercel) dependen de los límites de CPU/tiempo de Workers.
