import { temasDelContexto, type ContextoMes } from "@/lib/contexto-mes";
import { memoriaDe } from "@/lib/memoria";
import { areaSugerida } from "@/lib/piezas";
import { temasEnOrden, type Hueco } from "@/lib/planificador";
import { esPublicacion, type Estudio, type Formato, type Pieza } from "@/lib/tipos";

// Propuesta del mes: la lista de publicaciones (y el reel) que se van a armar, con su tema y su
// enfoque. La marca la revisa y la ajusta (a mano o pidiéndole cambios a la IA) antes de que se
// generen las piezas. Las historias no entran: se arman solas a partir de las publicaciones.

export interface Idea {
  id: string;
  fecha: string; // AAAA-MM-DD
  formato: Formato; // post o carrusel; el reel queda reel
  tema: string;
  // En una oración, qué va a decir la pieza y desde qué ángulo. Vacío si no hay IA conectada.
  enfoque: string;
  area: string;
}

export interface Propuesta {
  mes: string; // AAAA-MM
  ideas: Idea[];
  usarFotos: boolean; // repartir las fotos propias de la marca en las portadas (plan Imparable)
}

export const MAX_TEMA = 120;
export const MAX_ENFOQUE = 240;
export const MAX_INSTRUCCION = 600;

// Primera versión sin IA: los temas propios del mes primero, después los del perfil menos usados.
export function propuestaBase(estudio: Estudio, piezas: Pieza[], huecos: Hueco[], ctx: ContextoMes | undefined): Idea[] {
  const propios = temasDelContexto(ctx);
  const vistos = new Set(propios.map((t) => t.toLowerCase()));
  const temas = [...propios, ...temasEnOrden(estudio, memoriaDe(piezas)).filter((t) => !vistos.has(t.toLowerCase()))];
  if (temas.length === 0) return [];
  return huecos
    .filter((h) => h.formato !== "historia")
    .map((h, n) => {
      const tema = temas[n % temas.length].slice(0, MAX_TEMA);
      return {
        id: `i${n + 1}`,
        fecha: h.fecha,
        formato: h.formato,
        tema,
        enfoque: "",
        area: areaSugerida(tema, estudio.areas) ?? estudio.areas[0] ?? "",
      };
    });
}

const texto = (valor: unknown, max: number) => (typeof valor === "string" ? valor.replace(/\s+/g, " ").trim().slice(0, max) : "");

// Toma lo que propuso la IA (o lo que llega del navegador) y lo encuadra en lo que el plan permite:
// solo ideas que ya existían (no se suman piezas fuera del plan), fechas del mes desde "desde",
// publicaciones como post o carrusel y el reel siempre como reel.
export function encuadrar(
  originales: Idea[],
  propuestas: unknown,
  { mes, desde, areas, quitar }: { mes: string; desde: string; areas: string[]; quitar: boolean },
): Idea[] {
  const porId = new Map(originales.map((i) => [i.id, i]));
  const usados = new Set<string>();
  const salida: Idea[] = [];
  for (const crudo of Array.isArray(propuestas) ? propuestas : []) {
    const p = crudo as Partial<Idea>;
    const original = typeof p?.id === "string" ? porId.get(p.id) : undefined;
    if (!original || usados.has(original.id)) continue;
    usados.add(original.id);
    const fecha = typeof p.fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(p.fecha) && p.fecha.startsWith(mes) && p.fecha >= desde ? p.fecha : original.fecha;
    const formato: Formato =
      original.formato === "reel" ? "reel" : p.formato === "post" || p.formato === "carrusel" ? p.formato : original.formato;
    const tema = texto(p.tema, MAX_TEMA);
    const area = texto(p.area, 120);
    salida.push({
      id: original.id,
      fecha,
      formato,
      tema: tema.length >= 3 ? tema : original.tema,
      enfoque: texto(p.enfoque, MAX_ENFOQUE),
      area: areas.find((a) => a.toLowerCase() === area.toLowerCase()) ?? original.area,
    });
  }
  // Si la IA se olvidó de alguna y no se pidió sacar nada, se conserva como estaba.
  if (!quitar) for (const o of originales) if (!usados.has(o.id)) salida.push(o);
  return ordenar(salida);
}

export const ordenar = (ideas: Idea[]) =>
  [...ideas].sort((a, b) => a.fecha.localeCompare(b.fecha) || Number(esPublicacion(b.formato)) - Number(esPublicacion(a.formato)));

// Ideas válidas para guardar: con tema y en fechas que todavía no pasaron.
export const ideasVigentes = (ideas: Idea[], desde: string) => ideas.filter((i) => i.fecha >= desde && i.tema.trim().length >= 3);

// Se guarda en este navegador, por cuenta y por mes, para no perderla si se cierra la ventana.
const clave = (estudioId: string, mes: string) => `posty:v1:propuesta:${estudioId}:${mes}`;

export function leerPropuesta(estudioId: string, mes: string): Propuesta | null {
  try {
    const crudo = localStorage.getItem(clave(estudioId, mes));
    if (!crudo) return null;
    const p = JSON.parse(crudo) as Propuesta;
    return p?.mes === mes && Array.isArray(p.ideas) ? p : null;
  } catch {
    return null;
  }
}

export function guardarPropuesta(estudioId: string, propuesta: Propuesta | null, mes: string) {
  try {
    if (propuesta) localStorage.setItem(clave(estudioId, mes), JSON.stringify(propuesta));
    else localStorage.removeItem(clave(estudioId, mes));
  } catch {
    // No es crítico: solo evita perder los cambios si se cierra la ventana.
  }
}
