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

// Movimiento suave y en bucle de un fondo. Se mueve por "capas": grupos del SVG marcados con
// data-capa (ver `capa` en svg.ts). Lo que no está en una capa (el color base) queda quieto. Todas las
// magnitudes son el máximo de un vaivén senoidal que arranca y termina en reposo, así que el primer
// cuadro es el fondo quieto de siempre y el bucle cierra sin saltos.
export interface CapaMovil {
  capa: string;
  // Desplazamiento máximo en píxeles del lienzo.
  dx?: number;
  dy?: number;
  // Vueltas del vaivén vertical por bucle (1 = sube y baja una vez; 2 = dibuja un ocho, que es más orgánico).
  ciclosY?: 1 | 2;
  // Giro máximo en grados.
  giro?: number;
  // Cuánto crece como máximo (0.04 = 4 %), como una respiración.
  escala?: number;
  // Cuánto se atenúa como máximo (0.2 = baja hasta 80 % de opacidad).
  opacidad?: number;
  // Punto fijo del giro y del cambio de tamaño. Sin valor, el centro del lienzo.
  pivote?: [x: number, y: number];
}

export interface Movimiento {
  // Segundos que dura un bucle completo (entre 6 y 8).
  duracion: number;
  capas: CapaMovil[];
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
  // Si existe, el fondo es animable (historias y reels): cómo se mueve cada capa que `dibujar` marca.
  movimiento?: (t: Trazo) => Movimiento;
}
