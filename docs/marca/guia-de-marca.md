# Posty · Guía de marca

Posty es la app que arma el contenido de redes de un emprendimiento para que no haga falta pagarle a un CM todos los meses, y que a la vez les sirve a los CMs para gestionar varios emprendimientos desde un solo lugar. Foco inicial: Argentina.

## 1. Esencia

**Promesa:** tu contenido, sin vueltas.

**Personalidad:** cálida, cercana, práctica y con humor suave. Habla como una compañera de trabajo que sabe de redes, no como un manual de marketing.

**Idea del logo:** un globo de diálogo que sonríe (la publicación con onda) y un punto amarillo de aviso (la notificación, el sol). Es amable, se entiende en un segundo y funciona como ícono de app.

## 2. Logo

| Archivo | Cuándo usarlo |
|---|---|
| `posty-logo-horizontal.svg` | Versión principal sobre fondos claros (web, documentos, firmas). |
| `posty-logo-horizontal-fondo-oscuro.svg` | Sobre Tinta u otros fondos oscuros. |
| `posty-logo-horizontal-blanco.svg` | Sobre Coral, fotos o fondos de color intenso. |
| `posty-logo-horizontal-tinta.svg` | Impresión a un solo color o sobre Sol y Cielo. |
| `posty-logo-vertical.svg` / `-blanco.svg` | Portadas, pósters, lugares cuadrados. |
| `posty-isotipo.svg` / `-blanco.svg` / `-tinta.svg` | Avatares, sellos, cuando el nombre ya está cerca. |
| `posty-icono-app.svg` / `-oscuro.svg` | Ícono de la app, favicon y perfiles de redes. |
| `posty-plancha-de-logos.svg` | Vista general de todas las variantes. |

**Espacio libre:** alrededor del logo, dejá como mínimo el diámetro del punto amarillo.

**Tamaño mínimo:** logo horizontal, 96 px de ancho; isotipo, 24 px de alto.

**Evitá:** estirar o girar el logo, cambiar los colores fuera de las variantes entregadas, ponerle sombras o bordes, usar el logo a color sobre fondos que lo hagan perder contraste.

Los textos del logo ya están convertidos a trazos, así que los SVG se ven igual en cualquier dispositivo sin instalar tipografías.

## 3. Colores

| Color | HEX | RGB | Uso |
|---|---|---|---|
| Coral Posty | `#FF6B4A` | 255, 107, 74 | Color de marca: logo, botones, destacados. |
| Crema | `#FFF6EC` | 255, 246, 236 | Fondo principal. |
| Tinta | `#1F3A34` | 31, 58, 52 | Texto y fondos oscuros. |
| Sol | `#FFC857` | 255, 200, 87 | Acento: avisos, insignias, celebración. |
| Cielo | `#7CC6E8` | 124, 198, 232 | Acento secundario, gráficos, estados informativos. |
| Coral profundo | `#BA4E36` | 186, 78, 54 | Texto o links en coral sobre Crema. |
| Gris texto | `#5B6B66` | 91, 107, 102 | Texto secundario. |
| Borde | `#EADFD0` | 234, 223, 208 | Bordes y separadores. |

**Proporción sugerida:** 60 % Crema, 20 % Tinta, 15 % Coral, 5 % Sol y Cielo.

**Contraste (ratio, mínimo AA: 4,5 en texto normal y 3 en texto grande):**

| Combinación | Ratio | Veredicto |
|---|---|---|
| Tinta sobre Crema | 11,47 | Perfecto para todo texto. |
| Crema sobre Tinta | 11,47 | Perfecto. |
| Tinta sobre Sol | 7,97 | Perfecto. |
| Tinta sobre Cielo | 6,48 | Perfecto. |
| Gris texto sobre Crema | 5,25 | Bien para texto secundario. |
| Coral profundo sobre Crema | 4,64 | Bien para links y texto en coral. |
| Tinta sobre Coral | 4,35 | Solo en botones y textos grandes o en negrita (desde 18 px). |
| Coral sobre Crema | 2,64 | No usar para texto, solo para formas e íconos grandes. |
| Blanco sobre Coral | 2,82 | No usar texto blanco sobre Coral. |

## 4. Tipografía

- **Títulos, botones y logo:** Poppins Bold (Google Fonts, gratuita).
- **Textos largos e interfaz:** Inter, en Regular, Medium y Bold (Google Fonts, gratuita).

Escala sugerida (tamaño / interlineado): 48/56 · 32/40 · 22/32 · 18/28 · 14/20.

En CSS: `font-family: 'Poppins'` para títulos y `font-family: 'Inter'` para el resto. Las variables ya están en `colores/posty-colores.css`.

## 5. Voz y tono

Hablamos en **voseo argentino**, con frases cortas y sin jerga de marketing (nada de "engagement", "KPI" ni "funnel" en la app).

| Momento | Sí | No |
|---|---|---|
| Botón principal | Crear publicación | Generar contenido |
| Acción rápida | Dale, publicá | Proceder a publicar |
| Pantalla vacía | Todavía no armaste nada. ¿Empezamos? | No hay elementos para mostrar. |
| Éxito | ¡Listo! Tu publicación sale mañana a las 10. | Operación completada. |
| Error | Uy, algo falló. Probá de nuevo. | Error 500. |

**Con CMs y agencias** el tono es el mismo, solo cambia el sujeto: "tus clientes", "tus emprendimientos".

**Frases para probar como tagline:**

1. Tu contenido, sin vueltas.
2. Vos emprendés, Posty publica.
3. Tus redes, siempre al día.

## 6. Pendientes antes de lanzar

Una búsqueda web rápida no mostró apps activas con el nombre Posty en redes sociales, pero eso no reemplaza una verificación formal:

1. Buscar "Posty" en el INPI, clases 9 (software), 35 (publicidad) y 42 (servicios tecnológicos), y registrar la marca.
2. Revisar disponibilidad de dominios: posty.com.ar en nic.ar, y posty.app o getposty.com como alternativas.
3. Reservar el usuario en Instagram, TikTok y LinkedIn (si @posty está tomado, probar @posty.app o @getposty).
4. Si más adelante escalan fuera de Argentina, revisar cómo suena y se escribe "Posty" en cada mercado.

## 7. Contenido de esta carpeta

```
Posty-marca/
├── guia-de-marca.md
├── logo/            11 logos en SVG + plancha con todas las variantes
├── colores/         paleta en SVG, tokens .json y variables .css, contrastes
└── tipografia/      muestra de tipografías en SVG
```
