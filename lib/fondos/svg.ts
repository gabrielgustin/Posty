import { aRGB } from "@/lib/diseno/contraste";
import { esOscuro } from "@/lib/marca";
import { RANGOS } from "@/lib/diseno/esquema";
import type { DefinicionFondo, NombreParam, RangoParam } from "./tipos";

// Piezas para armar fondos en SVG. Solo se usan técnicas que html-to-image exporta igual en Chrome y
// Safari: rellenos planos, degradados lineales y radiales, <pattern>, trazos y opacidades. Nada de
// filtros (feTurbulence, blur), máscaras ni CSS: el ruido y los cónicos se arman con formas.

// Número corto para el SVG.
export const n = (x: number) => String(Math.round(x * 10) / 10);

const aHex = (rgb: number[]) =>
  "#" + rgb.map((c) => Math.round(Math.max(0, Math.min(255, c))).toString(16).padStart(2, "0")).join("").toUpperCase();

// Mezcla dos colores: t = 0 es `a`, t = 1 es `b`.
export function mezclar(a: string, b: string, t: number) {
  const [x, y] = [aRGB(a), aRGB(b)];
  return aHex(x.map((c, i) => c + (y[i] - c) * t));
}

// Un tono cercano a `base`: más claro si es oscuro y más oscuro si es claro.
export const cerca = (base: string, t: number) => mezclar(base, esOscuro(base) ? "#FFFFFF" : "#000000", t);
// Lo contrario: profundiza el tono (más oscuro si es oscuro, más claro si es claro).
export const hondo = (base: string, t: number) => mezclar(base, esOscuro(base) ? "#000000" : "#FFFFFF", t);

// Números pseudoaleatorios repetibles: el mismo fondo con los mismos parámetros sale siempre igual.
export function azar(semilla: number) {
  let s = semilla >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(texto: string) {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 16777619);
  return h >>> 0;
}

type Parada = [offset: number, color: string, opacidad?: number];

const paradas = (lista: Parada[]) =>
  lista
    .map(([o, c, a = 1]) => `<stop offset="${n(o * 100)}%" stop-color="${c}"${a < 1 ? ` stop-opacity="${a.toFixed(3)}"` : ""}/>`)
    .join("");

// Degradado lineal según un ángulo en grados (0 = de izquierda a derecha, 90 = de arriba hacia abajo).
export function lineal(id: string, lista: Parada[], angulo = 90) {
  const r = (angulo * Math.PI) / 180;
  const [dx, dy] = [Math.cos(r) / 2, Math.sin(r) / 2];
  return `<linearGradient id="${id}" x1="${n((0.5 - dx) * 100)}%" y1="${n((0.5 - dy) * 100)}%" x2="${n((0.5 + dx) * 100)}%" y2="${n((0.5 + dy) * 100)}%">${paradas(lista)}</linearGradient>`;
}

// Degradado radial en coordenadas del lienzo.
export function radial(id: string, lista: Parada[], cx: number, cy: number, r: number) {
  return `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}">${paradas(lista)}</radialGradient>`;
}

// Degradado cónico armado con cuñas: SVG no lo tiene y el CSS no se exporta igual en todos lados.
export function conico(cx: number, cy: number, r: number, colores: string[], angulo = 0, pasos = 120) {
  const tramos = colores.length;
  let salida = "";
  for (let i = 0; i < pasos; i++) {
    const t = i / pasos;
    const pos = t * tramos;
    const k = Math.floor(pos);
    const color = mezclar(colores[k % tramos], colores[(k + 1) % tramos], pos - k);
    // Cada cuña se pasa un poco para que no se vean líneas entre una y otra.
    const a1 = ((angulo + t * 360 - 0.6) * Math.PI) / 180;
    const a2 = ((angulo + (t + 1 / pasos) * 360 + 0.6) * Math.PI) / 180;
    salida += `<path d="M${n(cx)} ${n(cy)}L${n(cx + r * Math.cos(a1))} ${n(cy + r * Math.sin(a1))}L${n(cx + r * Math.cos(a2))} ${n(cy + r * Math.sin(a2))}Z" fill="${color}"/>`;
  }
  return salida;
}

export const rect = (w: number, h: number, fill: string, extra = "") =>
  `<rect width="${n(w)}" height="${n(h)}" fill="${fill}"${extra ? " " + extra : ""}/>`;

// Grupo que se puede mover en la versión animada. Todo lo que no va en una capa queda quieto, y las capas
// van siempre después del contenido quieto (así el cuadro inicial es idéntico al fondo sin movimiento).
export const capa = (nombre: string, contenido: string) => `<g data-capa="${nombre}">${contenido}</g>`;

// Rectángulo que se pasa del lienzo (10 % por lado) para que, al moverse, no asomen los bordes.
export const rectGrande = (w: number, h: number, fill: string) =>
  `<rect x="${n(-w * 0.1)}" y="${n(-h * 0.1)}" width="${n(w * 1.2)}" height="${n(h * 1.2)}" fill="${fill}"/>`;

// Patrón que se repite; `giro` lo inclina.
export function patron(id: string, tam: number, contenido: string, giro = 0, alto = tam) {
  return `<pattern id="${id}" width="${n(tam)}" height="${n(alto)}" patternUnits="userSpaceOnUse"${giro ? ` patternTransform="rotate(${n(giro)})"` : ""}>${contenido}</pattern>`;
}

// Mancha orgánica: un contorno cerrado y suave alrededor de (cx, cy).
export function mancha(cx: number, cy: number, r: number, aleatorio: () => number, puntas = 7, irregular = 0.35) {
  const pts = Array.from({ length: puntas }, (_, i) => {
    const a = (i / puntas) * Math.PI * 2;
    const radio = r * (1 - irregular / 2 + aleatorio() * irregular);
    return [cx + radio * Math.cos(a), cy + radio * Math.sin(a)];
  });
  // Curva cerrada que pasa por los puntos medios (B-spline cuadrática).
  const medio = (a: number[], b: number[]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const inicio = medio(pts[puntas - 1], pts[0]);
  let d = `M${n(inicio[0])} ${n(inicio[1])}`;
  for (let i = 0; i < puntas; i++) {
    const m = medio(pts[i], pts[(i + 1) % puntas]);
    d += `Q${n(pts[i][0])} ${n(pts[i][1])} ${n(m[0])} ${n(m[1])}`;
  }
  return d + "Z";
}

// Onda horizontal a la altura y, como contorno abierto (para trazo) o cerrada hasta abajo (para relleno).
export function onda(w: number, h: number, y: number, amplitud: number, largo: number, fase = 0, cerrada = false) {
  const pasos = Math.max(8, Math.ceil(w / 30));
  let d = "";
  for (let i = 0; i <= pasos; i++) {
    const x = (i / pasos) * w;
    const yy = y + amplitud * Math.sin((x / largo) * Math.PI * 2 + fase);
    d += `${i ? "L" : "M"}${n(x)} ${n(yy)}`;
  }
  return cerrada ? `${d}L${n(w)} ${n(h)}L0 ${n(h)}Z` : d;
}

const RANGO_BASE: Record<NombreParam, RangoParam> = {
  intensidad: { min: 0.2, max: 1, defecto: 0.6 },
  escala: { min: 0.6, max: 1.8, defecto: 1 },
  angulo: { min: 0, max: 360, defecto: 0 },
  contraste: { min: 0.2, max: 1, defecto: 0.5 },
};

// Arma la definición de un fondo completando los rangos que no declara y recortándolos a los del esquema.
export function definirFondo(
  def: Omit<DefinicionFondo, "params"> & { params?: Partial<Record<NombreParam, Partial<RangoParam>>> },
): DefinicionFondo {
  const params = Object.fromEntries(
    (Object.keys(RANGO_BASE) as NombreParam[]).map((clave) => {
      const r = { ...RANGO_BASE[clave], ...def.params?.[clave] };
      const limite = RANGOS[clave];
      const min = Math.max(limite.min, r.min);
      const max = Math.min(limite.max, r.max);
      return [clave, { min, max, defecto: Math.min(max, Math.max(min, r.defecto)) }];
    }),
  ) as Record<NombreParam, RangoParam>;
  return { ...def, params };
}
