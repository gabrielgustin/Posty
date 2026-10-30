import { TINTA } from "@/lib/diseno/contraste";
import type { DisenoPieza, FondoDiseno } from "@/lib/diseno/esquema";
import { aplicarPatch, type ResultadoPatch } from "@/lib/diseno/patch";
import { disenoDe, disenoPorDefecto } from "@/lib/diseno/por-defecto";
import { esOscuro } from "@/lib/marca";
import type { FondoIA as FondoIAServidor } from "@/lib/medios";
import type { Contenido, Estudio, Pieza } from "@/lib/tipos";
import { ajustarSobreFondo, rangoDeLuz, zonaDeTexto } from "./contraste";
import { elegirFondo, type PreferenciaFondo } from "./elegir";
import { lienzoDe, svgDeFondo } from "./registro";

type FondoCodigo = Extract<FondoDiseno, { tipo: "codigo" }>;
type FondoIADiseno = Extract<FondoDiseno, { tipo: "ia" }>;
type ConDiseno = Pick<Pieza, "id" | "formato" | "contenido">;

export interface Pixeles {
  datos: ArrayLike<number>;
  ancho: number;
  alto: number;
}

// Achica el lienzo al medir: alcanza para ver por dónde pasa la luz y es mucho más rápido.
export const FACTOR_MEDICION = 0.25;

// Documento de diseño de una pieza con un fondo de código, con los colores ya ajustados al contraste
// medido sobre los píxeles del fondo. Puro: los píxeles los pone quien llama.
export function disenoConFondo(pieza: ConDiseno, estudio: Estudio, fondo: FondoCodigo, pixeles: Pixeles): DisenoPieza {
  const rango = rangoDeLuz(pixeles.datos, pixeles.ancho, pixeles.alto, zonaDeTexto(pieza.formato));
  const { colores, oscurecer } = ajustarSobreFondo(estudio, fondo.variante ?? "primario", rango, fondo.color);
  return { ...disenoPorDefecto(pieza, estudio), fondo, colores, oscurecer };
}

// Dibuja el SVG en un canvas (solo navegador) y devuelve sus píxeles.
export async function rasterizar(svg: string, ancho: number, alto: number): Promise<Pixeles> {
  const imagen = new Image();
  imagen.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  await imagen.decode();
  const lienzo = document.createElement("canvas");
  lienzo.width = ancho;
  lienzo.height = alto;
  const ctx = lienzo.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Sin canvas");
  ctx.drawImage(imagen, 0, 0, ancho, alto);
  return { datos: ctx.getImageData(0, 0, ancho, alto).data, ancho, alto };
}

// Diseño de una pieza nueva sin foto propia: elige el fondo de código, lo mide y ajusta el texto.
// Solo en el navegador. Si algo falla, la pieza queda sin diseño y se dibuja como siempre.
export async function disenoNuevo(
  pieza: ConDiseno,
  estudio: Estudio,
  usadosDelMes: string[],
  preferencia?: PreferenciaFondo,
): Promise<DisenoPieza | undefined> {
  try {
    const fondo = elegirFondo(pieza, estudio, usadosDelMes, preferencia);
    const lienzo = lienzoDe(pieza.formato);
    const svg = svgDeFondo(fondo, estudio, lienzo, "medir");
    if (!svg) return undefined;
    const pixeles = await rasterizar(svg, Math.round(lienzo.ancho * FACTOR_MEDICION), Math.round(lienzo.alto * FACTOR_MEDICION));
    return disenoConFondo(pieza, estudio, fondo, pixeles);
  } catch {
    return undefined;
  }
}

// Ids de los fondos de código de las piezas del mes de `fecha` publicadas hasta ese día, en el orden del
// feed: el último es el que queda pegado a la pieza nueva.
export function fondosDelMes(piezas: Pick<Pieza, "fecha" | "contenido">[], fecha: string): string[] {
  const mes = fecha.slice(0, 7);
  return piezas
    .filter((p) => p.fecha.startsWith(mes) && p.fecha <= fecha)
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .flatMap((p) => (p.contenido.diseno?.fondo.tipo === "codigo" ? [p.contenido.diseno.fondo.id] : []));
}

// Aplica un patch en el navegador midiendo el contraste de verdad: primero se aplica sin medir para saber
// cómo queda el fondo, se rasteriza ese fondo y se vuelve a aplicar con sus píxeles.
export async function aplicarPatchMedido(pieza: ConDiseno, estudio: Estudio, patch: unknown): Promise<ResultadoPatch> {
  const entrada = { contenido: pieza.contenido, diseno: disenoDe(pieza, estudio) };
  const ctx = { estudio, formato: pieza.formato };
  const previo = aplicarPatch(entrada, patch, ctx);
  if (!previo.ok || previo.diseno.fondo.tipo !== "codigo") return previo;
  const lienzo = lienzoDe(pieza.formato);
  const svg = svgDeFondo(previo.diseno.fondo, estudio, lienzo, "medir");
  if (!svg) return previo;
  const pixeles = await rasterizar(svg, Math.round(lienzo.ancho * FACTOR_MEDICION), Math.round(lienzo.alto * FACTOR_MEDICION)).catch(() => null);
  if (!pixeles) return previo;
  return aplicarPatch(entrada, patch, { ...ctx, medir: (otro) => (otro === svg ? pixeles : null) });
}

// Capa oscura de partida cuando no se pudo medir la imagen y el servidor la vio clara o mezclada.
export const OSCURECER_SIN_MEDIR = 0.35;

// Diseño de una pieza con un fondo creado con IA. Conserva el tamaño y la posición de los elementos que
// ya tenía la pieza. Con píxeles, mide la luz de la zona de texto (como el fondo de código) y ajusta los
// colores y la capa oscura. Sin píxeles (la imagen no se pudo medir), usa el tono que vio el servidor.
// El texto sobre una imagen arranca en blanco, como con una foto propia.
export function disenoConFondoIA(
  pieza: ConDiseno,
  estudio: Estudio,
  fondo: FondoIADiseno,
  pixeles: Pixeles | null,
  tono: FondoIAServidor["tono"],
): DisenoPieza {
  const base = disenoDe(pieza, estudio);
  if (!pixeles) {
    return { ...base, fondo, colores: {}, oscurecer: tono === "oscuro" ? 0 : OSCURECER_SIN_MEDIR };
  }
  const rango = rangoDeLuz(pixeles.datos, pixeles.ancho, pixeles.alto, zonaDeTexto(pieza.formato));
  const tinta = esOscuro(estudio.colores.primario) ? estudio.colores.primario : TINTA;
  // Paleta de arranque con base oscura: texto blanco, como el de sobre foto.
  const { colores, oscurecer } = ajustarSobreFondo({ colores: { ...estudio.colores, primario: tinta } }, "primario", rango);
  return { ...base, fondo, colores, oscurecer };
}

// Carga la imagen en un canvas (solo navegador) y devuelve sus píxeles, recortada para cubrir el lienzo
// como se dibuja de fondo. Devuelve null si no se puede leer (por ejemplo, el servidor de la imagen no
// permite leerla desde acá).
export async function medirImagen(src: string, formato: Pieza["formato"]): Promise<Pixeles | null> {
  try {
    const imagen = new Image();
    imagen.crossOrigin = "anonymous";
    imagen.src = src;
    await imagen.decode();
    const lienzo = lienzoDe(formato);
    const ancho = Math.round(lienzo.ancho * FACTOR_MEDICION);
    const alto = Math.round(lienzo.alto * FACTOR_MEDICION);
    const canvas = document.createElement("canvas");
    canvas.width = ancho;
    canvas.height = alto;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx || !imagen.naturalWidth || !imagen.naturalHeight) return null;
    const escala = Math.max(ancho / imagen.naturalWidth, alto / imagen.naturalHeight);
    const [w, h] = [imagen.naturalWidth * escala, imagen.naturalHeight * escala];
    ctx.drawImage(imagen, (ancho - w) / 2, (alto - h) / 2, w, h);
    return { datos: ctx.getImageData(0, 0, ancho, alto).data, ancho, alto };
  } catch {
    return null;
  }
}

// Contenido de la pieza con el fondo creado con IA ya aplicado: la imagen va en `imagen` (así se dibuja y
// se descarga como una foto propia) y el diseño guarda cómo se pidió y los colores medidos.
export async function contenidoConFondoIA(pieza: ConDiseno, estudio: Estudio, creado: FondoIAServidor): Promise<Contenido> {
  const fondo: FondoIADiseno = {
    tipo: "ia",
    src: creado.src,
    prompt: creado.prompt,
    semilla: creado.semilla,
    fecha: new Date().toISOString(),
    modelo: "z-image-turbo",
  };
  const pixeles = await medirImagen(creado.src, pieza.formato);
  return { ...pieza.contenido, imagen: creado.src, diseno: disenoConFondoIA(pieza, estudio, fondo, pixeles, creado.tono) };
}
