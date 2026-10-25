@AGENTS.md

# Posty

> **Sesión nueva o cuenta distinta: leé primero `docs/ESTADO.md`** (qué está hecho, qué sigue, decisiones y trampas). Sin eso se gasta contexto redescubriendo.

SaaS por suscripción: planifica y arma el contenido mensual de redes de una marca (posts, carruseles, historias y reels). Los detalles viven en los archivos de "Leer solo si hace falta".

## Reglas críticas

- **Idioma**: español rioplatense en interfaz, comentarios y nombres de código. Sin jerga técnica en la interfaz.
- **Dos marcas, no se mezclan**: Posty (`docs/marca/guia-de-marca.md`, tokens de `app/globals.css`, `public/marca/`) y la de cada cuenta (su perfil, `lib/marca.ts`; solo se ve dentro de las piezas). El texto sobre Coral es siempre Tinta, nunca blanco.
- **Datos**: las pantallas hablan solo con `Repositorio` (`lib/datos`). Modo dual: Supabase con sesión, demo local sin sesión. Nunca leer ni escribir almacenamiento desde un componente.
- **IA**: solo en el servidor (`app/api/*`, `lib/ia`); la clave nunca llega al navegador. Cada llamada exige sesión, cuenta propia y tope mensual.
- **Secretos**: nunca en archivos, memoria ni chat. `.env*` queda fuera de git; los `NEXT_PUBLIC_*` se inlinean al compilar.
- **URLs**: `/` landing, `/alta`, `/ingresar`, `/admin`, `/terminos`, `/privacidad`, `/<cuenta>/…` panel, `/api/…`. No cambiar las existentes sin avisar.
- **Next.js 16**: leer la guía en `node_modules/next/dist/docs/` antes de usar una API.
- **Flujo**: cambios directo a `main` (Vercel publica solo); ramas y PR solo si Gabriel los pide. No tocar producción ni gastar plata sin confirmar.
- **Hecho** = `pnpm verificar` pasa (lint, pruebas, tipos y build).

## Cómo trabajar (para gastar menos)

1. **Un chat por tema y chats cortos**: cada mensaje vuelve a leer toda la conversación. Pasado ~1 hora, muchas respuestas largas o capturas, cerrar con `docs/ESTADO.md` actualizado y seguir en un chat nuevo.
2. **Modelo según la tarea**: planes y decisiones de diseño con **Opus**; implementar con **Sonnet** (el modelo por defecto); búsquedas, lecturas, docs y mecánicas con **Haiku**. Nada de Opus para editar.
3. **Subagentes solo para trabajo grande y paralelo**: cada uno arranca con su propio contexto y suma costo. Pasarles un encargo completo (archivos suyos, archivos prohibidos, criterio de terminado, informe breve) y NO pegar sus informes largos de vuelta al chat. Una sola cosa chica se hace directo.
4. **Salidas cortas**: filtrar con `| tail`, `| grep`, `--reporter=dot`; usar `pnpm verificar` en lugar de correr lint, pruebas y build por separado y leer todo.
5. **Leer lo mínimo**: nada de archivos de más de 300 líneas enteros (`grep`, `offset`, `limit`); no releer lo que ya se editó; no pegar SQL ni código largo en el chat: referirse al archivo.
6. **Navegador**: texto (`read_page`, `find`, `get_page_text`) antes que capturas; capturas pequeñas (`scale` 0,4–0,5) y solo del área que cambió; probar en la demo (puerto 3902).
7. **Verificar al final de la tanda**, no por cada ajuste. **Cambios de texto o estilo**: editar, commitear y publicar sin recompilar ni previsualizar.
8. **Responsive: reubicar, no achicar.** Si un texto no entra en su botón o recuadro (celular angosto o texto del sistema agrandado), el grupo reflujo a otra fila, se apila o el botón ocupa todo el ancho; nunca se deja el texto salirse ni se baja de 12 px. Grupos de botones con `flex-wrap`. Probar a 320 / 360 / 390 px y con la fuente en 20 px (`docs/AUDITORIA-MOBILE.md`).
9. **La IA real cuesta**: antes de cualquier llamada paga, decir el costo estimado y esperar el OK. Preferir `--simulado` y la demo.
10. **Mapa antes que búsqueda**: ante una pregunta sobre el código, `graphify query "<pregunta>"` (mapa en `graphify-out/`, ignorado por git; se actualiza con `graphify update .`) antes de buscar archivo por archivo.
11. **Pantallas**: la skill Frontend Design para pantallas nuevas, respetando la guía de marca; Playwright solo para probar interfaces ya terminadas.
12. **Contexto anterior**: `mempalace search "<tema>"` si el palacio está cargado.
13. **Planes**: no ejecutar planes completos sin aprobación de Gabriel.

## Áreas

- Landing y alta: `app/page.tsx`, `components/landing/`, `app/alta/`, `app/ingresar/`, `app/terminos/`, `app/privacidad/`.
- Consola del dueño: `app/admin/`, `components/admin/`, `lib/admin/`.
- Panel de las cuentas: todo lo demás.

## Comandos

```bash
pnpm dev      # http://localhost:3900
pnpm lint
pnpm build
```

Si `pnpm` no responde: `npx pnpm …`.

## Leer solo si hace falta

- Arquitectura y decisiones: `docs/ARQUITECTURA.md`
- Marca: `docs/marca/guia-de-marca.md`
- Esquema y RLS: `supabase/migrations/`
- Límites conocidos: `LIMITACIONES.md`
- Nunca leer enteros: `data/piezas.json`, `pnpm-lock.yaml`, `.next/`
: antes de cualquier llamada paga, decir el costo estimado y esperar el OK. Preferir `--simulado` y la demo.

## Áreas

- Landing y alta: `app/page.tsx`, `components/landing/`, `app/alta/`, `app/ingresar/`, `app/terminos/`, `app/privacidad/`.
- Consola del dueño: `app/admin/`, `components/admin/`, `lib/admin/`.
- Panel de las cuentas: todo lo demás.

## Comandos

```bash
pnpm dev      # http://localhost:3900
pnpm lint
pnpm build
```

Si `pnpm` no responde: `npx pnpm …`.

## Leer solo si hace falta

- Arquitectura y decisiones: `docs/ARQUITECTURA.md`
- Marca: `docs/marca/guia-de-marca.md`
- Esquema y RLS: `supabase/migrations/`
- Límites conocidos: `LIMITACIONES.md`
- Nunca leer enteros: `data/piezas.json`, `pnpm-lock.yaml`, `.next/`
