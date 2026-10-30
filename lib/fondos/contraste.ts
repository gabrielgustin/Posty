import { ajustarContraste, BLANCO, luminanciaRelativa, MINIMO, oscurecer as conCapa, TINTA } from "@/lib/diseno/contraste";
import { RANGOS, type ColoresDiseno } from "@/lib/diseno/esquema";
import { esOscuro, paleta, type Variante } from "@/lib/marca";
import type { Estudio, Formato } from "@/lib/tipos";

// Contraste medido sobre el fondo ya dibujado: se rasteriza (en un canvas en el navegador, con resvg en
// las pruebas), se miran las luminancias de la zona donde va texto y, si el texto de la paleta no se lee
// en toda esa zona, se cambia su color o se suma una capa oscura. Todo lo de este archivo es puro.

export interface Zona {
  // En fracciones del lienzo (0 a 1).
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

// Rango de luminancias (de 0 a 1) que puede tener detrás un texto.
export interface RangoLuz {
  min: number;
  max: number;
}

// Dónde puede caer texto. El fondo de código se repite en todas las láminas y escenas, y cada una
// acomoda los textos distinto, así que se mide toda el área de contenido (sin los márgenes).
export function zonaDeTexto(formato: Formato): Zona {
  return formato === "historia" || formato === "reel"
    ? { x: 0.08, y: 0.13, ancho: 0.84, alto: 0.72 }
    : { x: 0.07, y: 0.05, ancho: 0.86, alto: 0.9 };
}

const lineal = (c: number) => {
  const canal = c / 255;
  return canal <= 0.04045 ? canal / 12.92 : ((canal + 0.055) / 1.055) ** 2.4;
};
const TABLA = Array.from({ length: 256 }, (_, i) => lineal(i));

// Percentiles 2 y 98 de la luminancia en la zona: ignora los pocos píxeles sueltos de un borde suavizado.
// `pixeles` es RGBA de `ancho` × `alto` (como ImageData). Los píxeles transparentes cuentan como negros.
export function rangoDeLuz(pixeles: ArrayLike<number>, ancho: number, alto: number, zona: Zona): RangoLuz {
  const [x0, y0] = [Math.floor(zona.x * ancho), Math.floor(zona.y * alto)];
  const [x1, y1] = [Math.ceil((zona.x + zona.ancho) * ancho), Math.ceil((zona.y + zona.alto) * alto)];
  const valores: number[] = [];
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const i = (y * ancho + x) * 4;
      const a = pixeles[i + 3] / 255;
      valores.push(a * (0.2126 * TABLA[pixeles[i]] + 0.7152 * TABLA[pixeles[i + 1]] + 0.0722 * TABLA[pixeles[i + 2]]));
    }
  valores.sort((a, b) => a - b);
  const en = (q: number) => valores[Math.min(valores.length - 1, Math.max(0, Math.round(q * (valores.length - 1))))];
  return { min: en(0.02), max: en(0.98) };
}

// Gris con la luminancia dada: para el contraste solo importa la luminancia.
export function gris(luz: number) {
  const c = luz <= 0.0031308 ? 12.92 * luz : 1.055 * luz ** (1 / 2.4) - 0.055;
  const v = Math.round(Math.max(0, Math.min(1, c)) * 255).toString(16).padStart(2, "0").toUpperCase();
  return `#${v}${v}${v}`;
}

const razon = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

// El peor contraste de un color contra cualquier luminancia del rango.
export function peorContraste(color: string, rango: RangoLuz) {
  const l = luminanciaRelativa(color);
  if (l >= rango.min && l <= rango.max) return 1;
  return Math.min(razon(l, rango.min), razon(l, rango.max));
}

// Color con transparencia (rgba de la paleta o hex) sobre una luminancia de fondo.
function luzSobre(color: string, fondo: number) {
  const rgba = color.match(/rgba?\(([^)]+)\)/);
  if (!rgba) return luminanciaRelativa(color);
  const [r, g, b, a = 1] = rgba[1].split(",").map(Number);
  const canal = Math.round(Math.max(0, Math.min(1, fondo <= 0.0031308 ? 12.92 * fondo : 1.055 * fondo ** (1 / 2.4) - 0.055)) * 255);
  const mezcla = [r, g, b].map((c) => c * a + canal * (1 - a));
  return 0.2126 * TABLA[Math.round(mezcla[0])] + 0.7152 * TABLA[Math.round(mezcla[1])] + 0.0722 * TABLA[Math.round(mezcla[2])];
}

const peorTransparente = (color: string, rango: RangoLuz) =>
  Math.min(razon(luzSobre(color, rango.min), rango.min), razon(luzSobre(color, rango.max), rango.max));

const oscurecerRango = (rango: RangoLuz, opacidad: number): RangoLuz => ({
  min: luminanciaRelativa(conCapa(gris(rango.min), opacidad)),
  max: luminanciaRelativa(conCapa(gris(rango.max), opacidad)),
});

export interface AjusteFondo {
  colores: ColoresDiseno;
  oscurecer: number;
}

// Decide los colores del texto sobre un fondo medido. Parte de la paleta de la variante (lo que se usaría
// hoy) y solo pisa lo que no se lee: texto y bajada a 4.5, acento (etiquetas y números grandes) a 3.
export function ajustarSobreFondo(estudio: Pick<Estudio, "colores">, variante: Variante, rango: RangoLuz, color?: string): AjusteFondo {
  const p = paleta(estudio as Estudio, variante, color);
  const tinta = esOscuro(estudio.colores.primario) ? estudio.colores.primario : TINTA;
  const colores: ColoresDiseno = {};
  let oscurecer = 0;
  let luz = rango;
  let texto = p.texto;

  if (peorContraste(texto, luz) < MINIMO.normal) {
    // Primero, otro color de texto contra el extremo del rango que más se le parece.
    const lTexto = luminanciaRelativa(texto);
    const extremo = Math.abs(lTexto - luz.max) < Math.abs(lTexto - luz.min) ? luz.max : luz.min;
    const ajuste = ajustarContraste({ texto, fondo: gris(extremo), tinta });
    const otros = [ajuste.texto, BLANCO, tinta].filter((c) => peorContraste(c, luz) >= MINIMO.normal);
    if (ajuste.tipo !== "capa" && otros.length > 0) {
      texto = otros[0];
    } else {
      // Ningún color alcanza en toda la zona: capa oscura con la opacidad mínima y texto blanco.
      const capa = ajustarContraste({ texto: BLANCO, fondo: gris(luz.max), tinta: BLANCO });
      oscurecer = capa.tipo === "capa" ? Math.min(RANGOS.oscurecer.max, capa.opacidad) : 0;
      texto = BLANCO;
      luz = oscurecerRango(luz, oscurecer);
    }
    colores.texto = texto;
  }

  // La bajada usa un tono más suave del texto; si no se lee, va igual que el texto.
  if (colores.texto || peorTransparente(p.suave, luz) < MINIMO.normal) colores.suave = texto;
  if (peorContraste(p.acento, luz) < MINIMO.grande) colores.acento = texto;
  return { colores, oscurecer };
}
