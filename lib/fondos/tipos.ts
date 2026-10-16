import type { Variante } from "@/lib/marca";

export const CATEGORIAS = {
  minimalista: "Minimalista",
  vibrante: "Vibrante",
  elegante: "Elegante",
  organico: "Orgánico",
  geometrico: "Geométrico",
  textura: "Textura",
} as const;

export type Categoria = keyof typeof CATEGORIAS;

export type NombreParam = "intensidad" | "escala" | "angulo" | "contraste";
export type Params = Record<NombreParam, number>;
export interface RangoParam {
  min: number;
  max: number;
  defecto: number;
}

// Colores con los que se dibuja un fondo: los cuatro de la marca y `base`, el que domina
// (uno de primario, secundario o fondo, según la variante).
export interface ColoresFondo {
  primario: string;
  secundario: string;
  fondo: string;
  acento: string;
  base: string;
}

export interface Lienzo {
  ancho: number;
  alto: number;
}

export interface Trazo {
  c: ColoresFondo;
  p: Params;
  w: number;
  h: number;
  // Id único dentro del SVG: varios fondos pueden convivir en la misma página.
  id: (nombre: string) => string;
}

export interface DefinicionFondo {
  id: string;
  nombre: string;
  categoria: Categoria;
  // Rubros (de RUBROS en lib/tipos) para los que este fondo encaja especialmente bien.
  rubros?: string[];
  // true: no entra en la elección automática; solo se usa si la persona lo pide (por ejemplo, el color liso).
  manual?: boolean;
  // Variante preferida. Sin valor, la elige quien usa el fondo.
  variante?: Variante;
  params: Record<NombreParam, RangoParam>;
  // Devuelve el contenido del SVG (defs y formas), sin la etiqueta <svg>.
  dibujar: (t: Trazo) => string;
}
