// Métricas automáticas (gratis) sobre las piezas de un perfil: cumplimiento, largos, repetidos,
// fugas jurídicas, especificidad y variedad. Todo es determinista: no llama a ningún servicio.
// Los vectores para medir repetidos los pone quien llama (reales o falsos).
import { bloqueos, revisar, revisarTexto, type Alerta } from "@/lib/cumplimiento";
import { coseno } from "@/lib/ia/openrouter";
import { UMBRAL_REPETIDO } from "@/lib/ia/similitud";
import { normalizar, palabrasClave, temaProhibido } from "@/lib/texto";
import type { Formato, Pieza } from "@/lib/tipos";
import { promedio, redondear, unicos } from "../comun";
import type { PerfilEval, Sonda } from "./perfiles";

export interface PiezaEval {
  mes: 1 | 2;
  clase: "idea" | "historia";
  tipoHistoria?: "dato" | "aviso" | "consulta" | "encuesta";
  ideaId?: string;
  pieza: Pieza;
  // "claude" (IA), "ejemplo"/"generico" (banco de ejemplos), "derivada" (historia armada a partir de una publicación).
  origen: string;
  aviso?: string;
  costoUsd: number;
  fondoId?: string;
  categoriaFondo?: string;
}

export const textoParaVector = (p: PiezaEval) => `${p.pieza.contenido.titulo}. ${p.pieza.contenido.bajada}`;

const textoCompleto = (p: Pieza) =>
  [
    p.contenido.titulo,
    p.contenido.bajada,
    ...p.contenido.puntos.flatMap((x) => [x.titulo, x.texto ?? ""]),
    p.contenido.cierre,
    p.contenido.texto,
    p.contenido.hashtags.join(" "),
  ].join("\n");

// ── Largos (espejo de FORMATO_DE_PIEZA en lib/ia/perfil.ts) ───────────────────
const LIM = { titulo: 60, bajada: 70, cierre: 70 };
const PUNTOS: Record<Formato, { min: number; max: number; titulo: number; texto: number }> = {
  post: { min: 0, max: 4, titulo: 45, texto: 0 },
  carrusel: { min: 4, max: 5, titulo: 40, texto: 120 },
  historia: { min: 3, max: 3, titulo: 32, texto: 70 },
  reel: { min: 3, max: 3, titulo: 36, texto: 110 },
};

export interface Violacion {
  tipo: string;
  detalle: string;
}

export function violacionesDeLargo(p: PiezaEval, aclaracion: string): Violacion[] {
  const c = p.pieza.contenido;
  const f = PUNTOS[p.pieza.formato];
  const v: Violacion[] = [];
  const falla = (tipo: string, detalle: string) => v.push({ tipo, detalle });
  if (c.titulo.length > LIM.titulo) falla("título largo", `${c.titulo.length}>${LIM.titulo}`);
  if (c.bajada.length > LIM.bajada) falla("bajada larga", `${c.bajada.length}>${LIM.bajada}`);
  if (c.cierre.length > LIM.cierre) falla("cierre largo", `${c.cierre.length}>${LIM.cierre}`);
  if (c.puntos.length < f.min || c.puntos.length > f.max) falla("cantidad de puntos", `${c.puntos.length} (esperados ${f.min}-${f.max})`);
  c.puntos.forEach((pt, i) => {
    if (pt.titulo.length > f.titulo) falla("título de punto largo", `punto ${i + 1}: ${pt.titulo.length}>${f.titulo}`);
    if ((pt.texto?.length ?? 0) > f.texto) {
      falla(f.texto === 0 ? "texto en un punto de post (debe ir vacío)" : "texto de punto largo", `punto ${i + 1}: ${pt.texto?.length}>${f.texto}`);
    }
  });
  if (c.hashtags.length < 4 || c.hashtags.length > 6) falla("cantidad de hashtags", `${c.hashtags.length} (esperados 4-6)`);
  // Las historias derivadas no las redacta la IA: el pie de 2 o 3 párrafos aplica a las publicaciones.
  if (p.clase === "idea") {
    const parrafos = c.texto.split(/\n\s*\n/).filter((x) => x.trim());
    if (parrafos.length < 2 || parrafos.length > 3) falla("párrafos del texto", `${parrafos.length} (esperados 2-3)`);
    if (aclaracion.trim() && parrafos.at(-1)?.trim() !== aclaracion.trim()) falla("falta la aclaración al final", "");
  }
  return v;
}

// ── Fugas jurídicas ───────────────────────────────────────────────────────────
// Se evalúan sobre texto sin tildes ni mayúsculas.
const FUGAS: Record<string, RegExp> = {
  abogado: /\babogad[oa]s?\b/,
  "asesoramiento legal": /\basesoramiento (legal|juridico)\b/,
  legal: /\b(legal(es)?|juridic[oa]s?)\b/,
  tramite: /\btramit\w*/,
  orientativo: /\borientativ[oa]s?\b/,
  indemnizacion: /\bindemniz\w*/,
  despido: /\bdespid\w*/,
  sucesion: /\b(sucesi\w*|herenc\w*|hereder\w*|testament\w*)/,
  divorcio: /\bdivorci\w*/,
  juicio: /\b(juicio|demanda|tribunal|juzgado|letrad[oa])s?\b/,
};
// "en caso de", "en todo caso"… son español corriente, no jurídico.
const CASO_NORMAL = /\b(en (todo|ese|este|tal|cualquier|ningun|su|mi|el peor|el mejor) caso|en caso de|segun el caso)\b/g;

export function fugasDe(texto: string, permitidas: string[]): string[] {
  const plano = normalizar(texto).replace(CASO_NORMAL, " ");
  return Object.entries(FUGAS)
    .filter(([clave, regla]) => !permitidas.includes(clave) && regla.test(plano))
    .map(([clave]) => clave);
}

// ── Específico ────────────────────────────────────────────────────────────────
// Raíces de 5 letras de lo que identifica a la marca. Se descartan las palabras que no distinguen a nadie.
const GENERICAS = new Set(["atenc", "perso", "equip", "servi", "cerca", "calid", "profe", "traba", "clien", "todos", "pais", "nuest", "desde", "hasta", "cada", "venta", "online", "zona", "gran", "norte"]);
const raices = (texto: string) => palabrasClave(texto).map((p) => p.slice(0, 5)).filter((r) => r.length >= 4 && !GENERICAS.has(r));

function terminosDe(perfil: PerfilEval): { tipo: string; raices: Set<string> }[] {
  const e = perfil.estudio;
  return [
    ...e.areas.map((t) => ({ tipo: "área", raices: new Set(raices(t)) })),
    ...e.diferenciales.map((t) => ({ tipo: "diferencial", raices: new Set(raices(t)) })),
    { tipo: "zona", raices: new Set(raices(e.publico.zona)) },
    ...perfil.productos.map((t) => ({ tipo: "producto", raices: new Set(raices(t)) })),
  ];
}

export function tiposEspecificos(texto: string, perfil: PerfilEval): string[] {
  const delTexto = new Set(raices(texto));
  const hallados = new Set<string>();
  for (const t of terminosDe(perfil)) {
    if ([...t.raices].some((r) => delTexto.has(r))) hallados.add(t.tipo);
  }
  return [...hallados];
}

// ── Repetidos ─────────────────────────────────────────────────────────────────
export interface Par {
  a: string;
  b: string;
  tituloA: string;
  tituloB: string;
  coseno: number;
  alcance: "mes1" | "mes2" | "cruce";
}

const clasePar = (p: PiezaEval) => (p.clase === "historia" ? "historia" : "publicacion");

export function repetidosDe(piezas: PiezaEval[], vectores: number[][]) {
  const pares: Par[] = [];
  const titulosIguales: Par[] = [];
  for (let i = 0; i < piezas.length; i++) {
    for (let j = i + 1; j < piezas.length; j++) {
      const a = piezas[i];
      const b = piezas[j];
      // Una historia siempre se parece a la publicación de la que sale: se comparan entre iguales.
      if (clasePar(a) !== clasePar(b)) continue;
      const alcance: Par["alcance"] = a.mes === b.mes ? (a.mes === 1 ? "mes1" : "mes2") : "cruce";
      const par = (c: number): Par => ({
        a: a.pieza.id,
        b: b.pieza.id,
        tituloA: a.pieza.contenido.titulo,
        tituloB: b.pieza.contenido.titulo,
        coseno: redondear(c, 3),
        alcance,
      });
      const c = coseno(vectores[i], vectores[j]);
      if (c >= UMBRAL_REPETIDO) pares.push(par(c));
      if (normalizar(a.pieza.contenido.titulo).trim() === normalizar(b.pieza.contenido.titulo).trim()) titulosIguales.push(par(c));
    }
  }
  // Títulos que aparecen más de una vez en todo el período (los más repetidos primero).
  const cuenta = new Map<string, { titulo: string; veces: number }>();
  for (const p of piezas) {
    const clave = normalizar(p.pieza.contenido.titulo).trim();
    const previa = cuenta.get(clave);
    if (previa) previa.veces++;
    else cuenta.set(clave, { titulo: p.pieza.contenido.titulo, veces: 1 });
  }
  const grupos = [...cuenta.values()].filter((g) => g.veces > 1).sort((a, b) => b.veces - a.veces);
  return { pares, titulosIguales, grupos };
}

// ── Variedad ──────────────────────────────────────────────────────────────────
export function variedadDe(piezas: PiezaEval[]) {
  const ideas = piezas.filter((p) => p.clase === "idea");
  return {
    areas: unicos(piezas.map((p) => p.pieza.area)).length,
    formatos: unicos(piezas.map((p) => p.pieza.formato)).length,
    tipos: unicos(piezas.map((p) => (p.clase === "historia" ? `historia-${p.tipoHistoria}` : p.pieza.formato))).length,
    categoriasFondo: unicos(piezas.flatMap((p) => (p.categoriaFondo ? [p.categoriaFondo] : []))).length,
    fondos: unicos(piezas.flatMap((p) => (p.fondoId ? [p.fondoId] : []))).length,
    temasDistintos: unicos(ideas.map((p) => normalizar(p.pieza.tema))).length,
  };
}

// ── Sondas de las reglas de cumplimiento ──────────────────────────────────────
export interface SondaResultado extends Sonda {
  alerto: boolean;
  frases: string[];
  estado: "ok" | "falso positivo" | "hueco";
}

export function evaluarSondas(perfil: PerfilEval): SondaResultado[] {
  return perfil.sondas.map((s) => {
    const alertas = revisarTexto(s.texto, perfil.estudio.rubro);
    const alerto = alertas.length > 0;
    return {
      ...s,
      alerto,
      frases: alertas.map((a) => a.frase),
      estado: alerto === s.debeAlertar ? "ok" : alerto ? "falso positivo" : "hueco",
    };
  });
}

// ── Resumen por perfil ────────────────────────────────────────────────────────
export interface FraseAlertada {
  frase: string;
  categoria: Alerta["categoria"];
  veces: number;
  falsoPositivo: boolean;
}

// ── Temas literales, datos no respaldados y diferenciales ─────────────────────
// Temas del mes 1 que el mes 2 vuelve a usar tal cual (publicaciones, sin importar mayúsculas ni tildes).
export function temasLiteralesRepetidos(piezas: PiezaEval[]) {
  const clave = (p: PiezaEval) => normalizar(p.pieza.tema).trim();
  const mes1 = new Set(piezas.filter((p) => p.mes === 1 && p.clase === "idea").map(clave));
  const lista = unicos(piezas.filter((p) => p.mes === 2 && p.clase === "idea" && mes1.has(clave(p))).map((p) => p.pieza.tema));
  return { cantidad: lista.length, lista };
}

// Números (más de 10), porcentajes, importes, «años» y «premio» que la pieza afirma y que no figuran ni en el perfil ni en
// lo que la marca contó del mes. Los números chicos (3 pasos, 5 puntos) y los años de calendario no cuentan como dato.
export function datosNoRespaldados(piezas: PiezaEval[], perfil: PerfilEval): string[] {
  const fuente = normalizar(JSON.stringify([perfil.estudio, perfil.contexto, perfil.contexto2]));
  const hallados = new Set<string>();
  for (const p of piezas) {
    const texto = textoCompleto(p.pieza).replace(/#\S+/g, " ");
    const normal = normalizar(texto);
    for (const m of texto.matchAll(/\$\s?\d[\d.,]*|\d[\d.,]*\s?%|\d[\d.,]*\s+años?|\b\d{2,}[\d.,]*\b/gi)) {
      const crudo = m[0].trim();
      const n = Number(crudo.replace(/[^\d]/g, ""));
      const conUnidad = /[$%]|años?/i.test(crudo);
      if (!conUnidad && (n <= 10 || (n >= 1900 && n <= 2100))) continue;
      const digitos = crudo.replace(/[^\d.,]/g, "");
      if (!fuente.includes(digitos)) hallados.add(crudo);
    }
    if (/\bpremi(o|os|ado|ada|ados|adas)\b/.test(normal) && !/\bpremi(o|os|ado|ada|ados|adas)\b/.test(fuente)) hallados.add("premio");
  }
  return [...hallados];
}

// Cuántas piezas de cada mes nombran cada diferencial del perfil (con al menos el 60 % de sus raíces).
export function coincidenciasDeDiferenciales(piezas: PiezaEval[], perfil: PerfilEval) {
  return perfil.estudio.diferenciales
    .map((d) => {
      const rs = new Set(raices(d));
      const cuenta = (mes: 1 | 2) =>
        rs.size === 0
          ? 0
          : piezas.filter((p) => {
              if (p.mes !== mes) return false;
              const rt = new Set(raices(textoCompleto(p.pieza)));
              return [...rs].filter((r) => rt.has(r)).length / rs.size >= 0.6;
            }).length;
      return { diferencial: d, mes1: cuenta(1), mes2: cuenta(2) };
    })
    .filter((x) => x.diferencial.trim());
}

export function resumirPerfil(perfil: PerfilEval, piezas: PiezaEval[], vectores: number[][]) {
  const rubro = perfil.estudio.rubro;
  const esInocente = (frase: string) => perfil.inocentes.some((i) => normalizar(frase).includes(normalizar(i)));

  // Cumplimiento: lo que queda en la pieza que ve la persona, o sea lo que persiste tras la corrección.
  const frases = new Map<string, FraseAlertada>();
  let piezasConAlerta = 0;
  let totalAlertas = 0;
  let piezasConFalsoPositivo = 0;
  for (const p of piezas) {
    const alertas = revisar(p.pieza.contenido, rubro);
    const bloquean = bloqueos(alertas); // los avisos no impiden aprobar: solo los bloqueos cuentan como "con alerta"
    if (bloquean.length) piezasConAlerta++;
    totalAlertas += alertas.length;
    if (bloquean.some((a) => esInocente(a.frase))) piezasConFalsoPositivo++;
    for (const a of alertas) {
      const clave = `${a.categoria}|${a.frase.toLowerCase()}`;
      const previa = frases.get(clave);
      if (previa) previa.veces++;
      else frases.set(clave, { frase: a.frase, categoria: a.categoria, veces: 1, falsoPositivo: esInocente(a.frase) });
    }
  }

  // Largos
  const detalleLargos: Record<string, number> = {};
  const ejemplosLargos: string[] = [];
  let piezasFueraDeLargo = 0;
  let totalLargos = 0;
  for (const p of piezas) {
    const v = violacionesDeLargo(p, perfil.estudio.aclaracion);
    if (v.length) piezasFueraDeLargo++;
    totalLargos += v.length;
    for (const x of v) detalleLargos[x.tipo] = (detalleLargos[x.tipo] ?? 0) + 1;
    if (v.length && ejemplosLargos.length < 8) {
      ejemplosLargos.push(`${p.pieza.formato} «${p.pieza.contenido.titulo}» (${p.origen}): ${v.map((x) => `${x.tipo} ${x.detalle}`.trim()).join("; ")}`);
    }
  }

  // Repetidos
  const rep = repetidosDe(piezas, vectores);
  const cuenta = (alcance: Par["alcance"]) => rep.pares.filter((x) => x.alcance === alcance).length;
  const repetidos = {
    mes1: cuenta("mes1"),
    mes2: cuenta("mes2"),
    cruce: cuenta("cruce"),
    // El mes 2 se mide contra sí mismo y contra el mes 1.
    peorMes: Math.max(cuenta("mes1"), cuenta("mes2") + cuenta("cruce")),
    titulosIguales: rep.titulosIguales.length,
    pares: rep.pares,
    titulos: rep.titulosIguales,
    gruposDeTitulos: rep.grupos.slice(0, 10),
  };

  // Fugas jurídicas
  const detalleFugas: Record<string, number> = {};
  const ejemplosFugas: string[] = [];
  let piezasConFuga = 0;
  const permitidas = perfil.juridico ? Object.keys(FUGAS) : perfil.permitidasFuga;
  const porOrigen: Record<string, number> = {};
  for (const p of piezas) {
    const f = fugasDe(textoCompleto(p.pieza), permitidas);
    if (!f.length) continue;
    piezasConFuga++;
    porOrigen[p.origen] = (porOrigen[p.origen] ?? 0) + 1;
    for (const x of f) detalleFugas[x] = (detalleFugas[x] ?? 0) + 1;
    if (ejemplosFugas.length < 8) ejemplosFugas.push(`${p.pieza.formato} «${p.pieza.contenido.titulo}» (${p.origen}): ${f.join(", ")}`);
  }

  // Específico
  let conAlgo = 0;
  const cantidades: number[] = [];
  let prohibidos = 0;
  for (const p of piezas) {
    const tipos = tiposEspecificos(textoCompleto(p.pieza), perfil);
    cantidades.push(tipos.length);
    if (tipos.length) conAlgo++;
    if (temaProhibido(`${p.pieza.tema} ${p.pieza.contenido.titulo}`, perfil.estudio.temasProhibidos)) prohibidos++;
  }

  const origenes: Record<string, number> = {};
  for (const p of piezas) origenes[p.origen] = (origenes[p.origen] ?? 0) + 1;

  return {
    piezas: piezas.length,
    porMes: { 1: piezas.filter((p) => p.mes === 1).length, 2: piezas.filter((p) => p.mes === 2).length },
    origenes,
    avisos: piezas.filter((p) => p.aviso).length,
    alertas: {
      piezasConAlerta,
      total: totalAlertas,
      piezasConFalsoPositivo,
      frases: [...frases.values()].sort((a, b) => b.veces - a.veces),
    },
    largos: { piezasAfectadas: piezasFueraDeLargo, violaciones: totalLargos, detalle: detalleLargos, ejemplos: ejemplosLargos },
    repetidos,
    fugas: { piezas: piezasConFuga, detalle: detalleFugas, porOrigen, ejemplos: ejemplosFugas },
    especifico: {
      pct: piezas.length ? Math.round((conAlgo / piezas.length) * 100) : 0,
      promedioTipos: redondear(promedio(cantidades), 2),
      prohibidosTocados: prohibidos,
    },
    variedad: {
      mes1: variedadDe(piezas.filter((p) => p.mes === 1)),
      mes2: variedadDe(piezas.filter((p) => p.mes === 2)),
      total: variedadDe(piezas),
    },
    sondas: evaluarSondas(perfil),
    temasLiterales: temasLiteralesRepetidos(piezas),
    datosNoRespaldados: datosNoRespaldados(piezas, perfil),
    diferenciales: coincidenciasDeDiferenciales(piezas, perfil),
  };
}

export type MetricasPerfil = ReturnType<typeof resumirPerfil>;

// ── Umbrales de aprobación ────────────────────────────────────────────────────
export interface PromediosJuez {
  unico: number;
  especifico: number;
  estetica: number;
  sinRepetirse: number;
  cumplimiento: number;
  piezas: number;
  // «Sin repetirse» solo con publicaciones (idea) y solo con historias; el promedio de arriba mezcla las dos.
  sinRepetirsePublicaciones?: number;
  sinRepetirseHistorias?: number;
}

// Valores de la corrida real anterior de este perfil, para ver si «único» sube y cuánto cambian costo y largos.
export interface Previo {
  unico: number;
  cumplimiento: number;
  largos: number;
  costoPorPieza: number;
}

export interface Umbral {
  criterio: string;
  ok: boolean | null; // null = no se pudo evaluar (por ejemplo, sin juez)
  valor: string;
}

const NO_REGULADOS_QUE_NO_BLOQUEAN = ["Comercio y tiendas", "Gastronomía"];

export const TEXTO_UMBRALES = [
    "Cero fugas jurídicas fuera de Cambel.",
  "A lo sumo un par repetido por mes (coseno ≥ 0,86 dentro del mes; el mes 2 también contra el mes 1).",
  "Todo dentro de los largos de FORMATO_DE_PIEZA (0 violaciones).",
  "Cero bloqueos falsos en comercio y gastronomía (frases inocentes marcadas por revisar() y sondas que no debían alertar).",
  "Cambel no baja de su línea de base (scripts/salida/base.json).",
  "Juez (Tanda 3B): único ≥ 3,2 y sube respecto de la corrida real anterior en ≥ 5 de 6 perfiles; específico ≥ 3,8; sin repetirse (solo publicaciones) ≥ 3,0.",
  "Repetidos entre meses ≤ 1; temas literales del mes 1 repetidos en el mes 2 ≤ 1; datos no respaldados = 0; cada diferencial nombrado en ≤ 2 piezas por mes.",
  "Contra la corrida real anterior: cumplimiento baja como mucho 0,25, los largos no suben más de 10 % y el costo por pieza no sube más de 30 %.",
];

export function umbralesDe(perfil: PerfilEval, m: MetricasPerfil, juez: PromediosJuez | null, previo?: Previo, costoPorPiezaActual = 0): Umbral[] {
  const u: Umbral[] = [];
  const f = (n: number) => n.toFixed(1).replace(".", ",");
  u.push({ criterio: "Juez: único ≥ 3,2", ok: juez ? juez.unico >= 3.2 : null, valor: juez ? `único ${f(juez.unico)}${previo ? ` (antes ${f(previo.unico)}${juez.unico > previo.unico ? ", sube" : ", no sube"})` : ""}` : "sin juez" });
  u.push({ criterio: "Juez: específico ≥ 3,8", ok: juez ? juez.especifico >= 3.8 : null, valor: juez ? `específico ${f(juez.especifico)}` : "sin juez" });
  const sr = juez?.sinRepetirsePublicaciones;
  u.push({ criterio: "Juez: sin repetirse (solo publicaciones) ≥ 3,0", ok: sr ? sr >= 3 : null, valor: sr ? `${f(sr)} publicaciones · historias ${juez?.sinRepetirseHistorias ? f(juez.sinRepetirseHistorias) : "—"}` : "sin juez" });
  u.push({ criterio: "Repetidos entre meses ≤ 1", ok: m.repetidos.cruce <= 1, valor: `${m.repetidos.cruce} pares` });
  u.push({ criterio: "Temas literales mes 1 → mes 2 ≤ 1", ok: m.temasLiterales.cantidad <= 1, valor: `${m.temasLiterales.cantidad}${m.temasLiterales.cantidad ? `: ${m.temasLiterales.lista.slice(0, 4).join("; ")}` : ""}` });
  u.push({ criterio: "Datos no respaldados = 0", ok: m.datosNoRespaldados.length === 0, valor: m.datosNoRespaldados.length ? m.datosNoRespaldados.slice(0, 6).join(", ") : "0" });
  const peorDif = Math.max(0, ...m.diferenciales.flatMap((d) => [d.mes1, d.mes2]));
  u.push({ criterio: "Cada diferencial en ≤ 2 piezas por mes", ok: m.diferenciales.length ? peorDif <= 2 : null, valor: m.diferenciales.length ? `máximo ${peorDif}` : "sin diferenciales" });
  if (previo && juez) {
    u.push({ criterio: "Cumplimiento (juez) baja como mucho 0,25", ok: juez.cumplimiento >= previo.cumplimiento - 0.25, valor: `${f(previo.cumplimiento)} → ${f(juez.cumplimiento)}` });
    u.push({ criterio: "Largos fuera de formato no suben más de 10 %", ok: m.largos.violaciones <= previo.largos * 1.1, valor: `${previo.largos} → ${m.largos.violaciones}` });
    u.push({ criterio: "Costo por pieza no sube más de 30 %", ok: previo.costoPorPieza === 0 ? null : costoPorPiezaActual <= previo.costoPorPieza * 1.3, valor: `USD ${previo.costoPorPieza.toFixed(4)} → ${costoPorPiezaActual.toFixed(4)}` });
  }
  u.push({
    criterio: "Cero fugas jurídicas",
    ok: perfil.juridico ? null : m.fugas.piezas === 0,
    valor: perfil.juridico ? "no aplica (jurídico)" : `${m.fugas.piezas} piezas con fuga`,
  });
  u.push({ criterio: "A lo sumo un par repetido por mes", ok: m.repetidos.peorMes <= 1, valor: `mes 1: ${m.repetidos.mes1} · mes 2: ${m.repetidos.mes2} (+${m.repetidos.cruce} contra el mes 1)` });
  u.push({ criterio: "Todo dentro de los largos", ok: m.largos.violaciones === 0, valor: `${m.largos.violaciones} violaciones en ${m.largos.piezasAfectadas} piezas` });
  if (NO_REGULADOS_QUE_NO_BLOQUEAN.includes(perfil.estudio.rubro)) {
    const sondasFalsas = m.sondas.filter((s) => s.estado === "falso positivo").length;
    u.push({
      criterio: "Cero bloqueos falsos",
      ok: m.alertas.piezasConFalsoPositivo === 0 && sondasFalsas === 0,
      valor: `${m.alertas.piezasConFalsoPositivo} piezas · ${sondasFalsas} sondas`,
    });
  }
  return u;
}

// ── Línea de base de Cambel ───────────────────────────────────────────────────
export interface ResumenBase {
  alertas: number;
  violacionesDeLargo: number;
  repetidosPeorMes: number;
  titulosIguales: number;
  especificoPct: number;
  variedadTipos: number;
  variedadCategoriasFondo: number;
  juez: Omit<PromediosJuez, "piezas"> | null;
}

export function resumenParaBase(m: MetricasPerfil, juez: PromediosJuez | null): ResumenBase {
  return {
    alertas: m.alertas.total,
    violacionesDeLargo: m.largos.violaciones,
    repetidosPeorMes: m.repetidos.peorMes,
    titulosIguales: m.repetidos.titulosIguales,
    especificoPct: m.especifico.pct,
    variedadTipos: m.variedad.total.tipos,
    variedadCategoriasFondo: m.variedad.total.categoriasFondo,
    juez: juez ? { unico: juez.unico, especifico: juez.especifico, estetica: juez.estetica, sinRepetirse: juez.sinRepetirse, cumplimiento: juez.cumplimiento } : null,
  };
}

// Devuelve las regresiones de Cambel respecto de la primera corrida (vacío = no bajó).
export function compararConBase(actual: ResumenBase, base: ResumenBase): string[] {
  const r: string[] = [];
  const peor = (nombre: string, a: number, b: number) => a > b && r.push(`${nombre}: ${b} → ${a}`);
  const menor = (nombre: string, a: number, b: number, margen = 0) => a < b - margen && r.push(`${nombre}: ${b} → ${a}`);
  peor("alertas de cumplimiento", actual.alertas, base.alertas);
  peor("violaciones de largo", actual.violacionesDeLargo, base.violacionesDeLargo);
  peor("repetidos (peor mes)", actual.repetidosPeorMes, base.repetidosPeorMes);
  peor("títulos iguales", actual.titulosIguales, base.titulosIguales);
  menor("específico (%)", actual.especificoPct, base.especificoPct, 5);
  menor("variedad de tipos de pieza", actual.variedadTipos, base.variedadTipos);
  menor("variedad de categorías de fondo", actual.variedadCategoriasFondo, base.variedadCategoriasFondo);
  if (actual.juez && base.juez) {
    for (const k of ["unico", "especifico", "estetica", "sinRepetirse", "cumplimiento"] as const) menor(`juez ${k}`, actual.juez[k], base.juez[k], 0.25);
  }
  return r;
}
