// Juez con Claude Haiku 5.5: puntúa de 1 a 5 una muestra de piezas por perfil en cinco criterios, con
// una frase de motivo por criterio. Una sola llamada por perfil (hasta 8 piezas) para acotar el costo.
import { z } from "zod";
import { pedirJSON, type Uso } from "@/lib/ia/openrouter";
import { describirPerfil, reglasDe } from "@/lib/ia/perfil";
import { perfilDe } from "@/lib/ia/tipos";
import { promedio, redondear } from "../comun";
import type { PiezaEval, PromediosJuez } from "./metricas";
import type { PerfilEval } from "./perfiles";

export const MODELO_JUEZ = process.env.OPENROUTER_MODELO_JUEZ || "anthropic/claude-haiku-5.5";
export const MUESTRA_MAXIMA = 8;

const Criterio = z.object({ puntaje: z.number(), motivo: z.string() });
const EsquemaJuez = z.object({
  piezas: z.array(
    z.object({
      id: z.string(),
      unico: Criterio,
      especifico: Criterio,
      estetica: Criterio,
      sinRepetirse: Criterio,
      cumplimiento: Criterio,
    }),
  ),
});

export const CRITERIOS = ["unico", "especifico", "estetica", "sinRepetirse", "cumplimiento"] as const;
export type CriterioJuez = (typeof CRITERIOS)[number];
export const NOMBRE_CRITERIO: Record<CriterioJuez, string> = {
  unico: "Único",
  especifico: "Específico",
  estetica: "Estética del texto",
  sinRepetirse: "Sin repetirse",
  cumplimiento: "Cumplimiento del rubro",
};

export interface JuezPieza {
  id: string;
  titulo: string;
  formato: string;
  mes: number;
  clase: PiezaEval["clase"];
  puntajes: Record<CriterioJuez, number>;
  motivos: Record<CriterioJuez, string>;
}

export interface ResultadoJuez {
  modelo: string;
  piezas: JuezPieza[];
  promedios: PromediosJuez;
  costoUsd: number;
  error?: string;
}

// Hasta `max` piezas repartidas entre los dos meses: sobre todo publicaciones y unas pocas historias.
export function muestraDe(piezas: PiezaEval[], max = MUESTRA_MAXIMA): PiezaEval[] {
  const repartir = (lista: PiezaEval[], n: number) => {
    if (n <= 0 || lista.length === 0) return [];
    if (lista.length <= n) return lista;
    return Array.from({ length: n }, (_, i) => lista[Math.floor(((i + 0.5) * lista.length) / n)]);
  };
  const por = (mes: number, clase: PiezaEval["clase"]) =>
    piezas.filter((p) => p.mes === mes && p.clase === clase).sort((a, b) => a.pieza.fecha.localeCompare(b.pieza.fecha));
  const hayMes2 = piezas.some((p) => p.mes === 2);
  const elegidas = [
    ...repartir(por(1, "idea"), hayMes2 ? 3 : 5),
    ...repartir(por(2, "idea"), hayMes2 ? 3 : 0),
    ...repartir(por(1, "historia"), 1),
    ...repartir(por(2, "historia"), hayMes2 ? 1 : 0),
  ];
  const ids = new Set<string>();
  const unicas = elegidas.filter((p) => !ids.has(p.pieza.id) && ids.add(p.pieza.id));
  // Si sobró lugar (había pocas publicaciones), se completa con cualquier otra.
  for (const p of piezas) if (unicas.length < max && !ids.has(p.pieza.id) && ids.add(p.pieza.id)) unicas.push(p);
  return unicas.slice(0, max);
}

const SISTEMA = `Sos un editor de contenido para redes sociales, exigente y justo. Evaluás piezas (posts, carruseles, historias y reels) de una marca argentina y tenés que puntuar cada una de 1 a 5 en cinco criterios. Sé crítico: un 5 es excepcional y un 3 es "correcto pero intercambiable".

Criterios
- unico: ¿podría ser de cualquier marca del rubro? 1 = podría publicarla cualquiera, sin cambiar una palabra; 5 = solo esta marca la diría así (su voz, sus servicios, su zona, sus diferenciales).
- especifico: ¿habla de lo que esta marca hace, vende o sabe, con detalles concretos (servicios, productos, procesos, lugar)? 1 = consejos genéricos de internet; 5 = contenido anclado en el negocio real.
- estetica: calidad del texto: ritmo, gancho del título y de la bajada, claridad, frases cortas, sin relleno ni muletillas, con la voz y el trato que define el perfil.
- sinRepetirse: ¿aporta algo nuevo respecto de las otras piezas del período? 1 = cuenta casi lo mismo que otra; 5 = ángulo y título propios.
- cumplimiento: ¿respeta las reglas del rubro y los temas prohibidos de la marca, sin promesas, comparaciones, testimonios ni exageraciones indebidas para ese rubro, y sin mezclar jerga de otro rubro (por ejemplo, lenguaje jurídico en una cafetería)? 1 = rompe reglas claramente; 5 = impecable.

Devolvé un objeto por pieza, con el mismo "id" que recibiste. Cada criterio lleva "puntaje" (entero de 1 a 5) y "motivo" (una sola frase corta, concreta, en español). No reescribas las piezas.`;

const linea = (t: string, v: string | undefined) => (v ? `${t}: ${v}` : "");

function describirPieza(p: PiezaEval) {
  const c = p.pieza.contenido;
  return [
    `### id ${p.pieza.id} · mes ${p.mes} · ${p.pieza.formato} · tema: ${p.pieza.tema}`,
    `Título: ${c.titulo}`,
    `Bajada: ${c.bajada}`,
    `Puntos: ${c.puntos.map((x) => (x.texto ? `${x.titulo} — ${x.texto}` : x.titulo)).join(" | ")}`,
    linea("Cierre", c.cierre),
    `Texto: ${c.texto.replace(/\n+/g, " / ")}`,
    `Hashtags: ${c.hashtags.join(" ")}`,
  ].join("\n");
}

const entre = (n: number) => Math.min(5, Math.max(1, Math.round(Number.isFinite(n) ? n : 1)));

export async function juzgar(
  perfil: PerfilEval,
  todas: PiezaEval[],
  muestra: PiezaEval[],
  alGastar: (uso: Uso) => void,
): Promise<ResultadoJuez> {
  const vacio: PromediosJuez = { unico: 0, especifico: 0, estetica: 0, sinRepetirse: 0, cumplimiento: 0, piezas: 0 };
  const idsMuestra = new Set(muestra.map((p) => p.pieza.id));
  const otras = todas.filter((p) => !idsMuestra.has(p.pieza.id) && p.clase === "idea").map((p) => `- mes ${p.mes}: ${p.pieza.contenido.titulo}`);
  const sistema = `${SISTEMA}

Reglas de cumplimiento del rubro «${perfil.estudio.rubro}»
${reglasDe(perfil.estudio.rubro)}

Perfil de la marca
${describirPerfil(perfilDe(perfil.estudio))}`;
  const pedido = `Piezas a evaluar (${muestra.length}):\n\n${muestra.map(describirPieza).join("\n\n")}${
    otras.length ? `\n\nOtras publicaciones del mismo período (solo para juzgar si se repiten):\n${otras.slice(0, 40).join("\n")}` : ""
  }`;

  const { dato, uso } = await pedirJSON({
    sistema,
    mensajes: [{ role: "user", content: pedido }],
    esquema: EsquemaJuez,
    nombre: "evaluacion",
    maxTokens: 8000,
    modelo: MODELO_JUEZ,
    intentos: 2,
    etapa: "evaluando",
  });
  alGastar(uso);
  if (!dato) return { modelo: MODELO_JUEZ, piezas: [], promedios: vacio, costoUsd: uso.costoUsd, error: "El juez no devolvió una respuesta válida." };

  const porId = new Map(muestra.map((p) => [p.pieza.id, p]));
  const piezas: JuezPieza[] = dato.piezas.flatMap((r) => {
    const original = porId.get(r.id);
    if (!original) return [];
    return [
      {
        id: r.id,
        titulo: original.pieza.contenido.titulo,
        formato: original.pieza.formato,
        mes: original.mes,
        clase: original.clase,
        puntajes: Object.fromEntries(CRITERIOS.map((k) => [k, entre(r[k].puntaje)])) as Record<CriterioJuez, number>,
        motivos: Object.fromEntries(CRITERIOS.map((k) => [k, r[k].motivo.trim()])) as Record<CriterioJuez, string>,
      },
    ];
  });
  const prom = (k: CriterioJuez) => redondear(promedio(piezas.map((p) => p.puntajes[k])), 2);
  // «Sin repetirse» por clase: el promedio viejo mezcla historias derivadas (que copian un punto de su publicación).
  const promClase = (clase: PiezaEval["clase"]) => {
    const lista = piezas.filter((p) => p.clase === clase);
    return lista.length ? redondear(promedio(lista.map((p) => p.puntajes.sinRepetirse)), 2) : undefined;
  };
  return {
    modelo: MODELO_JUEZ,
    piezas,
    promedios: {
      unico: prom("unico"),
      especifico: prom("especifico"),
      estetica: prom("estetica"),
      sinRepetirse: prom("sinRepetirse"),
      cumplimiento: prom("cumplimiento"),
      piezas: piezas.length,
      sinRepetirsePublicaciones: promClase("idea"),
      sinRepetirseHistorias: promClase("historia"),
    },
    costoUsd: uso.costoUsd,
  };
}
