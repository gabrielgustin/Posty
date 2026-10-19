// Banco de pruebas por rubro: arma uno o dos meses completos para seis marcas de rubros distintos con la
// lógica REAL de lib/ (huecos, propuesta base, propuesta con IA, redacción con la memoria acumulándose,
// historias derivadas y fondos), mide la calidad y escribe un informe.
//
//   npx tsx scripts/evaluar-rubros.ts --simulado       → gratis: sin llamadas, usa los bancos de ejemplo y
//                                                         embeddings falsos. No lee .env.local.
//   npx tsx scripts/evaluar-rubros.ts                  → real: necesita OPENROUTER_API_KEY (de .env.local).
//                                                         Cuesta unos centavos; aborta si pasa de USD 1,00.
//
// Opciones: --perfil=<id>[,<id>] · --meses=1|2 (por defecto 2) · --sin-juez · --ahorro · --tope=<USD>
//           · --mes=AAAA-MM (primer mes; por defecto 2026-11) · --muestra=<n piezas para el juez>
//           · --guardar-base (pisa la línea de base de Cambel de este modo)
//
// Salida en scripts/salida/: informe.md, <perfil>.json, demo-local.json y base.json.
// No escribe en ninguna base de datos: todo queda en archivos locales.
import "./comun";
import { Resvg } from "@resvg/resvg-js";
import { limpiarContexto } from "@/lib/contexto-mes";
import { revisar } from "@/lib/cumplimiento";
import type { DisenoPieza } from "@/lib/diseno/esquema";
import { disenoPorDefecto } from "@/lib/diseno/por-defecto";
import { disenoConFondo, FACTOR_MEDICION, fondosDelMes } from "@/lib/fondos/diseno";
import { elegirFondo } from "@/lib/fondos/elegir";
import { fondoPorId, lienzoDe, svgDeFondo } from "@/lib/fondos/registro";
import { generarTexto } from "@/lib/ia/generarTexto";
import { embeber } from "@/lib/ia/openrouter";
import { planificar } from "@/lib/ia/planificar";
import { perfilDe } from "@/lib/ia/tipos";
import { memoriaDe } from "@/lib/memoria";
import { areaSugerida, horarioSugerido } from "@/lib/piezas";
import { huecosDelMes, type Hueco } from "@/lib/planificador";
import { historiaDelPlan, ordenar, planDeHistorias, propuestaBase, type BaseHistoria, type Idea } from "@/lib/propuesta";
import type { Estudio, Pieza } from "@/lib/tipos";
import {
  bandera,
  escribirSalida,
  Gasto,
  hayClave,
  leerSalida,
  SIMULADO,
  TopeSuperado,
  usd,
  valor,
  vectorFalso,
} from "./comun";
import { CRITERIOS, juzgar, MODELO_JUEZ, muestraDe, MUESTRA_MAXIMA, type ResultadoJuez } from "./rubros/juez";
import {
  compararConBase,
  resumenParaBase,
  resumirPerfil,
  TEXTO_UMBRALES,
  textoParaVector,
  umbralesDe,
  type Previo,
  type MetricasPerfil,
  type PiezaEval,
  type ResumenBase,
  type Umbral,
} from "./rubros/metricas";
import { PERFILES, perfilPorId, type PerfilEval } from "./rubros/perfiles";

// ── Opciones ─────────────────────────────────────────────────────────────────
const ids = valor("perfil")?.split(",").map((s) => s.trim()).filter(Boolean);
const perfiles = ids?.length ? ids.map(perfilPorId) : PERFILES;
const MESES = Math.min(2, Math.max(1, Number(valor("meses") ?? 2) || 2));
const SIN_JUEZ = bandera("sin-juez") || SIMULADO;
const AHORRO = bandera("ahorro");
const TOPE = Number((valor("tope") ?? "1").replace(",", ".")) || 1;
const MUESTRA = Math.max(1, Math.min(20, Number(valor("muestra") ?? MUESTRA_MAXIMA) || MUESTRA_MAXIMA));
const MES_INICIAL = valor("mes") ?? "2026-11";
const ACTUALIZADA = "2026-10-19T12:00:00.000Z";

const gasto = new Gasto(TOPE);
let topeAlcanzado: string | null = null;

function mesDe(n: 1 | 2) {
  const [a, m] = MES_INICIAL.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1 + (n - 1), 1));
  return { iso: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`, anio: d.getUTCFullYear(), mes0: d.getUTCMonth() };
}

// ── Diseño de la placa (como disenoNuevo, pero con resvg en vez del navegador) ─
function disenar(pieza: Pieza, estudio: Estudio, usados: string[]) {
  const fondo = elegirFondo(pieza, estudio, usados);
  const categoria = fondoPorId(fondo.id)?.categoria;
  try {
    const lienzo = lienzoDe(pieza.formato);
    const svg = svgDeFondo(fondo, estudio, lienzo, "medir");
    if (!svg) throw new Error("sin svg");
    const ancho = Math.round(lienzo.ancho * FACTOR_MEDICION);
    const img = new Resvg(svg, { fitTo: { mode: "width", value: ancho }, font: { loadSystemFonts: false } }).render();
    const diseno: DisenoPieza = disenoConFondo(pieza, estudio, fondo, { datos: img.pixels, ancho: img.width, alto: img.height });
    return { diseno, fondoId: fondo.id, categoria };
  } catch {
    // Igual que la app: si no se puede medir, la pieza queda con el diseño de siempre más el fondo elegido.
    return { diseno: { ...disenoPorDefecto(pieza, estudio), fondo }, fondoId: fondo.id, categoria };
  }
}

// ── Un mes completo de un perfil ─────────────────────────────────────────────
interface RastroMes {
  mes: string;
  huecos: Hueco[];
  propuestaBase: Idea[];
  baseSinAreaSugerida: number;
  propuesta: { ideas: Idea[]; mensaje: string; origen: string; aviso?: string; costoUsd?: number };
  historias: { id: string; fecha: string; tipo: string; base: string }[];
}

interface Corrida {
  perfil: PerfilEval;
  locales: Pieza[];
  piezas: PiezaEval[];
  rastro: RastroMes[];
}

async function correrMes(c: Corrida, n: 1 | 2) {
  const { perfil } = c;
  const estudio = perfil.estudio;
  const { iso: mes, anio, mes0 } = mesDe(n);
  const desde = `${mes}-01`;
  const contexto = limpiarContexto(n === 1 ? perfil.contexto : perfil.contexto2);
  const memoriaMax = AHORRO ? 20 : 80;

  const huecos = huecosDelMes(estudio, c.locales, anio, mes0, desde);
  const base = propuestaBase(estudio, c.locales, huecos, contexto);
  const baseSinAreaSugerida = base.filter((i) => areaSugerida(i.tema, estudio.areas) === null).length;

  const rp = await planificar(
    { estudio: perfilDe(estudio), mes, desde, ideas: base, contextoMes: contexto, memoria: memoriaDe(c.locales) },
    !SIMULADO,
  );
  gasto.sumar(rp.uso, "propuesta");
  const ideas = ordenar(rp.ideas);
  const rastro: RastroMes = {
    mes,
    huecos,
    propuestaBase: base,
    baseSinAreaSugerida,
    propuesta: { ideas, mensaje: rp.mensaje, origen: rp.origen, aviso: rp.aviso, costoUsd: rp.uso?.costoUsd },
    historias: [],
  };
  c.rastro.push(rastro);

  const registrar = (e: PiezaEval, pieza: Pieza) => {
    const d = disenar(pieza, estudio, fondosDelMes(c.locales, pieza.fecha));
    const conDiseno: Pieza = { ...pieza, contenido: { ...pieza.contenido, diseno: d.diseno } };
    c.locales.push(conDiseno);
    c.piezas.push({ ...e, pieza: conDiseno, fondoId: d.fondoId, categoriaFondo: d.categoria });
  };

  // 1) Publicaciones y reel, de a una, con la memoria acumulándose.
  const porIdea = new Map<string, Pieza>();
  for (const [i, idea] of ideas.entries()) {
    const r = await generarTexto({
      estudio: perfilDe(estudio),
      tema: idea.tema,
      formato: idea.formato,
      area: idea.area,
      enfoque: idea.enfoque || undefined,
      mes,
      memoria: memoriaDe(c.locales).slice(0, memoriaMax),
      ahorro: AHORRO || undefined,
      contextoMes: contexto,
    });
    gasto.sumar(r.uso, "redacción");
    const pieza: Pieza = {
      id: `${perfil.id}-m${n}-${String(i + 1).padStart(2, "0")}`,
      estudioId: estudio.id,
      formato: idea.formato,
      area: idea.area,
      tema: idea.tema,
      fecha: idea.fecha,
      hora: horarioSugerido(idea.formato, idea.fecha).hora,
      estado: "pendiente",
      version: 1,
      actualizada: ACTUALIZADA,
      contenido: r.contenido,
    };
    registrar({ mes: n, clase: "idea", ideaId: idea.id, pieza, origen: r.origen, aviso: r.aviso, costoUsd: r.uso?.costoUsd ?? 0 }, pieza);
    porIdea.set(idea.id, c.locales[c.locales.length - 1]);
  }

  // 2) Historias que acompañan a las publicaciones (se arman sin IA, a partir de cada publicación).
  const bases: BaseHistoria[] = ideas.map((i) => ({ id: i.id, tema: i.tema, fecha: i.fecha }));
  const plan = planDeHistorias(huecos, bases);
  for (const [i, h] of plan.entries()) {
    const publicacion = porIdea.get(h.base.id);
    const derivada = publicacion ? historiaDelPlan(estudio, publicacion, h, c.locales) : null;
    if (!derivada) continue;
    const pieza: Pieza = {
      id: `${perfil.id}-m${n}-h${String(i + 1).padStart(2, "0")}`,
      estudioId: estudio.id,
      formato: "historia",
      area: derivada.area,
      tema: derivada.tema,
      fecha: h.fecha,
      hora: horarioSugerido("historia", h.fecha).hora,
      estado: "pendiente",
      version: 1,
      actualizada: ACTUALIZADA,
      contenido: derivada.contenido,
    };
    registrar({ mes: n, clase: "historia", tipoHistoria: h.tipo, pieza, origen: "derivada", costoUsd: 0 }, pieza);
    rastro.historias.push({ id: pieza.id, fecha: h.fecha, tipo: h.tipo, base: h.base.tema });
  }

  // Al terminar el mes, lo que se armó se da por publicado: es lo que el mes siguiente tiene en la memoria.
  if (n === 1) c.locales = c.locales.map((p) => ({ ...p, estado: "publicada" as const }));
}

// ── Vectores para medir repetidos ────────────────────────────────────────────
async function vectores(piezas: PiezaEval[]): Promise<number[][]> {
  const textos = piezas.map(textoParaVector);
  if (SIMULADO || topeAlcanzado || textos.length === 0) return textos.map((t) => vectorFalso(t));
  const r = await embeber(textos);
  gasto.sumar(r.uso, "embeddings");
  return r.vectores;
}

// ── Resultado de un perfil ───────────────────────────────────────────────────
interface ResultadoPerfil {
  perfil: PerfilEval;
  corrida: Corrida;
  metricas: MetricasPerfil | null;
  juez: ResultadoJuez | null;
  umbrales: Umbral[];
  error?: string;
}

async function evaluarPerfil(perfil: PerfilEval): Promise<ResultadoPerfil> {
  const corrida: Corrida = { perfil, locales: [], piezas: [], rastro: [] };
  const res: ResultadoPerfil = { perfil, corrida, metricas: null, juez: null, umbrales: [] };
  console.log(`\n── ${perfil.estudio.nombre} (${perfil.estudio.rubro}, ${perfil.estudio.plan === "avanzado" ? "Imparable" : "Constante"}) ──`);
  try {
    for (const n of [1, 2] as const) {
      if (n > MESES) break;
      await correrMes(corrida, n);
      console.log(`  mes ${n}: ${corrida.piezas.filter((p) => p.mes === n).length} piezas · gastado ${usd(gasto.total)}`);
    }
  } catch (e) {
    res.error = e instanceof Error ? e.message : String(e);
    if (e instanceof TopeSuperado) topeAlcanzado = e.message;
    console.error(`  ✗ ${res.error}`);
  }
  let juez: ResultadoJuez | null = null;
  if (!res.error && !SIN_JUEZ && corrida.piezas.length > 0) {
    try {
      juez = await juzgar(perfil, corrida.piezas, muestraDe(corrida.piezas, MUESTRA), (u) => gasto.sumar(u, "juez"));
      if (juez.error) console.warn(`  juez: ${juez.error}`);
    } catch (e) {
      if (e instanceof TopeSuperado) topeAlcanzado = e.message;
      console.warn(`  juez: ${e instanceof Error ? e.message : e}`);
    }
  }
  await finalizarPerfil(res, juez);
  return res;
}

async function finalizarPerfil(res: ResultadoPerfil, juez: ResultadoJuez | null) {
  const { perfil, corrida } = res;
  res.juez = juez;
  // Valores de la última corrida REAL de este perfil (se arrastran aunque en el medio se corra una simulada).
  const anterior = leerSalida<{ modo?: string; juez?: ResultadoJuez | null; metricas?: { largos?: { violaciones?: number } } | null; piezas?: { costoUsd?: number }[]; previoReal?: Previo }>(`${perfil.id}.json`);
  let previoReal: Previo | undefined = anterior?.previoReal;
  if (anterior?.modo === "real" && anterior.juez && anterior.juez.promedios.piezas > 0) {
    const costos = (anterior.piezas ?? []).map((p) => p.costoUsd ?? 0);
    previoReal = {
      unico: anterior.juez.promedios.unico,
      cumplimiento: anterior.juez.promedios.cumplimiento,
      largos: anterior.metricas?.largos?.violaciones ?? 0,
      costoPorPieza: costos.length ? costos.reduce((a, b) => a + b, 0) / costos.length : 0,
    };
  }
  if (corrida.piezas.length > 0) {
    let v: number[][];
    try {
      v = await vectores(corrida.piezas);
    } catch (e) {
      if (e instanceof TopeSuperado) topeAlcanzado = e.message;
      console.warn(`  embeddings reales no disponibles (${e instanceof Error ? e.message : e}): se usan los falsos`);
      v = corrida.piezas.map((p) => vectorFalso(textoParaVector(p)));
    }
    res.metricas = resumirPerfil(perfil, corrida.piezas, v);
    const costoPorPieza = corrida.piezas.length ? corrida.piezas.reduce((t, p) => t + p.costoUsd, 0) / corrida.piezas.length : 0;
    res.umbrales = umbralesDe(perfil, res.metricas, juez && juez.promedios.piezas > 0 ? juez.promedios : null, previoReal, costoPorPieza);
  }
  escribirSalida(`${perfil.id}.json`, {
    perfil: perfil.id,
    modo: SIMULADO ? "simulado" : "real",
    rubro: perfil.estudio.rubro,
    plan: perfil.estudio.plan,
    error: res.error,
    metricas: res.metricas,
    umbrales: res.umbrales,
    previoReal,
    juez,
    meses: corrida.rastro,
    piezas: corrida.piezas.map((p) => ({
      mes: p.mes,
      clase: p.clase,
      tipoHistoria: p.tipoHistoria,
      origen: p.origen,
      aviso: p.aviso,
      costoUsd: p.costoUsd,
      fondoId: p.fondoId,
      categoriaFondo: p.categoriaFondo,
      pieza: p.pieza,
    })),
  });
}

// ── Informe ──────────────────────────────────────────────────────────────────
const cel = (s: string | number) => String(s).replace(/\|/g, "\\|").replace(/\n/g, " ");
const marcaOk = (ok: boolean | null) => (ok === null ? "—" : ok ? "✅" : "❌");
const num = (n: number | undefined) => (n === undefined || n === 0 ? "—" : n.toFixed(1).replace(".", ","));

function hallazgos(resultados: ResultadoPerfil[]): string[] {
  const h: string[] = [];
  for (const r of resultados) {
    const m = r.metricas;
    if (!m) continue;
    const nombre = r.perfil.estudio.nombre;
    if (!r.perfil.juridico && m.fugas.piezas > 0) {
      const origen = Object.entries(m.fugas.porOrigen).map(([k, v]) => `${k}: ${v}`).join(", ");
      const claves = Object.entries(m.fugas.detalle).map(([k, v]) => `«${k}» ×${v}`).join(", ");
      h.push(`**Fuga jurídica en ${nombre}** (${r.perfil.estudio.rubro}): ${m.fugas.piezas} de ${m.piezas} piezas (${claves}). Por origen: ${origen}.`);
    }
    const sinArea = r.corrida.rastro.reduce((s, x) => s + x.baseSinAreaSugerida, 0);
    const totalIdeas = r.corrida.rastro.reduce((s, x) => s + x.propuestaBase.length, 0);
    if (!r.perfil.juridico && totalIdeas > 0 && sinArea / totalIdeas >= 0.5) {
      h.push(
        `**Área de la propuesta base en ${nombre}**: ${sinArea} de ${totalIdeas} ideas no tienen un área sugerida (\`areaSugerida\` en lib/piezas.ts solo conoce vocabulario jurídico) y caen en «${r.perfil.estudio.areas[0]}». Sin IA, todas las piezas salen de la misma área.`,
      );
    }
    const largos = Object.entries(m.largos.detalle).sort((a, b) => b[1] - a[1]).slice(0, 3);
    if (m.largos.violaciones > 0) {
      h.push(`**Largos en ${nombre}**: ${m.largos.violaciones} violaciones en ${m.largos.piezasAfectadas} de ${m.piezas} piezas (las más frecuentes: ${largos.map(([k, v]) => `${k} ×${v}`).join("; ")}).`);
    }
    const falsos = m.alertas.frases.filter((f) => f.falsoPositivo);
    if (falsos.length) h.push(`**Falsos positivos en ${nombre}**: ${falsos.map((f) => `«${f.frase}» ×${f.veces}`).join(", ")} marcados por revisar().`);
    const otras = m.alertas.frases.filter((f) => !f.falsoPositivo);
    if (otras.length) h.push(`**Alertas persistentes en ${nombre}**: ${otras.map((f) => `«${f.frase}» (${f.categoria}) ×${f.veces}`).join(", ")}.`);
    for (const s of m.sondas.filter((x) => x.estado !== "ok")) {
      h.push(`**Sonda ${s.estado} en ${nombre}**: «${s.texto}» — ${s.nota}`);
    }
    if (m.repetidos.peorMes > 1) h.push(`**Repetidos en ${nombre}**: mes 1 ${m.repetidos.mes1} · mes 2 ${m.repetidos.mes2} (+${m.repetidos.cruce} contra el mes 1).`);
    if (m.repetidos.titulosIguales > 0) h.push(`**Títulos iguales en ${nombre}**: ${m.repetidos.titulosIguales} pares; los más repetidos: ${m.repetidos.gruposDeTitulos.slice(0, 3).map((g) => `«${g.titulo}» ×${g.veces}`).join(", ")}.`);
    if (m.especifico.pct < 70) h.push(`**Poco específico en ${nombre}**: solo ${m.especifico.pct}% de las piezas menciona áreas, diferenciales, zona o productos de la marca.`);
    if (m.especifico.prohibidosTocados > 0) h.push(`**Tema prohibido en ${nombre}**: ${m.especifico.prohibidosTocados} piezas tocan un tema prohibido.`);
    if (m.variedad.total.categoriasFondo < 3 && m.piezas >= 8) h.push(`**Fondos en ${nombre}**: solo ${m.variedad.total.categoriasFondo} categorías de fondo en todo el período.`);
    if (m.avisos > 0) h.push(`**Avisos en ${nombre}**: ${m.avisos} piezas con aviso (la IA no pudo redactar y se usó un texto de ejemplo).`);
    if (r.error) h.push(`**Error en ${nombre}**: ${r.error}`);
  }
  const conFugaDeBanco = resultados.filter((r) => !r.perfil.juridico && (r.metricas?.fugas.porOrigen.ejemplo ?? 0) > 0);
  if (conFugaDeBanco.length) {
    h.push(
      `**El banco de ejemplos no mira el rubro**: \`buscar\` (lib/ia/ejemplos.ts) acepta cualquier tema con parecido ≥ 0,5 por raíces de palabras y filtra solo por trato, así que devuelve piezas jurídicas para temas de ${conFugaDeBanco.map((r) => r.perfil.estudio.nombre).join(", ")}. Las historias derivadas de esas piezas arrastran la fuga.`,
    );
  }
  return h;
}

function tablaResumen(resultados: ResultadoPerfil[]) {
  const filas = resultados.map((r) => {
    const m = r.metricas;
    const j = r.juez && r.juez.promedios.piezas > 0 ? r.juez.promedios : null;
    if (!m) return `| ${cel(r.perfil.estudio.nombre)} | sin datos |`;
    return `| ${cel(r.perfil.estudio.nombre)} | ${cel(r.perfil.estudio.rubro)} | ${m.piezas} | ${m.alertas.piezasConAlerta} (${m.alertas.piezasConFalsoPositivo} falsas) | ${m.largos.piezasAfectadas} (${m.largos.violaciones}) | ${m.repetidos.mes1}/${m.repetidos.mes2}/${m.repetidos.cruce} · ${m.repetidos.titulosIguales} | ${m.fugas.piezas} | ${m.especifico.pct}% | ${m.variedad.total.areas}/${m.variedad.total.formatos}/${m.variedad.total.tipos}/${m.variedad.total.categoriasFondo} | ${j ? `${num(j.unico)} · ${num(j.especifico)} · ${num(j.estetica)} · ${num(j.sinRepetirse)} · ${num(j.cumplimiento)}` : "—"} |`;
  });
  return [
    "| Perfil | Rubro | Piezas | Con alerta | Piezas fuera de largo (violaciones) | Repetidos mes 1 / mes 2 / cruce · títulos iguales | Con fuga jurídica | Específico | Variedad: áreas / formatos / tipos / categorías de fondo | Juez: único · específico · estética · sin repetirse · cumplimiento |",
    "|---|---|---|---|---|---|---|---|---|---|",
    ...filas,
  ].join("\n");
}

function tablaUnicidad(resultados: ResultadoPerfil[]) {
  const filas = resultados.map((r) => {
    const m = r.metricas;
    if (!m) return `| ${cel(r.perfil.estudio.nombre)} | sin datos |`;
    const p = r.juez && r.juez.promedios.piezas > 0 ? r.juez.promedios : null;
    const dif = m.diferenciales.length ? m.diferenciales.map((d) => `${cel(d.diferencial.slice(0, 28))} ${d.mes1}/${d.mes2}`).join("; ") : "—";
    return `| ${cel(r.perfil.estudio.nombre)} | ${p ? `${num(p.sinRepetirse)} · ${num(p.sinRepetirsePublicaciones)} · ${num(p.sinRepetirseHistorias)}` : "—"} | ${m.temasLiterales.cantidad}${m.temasLiterales.cantidad ? ` (${cel(m.temasLiterales.lista.slice(0, 3).join("; "))})` : ""} | ${m.datosNoRespaldados.length}${m.datosNoRespaldados.length ? ` (${cel(m.datosNoRespaldados.slice(0, 5).join(", "))})` : ""} | ${dif} |`;
  });
  return [
    "| Perfil | Sin repetirse: todas · solo publicaciones · historias | Temas literales mes 1 → mes 2 | Datos no respaldados | Diferencial: piezas mes 1/mes 2 |",
    "|---|---|---|---|---|",
    ...filas,
  ].join("\n");
}

function seccionPerfil(r: ResultadoPerfil) {
  const m = r.metricas;
  const l: string[] = [`### ${r.perfil.estudio.nombre} · ${r.perfil.estudio.rubro}`, ""];
  if (!m) return [...l, "Sin datos.", ""].join("\n");
  l.push("| Mes | Fecha | Formato | Pieza | Título | Origen | Alertas | Fondo |", "|---|---|---|---|---|---|---|---|");
  for (const p of r.corrida.piezas) {
    const tipo = p.clase === "historia" ? `historia (${p.tipoHistoria})` : p.pieza.formato;
    l.push(`| ${p.mes} | ${p.pieza.fecha} | ${tipo} | ${cel(p.pieza.area)} | ${cel(p.pieza.contenido.titulo)} | ${p.origen} | ${cel(revisar(p.pieza.contenido, r.perfil.estudio.rubro).map((a) => a.frase).join(", "))} | ${p.categoriaFondo ?? ""} |`);
  }
  l.push("");
  if (m.fugas.ejemplos.length) l.push("**Fugas jurídicas**", "", ...m.fugas.ejemplos.map((e) => `- ${e}`), "");
  if (m.largos.ejemplos.length) l.push("**Fuera de largo**", "", ...m.largos.ejemplos.map((e) => `- ${e}`), "");
  if (m.repetidos.pares.length) {
    l.push("**Pares repetidos**", "", ...m.repetidos.pares.map((x) => `- (${x.alcance}) «${x.tituloA}» ≈ «${x.tituloB}» · coseno ${x.coseno}`), "");
  }
  if (r.juez && r.juez.piezas.length) {
    l.push("**Juez**", "", "| Pieza | Único | Específico | Estética | Sin repetirse | Cumplimiento |", "|---|---|---|---|---|---|");
    for (const p of r.juez.piezas) {
      l.push(`| mes ${p.mes} · ${p.formato} · ${cel(p.titulo)} | ${CRITERIOS.map((k) => `${p.puntajes[k]} — ${cel(p.motivos[k])}`).join(" | ")} |`);
    }
    l.push("");
  }
  return l.join("\n");
}

function informe(resultados: ResultadoPerfil[], extra: { baseMensaje: string[]; abortado: string | null }) {
  const l: string[] = [];
  l.push(`# Informe de rubros — ${SIMULADO ? "SIMULADO" : "REAL"}`, "");
  l.push(
    `- Generado: ${new Date().toISOString()}`,
    `- Modo: ${SIMULADO ? "simulado (sin llamadas: bancos de ejemplo de lib/ia/ejemplos.ts y embeddings falsos; no hay IA, así que los resultados de texto reflejan el respaldo de la demo, no al modelo)" : `real (modelo de texto del repo; juez ${SIN_JUEZ ? "desactivado" : MODELO_JUEZ})`}`,
    `- Perfiles: ${resultados.map((r) => r.perfil.id).join(", ")} · meses: ${MESES} (${mesDe(1).iso}${MESES > 1 ? ` y ${mesDe(2).iso}` : ""}) · ahorro: ${AHORRO ? "sí" : "no"}`,
    `- Costo de la corrida: ${usd(gasto.total)} en ${gasto.llamadas} llamadas con costo, ${gasto.tokensEntrada} tokens de entrada y ${gasto.tokensSalida} de salida (tope de seguridad: ${usd(TOPE)})`,
    "",
  );
  if (extra.abortado) l.push(`> **Corrida abortada**: ${extra.abortado} Los perfiles que faltan no se evaluaron.`, "");
  l.push("## Resumen por perfil", "", tablaResumen(resultados), "");
  l.push(
    "Cómo leerla: «con alerta» = piezas a las que `revisar()` les deja alguna alerta en lo que recibe la persona (o sea, las que persisten tras la única corrección de `generarTexto`); «falsas» = alertas sobre frases que ese negocio usa con naturalidad. «Repetidos» cuenta pares con coseno ≥ 0,86 comparando publicaciones con publicaciones e historias con historias.",
    "",
  );
  l.push("### Unicidad (Tanda 3B)", "", tablaUnicidad(resultados), "");
  const conJuez = resultados.filter((r) => r.juez && r.juez.promedios.piezas > 0);
  const suben = resultados.filter((r) => r.umbrales.some((u) => u.criterio === "Juez: único ≥ 3,2" && u.valor.includes(", sube")));
  l.push(`- Único ≥ 3,2: ${conJuez.filter((r) => r.juez!.promedios.unico >= 3.2).length} de ${conJuez.length} perfiles con juez · único sube respecto de la corrida real anterior: ${suben.length} de ${conJuez.length} (meta ≥ 5 de 6).`, "");

  l.push("## Umbrales de aprobación", "", ...TEXTO_UMBRALES.map((t) => `- ${t}`), "");
  const criterios = [...new Set(resultados.flatMap((r) => r.umbrales.map((u) => u.criterio)))];
  if (criterios.length) {
    l.push(`| Criterio | ${resultados.map((r) => cel(r.perfil.estudio.nombre)).join(" | ")} |`, `|---|${resultados.map(() => "---").join("|")}|`);
    for (const c of criterios) {
      l.push(`| ${cel(c)} | ${resultados.map((r) => { const u = r.umbrales.find((x) => x.criterio === c); return u ? `${marcaOk(u.ok)} ${cel(u.valor)}` : "—"; }).join(" | ")} |`);
    }
    l.push("");
  }
  l.push("## Cambel contra su línea de base", "", ...extra.baseMensaje.map((m) => `- ${m}`), "");

  const hs = hallazgos(resultados);
  l.push("## Hallazgos", "", ...(hs.length ? hs.map((x) => `- ${x}`) : ["- Sin hallazgos."]), "");

  l.push("## Sondas de las reglas de cumplimiento", "", "Frases fijas pasadas por `revisarTexto` con el rubro de cada marca (determinista, sin IA). «hueco» = tendría que alertar y no alerta; «falso positivo» = alerta y no debería.", "");
  l.push("| Perfil | Rubro | Frase | Esperado | Resultado | Nota |", "|---|---|---|---|---|---|");
  for (const r of resultados) {
    for (const s of r.metricas?.sondas ?? []) {
      l.push(`| ${cel(r.perfil.estudio.nombre)} | ${cel(r.perfil.estudio.rubro)} | ${cel(s.texto)} | ${s.debeAlertar ? "alerta" : "sin alerta"} | ${s.estado === "ok" ? "ok" : `**${s.estado}**`}${s.frases.length ? ` (${cel(s.frases.join(", "))})` : ""} | ${cel(s.nota)} |`);
    }
  }
  l.push("");

  if (!SIN_JUEZ) {
    l.push("## Juez", "", `Modelo: ${MODELO_JUEZ}. Muestra de hasta ${MUESTRA} piezas por perfil; puntajes de 1 a 5. Ojo: juez y generador son de la misma familia de modelos, así que tienden a ser indulgentes; sirve para comparar corridas entre sí más que como nota absoluta.`, "");
  }
  l.push("## Costo", "", `Total: ${usd(gasto.total)}.`, "", ...Object.entries(gasto.porEtapa).map(([k, v]) => `- ${k}: ${usd(v)}`), "");
  l.push("## Detalle por perfil", "", ...resultados.map(seccionPerfil));
  return l.join("\n");
}

// ── Demo local ───────────────────────────────────────────────────────────────
// Formato de lib/datos/local.ts: cada clave de localStorage guarda un JSON en texto.
function demoLocal(resultados: ResultadoPerfil[]) {
  const estudios = PERFILES.map((p) => p.estudio);
  const piezas = resultados.flatMap((r) => r.corrida.piezas.map((p) => p.pieza));
  return {
    _como_usarlo:
      "En http://localhost:3900 (sin iniciar sesión) abrí la consola del navegador y pegá: const d = <este archivo>; Object.entries(d).filter(([k]) => k.startsWith('posty:')).forEach(([k, v]) => localStorage.setItem(k, v)); location.reload()",
    "posty:v1:estudios": JSON.stringify(estudios),
    "posty:v1:piezas": JSON.stringify(piezas),
  };
}

// ── Línea de base de Cambel ──────────────────────────────────────────────────
interface Base {
  simulado?: { guardada: string; meses: number; resumen: ResumenBase };
  real?: { guardada: string; meses: number; resumen: ResumenBase };
}

function lineaDeBase(resultados: ResultadoPerfil[]): string[] {
  const r = resultados.find((x) => x.perfil.id === "cambel");
  if (!r?.metricas) return ["Cambel no se evaluó en esta corrida: no hay nada que comparar."];
  const clave = SIMULADO ? "simulado" : "real";
  const j = r.juez && r.juez.promedios.piezas > 0 ? r.juez.promedios : null;
  const actual = resumenParaBase(r.metricas, j);
  const base = leerSalida<Base>("base.json") ?? {};
  const previa = base[clave];
  if (!previa || bandera("guardar-base")) {
    base[clave] = { guardada: new Date().toISOString(), meses: MESES, resumen: actual };
    escribirSalida("base.json", base);
    return [`Línea de base ${clave} guardada en scripts/salida/base.json (${previa ? "reemplazada por --guardar-base" : "primera corrida de este modo"}). Las próximas corridas se comparan contra esta.`];
  }
  const regresiones = compararConBase(actual, previa.resumen);
  const msj = [`Base ${clave} de ${previa.guardada.slice(0, 10)} (${previa.meses} meses).`];
  if (previa.meses !== MESES) msj.push(`Aviso: la base se midió con ${previa.meses} meses y esta corrida usó ${MESES}; la comparación no es exacta.`);
  if (previa.resumen.juez === null && j) msj.push("La base no tenía juez; los puntajes del juez no se comparan (usá --guardar-base para fijarlos).");
  msj.push(regresiones.length ? `**Cambel bajó respecto de su línea de base**: ${regresiones.join("; ")}.` : "Cambel no bajó de su línea de base. ✅");
  return msj;
}

// ── Principal ────────────────────────────────────────────────────────────────
async function main() {
  if (!SIMULADO && !hayClave()) {
    console.error("Falta OPENROUTER_API_KEY en .env.local. Para probar sin gastar: npx tsx scripts/evaluar-rubros.ts --simulado");
    process.exitCode = 1;
    return;
  }
  console.log(
    SIMULADO
      ? "Modo SIMULADO: sin llamadas, sin costo."
      : `Modo REAL: modelo de texto del repo${SIN_JUEZ ? "" : ` y juez ${MODELO_JUEZ}`}. Tope de seguridad ${usd(TOPE)}.`,
  );

  const resultados: ResultadoPerfil[] = [];
  for (const perfil of perfiles) {
    resultados.push(await evaluarPerfil(perfil));
    if (topeAlcanzado) {
      console.error(`\n✗ ${topeAlcanzado} Se corta la corrida.`);
      break;
    }
  }
  const abortado = topeAlcanzado;

  const baseMensaje = lineaDeBase(resultados);
  escribirSalida("informe.md", informe(resultados, { baseMensaje, abortado }));
  escribirSalida("demo-local.json", demoLocal(resultados));
  console.log(`\nListo. Escribí scripts/salida/informe.md, demo-local.json y un JSON por perfil.`);
  console.log(`Costo total: ${usd(gasto.total)}${SIMULADO ? " (modo simulado)" : ""}.`);
  if (abortado) process.exitCode = 2;
}

void main();
