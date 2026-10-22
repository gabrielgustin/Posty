import type { Formato, Pieza } from "@/lib/tipos";

// Las destacadas del perfil se cargan como historias con esta área: van aparte, sin fecha de publicación.
export const AREA_DESTACADAS = "Destacadas";

const esFeed = (f: Formato) => f !== "historia";
const orden = (a: Pieza, b: Pieza) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora);

// Lunes (AAAA-MM-DD) de la semana de una fecha. Las fechas se leen en UTC, como en lib/fechas.ts.
export function lunesDe(iso: string) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

export const sumarDias = (iso: string, dias: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
};

export interface Resumen {
  desde: string | null;
  hasta: string | null;
  total: number;
  publicadas: number;
  porFormato: Record<Formato, number>;
  temas: { area: string; cantidad: number }[];
  semanas: { lunes: string; piezas: Pieza[] }[];
  // Publicaciones del feed como se ven en el perfil: la más nueva primero.
  grilla: Pieza[];
  destacadas: Pieza[];
  proxima: Pieza | null;
}

// Todo el plan de una cuenta de un vistazo. Las descartadas no cuentan.
export function armarResumen(piezas: Pieza[], hoy: string): Resumen {
  const vivas = piezas.filter((p) => p.estado !== "descartada");
  const destacadas = vivas.filter((p) => p.area === AREA_DESTACADAS).sort(orden);
  const plan = vivas.filter((p) => p.area !== AREA_DESTACADAS).sort(orden);

  const porFormato: Record<Formato, number> = { post: 0, carrusel: 0, historia: 0, reel: 0 };
  const temas = new Map<string, number>();
  const semanas = new Map<string, Pieza[]>();
  for (const p of plan) {
    porFormato[p.formato]++;
    temas.set(p.area, (temas.get(p.area) ?? 0) + 1);
    const lunes = lunesDe(p.fecha);
    semanas.set(lunes, [...(semanas.get(lunes) ?? []), p]);
  }

  return {
    desde: plan[0]?.fecha ?? null,
    hasta: plan.at(-1)?.fecha ?? null,
    total: plan.length,
    publicadas: plan.filter((p) => p.estado === "publicada").length,
    porFormato,
    temas: [...temas].map(([area, cantidad]) => ({ area, cantidad })).sort((a, b) => b.cantidad - a.cantidad),
    semanas: [...semanas].map(([lunes, lista]) => ({ lunes, piezas: lista })),
    grilla: plan.filter((p) => esFeed(p.formato)).reverse(),
    destacadas,
    proxima: plan.find((p) => p.estado !== "publicada" && p.fecha >= hoy) ?? null,
  };
}
