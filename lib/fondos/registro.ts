import type { FondoDiseno } from "@/lib/diseno/esquema";
import { colorValido, type Variante } from "@/lib/marca";
import type { Estudio, Formato } from "@/lib/tipos";
import { CATALOGO } from "./catalogo";
import type { ColoresFondo, DefinicionFondo, Lienzo, Movimiento, NombreParam, Params } from "./tipos";

export const FONDOS: DefinicionFondo[] = CATALOGO;
const PORID = new Map(FONDOS.map((f) => [f.id, f]));

export const fondoPorId = (id: string) => PORID.get(id);

export const LIENZOS = { post: { ancho: 1080, alto: 1350 }, vertical: { ancho: 1080, alto: 1920 } } as const;

export const lienzoDe = (formato: Formato): Lienzo =>
  formato === "historia" || formato === "reel" ? LIENZOS.vertical : LIENZOS.post;

const NOMBRES: NombreParam[] = ["intensidad", "escala", "angulo", "contraste"];

export function paramsPorDefecto(def: DefinicionFondo): Params {
  return Object.fromEntries(NOMBRES.map((k) => [k, def.params[k].defecto])) as Params;
}

// Lleva cada parámetro al rango que acepta el fondo (los pedidos por chat o el editor pueden pasarse).
export function acotarParams(def: DefinicionFondo, params: Partial<Params>): Params {
  return Object.fromEntries(
    NOMBRES.map((k) => {
      const { min, max, defecto } = def.params[k];
      const valor = params[k];
      return [k, typeof valor === "number" && Number.isFinite(valor) ? Math.min(max, Math.max(min, valor)) : defecto];
    }),
  ) as Params;
}

// Los colores se escriben tal cual dentro del SVG, que se inserta como HTML: solo pasan #rgb y #rrggbb.
const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const seguro = (c: string, respaldo: string) => (typeof c === "string" && HEX.test(c) ? c : respaldo);

export function coloresDeFondo(estudio: Pick<Estudio, "colores">, variante: Variante, color?: string): ColoresFondo {
  const { primario, secundario, fondo, acento } = estudio.colores;
  const c = { primario: seguro(primario, "#1F2937"), secundario: seguro(secundario, "#6B7280"), fondo: seguro(fondo, "#FFFFFF"), acento: seguro(acento, "#E5484D") };
  return { ...c, base: colorValido(color) ? color : c[variante] };
}

type FondoCodigo = Extract<FondoDiseno, { tipo: "codigo" }>;

// Cómo se mueve un fondo de código, o null si ese fondo no es animable (o el id no existe).
export function movimientoDeFondo(fondo: FondoCodigo, estudio: Pick<Estudio, "colores">, lienzo: Lienzo): Movimiento | null {
  const def = fondoPorId(fondo.id);
  if (!def?.movimiento) return null;
  return def.movimiento({
    c: coloresDeFondo(estudio, fondo.variante ?? "primario", fondo.color),
    p: acotarParams(def, fondo.params),
    w: lienzo.ancho,
    h: lienzo.alto,
    id: (nombre) => nombre,
  });
}

// SVG completo de un fondo de código, o null si el id no existe. `prefijo` hace únicos los ids internos
// (degradados y patrones) cuando hay varios fondos en la misma página.
export function svgDeFondo(fondo: FondoCodigo, estudio: Pick<Estudio, "colores">, lienzo: Lienzo, prefijo = "f"): string | null {
  const def = fondoPorId(fondo.id);
  if (!def) return null;
  const limpio = prefijo.replace(/[^a-zA-Z0-9_-]/g, "");
  const cuerpo = def.dibujar({
    c: coloresDeFondo(estudio, fondo.variante ?? "primario", fondo.color),
    p: acotarParams(def, fondo.params),
    w: lienzo.ancho,
    h: lienzo.alto,
    id: (nombre) => `${limpio}-${nombre}`,
  });
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${lienzo.ancho}" height="${lienzo.alto}" viewBox="0 0 ${lienzo.ancho} ${lienzo.alto}" preserveAspectRatio="none">` +
    cuerpo +
    "</svg>"
  );
}
