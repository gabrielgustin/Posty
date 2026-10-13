import type { Contenido, Estudio, Formato } from "@/lib/tipos";

export interface Solicitud {
  estudio: Pick<Estudio, "nombre" | "tono" | "areas" | "temasProhibidos">;
  tema: string;
  formato: Formato;
  area: string;
  // Pedido de cambios del estudio y la versión que se quiere mejorar.
  comentario?: string;
  anterior?: Contenido;
}

// "claude": escrito por la IA. "ejemplo": texto prearmado para ese tema.
// "generico": plantilla general, porque no hay texto prearmado para el tema.
export type Origen = "claude" | "ejemplo" | "generico";

export interface Resultado {
  contenido: Contenido;
  origen: Origen;
  aviso?: string;
}

export const MAX_PUNTOS: Record<Formato, number> = { post: 4, carrusel: 5, historia: 3, reel: 3 };

export const ACLARACION = "Contenido orientativo. No reemplaza el asesoramiento legal.";
