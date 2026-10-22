import { hoyISO, semanasDelMes } from "@/lib/fechas";
import { sobreElMismoTema, type Recuerdo } from "@/lib/memoria";
import { invitacionDe } from "@/lib/rubros";
import { esPublicacion, PLANES, type Contenido, type Estudio, type Formato, type Pieza, type Punto } from "@/lib/tipos";

// Arma la planificación del mes según el plan contratado: cuántas
// publicaciones, historias y reels faltan y en qué días conviene ubicarlos.

export interface Hueco {
  fecha: string;
  formato: Formato;
}

// Cupo de la cuenta. En Multimarcas el reel mensual es opcional: sin él, la marca no tiene reel.
export function cupoDe(estudio: Estudio) {
  const plan = PLANES[estudio.plan];
  const reels = estudio.marcasContratadas ? (estudio.reelMensual ? 1 : 0) : plan.reels;
  return { ...plan, reels };
}

const vigentes = (piezas: Pieza[]) => piezas.filter((p) => p.estado !== "descartada");
const diaDeSemana = (fecha: string) => (new Date(fecha + "T00:00:00Z").getUTCDay() + 6) % 7; // lunes = 0

function semanaDe(fecha: string) {
  const [anio, mes] = fecha.split("-").map(Number);
  return semanasDelMes(anio, mes - 1).find((s) => s.includes(fecha)) ?? [];
}

// Cuánto del plan está cubierto en la semana de una fecha y en su mes.
export function usoDelPlan(estudio: Estudio, piezas: Pieza[], fecha = hoyISO()) {
  const plan = cupoDe(estudio);
  const semana = new Set(semanaDe(fecha).filter(Boolean));
  const deLaSemana = vigentes(piezas).filter((p) => semana.has(p.fecha));
  const delMes = vigentes(piezas).filter((p) => p.fecha.startsWith(fecha.slice(0, 7)));
  return {
    publicaciones: { hechas: deLaSemana.filter((p) => esPublicacion(p.formato)).length, cupo: plan.publicaciones },
    historias: { hechas: deLaSemana.filter((p) => p.formato === "historia").length, cupo: plan.historias },
    reels: { hechas: delMes.filter((p) => p.formato === "reel").length, cupo: plan.reels },
  };
}

// Días preferidos para cada tipo de pieza (lunes = 0).
const DIAS_PUBLICACION = [1, 3, 0, 4, 2, 5, 6];
// Las historias no se ubican en domingo: por eso falta el 6 (lunes = 0).
const DIAS_HISTORIA = [0, 2, 4, 5, 1, 3];

// Lo que falta planificar en un mes, desde una fecha en adelante.
export function huecosDelMes(estudio: Estudio, piezas: Pieza[], anio: number, mes: number, desde = hoyISO()): Hueco[] {
  const plan = cupoDe(estudio);
  const existentes = vigentes(piezas);
  const huecos: Hueco[] = [];
  let alternar = existentes.filter((p) => esPublicacion(p.formato)).length;

  const semanas = semanasDelMes(anio, mes)
    .map((s) => s.filter((d): d is string => !!d && d >= desde))
    .filter((dias) => dias.length > 0);

  for (const dias of semanas) {
    const ocupado = (formatos: Formato[], dia: string) =>
      existentes.some((p) => p.fecha === dia && formatos.includes(p.formato)) ||
      huecos.some((h) => h.fecha === dia && formatos.includes(h.formato));
    const cupo = (porSemana: number) => (dias.length >= 6 ? porSemana : Math.round((porSemana * dias.length) / 7));

    function completar(formatos: Formato[], cantidad: number, preferidos: number[], elegir: () => Formato) {
      const hechas = existentes.filter((p) => dias.includes(p.fecha) && formatos.includes(p.formato)).length;
      const libres = preferidos.map((d) => dias.find((dia) => diaDeSemana(dia) === d)).filter((d): d is string => !!d);
      for (let falta = cantidad - hechas; falta > 0; falta--) {
        const dia = libres.find((d) => !ocupado(formatos, d));
        if (!dia) break;
        huecos.push({ fecha: dia, formato: elegir() });
      }
    }

    completar(["post", "carrusel"], cupo(plan.publicaciones), DIAS_PUBLICACION, () => (alternar++ % 2 === 0 ? "carrusel" : "post"));
    completar(["historia"], cupo(plan.historias), DIAS_HISTORIA, () => "historia");
  }

  const prefijo = `${anio}-${String(mes + 1).padStart(2, "0")}`;
  const reels = existentes.filter((p) => p.formato === "reel" && p.fecha.startsWith(prefijo)).length;
  if (reels < plan.reels) {
    const dias = semanas.flat();
    const dia =
      dias.find((d) => diaDeSemana(d) === 4 && !huecos.some((h) => h.fecha === d && esPublicacion(h.formato))) ??
      dias.find((d) => !existentes.some((p) => p.fecha === d) && !huecos.some((h) => h.fecha === d)) ??
      dias.at(-1);
    if (dia) huecos.push({ fecha: dia, formato: "reel" });
  }

  return huecos.sort((a, b) => a.fecha.localeCompare(b.fecha));
}

// Temas de la marca, primero los que nunca se usaron y después los más viejos.
export function temasEnOrden(estudio: Estudio, memoria: Recuerdo[]) {
  const ultimoUso = (tema: string) => sobreElMismoTema(tema, memoria)[0]?.fecha ?? "";
  return [...estudio.temasPermitidos].sort((a, b) => ultimoUso(a).localeCompare(ultimoUso(b)));
}

// Las historias muestran el título en letra grande: se recorta (sin cortar palabras) a lo que entra.
export const MAX_TITULO_HISTORIA = 32;
export function recortarTitulo(texto: string, max = MAX_TITULO_HISTORIA) {
  const limpio = texto.replace(/\s+/g, " ").trim();
  if (limpio.length <= max) return limpio;
  const corte = limpio.slice(0, max + 1);
  const espacio = corte.lastIndexOf(" ");
  const base = espacio >= Math.floor(max / 2) ? corte.slice(0, espacio) : limpio.slice(0, max);
  // Sin puntuación ni palabras sueltas al final («…cómo prepararlo en»).
  return base.replace(/([\s,;:.\-–—¿?¡!]|\b(de|en|la|el|los|las|y|o|a|con|para|un|una|que|del|al|tu|su|por|se|entre|sin|sobre|desde|hacia|ante|tras|como|cuando|si|ni|mi|nuestro|nuestra|nuestros|nuestras|este|esta|esto|estos|estas|sus|lo|le|me|te|nos|hasta|durante|mediante)\b)+$/i, "").trim();
}

// El aviso de «salió una publicación nueva» no repite siempre el mismo título.
const TITULOS_DE_AVISO = ["Nuevo en el perfil", "Ya está publicado", "Mirá lo último", "Salió en el perfil", "Novedad en el feed", "Ya lo podés ver", "Recién publicado", "Pasate por el perfil", "Sumamos algo nuevo"];
const TITULOS_DE_AVISO_USTED = ["Nuevo en el perfil", "Ya está publicado", "Vea lo último", "Salió en el perfil", "Novedad en el feed", "Ya lo puede ver", "Recién publicado", "Pásese por el perfil", "Sumamos algo nuevo"];
const claveDe = (texto: string) => [...texto].reduce((acc, c) => (acc * 31 + c.charCodeAt(0)) >>> 0, 7);

// Historia con encuesta: la pregunta sale de la publicación y las opciones, de sus puntos (o dos por defecto).
// La imagen no lleva el sticker: la persona lo agrega al publicar, y el texto le dice con qué opciones.
export function encuestaDe(estudio: Estudio, base: Pick<Pieza, "tema" | "contenido">): { tema: string; contenido: Contenido } {
  const usted = estudio.voz.trato === "usted";
  const { puntos, titulo, hashtags } = base.contenido;
  const dePuntos = puntos.slice(0, 2).map((p) => recortarTitulo(p.titulo, 24));
  const opciones = dePuntos.length === 2 ? dePuntos : ["Sí, quiero verlo", "Más adelante"];
  const pregunta = dePuntos.length === 2 ? (usted ? "¿Qué le interesa más?" : "¿Qué te interesa más?") : usted ? `¿Le sirve esto? ${titulo}` : `¿Te sirve esto? ${titulo}`;
  return {
    tema: `Encuesta: ${base.tema}`,
    contenido: {
      titulo: recortarTitulo(pregunta, 60),
      bajada: usted ? "Elija una opción" : "Elegí una opción",
      puntos: [],
      cierre: estudio.voz.llamado || "",
      texto: [`Agregá el sticker de Encuesta con las opciones: ${opciones.join(" / ")}.`, estudio.aclaracion].filter(Boolean).join("\n\n"),
      hashtags,
      sticker: { tipo: "encuesta", opciones },
    },
  };
}

// Las historias llevan 3 puntos: si faltan, se completan con los de la invitación.
function completarPuntos(puntos: Punto[], relleno: string[]): Punto[] {
  const salida = puntos.slice(0, 3);
  for (const titulo of relleno) if (salida.length < 3 && !salida.some((p) => p.titulo === titulo)) salida.push({ titulo });
  return salida;
}

// Historia que acompaña a una publicación de la misma semana. Hay tres tipos:
// un dato suelto de la publicación, el aviso de que salió y la invitación a la acción del rubro
// (consultar, reservar, comprar, inscribirse…).
export function historiaDerivada(
  estudio: Estudio,
  base: Pick<Pieza, "tema" | "contenido">,
  tipo: number,
  yaPublicada: boolean,
): { tema: string; contenido: Contenido } {
  const usted = estudio.voz.trato === "usted";
  const { titulo, bajada, cierre, hashtags } = base.contenido;
  const invitacion = invitacionDe(estudio.rubro);
  // Una publicación sin puntos (un lanzamiento, una promo) igual puede tener historias con 3 puntos.
  const puntos = base.contenido.puntos.length > 0 ? base.contenido.puntos : invitacion.puntos[usted ? "usted" : "vos"].map((t): Punto => ({ titulo: t }));
  const pie = (texto: string) => [texto, estudio.aclaracion].filter(Boolean).join("\n\n");
  const variante = yaPublicada ? tipo % 3 : tipo % 2 === 0 ? 0 : 2;
  const trato = usted ? "usted" : "vos";

  if (variante === 1) {
    return {
      tema: `Nueva publicación: ${base.tema}`,
      contenido: {
        titulo: (usted ? TITULOS_DE_AVISO_USTED : TITULOS_DE_AVISO)[(claveDe(base.tema) + tipo) % TITULOS_DE_AVISO.length],
        bajada: recortarTitulo(titulo, 70),
        puntos: puntos.slice(0, 3).map((p) => ({ titulo: recortarTitulo(p.titulo) })),
        cierre: usted ? "Lea la publicación completa en nuestro perfil." : "Mirá la publicación completa en el perfil.",
        texto: pie(`${titulo}. ${usted ? "La publicación completa está en nuestro perfil." : "La publicación completa está en el perfil."}`),
        hashtags,
      },
    };
  }

  if (variante === 2) {
    return {
      tema: `${invitacion.prefijo}: ${base.tema}`,
      contenido: {
        titulo: recortarTitulo(base.tema),
        bajada: invitacion.bajada[trato],
        puntos: invitacion.puntos[trato].map((t) => ({ titulo: t })),
        cierre: estudio.voz.llamado || cierre,
        texto: pie(`${base.tema}. ${invitacion.frase[trato]}`),
        hashtags,
      },
    };
  }

  const sinPuntos = base.contenido.puntos.length === 0;
  const elegido: Punto = sinPuntos ? { titulo, texto: bajada } : (puntos[tipo % Math.max(1, puntos.length)] ?? { titulo: bajada });
  return {
    tema: `Dato rápido: ${base.tema}`,
    contenido: {
      titulo: recortarTitulo(elegido.titulo),
      bajada: recortarTitulo(elegido.texto ?? bajada, 70),
      puntos: completarPuntos((sinPuntos ? puntos : puntos.filter((p) => p !== elegido)).map((p) => ({ titulo: recortarTitulo(p.titulo) })), invitacion.puntos[usted ? "usted" : "vos"]),
      cierre,
      texto: pie(`${elegido.titulo}. ${elegido.texto ?? bajada}`),
      hashtags,
    },
  };
}

// Elige una historia que todavía no exista: prueba con la publicación más
// cercana y, si ya se usaron todas sus variantes, pasa a la siguiente.
export function historiaNueva(estudio: Estudio, cercanas: Pieza[], existentes: Pieza[], fecha: string) {
  const usadas = new Set(existentes.filter((p) => p.formato === "historia").map((p) => `${p.tema}|${p.contenido.titulo}`));
  for (const base of cercanas) {
    for (let tipo = 0; tipo < 6; tipo++) {
      const historia = historiaDerivada(estudio, base, tipo, base.fecha <= fecha);
      if (!usadas.has(`${historia.tema}|${historia.contenido.titulo}`)) return { ...historia, area: base.area };
    }
  }
  return null;
}
