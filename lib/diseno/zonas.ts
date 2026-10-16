import type { DisenoPieza, NombreElemento } from "./esquema";

// Zonas predefinidas del bloque de texto de la portada. Con la disposición "libre", las plantillas leen
// la zona de la posición vertical del título; con "plantilla" no hay zona (cada plantilla acomoda el
// texto como siempre). Son livianas a propósito: las usan las plantillas y el editor.

export type ZonaBloque = "arriba" | "centro" | "abajo";
export const ZONAS: ZonaBloque[] = ["arriba", "centro", "abajo"];

// Posición vertical (en % del lienzo) del título en cada zona. Los demás textos del bloque se ubican
// alrededor: así el documento queda coherente aunque la plantilla acomode el bloque por zona.
export const Y_TITULO: Record<ZonaBloque, number> = { arriba: 18, centro: 42, abajo: 62 };
export const DESFASE_Y: Partial<Record<NombreElemento, number>> = { area: -4, bajada: 16, puntos: 24 };

export function yDeElemento(zona: ZonaBloque, elemento: NombreElemento): number {
  const y = Y_TITULO[zona] + (DESFASE_Y[elemento] ?? 0);
  return Math.min(100, Math.max(0, y));
}

// Zona que lee la plantilla; null si la portada va con la disposición de siempre.
export function zonaLibre(diseno: Pick<DisenoPieza, "disposicion" | "elementos">): ZonaBloque | null {
  if (diseno.disposicion !== "libre") return null;
  const y = diseno.elementos.titulo.y;
  return y < 30 ? "arriba" : y < 52 ? "centro" : "abajo";
}

// Zona con la que se ve hoy la portada (la de la plantilla si no es libre). Las historias y los reels
// van centrados; los posts y carruseles, abajo.
export function zonaActual(diseno: Pick<DisenoPieza, "disposicion" | "elementos">, vertical: boolean): ZonaBloque {
  return zonaLibre(diseno) ?? (vertical ? "centro" : "abajo");
}
