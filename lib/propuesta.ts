import { temasDelContexto, type ContextoMes } from "@/lib/contexto-mes";
import { memoriaDe, sobreElMismoTema, type Recuerdo } from "@/lib/memoria";
import { areaPorTurno, areaSugerida } from "@/lib/piezas";
import { tipoDeRubro } from "@/lib/rubros";
import { encuestaDe, historiaDerivada, temasEnOrden, type Hueco } from "@/lib/planificador";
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
  // Cambios que la marca hizo a las historias (tipo elegido o quitada), por id de historia.
  historias?: AjustesHistorias;
}

// Las historias acompañan a una publicación: un dato suelto, el aviso de que salió o la invitación a consultar.
export type TipoHistoria = "dato" | "aviso" | "consulta" | "encuesta";
export type AjustesHistorias = Record<string, TipoHistoria | "quitada">;

export const TIPOS_HISTORIA: Record<TipoHistoria, string> = {
  dato: "Dato rápido",
  aviso: "Aviso de publicación nueva",
  consulta: "Invitación a escribirnos",
  encuesta: "Encuesta",
};

export interface HistoriaPlan {
  id: string;
  fecha: string;
  base: { id: string; tema: string; fecha: string }; // publicación a la que acompaña
  tipo: TipoHistoria;
  // "Aviso" solo tiene sentido si la publicación ya salió para esa fecha.
  puedeAvisar: boolean;
}

// Base posible de una historia: una idea de la propuesta o una publicación que ya estaba en el mes.
export type BaseHistoria = { id: string; tema: string; fecha: string };

// Ubica cada historia del plan junto a la publicación más cercana y le asigna un tipo, rotando para
// que el mes no repita siempre lo mismo. Respeta lo que la marca cambió a mano.
export function planDeHistorias(huecos: Hueco[], bases: BaseHistoria[], ajustes: AjustesHistorias = {}): HistoriaPlan[] {
  if (bases.length === 0) return [];
  const usos = new Map<string, number>();
  const plan: HistoriaPlan[] = [];
  huecos
    .filter((h) => h.formato === "historia")
    .forEach((h, n) => {
      const id = `h-${h.fecha}-${n}`;
      const ajuste = ajustes[id];
      if (ajuste === "quitada") return;
      const distancia = (b: BaseHistoria) => Math.abs(Date.parse(b.fecha) - Date.parse(h.fecha)) + (b.fecha > h.fecha ? 1 : 0);
      const tiposDe = (b: BaseHistoria): TipoHistoria[] => (b.fecha <= h.fecha ? ["aviso", "dato", "consulta", "encuesta"] : ["dato", "consulta", "encuesta"]);
      const libres = (b: BaseHistoria) => tiposDe(b).filter((t) => !plan.some((p) => p.base.id === b.id && p.tipo === t));
      // Cerca de la fecha y, a igual distancia, la menos usada: así las historias se reparten entre las publicaciones.
      const ordenadas = [...bases].sort((a, b) => distancia(a) - distancia(b) || (usos.get(a.id) ?? 0) - (usos.get(b.id) ?? 0));
      // Una misma publicación no repite el tipo de historia: si ya los usó todos, pasa a otra de la semana.
      const unaSemana = 7 * 24 * 3600 * 1000;
      const cercanas = ordenadas.filter((b) => Math.abs(Date.parse(b.fecha) - Date.parse(h.fecha)) < unaSemana);
      const base = cercanas.find((b) => libres(b).length > 0) ?? ordenadas.find((b) => libres(b).length > 0) ?? ordenadas[0];
      const vez = usos.get(base.id) ?? 0;
      usos.set(base.id, vez + 1);
      const puedeAvisar = base.fecha <= h.fecha;
      const rotacion = tiposDe(base);
      const disponibles = libres(base);
      const sugerido = [...rotacion.slice(vez % rotacion.length), ...rotacion].find((t) => disponibles.includes(t)) ?? rotacion[vez % rotacion.length];
      const elegido = ajuste && (ajuste !== "aviso" || puedeAvisar) ? ajuste : sugerido;
      plan.push({ id, fecha: h.fecha, base, tipo: elegido, puedeAvisar });
    });
  return plan;
}

export function describirHistoria(h: HistoriaPlan, rubro?: string) {
  if (h.tipo === "aviso") return `Avisa que salió «${h.base.tema}»`;
  if (h.tipo === "encuesta") return `Pregunta con encuesta sobre «${h.base.tema}»`;
  if (h.tipo === "consulta") return `Invita a ${rubro ? tipoDeRubro(rubro).verbos[0] : "consultar"} sobre «${h.base.tema}»`;
  return `Un dato rápido de «${h.base.tema}»`;
}

export const MAX_TEMA = 120;
export const MAX_ENFOQUE = 240;
export const MAX_INSTRUCCION = 600;

const DIAS_SIN_REPETIR = 60;
const ANGULOS = ["Cómo lo hacemos", "Lo que más nos preguntan", "Un error que vemos seguido", "Detrás de escena", "Mitos y verdades"];

// Temas que se pueden tomar para el mes sin dar la vuelta a la lista: los propios del mes, los del perfil que no
// salieron en los últimos 60 días y, si todavía faltan, combinaciones «área · diferencial» (y «área · ángulo»).
function temasParaElMes(estudio: Estudio, memoria: Recuerdo[], ctx: ContextoMes | undefined, desde: string, cuantos: number) {
  const propios = temasDelContexto(ctx);
  const salida: string[] = [];
  const vistos = new Set<string>();
  const sumar = (t: string) => {
    const k = t.trim().toLowerCase();
    if (k.length >= 3 && !vistos.has(k)) {
      vistos.add(k);
      salida.push(t.trim());
    }
  };
  propios.forEach(sumar);
  const limite = new Date(Date.parse(desde) - DIAS_SIN_REPETIR * 24 * 3600 * 1000).toISOString().slice(0, 10);
  const recientes = memoria.filter((r) => r.fecha >= limite);
  temasEnOrden(estudio, memoria)
    .filter((t) => sobreElMismoTema(t, recientes).length === 0)
    .forEach(sumar);
  const areas = estudio.areas.length > 0 ? estudio.areas : [estudio.nombre];
  const difs = estudio.diferenciales.filter((d) => d.trim());
  for (let n = 0; salida.length < cuantos && n < areas.length * difs.length; n++) {
    sumar(`${areas[n % areas.length]} · ${difs[Math.floor(n / areas.length) % difs.length]}`);
  }
  for (let n = 0; salida.length < cuantos && n < areas.length * ANGULOS.length; n++) {
    sumar(`${areas[n % areas.length]} · ${ANGULOS[Math.floor(n / areas.length) % ANGULOS.length].toLowerCase()}`);
  }
  return salida;
}

// Primera versión sin IA: los temas propios del mes primero, después los del perfil que no salieron hace poco y,
// si faltan, combinaciones área × diferencial. Nunca se repite un tema dentro del mes.
export function propuestaBase(estudio: Estudio, piezas: Pieza[], huecos: Hueco[], ctx: ContextoMes | undefined): Idea[] {
  const lugares = huecos.filter((h) => h.formato !== "historia");
  if (lugares.length === 0) return [];
  const temas = temasParaElMes(estudio, memoriaDe(piezas), ctx, lugares[0].fecha, lugares.length);
  if (temas.length === 0) return [];
  return lugares.map((h, n) => {
    // Con menos temas que lugares (perfil casi vacío) se reparte lo que hay en vez de dejar el mes sin piezas.
    const tema = temas[n % temas.length].slice(0, MAX_TEMA);
    return {
      id: `i${n + 1}`,
      fecha: h.fecha,
      formato: h.formato,
      tema,
      enfoque: "",
      area: areaSugerida(tema, estudio.areas, estudio.rubro) ?? areaPorTurno(estudio.areas, n),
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

// Arma la historia del tipo elegido a partir de su publicación, sin repetir una que ya exista.
export function historiaDelPlan(estudio: Estudio, base: Pick<Pieza, "tema" | "contenido" | "area">, plan: HistoriaPlan, existentes: Pieza[]) {
  const usadas = new Set(existentes.filter((p) => p.formato === "historia").map((p) => `${p.tema}|${p.contenido.titulo}`));
  if (plan.tipo === "encuesta") return { ...encuestaDe(estudio, base), area: base.area };
  const variante = { dato: 0, aviso: 1, consulta: 2 }[plan.tipo];
  let primera: ReturnType<typeof historiaDerivada> | null = null;
  for (let n = 0; n < 12; n++) {
    // Misma cuenta que historiaDerivada: con la publicación ya salida rota de a 3; si no, dato o consulta.
    const v = plan.puedeAvisar ? n % 3 : n % 2 === 0 ? 0 : 2;
    if (v !== variante) continue;
    const historia = historiaDerivada(estudio, base, n, plan.puedeAvisar);
    primera ??= historia;
    if (!usadas.has(`${historia.tema}|${historia.contenido.titulo}`)) return { ...historia, area: base.area };
  }
  return primera ? { ...primera, area: base.area } : null;
}
