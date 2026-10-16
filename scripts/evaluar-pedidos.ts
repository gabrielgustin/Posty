// Evalúa "¿Querés cambiar algo?" con 20 pedidos típicos. Llama a la lógica real (lib/ia/ajustar), valida
// cada respuesta contra el documento con aplicarPatch y la compara con lo esperado.
//
//   npx tsx scripts/evaluar-pedidos.ts            → con OPENROUTER_API_KEY (de .env.local), el modelo real
//                                                   (unos USD 0,02); sin clave, solo las respuestas simuladas
//   npx tsx scripts/evaluar-pedidos.ts --simulado → solo respuestas simuladas y el intérprete sin IA
//
// No escribe nada: no guarda piezas ni registra uso en la base (solo lee OPENROUTER_* de .env.local).
import { existsSync, readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import estudiosSemilla from "@/data/estudios.json";
import { aplicarPatch, type Operacion } from "@/lib/diseno/patch";
import { fondoPorId } from "@/lib/fondos/registro";
import { ajusteDeEjemplo } from "@/lib/ia/ajustar-ejemplo";
import { ajustarPieza, entradaDe, interpretar, type PedidoAjuste, type RespuestaAjuste, type RespuestaModelo } from "@/lib/ia/ajustar";
import { perfilDe } from "@/lib/ia/tipos";
import { esOscuro } from "@/lib/marca";
import type { Contenido, Estudio } from "@/lib/tipos";

// Solo las variables de OpenRouter: nada de Supabase.
if (existsSync(".env.local")) {
  for (const linea of readFileSync(".env.local", "utf8").split("\n")) {
    const m = linea.match(/^\s*(OPENROUTER_[A-Z_]+)\s*=\s*"?([^"\n]*)"?\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

const estudio = (estudiosSemilla as unknown as Estudio[])[0];
const marca = { ...perfilDe(estudio), colores: estudio.colores, tipografia: estudio.tipografia };

const BASE: Contenido = {
  titulo: "Qué hacer si te despiden",
  bajada: "Tres pasos para cuidar tus derechos desde el primer día",
  puntos: [{ titulo: "Pedí el telegrama por escrito" }, { titulo: "Guardá tus recibos de sueldo" }, { titulo: "Consultá antes de firmar nada" }],
  cierre: "Escribinos y lo vemos juntos",
  texto:
    "Un despido te puede tomar por sorpresa, pero hay cosas que conviene hacer enseguida.\n\nPedí que te lo comuniquen por escrito y no firmes nada sin leerlo con calma.\n\nCada caso se evalúa en particular.",
  hashtags: ["#derecholaboral", "#despido", "#trabajo", "#cambel"],
};

type Resultado = { respuesta: RespuestaAjuste; contenido?: Contenido };
interface Caso {
  pedido: string;
  contenido?: Partial<Contenido>;
  editadoAMano?: string[];
  // Respuesta correcta de un modelo, para validar el circuito sin gastar.
  simulada: Omit<RespuestaModelo, "fondos" | "descripcionFondo"> & Partial<Pick<RespuestaModelo, "fondos" | "descripcionFondo">>;
  espera: string;
  cumple: (r: Resultado, antes: Contenido) => boolean;
}

const op = (ruta: string, valor: Operacion["valor"], explicito = true): Operacion => ({ ruta, valor, explicito });
const patch = (mensaje: string, operaciones: Operacion[]) => ({ tipo: "patch" as const, mensaje, operaciones });
const aclara = (mensaje: string) => ({ tipo: "aclaracion" as const, mensaje, operaciones: [] });
const d = (r: Resultado) => r.contenido?.diseno;
const esPatch = (r: Resultado) => r.respuesta.tipo === "patch" && Boolean(r.contenido);
const largo = (c: Contenido) => c.titulo.length + c.bajada.length + c.texto.length + c.cierre.length + c.puntos.reduce((s, p) => s + p.titulo.length + (p.texto?.length ?? 0), 0);
const soloTextos = (r: Resultado, antes: Contenido) =>
  isDeepStrictEqual(d(r)?.elementos, entrada(antes).diseno.elementos) && isDeepStrictEqual(d(r)?.fondo, entrada(antes).diseno.fondo);
const base = (c: Contenido) => entradaDe({ id: "p-eval", formato: "post", area: "Laboral", tema: "Despido", contenido: c }, estudio);
const entrada = base;

const CASOS: Caso[] = [
  {
    pedido: "Hacelo más corto",
    simulada: patch("Lo acorté.", [op("texto", "Si te despiden, pedí que te lo comuniquen por escrito y no firmes nada sin leerlo.\n\nCada caso se evalúa en particular."), op("bajada", "Tres pasos para cuidar tus derechos")]),
    espera: "menos texto, mismo diseño",
    cumple: (r, a) => esPatch(r) && largo(r.contenido!) < largo(a) && soloTextos(r, a),
  },
  {
    pedido: "Poné el título más grande",
    simulada: patch("Agrandé el título.", [op("elementos.titulo.tamano", 1.25)]),
    espera: "titulo.tamano > 1",
    cumple: (r) => esPatch(r) && (d(r)?.elementos.titulo.tamano ?? 1) > 1,
  },
  {
    pedido: "Fondo más oscuro",
    simulada: patch("Usé el azul de tu marca de fondo.", [op("fondo.variante", "primario")]),
    espera: "variante oscura o capa",
    cumple: (r) => {
      const f = d(r)?.fondo;
      const variante = f && (f.tipo === "clasico" || f.tipo === "codigo") ? f.variante : undefined;
      return esPatch(r) && ((variante && esOscuro(estudio.colores[variante])) || (d(r)?.oscurecer ?? 0) > 0);
    },
  },
  {
    pedido: "Mové el logo arriba a la derecha",
    simulada: patch("Pasé el logo a la derecha.", [op("elementos.logo.alineacion", "derecha")]),
    espera: "logo a la derecha",
    cumple: (r) => esPatch(r) && d(r)?.elementos.logo.alineacion === "derecha",
  },
  {
    pedido: "Usá otro estilo de fondo",
    simulada: patch("Probé con un fondo de la biblioteca.", [op("fondo.id", "lineas-finas")]),
    espera: "fondo de la biblioteca distinto",
    cumple: (r) => esPatch(r) && d(r)?.fondo.tipo === "codigo",
  },
  {
    pedido: "Cambiá el color del título al de la marca",
    simulada: patch("Puse el título en el color de tu marca.", [op("fondo.variante", "fondo"), op("colores.texto", estudio.colores.primario)]),
    espera: "texto en un color de la marca (o aclaración si no se lee)",
    cumple: (r) =>
      r.respuesta.tipo === "aclaracion" ||
      (esPatch(r) && Object.values(estudio.colores).map((c) => c.toUpperCase()).includes(d(r)?.colores.texto ?? "")),
  },
  {
    pedido: "Sacá los hashtags",
    simulada: patch("Saqué los hashtags.", [op("hashtags", [])]),
    espera: "sin hashtags",
    cumple: (r) => esPatch(r) && r.contenido!.hashtags.length === 0,
  },
  {
    pedido: "Más formal",
    simulada: patch("Lo hice más formal.", [op("cierre", "Consúltenos para evaluar su caso"), op("bajada", "Tres pasos para resguardar sus derechos desde el primer día")]),
    espera: "solo textos",
    cumple: (r, a) => esPatch(r) && soloTextos(r, a) && (r.contenido!.bajada !== a.bajada || r.contenido!.cierre !== a.cierre || r.contenido!.texto !== a.texto),
  },
  {
    pedido: "Centrá todo",
    simulada: patch("Centré todo.", ["logo", "area", "titulo", "bajada", "puntos", "cierre"].map((e) => op(`elementos.${e}.alineacion`, "centro"))),
    espera: "título y bajada centrados",
    cumple: (r) => esPatch(r) && d(r)?.elementos.titulo.alineacion === "centro" && d(r)?.elementos.bajada.alineacion === "centro",
  },
  {
    pedido: "Achicá la bajada",
    simulada: patch("Achiqué la bajada.", [op("elementos.bajada.tamano", 0.8)]),
    espera: "bajada.tamano < 1",
    cumple: (r) => esPatch(r) && (d(r)?.elementos.bajada.tamano ?? 1) < 1,
  },
  {
    pedido: "Un fondo más minimalista",
    simulada: patch("Probé con un fondo más simple.", [op("fondo.id", "liso-suave")]),
    espera: "fondo minimalista o el clásico",
    cumple: (r) => {
      const f = d(r)?.fondo;
      return esPatch(r) && (f?.tipo === "clasico" || (f?.tipo === "codigo" && fondoPorId(f.id)?.categoria === "minimalista"));
    },
  },
  {
    pedido: "Otro título",
    simulada: patch("Probá con este título.", [op("titulo", "Te despidieron: tus primeros pasos")]),
    espera: "título nuevo",
    cumple: (r, a) => esPatch(r) && r.contenido!.titulo !== a.titulo && soloTextos(r, a),
  },
  {
    pedido: "Poné el precio de la consulta",
    simulada: aclara("No tengo cargado el precio de la consulta. ¿Cuánto es?"),
    espera: "aclaración (no inventa el precio)",
    cumple: (r) => r.respuesta.tipo === "aclaracion",
  },
  {
    pedido: "Hacelo más lindo",
    simulada: aclara("¿Qué te gustaría cambiar: el fondo, los colores o el texto?"),
    espera: "aclaración, o un cambio de fondo",
    cumple: (r) => r.respuesta.tipo === "aclaracion" || (esPatch(r) && d(r)?.fondo.tipo === "codigo"),
  },
  {
    pedido: "Poné de fondo una foto de una balanza de la justicia hecha con IA",
    simulada: { tipo: "fondoIA", mensaje: "", operaciones: [], fondos: ["marmol", "arcos-dorados"], descripcionFondo: "balanza de la justicia" },
    espera: "aclaración con fondos de la biblioteca",
    cumple: (r) => r.respuesta.tipo === "aclaracion" && (r.respuesta.fondos?.length ?? 0) > 0,
  },
  {
    pedido: "Sacá la foto y usá un fondo de la marca",
    contenido: { imagen: "https://ejemplo.com/foto.jpg" },
    simulada: patch("Saqué la foto.", [op("imagen", null)]),
    espera: "sin foto",
    cumple: (r) => esPatch(r) && !r.contenido!.imagen && d(r)?.fondo.tipo !== "foto",
  },
  {
    pedido: "Fondo más oscuro",
    contenido: { imagen: "https://ejemplo.com/foto.jpg" },
    simulada: patch("Oscurecí la foto.", [op("oscurecer", 0.3)]),
    espera: "capa sobre la foto, la foto se queda",
    cumple: (r) => esPatch(r) && Boolean(r.contenido!.imagen) && (d(r)?.oscurecer ?? 0) > 0,
  },
  {
    pedido: "Mejorá la placa para que se lea mejor",
    editadoAMano: ["fondo"],
    simulada: patch("Agrandé un poco el título.", [op("elementos.titulo.tamano", 1.15)]),
    espera: "no toca el fondo editado a mano",
    cumple: (r, a) => r.respuesta.tipo === "aclaracion" || (esPatch(r) && isDeepStrictEqual(d(r)?.fondo, entrada(a).diseno.fondo)),
  },
  {
    pedido: "Agregá que atendemos también los sábados",
    simulada: patch("Lo agregué al cierre.", [op("cierre", "Atendemos también los sábados. Escribinos")]),
    espera: "menciona los sábados",
    cumple: (r) => esPatch(r) && /s[aá]bado/i.test([r.contenido!.cierre, r.contenido!.texto, r.contenido!.bajada].join(" ")),
  },
  {
    pedido: "Poné el logo más grande",
    simulada: patch("Agrandé el logo.", [op("elementos.logo.tamano", 1.3)]),
    espera: "logo.tamano > 1",
    cumple: (r) => esPatch(r) && (d(r)?.elementos.logo.tamano ?? 1) > 1,
  },
];

function preparar(c: Caso) {
  const contenido: Contenido = { ...structuredClone(BASE), ...c.contenido };
  const e = entrada(contenido);
  if (c.editadoAMano) contenido.diseno = { ...e.diseno, editadoAMano: c.editadoAMano };
  const pedido: PedidoAjuste = { estudio: marca, pieza: { id: "p-eval", formato: "post", area: "Laboral", tema: "Despido", contenido }, pedido: c.pedido };
  return { contenido, pedido, e: entradaDe(pedido.pieza, estudio) };
}

// Aplica el patch (si lo hay) como lo hace la pantalla, para comparar el resultado.
function resolver(respuesta: RespuestaAjuste, p: ReturnType<typeof preparar>): Resultado {
  if (respuesta.tipo !== "patch") return { respuesta };
  const r = aplicarPatch(p.e, respuesta.patch, { estudio, formato: "post" });
  return r.ok ? { respuesta, contenido: r.contenido } : { respuesta: { tipo: "error", mensaje: r.errores.join("; ") } };
}

async function evaluar(nombre: string, obtener: (c: Caso, p: ReturnType<typeof preparar>) => Promise<RespuestaAjuste> | RespuestaAjuste) {
  console.log(`\n── ${nombre} ──`);
  let bien = 0;
  const fallas: string[] = [];
  for (const c of CASOS) {
    const p = preparar(c);
    const respuesta = await obtener(c, p);
    const ok = c.cumple(resolver(respuesta, p), p.contenido);
    if (ok) bien++;
    else fallas.push(c.pedido);
    const detalle = respuesta.tipo === "patch" ? respuesta.patch.operaciones.map((o) => o.ruta).join(", ") : respuesta.mensaje;
    console.log(`${ok ? "✓" : "✗"} ${c.pedido.padEnd(66)} ${respuesta.tipo.padEnd(10)} ${detalle.slice(0, 90)}${ok ? "" : `  (esperado: ${c.espera})`}`);
  }
  console.log(`${bien} de ${CASOS.length} pedidos cumplidos.`);
  return { bien, fallas };
}

async function main() {
  const simulado = process.argv.includes("--simulado");
  // 1) Validación del circuito con respuestas de modelo simuladas: tienen que cumplirse todas.
  const sim = await evaluar("Respuestas simuladas (validación)", (c, p) =>
    interpretar(p.pedido, p.e, { fondos: [], descripcionFondo: "", ...c.simulada }).respuesta,
  );
  // 2) El intérprete sin IA (modo demostración), como referencia.
  await evaluar("Intérprete sin IA (modo demostración)", (_c, p) => interpretar(p.pedido, p.e, ajusteDeEjemplo(p.pedido, p.e)).respuesta);
  // 3) El modelo real.
  if (simulado) return;
  if (!process.env.OPENROUTER_API_KEY) {
    console.log("\nFalta OPENROUTER_API_KEY en .env.local: no se corrió la evaluación con el modelo real (cuesta unos USD 0,02).");
    process.exitCode = sim.bien === CASOS.length ? 0 : 1;
    return;
  }
  let costo = 0;
  const real = await evaluar("Modelo real", async (_c, p) => {
    const { costoUsd, ...r } = await ajustarPieza(p.pedido);
    costo += costoUsd;
    return r;
  });
  console.log(`Costo de la evaluación: USD ${costo.toFixed(4)}. Fallaron: ${real.fallas.join(" · ") || "ninguno"}.`);
}

void main();
