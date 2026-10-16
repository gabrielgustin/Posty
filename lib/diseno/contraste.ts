// Contraste entre texto y fondo según WCAG 2.x. Funciones puras: sirven en el servidor, en el
// editor y en las pruebas.

export type NivelContraste = "normal" | "grande";

// Razón mínima: 4.5 para texto normal, 3 para títulos grandes (AA).
export const MINIMO: Record<NivelContraste, number> = { normal: 4.5, grande: 3 };

export const BLANCO = "#FFFFFF";
// Tinta por defecto de las plantillas cuando la marca no tiene un primario oscuro.
export const TINTA = "#16181C";

type RGB = [number, number, number];

// "#abc" o "#aabbcc" → canales de 0 a 255. Tira si el color no es hexadecimal.
export function aRGB(hex: string): RGB {
  const limpio = hex.trim().replace(/^#/, "");
  const largo = /^[0-9a-f]{3}$/i.test(limpio) ? limpio.replace(/./g, "$&$&") : limpio;
  if (!/^[0-9a-f]{6}$/i.test(largo)) throw new Error(`Color inválido: ${hex}`);
  return [0, 2, 4].map((i) => parseInt(largo.slice(i, i + 2), 16)) as RGB;
}

const aHex = (rgb: RGB) => "#" + rgb.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("").toUpperCase();

function luminanciaRGB([r, g, b]: RGB) {
  const [lr, lg, lb] = [r, g, b].map((c) => {
    const canal = c / 255;
    return canal <= 0.04045 ? canal / 12.92 : ((canal + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

// Luminancia relativa, de 0 (negro) a 1 (blanco).
export function luminanciaRelativa(hex: string) {
  return luminanciaRGB(aRGB(hex));
}

// Razón de contraste entre dos colores, de 1 a 21.
export function razonContraste(a: string, b: string) {
  const [clara, oscura] = [luminanciaRelativa(a), luminanciaRelativa(b)].sort((x, y) => y - x);
  return (clara + 0.05) / (oscura + 0.05);
}

export function cumpleContraste(texto: string, fondo: string, nivel: NivelContraste = "normal") {
  return razonContraste(texto, fondo) >= MINIMO[nivel];
}

// Color del fondo con una capa negra de la opacidad dada encima.
export function oscurecer(fondo: string, opacidad: number): string {
  return aHex(aRGB(fondo).map((c) => c * (1 - opacidad)) as RGB);
}

export type Ajuste =
  // Ya cumple con el texto pedido.
  | { tipo: "ok"; texto: string; razon: number }
  // Cumple cambiando el color del texto (blanco o la tinta de la marca).
  | { tipo: "texto"; texto: string; razon: number }
  // Hace falta una capa oscura sobre el fondo (por ejemplo una foto), con texto blanco.
  | { tipo: "capa"; texto: string; opacidad: number; razon: number };

// Si el texto no se lee sobre el fondo, propone el cambio más chico que lo arregla: primero otro color
// de texto y, si ninguno alcanza, una capa oscura con la opacidad mínima (de a 1 %) que logra el contraste.
// Para una foto, `fondo` es su color representativo (el más claro de la zona donde va el texto).
export function ajustarContraste({
  texto,
  fondo,
  nivel = "normal",
  tinta = TINTA,
}: {
  texto: string;
  fondo: string;
  nivel?: NivelContraste;
  tinta?: string;
}): Ajuste {
  const minimo = MINIMO[nivel];
  const actual = razonContraste(texto, fondo);
  if (actual >= minimo) return { tipo: "ok", texto, razon: actual };

  const mejor = [BLANCO, tinta]
    .map((color) => ({ color, razon: razonContraste(color, fondo) }))
    .sort((a, b) => b.razon - a.razon)[0];
  if (mejor.razon >= minimo) return { tipo: "texto", texto: mejor.color, razon: mejor.razon };

  // El contraste del blanco crece siempre al oscurecer: se busca el primer paso que alcanza.
  for (let paso = 1; paso <= 100; paso++) {
    const opacidad = paso / 100;
    const razon = razonContraste(BLANCO, oscurecer(fondo, opacidad));
    if (razon >= minimo) return { tipo: "capa", texto: BLANCO, opacidad, razon };
  }
  return { tipo: "capa", texto: BLANCO, opacidad: 1, razon: 21 };
}
