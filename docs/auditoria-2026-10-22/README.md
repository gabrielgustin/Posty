# Auditoría general del 22/10/2026

Informe: https://claude.ai/artifact/SG54S9ikqS8DfN7JvKg1rw (seguridad, rendimiento y accesibilidad, código y pruebas, recorrido funcional).

> Los informes completos de cada auditor (`auditoria-seguridad.md`, `auditoria-rendimiento-accesibilidad.md`, `auditoria-codigo-pruebas.md`) estaban en una carpeta temporal que ya no existe y **no se pudieron copiar**. Lo que sigue es el resumen del informe general; S-07 a S-13, A-04 a A-10 y el resto de los hallazgos bajos solo quedan descritos en una línea.

## Plan por tandas
- **Tanda 1**: C-01, C-04, S-01, F-01.
- **Tanda 2**: S-04, S-05 y C-05, S-02, S-03, S-06.
- **Tanda 3**: rendimiento (R-01, R-02, R-03, R-05), accesibilidad (A-01 a A-10), pruebas y textos (F-02 a F-05).
- Pendiente aparte: C-02 (reembolsos y contracargos), C-03 (cobros rechazados nunca suspenden), C-06 (precio por defecto sin avisar).

## Seguridad (0 críticos, 1 alto, 5 medios, 7 bajos, 2 informativos)
- **S-01 Alto**: los colores del perfil se pegan sin filtrar en un SVG que se inserta como HTML (`lib/fondos/svg.ts`, vía `dangerouslySetInnerHTML` en `components/piezas/fondo.tsx`). Un cliente podría ejecutar código en posty.com.ar, p. ej. al abrir su enlace compartido. Aceptar solo `#rrggbb` y sumar una restricción en la base.
- **S-02 Medio**: `/compartido/<enlace>` envía al navegador el perfil completo y los comentarios internos. Armar una lista mínima en el servidor.
- **S-03 Medio**: faltan CSP, X-Frame-Options, nosniff y Referrer-Policy. `headers()` en `next.config.ts`.
- **S-04 Medio**: se puede borrar la cuenta directo por la API y saltarse la baja en Mercado Pago. Pasar el borrado al servidor.
- **S-05 Medio**: doble clic en «Suscribirme» crea dos suscripciones. Cancelar la pendiente anterior antes de crear otra.
- **S-06 Medio**: registro abierto sin captcha ni protección de contraseñas filtradas; hasta 2,4 GB/mes por cuenta (Supabase gratis: 1 GB).
- S-07 a S-13 (bajos): freno de invitaciones esquivable, clave fija en el acceso demo, dominios sin validar en el video, detalles del webhook, permisos de tabla excesivos, direcciones reservadas incompletas.
- Un enlace compartido inexistente devuelve HTTP 200 con página «404» en vez de un 404 real.
- Verificado: RLS en todas las tablas, monto calculado en servidor, firma del webhook, enlace de 128 bits con noindex, sin claves en el historial, `pnpm audit` limpio. Sin verificar: configuración de Supabase Auth, variables de Vercel, ejecución real de S-01.

## Rendimiento y accesibilidad (6 altos, 9 medios, 10 bajos)
- R-01 12 familias tipográficas en todas las páginas (115 KB de CSS bloqueante). R-02 `jszip` + `html-to-image` (~107 KB) cargados sin necesidad. R-03 cada miniatura dibuja una plantilla de 1080 px; el Resumen no pagina. R-05 video de portada 4,4 MB sin caché.
- A-01 coral de texto grande con contraste 2,64:1. A-02 borde de campos 1,3:1 y foco casi invisible. A-03 los diálogos no atrapan el foco. A-04 a A-10: errores sin vínculo a su campo, texto sobre coral < 4,5:1, toques < 44 px, video decorativo sin pausa, placeholders pálidos.

## Código y pruebas (4 altos, 7 medios, 6 bajos)
- **C-01 Alto**: una cuenta activa dada de baja nunca se suspende (la tarea diaria no revisa suscripciones canceladas y la baja no sincroniza la cuenta).
- C-02 Alto: reembolsos y contracargos no se registran. C-03 Alto: cobros rechazados nunca suspenden (reproducido).
- **C-04 Alto**: una suspensión manual desde `/admin` se deshace sola si hay un cobro reciente (reproducido). Guardar un marcador de suspensión manual.
- C-05 Medio: suscripción pendiente reemplazada queda viva. C-06 Medio: si falla la lectura de precios se cobra el de por defecto sin avisar.
- Sin pruebas: `sincronizar.ts`, `api.ts`, `/api/mp/*`, `/api/cron/*`. Las pruebas SQL cubren 5 de 17 migraciones. Build falló una vez y pasó al repetirlo.

## Recorrido funcional
Alta → armado del mes con IA → aprobación → entrega → Resumen/enlace → baja → eliminar cuenta: todo funcionó.
- **F-01**: el alta promete «débito automático» pero no pide medio de pago; si la persona no se suscribe sola desde el Perfil, la cuenta se suspende al terminar la prueba sin aviso previo.
- F-02 jerga «— ancla: …» en la propuesta. F-03 sugiere reels en cuentas en prueba. F-04 fecha técnica «2026-11-21». F-05 aviso de baja habla de «el mes que ya pagaste» en prueba.

## No se probó
Pago real con Mercado Pago y primer mes gratis con cuenta nueva; panel `/admin`; correos reales; Corrector AI, Historial y Fondos; descarga real de archivos; tablet/escritorio/modo oscuro; LCP/INP/CLS reales.
