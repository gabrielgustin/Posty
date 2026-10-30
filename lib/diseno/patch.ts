import { z } from "zod";
import { luminanciaRelativa, MINIMO } from "@/lib/diseno/contraste";
import { ajustarSobreFondo, peorContraste, rangoDeLuz, zonaDeTexto, type RangoLuz } from "@/lib/fondos/contraste";
import { acotarParams, fondoPorId, lienzoDe, svgDeFondo } from "@/lib/fondos/registro";
import type { Lienzo } from "@/lib/fondos/tipos";
import type { Variante } from "@/lib/marca";
import type { Contenido, Estudio, Formato } from "@/lib/tipos";
import { ColorHex, EsquemaDiseno, NOMBRES_ELEMENTOS, RANGOS, validarDiseno, type DisenoPieza, type NombreElemento } from "./esquema";

// Cambios pedidos por chat ("¿Querés cambiar algo?"): una lista corta de operaciones sobre rutas permitidas
// del documento de diseño y de los textos de la pieza. Nada se reescribe entero: cada operación toca un
// valor. `aplicarPatch` es puro; valida, acota los rangos, respeta lo editado a mano y vuelve a ajustar
// el contraste cuando cambia el fondo o un color.

const Punto = z.object({ titulo: z.string().max(120), texto: z.string().max(300) });

export const Operacion = z.object({
  ruta: z.string().max(60),
  valor: z.union([z.string().max(2200), z.number(), z.boolean(), z.null(), z.array(z.string().max(60)).max(12), z.array(Punto).max(8)]),
  // true si el pedido nombra este cambio de forma directa. Solo así se pisa algo editado a mano.
  explicito: z.boolean(),
});
export type Operacion = z.infer<typeof Operacion>;

export const EsquemaPatch = z.object({ operaciones: z.array(Operacion).max(20) });
export type Patch = z.infer<typeof EsquemaPatch>;

const TEXTOS = ["titulo", "bajada", "cierre", "texto"] as const;
const LARGOS: Record<(typeof TEXTOS)[number], number> = { titulo: 90, bajada: 140, cierre: 140, texto: 2200 };
const PROPIEDADES = ["tamano", "x", "y", "ancho", "alineacion", "visible"] as const;
const PARAMS = ["intensidad", "escala", "angulo", "contraste"] as const;
const COLORES = ["texto", "acento", "suave"] as const;

// Rutas que el chat puede tocar (expresiones). Cualquier otra se rechaza.
export const RUTAS_PERMITIDAS = [
  "titulo",
  "bajada",
  "cierre",
  "texto",
  "hashtags",
  "puntos",
  "puntos.<n>.titulo",
  "puntos.<n>.texto",
  ...NOMBRES_ELEMENTOS.flatMap((e) => PROPIEDADES.map((p) => `elementos.${e}.${p}`)),
  ...COLORES.map((c) => `colores.${c}`),
  "fondo.id",
  ...PARAMS.map((p) => `fondo.params.${p}`),
  "fondo.variante",
  "oscurecer",
  "imagen",
];

export interface ContextoPatch {
  estudio: Pick<Estudio, "colores">;
  formato: Formato;
  // Dibuja un fondo de código y devuelve sus píxeles (canvas en el navegador, resvg en las pruebas).
  // Sin esta función no se mide el fondo: sirve para validar en el servidor.
  medir?: (svg: string, lienzo: Lienzo) => { datos: ArrayLike<number>; ancho: number; alto: number } | null;
}

export interface Entrada {
  contenido: Contenido;
  diseno: DisenoPieza;
}

export type ResultadoPatch =
  | {
      ok: true;
      contenido: Contenido;
      diseno: DisenoPieza;
      aplicadas: string[];
      // Operaciones que no se hicieron, con el motivo (por ejemplo, algo editado a mano).
      omitidas: { ruta: string; motivo: string }[];
      avisos: string[];
      cambio: boolean;
    }
  | { ok: false; errores: string[] };

// ¿La ruta cae dentro de algo editado a mano? "fondo" protege "fondo.id"; "elementos.titulo" protege su tamaño.
const protegida = (ruta: string, editadas: string[]) => editadas.some((e) => ruta === e || ruta.startsWith(e + "."));

const enRango = (valor: number, r: { min: number; max: number }) => Math.min(r.max, Math.max(r.min, valor));

const VARIANTES: Variante[] = ["primario", "secundario", "fondo"];

// Aplica una operación sobre copias de trabajo. Devuelve un error si la operación no es válida.
function aplicarUna(
  op: Operacion,
  c: Contenido,
  d: DisenoPieza,
  avisos: string[],
  marcar: (tipo: "fondo" | "color" | "oscurecer", ruta: string) => void,
): string | null {
  const { ruta, valor } = op;
  const partes = ruta.split(".");

  if ((TEXTOS as readonly string[]).includes(ruta)) {
    if (typeof valor !== "string" || !valor.trim()) return `${ruta}: tiene que ser un texto`;
    const campo = ruta as (typeof TEXTOS)[number];
    c[campo] = valor.trim().slice(0, LARGOS[campo]);
    return null;
  }
  if (ruta === "hashtags") {
    if (!Array.isArray(valor) || valor.some((h) => typeof h !== "string")) return "hashtags: tiene que ser una lista de textos";
    c.hashtags = (valor as string[]).map((h) => "#" + h.replace(/^#+/, "").replace(/\s+/g, "")).filter((h) => h.length > 1);
    return null;
  }
  if (ruta === "puntos") {
    if (!Array.isArray(valor) || valor.some((p) => typeof p !== "object" || p === null)) return "puntos: tiene que ser una lista de puntos";
    const lista = (valor as { titulo: string; texto: string }[]).filter((p) => p.titulo?.trim());
    if (lista.length < 2 || lista.length > 6) return "puntos: tiene que haber entre 2 y 6";
    c.puntos = lista.map((p) => (p.texto?.trim() ? { titulo: p.titulo.trim(), texto: p.texto.trim() } : { titulo: p.titulo.trim() }));
    return null;
  }
  if (partes[0] === "puntos" && partes.length === 3 && /^\d+$/.test(partes[1]) && (partes[2] === "titulo" || partes[2] === "texto")) {
    const i = Number(partes[1]);
    if (i >= c.puntos.length) return `${ruta}: no existe el punto ${i + 1}`;
    if (typeof valor !== "string") return `${ruta}: tiene que ser un texto`;
    const punto = { ...c.puntos[i] };
    if (partes[2] === "titulo") {
      if (!valor.trim()) return `${ruta}: el título no puede quedar vacío`;
      punto.titulo = valor.trim().slice(0, 120);
    } else if (valor.trim()) punto.texto = valor.trim().slice(0, 300);
    else delete punto.texto;
    c.puntos = c.puntos.map((p, k) => (k === i ? punto : p));
    return null;
  }
  if (partes[0] === "elementos" && partes.length === 3) {
    const [, el, prop] = partes;
    if (!(NOMBRES_ELEMENTOS as readonly string[]).includes(el) || !(PROPIEDADES as readonly string[]).includes(prop)) return `${ruta}: no se puede cambiar`;
    const e = { ...d.elementos[el as NombreElemento] };
    if (prop === "alineacion") {
      if (valor !== "izquierda" && valor !== "centro" && valor !== "derecha") return `${ruta}: tiene que ser izquierda, centro o derecha`;
      e.alineacion = valor;
      if (el === "logo") d.logoLibre = false; // alinearlo lo devuelve a su lugar de siempre
    } else if (prop === "visible") {
      if (typeof valor !== "boolean") return `${ruta}: tiene que ser verdadero o falso`;
      e.visible = valor;
    } else {
      if (typeof valor !== "number" || !Number.isFinite(valor)) return `${ruta}: tiene que ser un número`;
      const r = prop === "tamano" ? RANGOS.tamano : prop === "ancho" ? RANGOS.ancho : RANGOS.posicion;
      const acotado = enRango(valor, r);
      if (acotado !== valor) avisos.push(prop === "tamano" ? (valor > r.max ? "Lo agrandamos al máximo que entra en la placa." : "Lo achicamos al mínimo que se sigue leyendo.") : "Ajustamos la posición para que no se salga de la placa.");
      e[prop as "tamano" | "x" | "y" | "ancho"] = acotado;
      // Mover un texto deja la portada en posición libre (la dibuja el editor); el logo se mueve solo, en cualquier punto.
      if (el === "logo" && (prop === "x" || prop === "y")) d.logoLibre = true;
      else if (prop !== "tamano") d.disposicion = "libre";
    }
    d.elementos = { ...d.elementos, [el]: e };
    return null;
  }
  if (partes[0] === "colores" && partes.length === 2 && (COLORES as readonly string[]).includes(partes[1])) {
    const clave = partes[1] as (typeof COLORES)[number];
    if (valor === null) {
      const { [clave]: _fuera, ...resto } = d.colores;
      void _fuera;
      d.colores = resto;
    } else {
      if (!ColorHex.safeParse(valor).success) return `${ruta}: tiene que ser un color como #1A2B3C`;
      d.colores = { ...d.colores, [clave]: (valor as string).toUpperCase() };
      marcar("color", ruta);
    }
    return null;
  }
  if (ruta === "fondo.id") {
    if (typeof valor !== "string") return "fondo.id: tiene que ser un texto";
    const variante = d.fondo.tipo === "clasico" || d.fondo.tipo === "codigo" ? d.fondo.variante : undefined;
    if (valor === "clasico") d.fondo = variante ? { tipo: "clasico", variante } : { tipo: "clasico" };
    else {
      const def = fondoPorId(valor);
      if (!def) return `fondo.id: no existe el fondo "${valor}"`;
      const previos = d.fondo.tipo === "codigo" ? d.fondo.params : {};
      d.fondo = { tipo: "codigo", id: def.id, variante: variante ?? "primario", params: acotarParams(def, previos) };
    }
    marcar("fondo", ruta);
    return null;
  }
  if (partes[0] === "fondo" && partes[1] === "params" && partes.length === 3 && (PARAMS as readonly string[]).includes(partes[2])) {
    if (d.fondo.tipo !== "codigo") return `${ruta}: la placa no tiene un fondo de la biblioteca`;
    if (typeof valor !== "number" || !Number.isFinite(valor)) return `${ruta}: tiene que ser un número`;
    const def = fondoPorId(d.fondo.id);
    if (!def) return `fondo.id: no existe el fondo "${d.fondo.id}"`;
    d.fondo = { ...d.fondo, params: acotarParams(def, { ...d.fondo.params, [partes[2]]: valor }) };
    marcar("fondo", ruta);
    return null;
  }
  if (ruta === "fondo.variante") {
    if (!VARIANTES.includes(valor as Variante)) return "fondo.variante: tiene que ser primario, secundario o fondo";
    if (d.fondo.tipo === "foto" || d.fondo.tipo === "ia") return "fondo.variante: la placa tiene una foto de fondo";
    d.fondo = { ...d.fondo, variante: valor as Variante };
    marcar("fondo", ruta);
    return null;
  }
  if (ruta === "usuarioVisible") {
    // Solo lo toca el editor manual: no está en RUTAS_PERMITIDAS, así que el chat no lo ofrece.
    if (typeof valor !== "boolean") return "usuarioVisible: tiene que ser verdadero o falso";
    d.usuarioVisible = valor;
    return null;
  }
  if (ruta === "oscurecer") {
    if (typeof valor !== "number" || !Number.isFinite(valor)) return "oscurecer: tiene que ser un número";
    d.oscurecer = enRango(valor, RANGOS.oscurecer);
    marcar("oscurecer", ruta);
    return null;
  }
  if (ruta === "imagen") {
    // Solo se puede quitar la foto propia o el fondo creado con IA: el fondo vuelve al clásico de la marca.
    if (valor !== null) return "imagen: solo se puede quitar (null)";
    delete c.imagen;
    if (d.fondo.tipo === "foto" || d.fondo.tipo === "ia") d.fondo = { tipo: "clasico" };
    marcar("fondo", ruta);
    return null;
  }
  return `${ruta}: esta parte de la placa no se puede cambiar por chat`;
}

// Luz detrás del texto: medida sobre el fondo de código o, en el clásico, el color liso de la marca.
function rangoDe(d: DisenoPieza, ctx: ContextoPatch, varianteClasica: Variante): RangoLuz | null {
  if (d.fondo.tipo === "clasico") {
    const l = luminanciaRelativa(ctx.estudio.colores[d.fondo.variante ?? varianteClasica]);
    return { min: l, max: l };
  }
  if (d.fondo.tipo !== "codigo" || !ctx.medir) return null;
  const lienzo = lienzoDe(ctx.formato);
  const svg = svgDeFondo(d.fondo, ctx.estudio, lienzo, "medir");
  const px = svg ? ctx.medir(svg, lienzo) : null;
  return px ? rangoDeLuz(px.datos, px.ancho, px.alto, zonaDeTexto(ctx.formato)) : null;
}

export const oscurecido = (r: RangoLuz, o: number): RangoLuz => {
  // Una capa negra de opacidad o multiplica cada canal por (1 - o); la luminancia baja casi igual.
  const f = (l: number) => {
    const c = l <= 0.0031308 ? 12.92 * l : 1.055 * l ** (1 / 2.4) - 0.055;
    const x = c * (1 - o);
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  };
  return { min: f(r.min), max: f(r.max) };
};

export function aplicarPatch(entrada: Entrada, patch: unknown, ctx: ContextoPatch): ResultadoPatch {
  const p = EsquemaPatch.safeParse(patch);
  if (!p.success) return { ok: false, errores: p.error.issues.map((i) => `${i.path.join(".") || "patch"}: ${i.message}`) };
  const base = validarDiseno(entrada.diseno);
  if (!base.ok) return { ok: false, errores: base.errores };

  const contenido: Contenido = structuredClone(entrada.contenido);
  const diseno: DisenoPieza = structuredClone(base.diseno);
  const aplicadas: string[] = [];
  const omitidas: { ruta: string; motivo: string }[] = [];
  const avisos: string[] = [];
  const errores: string[] = [];
  const tocados = { fondo: false, oscurecer: false, colores: new Set<(typeof COLORES)[number]>() };
  const marcar = (tipo: "fondo" | "color" | "oscurecer", ruta: string) => {
    if (tipo === "fondo") tocados.fondo = true;
    else if (tipo === "oscurecer") tocados.oscurecer = true;
    else tocados.colores.add(ruta.split(".")[1] as (typeof COLORES)[number]);
  };
  const varianteClasica: Variante = diseno.fondo.tipo === "clasico" && diseno.fondo.variante ? diseno.fondo.variante : "primario";

  for (const op of p.data.operaciones) {
    if (protegida(op.ruta, diseno.editadoAMano) && !op.explicito) {
      omitidas.push({ ruta: op.ruta, motivo: "lo cambiaste a mano" });
      continue;
    }
    const error = aplicarUna(op, contenido, diseno, avisos, marcar);
    if (error) errores.push(error);
    else aplicadas.push(op.ruta);
  }
  // Con foto propia, el fondo sigue siendo la foto salvo que el pedido la quite.
  if (contenido.imagen && tocados.fondo && diseno.fondo.tipo !== "foto")
    errores.push("fondo.id: la placa tiene una foto propia; para cambiar el fondo hay que quitarla (imagen: null)");
  if (errores.length > 0) return { ok: false, errores };

  // Contraste: con fondo nuevo se recalculan los colores automáticos; los pedidos en este cambio o
  // editados a mano se conservan si se leen. Un color pedido que no se lee se descarta con un aviso.
  const rango = rangoDe(diseno, ctx, varianteClasica);
  if (rango && (tocados.fondo || tocados.colores.size > 0 || tocados.oscurecer)) {
    const variante = diseno.fondo.tipo === "codigo" || diseno.fondo.tipo === "clasico" ? (diseno.fondo.variante ?? varianteClasica) : "primario";
    const pedidos = { ...diseno.colores };
    const manuales = new Set<(typeof COLORES)[number]>([...tocados.colores, ...COLORES.filter((k) => protegida(`colores.${k}`, diseno.editadoAMano))]);
    if (tocados.fondo) {
      if (diseno.fondo.tipo === "codigo") {
        const auto = ajustarSobreFondo(ctx.estudio, variante, rango);
        diseno.colores = auto.colores;
        diseno.oscurecer = Math.max(auto.oscurecer, tocados.oscurecer ? diseno.oscurecer : 0);
      } else {
        diseno.colores = {};
        if (!tocados.oscurecer) diseno.oscurecer = 0;
      }
    }
    const luz = diseno.oscurecer > 0 ? oscurecido(rango, diseno.oscurecer) : rango;
    for (const k of manuales) {
      const color = pedidos[k];
      if (!color) continue;
      const minimo = k === "acento" ? MINIMO.grande : MINIMO.normal;
      if (peorContraste(color, luz) >= minimo) diseno.colores[k] = color;
      else if (tocados.colores.has(k)) {
        const previo = tocados.fondo ? undefined : base.diseno.colores[k];
        if (previo) diseno.colores[k] = previo;
        else delete diseno.colores[k];
        avisos.push(`Ese color no se lee bien sobre este fondo; dejamos uno que se lea.`);
        aplicadas.splice(aplicadas.indexOf(`colores.${k}`), 1);
        omitidas.push({ ruta: `colores.${k}`, motivo: "no se lee sobre el fondo" });
      }
    }
  }

  const final = EsquemaDiseno.safeParse(diseno);
  if (!final.success) return { ok: false, errores: final.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) };
  return {
    ok: true,
    contenido: { ...contenido, diseno: final.data },
    diseno: final.data,
    aplicadas,
    omitidas,
    avisos: [...new Set(avisos)],
    cambio: aplicadas.length > 0,
  };
}
