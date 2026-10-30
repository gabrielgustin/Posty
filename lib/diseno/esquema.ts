import { z } from "zod";

// Documento de diseño de una placa: qué fondo lleva, qué colores pisan los de la paleta y dónde va
// cada texto. Se guarda dentro de `piezas.contenido.diseno` (jsonb). Las piezas que no lo tienen se
// dibujan con `disenoPorDefecto`, que reproduce las plantillas de siempre.
// Si el formato cambia de manera incompatible, se sube `v` y se agrega una conversión desde la anterior.

export const VERSION_DISENO = 1;

// Rangos de los valores numéricos. Los usan el esquema, el editor y los pedidos por chat.
export const RANGOS = {
  intensidad: { min: 0, max: 1 },
  escala: { min: 0.25, max: 4 },
  angulo: { min: 0, max: 360 },
  contraste: { min: 0, max: 1 },
  // Posición y ancho, en % del lienzo.
  posicion: { min: 0, max: 100 },
  ancho: { min: 5, max: 100 },
  // Escala relativa al tamaño de la plantilla: 1 es el tamaño de hoy.
  tamano: { min: 0.5, max: 2 },
  // Capa negra encima del fondo para que el texto se lea.
  oscurecer: { min: 0, max: 0.9 },
} as const;

const enRango = (r: { min: number; max: number }) => z.number().finite().min(r.min).max(r.max);

export const ColorHex = z.string().regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "Color inválido");

export const Variante = z.enum(["primario", "secundario", "fondo"]);

// El fondo de hoy: un color de la paleta y el símbolo de la marca como marca de agua.
// `variante` elige cuál de los tres fondos de la marca usa la portada.
// `color` (opcional) es uno de los colores extra de la marca y pisa a la variante.
const FondoClasico = z.object({ tipo: z.literal("clasico"), variante: Variante.optional(), color: ColorHex.optional() });

// Fondo dibujado con código (lib/fondos). `variante` es el color de la marca que domina el fondo:
// de ahí salen los colores de texto de la paleta antes de los ajustes de contraste.
const FondoCodigo = z.object({
  tipo: z.literal("codigo"),
  id: z.string().min(1).max(60),
  variante: Variante.optional(),
  color: ColorHex.optional(),
  params: z.object({
    intensidad: enRango(RANGOS.intensidad),
    escala: enRango(RANGOS.escala),
    angulo: enRango(RANGOS.angulo),
    contraste: enRango(RANGOS.contraste),
  }),
});

// Foto propia de la marca.
const FondoFoto = z.object({ tipo: z.literal("foto"), src: z.string().min(1) });

// Fondo creado con IA. Se guarda cómo se pidió para poder repetirlo o variarlo.
const FondoIA = z.object({
  tipo: z.literal("ia"),
  src: z.string().min(1),
  prompt: z.string().max(2000),
  semilla: z.number().int().nonnegative(),
  fecha: z.string().min(1),
  modelo: z.string().min(1),
});

export const Fondo = z.discriminatedUnion("tipo", [FondoClasico, FondoCodigo, FondoFoto, FondoIA]);

// Colores que pisan los de la paleta. Sin valor, se usa el de la paleta (o el de sobre foto).
export const Colores = z.object({
  texto: ColorHex.optional(),
  acento: ColorHex.optional(),
  suave: ColorHex.optional(),
});

export const Alineacion = z.enum(["izquierda", "centro", "derecha"]);

export const Elemento = z.object({
  x: enRango(RANGOS.posicion),
  y: enRango(RANGOS.posicion),
  ancho: enRango(RANGOS.ancho),
  tamano: enRango(RANGOS.tamano),
  alineacion: Alineacion,
  visible: z.boolean(),
});

export const NOMBRES_ELEMENTOS = ["titulo", "bajada", "area", "puntos", "cierre", "logo"] as const;

// Posición y tamaño de cada texto. La posición libre vale solo para la portada (el post, la primera
// lámina del carrusel o la primera escena de historia y reel); el resto de las láminas toma de acá
// solo el `tamano` de cada elemento, además del fondo y los colores. `visible` también es de la portada:
// un elemento que la portada no muestra (por ejemplo los puntos del carrusel) sigue en sus láminas.
export const Elementos = z.object({
  titulo: Elemento,
  bajada: Elemento,
  area: Elemento,
  puntos: Elemento,
  cierre: Elemento,
  logo: Elemento,
});

// "plantilla": los textos se acomodan como en las plantillas de siempre y x/y quedan de referencia.
// "libre": la portada usa x/y/ancho de cada elemento (lo activa el editor manual al mover algo).
export const Disposicion = z.enum(["plantilla", "libre"]);

// Ruta de un valor del documento que la persona tocó a mano, por ejemplo "fondo",
// "colores.acento" o "elementos.titulo.y". Los cambios pedidos por chat no las pisan.
const Ruta = z.string().regex(/^[a-z]+(?:\.[a-z]+)*$/i, "Ruta inválida").max(80);

// Cómo estaba la placa cuando se armó, antes de que alguien la tocara a mano en el editor. Guarda solo lo
// que el editor cambia (no el fondo, que puede ser una foto pesada): sirve para "Volver a la original".
export const Original = z.object({
  colores: Colores,
  oscurecer: enRango(RANGOS.oscurecer),
  disposicion: Disposicion,
  elementos: Elementos,
  usuarioVisible: z.boolean().optional(),
  logoLibre: z.boolean().optional(),
  area: z.string().max(200),
  titulo: z.string().max(300),
  bajada: z.string().max(400),
  cierre: z.string().max(400),
  puntos: z.array(z.object({ titulo: z.string().max(300), texto: z.string().max(600).optional() })).max(12),
});

export const EsquemaDiseno = z.object({
  v: z.literal(VERSION_DISENO),
  fondo: Fondo,
  colores: Colores,
  oscurecer: enRango(RANGOS.oscurecer),
  disposicion: Disposicion,
  elementos: Elementos,
  editadoAMano: z.array(Ruta).max(100),
  // Mostrar el @usuario de la marca en la placa. Sin valor, se muestra (como siempre).
  usuarioVisible: z.boolean().optional(),
  // El logo va suelto en cualquier punto de la portada: usa elementos.logo.x / .y (0 a 100, de izquierda a derecha y de
  // arriba hacia abajo, dentro de los márgenes de la placa). Sin valor, va alineado como siempre.
  logoLibre: z.boolean().optional(),
  // La placa tal como se armó, para volver a ella desde el editor. La guarda el editor al primer guardado.
  original: Original.optional(),
});

export type OriginalDiseno = z.infer<typeof Original>;
export type DisenoPieza = z.infer<typeof EsquemaDiseno>;
export type FondoDiseno = z.infer<typeof Fondo>;
export type ColoresDiseno = z.infer<typeof Colores>;
export type ElementoDiseno = z.infer<typeof Elemento>;
export type NombreElemento = (typeof NOMBRES_ELEMENTOS)[number];
export type AlineacionDiseno = z.infer<typeof Alineacion>;

export type ResultadoDiseno = { ok: true; diseno: DisenoPieza } | { ok: false; errores: string[] };

// Valida un dato que viene de la base, del editor o de la IA. Nunca tira: devuelve el resultado.
export function validarDiseno(dato: unknown): ResultadoDiseno {
  const r = EsquemaDiseno.safeParse(dato);
  if (r.success) return { ok: true, diseno: r.data };
  return {
    ok: false,
    errores: r.error.issues.map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message)),
  };
}
