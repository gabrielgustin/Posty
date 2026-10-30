import { MINIMO } from "@/lib/diseno/contraste";
import { peorContraste, rangoDeLuz, zonaDeTexto, type RangoLuz } from "@/lib/fondos/contraste";
import type { Pixeles } from "@/lib/fondos/diseno";
import { extrasDe, paleta } from "@/lib/marca";
import type { Contenido, Estudio, Formato } from "@/lib/tipos";
import { luminanciaRelativa } from "./contraste";
import { ColorHex, validarDiseno, type DisenoPieza, type NombreElemento, type OriginalDiseno } from "./esquema";
import { aplicarPatch, oscurecido, type Operacion } from "./patch";
import { yDeElemento, type ZonaBloque } from "./zonas";

// Lógica pura del editor manual de la pieza. No inventa otro formato: cada control del editor se traduce a
// las mismas operaciones que usa "¿Querés cambiar algo?" (lib/diseno/patch.ts) y el resultado es un diseño
// validado por el esquema. Lo único que no pasa por el patch es la etiqueta (`area`), que vive en la pieza.

// Lo que el editor modifica: los textos y el diseño de una pieza. `contenido.diseno` siempre está.
export interface Borrador {
  area: string;
  contenido: Contenido & { diseno: DisenoPieza };
}

export const disenoDeBorrador = (b: Borrador) => b.contenido.diseno;

export function crearBorrador(pieza: { area: string; contenido: Contenido }, diseno: DisenoPieza): Borrador {
  return { area: pieza.area, contenido: { ...structuredClone(pieza.contenido), diseno: structuredClone(diseno) } };
}

export const mismoBorrador = (a: Borrador, b: Borrador) => JSON.stringify(a) === JSON.stringify(b);

export const LARGO_ETIQUETA = 40;

// --- Colores -------------------------------------------------------------------------------------------

export type RolColor = "texto" | "suave" | "acento";
export const ROLES_COLOR: { rol: RolColor; nombre: string; ayuda: string }[] = [
  { rol: "texto", nombre: "Color del texto", ayuda: "Título y textos principales" },
  { rol: "suave", nombre: "Color de la bajada", ayuda: "El texto de apoyo debajo del título" },
  { rol: "acento", nombre: "Color de lo destacado", ayuda: "La etiqueta, los números y las líneas" },
];

export interface ColorDePaleta {
  nombre: string;
  hex: string;
}

// Colores que se pueden elegir: los de la marca, más blanco y tinta (los neutros de la paleta de la pieza).
export function coloresDePaleta(estudio: Pick<Estudio, "colores" | "coloresExtra">): ColorDePaleta[] {
  const c = estudio.colores;
  const lista: ColorDePaleta[] = [
    { nombre: "Principal", hex: c.primario },
    { nombre: "Secundario", hex: c.secundario },
    { nombre: "Acento", hex: c.acento },
    { nombre: "Fondo", hex: c.fondo },
    ...extrasDe(estudio).map((hex, i) => ({ nombre: `Tu color ${i + 1}`, hex })),
    { nombre: "Blanco", hex: "#FFFFFF" },
    { nombre: "Tinta", hex: "#16181C" },
  ];
  const vistos = new Set<string>();
  return lista
    .map((x) => ({ ...x, hex: normalizarHex(x.hex) }))
    .filter((x) => !vistos.has(x.hex) && vistos.add(x.hex));
}

export function normalizarHex(hex: string): string {
  const h = hex.trim().replace(/^#/, "").toUpperCase();
  return "#" + (h.length === 3 ? h.replace(/./g, "$&$&") : h);
}

const minimoDe = (rol: RolColor) => (rol === "acento" ? MINIMO.grande : MINIMO.normal);

// Luz detrás del texto. El fondo clásico es un color liso de la marca; los de código y las fotos se miden
// con los píxeles que pasa quien llama. Sin medición posible, null.
export function rangoDelFondo(diseno: DisenoPieza, estudio: Pick<Estudio, "colores">, formato: Formato, pixeles?: Pixeles | null): RangoLuz | null {
  if (diseno.fondo.tipo === "clasico") {
    const l = luminanciaRelativa(diseno.fondo.color ?? estudio.colores[diseno.fondo.variante ?? "primario"]);
    return { min: l, max: l };
  }
  return pixeles ? rangoDeLuz(pixeles.datos, pixeles.ancho, pixeles.alto, zonaDeTexto(formato)) : null;
}

export interface Legibilidad {
  ok: boolean;
  razon: number;
  minimo: number;
}

// ¿El color se lee sobre el fondo con la capa oscura dada? Texto a 4,5; lo destacado, a 3.
export function legibilidad(color: string, rol: RolColor, rango: RangoLuz, oscurecer: number): Legibilidad {
  const luz = oscurecer > 0 ? oscurecido(rango, oscurecer) : rango;
  const razon = peorContraste(color, luz);
  const minimo = minimoDe(rol);
  return { ok: razon >= minimo, razon, minimo };
}

// Color con el que se dibuja hoy ese rol (el elegido o el de la paleta). La bajada de la paleta es
// translúcida: se toma el del texto.
export function colorEfectivo(diseno: DisenoPieza, estudio: Estudio, rol: RolColor): string {
  const propio = diseno.colores[rol];
  if (propio) return propio;
  const conFoto = diseno.fondo.tipo === "foto" || diseno.fondo.tipo === "ia";
  if (conFoto) return "#FFFFFF";
  const variante = diseno.fondo.tipo === "clasico" || diseno.fondo.tipo === "codigo" ? (diseno.fondo.variante ?? "primario") : "primario";
  const p = paleta(estudio, variante, diseno.fondo.tipo === "clasico" || diseno.fondo.tipo === "codigo" ? diseno.fondo.color : undefined);
  return rol === "acento" ? p.acento : p.texto;
}

// --- Cambios -------------------------------------------------------------------------------------------

export interface ContextoEdicion {
  estudio: Estudio;
  formato: Formato;
  // Píxeles del fondo ya medidos (fondo de código o foto). El editor no cambia el fondo, así que se miden una vez.
  pixeles?: Pixeles | null;
}

export type ResultadoEdicion = { ok: true; borrador: Borrador; avisos: string[] } | { ok: false; motivo: string };

const RUTAS_DE_DISENO = /^(elementos|colores|oscurecer|usuarioVisible)/;

export const op = (ruta: string, valor: Operacion["valor"]): Operacion => ({ ruta, valor, explicito: true });

export const NOMBRES_BLOQUE: NombreElemento[] = ["area", "titulo", "bajada", "puntos", "cierre", "logo"];

// Alineación del bloque de texto (y del logo, para que la portada quede pareja).
export const opsAlineacion = (alineacion: "izquierda" | "centro" | "derecha"): Operacion[] =>
  NOMBRES_BLOQUE.map((n) => op(`elementos.${n}.alineacion`, alineacion));

// Mover el bloque de texto a una zona: acomoda la altura de cada texto del bloque y deja la portada en
// posición libre (lo hace el patch al tocar `y`).
export const opsZona = (zona: ZonaBloque): Operacion[] =>
  (["area", "titulo", "bajada", "puntos"] as NombreElemento[]).map((n) => op(`elementos.${n}.y`, yDeElemento(zona, n)));

// Aplica operaciones del editor sobre el borrador. Valida el color antes (contraste), usa `aplicarPatch` con
// pedidos explícitos y marca lo tocado como editado a mano para que el chat no lo pise. No muta el borrador.
export function aplicarEdicion(borrador: Borrador, ops: Operacion[], ctx: ContextoEdicion): ResultadoEdicion {
  const diseno = borrador.contenido.diseno;
  const rango = rangoDelFondo(diseno, ctx.estudio, ctx.formato, ctx.pixeles);

  for (const o of ops) {
    const rol = ROLES_COLOR.find((r) => `colores.${r.rol}` === o.ruta)?.rol;
    if (rol && typeof o.valor === "string") {
      if (!ColorHex.safeParse(o.valor).success) return { ok: false, motivo: "Ese color no es válido. Elegí uno de la paleta." };
      if (!rango) return { ok: false, motivo: "No pudimos medir el fondo de esta placa, así que por ahora no se puede elegir el color a mano." };
      const l = legibilidad(o.valor, rol, rango, diseno.oscurecer);
      if (!l.ok) return { ok: false, motivo: "Ese color no se lee bien sobre este fondo. Probá con otro de la paleta." };
    }
    if (o.ruta === "oscurecer" && typeof o.valor === "number" && rango && o.valor < diseno.oscurecer) {
      // Oscurecer menos no puede dejar sin leerse un texto que hoy se lee.
      const sigue = (["texto", "acento"] as RolColor[]).find((r) => {
        const color = colorEfectivo(diseno, ctx.estudio, r);
        return legibilidad(color, r, rango, diseno.oscurecer).ok && !legibilidad(color, r, rango, o.valor as number).ok;
      });
      if (sigue) return { ok: false, motivo: "Con menos oscurecido el texto dejaría de leerse bien. Dejamos el nivel como estaba." };
    }
  }

  const delPatch = ops.filter((o) => o.ruta !== "area");
  const conArea = ops.find((o) => o.ruta === "area");
  if (conArea && (typeof conArea.valor !== "string" || !conArea.valor.trim() || conArea.valor.length > LARGO_ETIQUETA)) {
    return { ok: false, motivo: `La etiqueta tiene que tener entre 1 y ${LARGO_ETIQUETA} letras.` };
  }

  let contenido = borrador.contenido;
  let avisos: string[] = [];
  if (delPatch.length > 0) {
    const r = aplicarPatch(
      { contenido, diseno },
      { operaciones: delPatch },
      { estudio: ctx.estudio, formato: ctx.formato, medir: ctx.pixeles ? () => ctx.pixeles ?? null : undefined },
    );
    if (!r.ok) return { ok: false, motivo: "No pudimos aplicar ese cambio. La placa quedó como estaba." };
    const omitida = r.omitidas[0];
    if (omitida) return { ok: false, motivo: "Ese color no se lee bien sobre este fondo. Probá con otro de la paleta." };
    const manuales = new Set(r.diseno.editadoAMano);
    for (const ruta of r.aplicadas) if (RUTAS_DE_DISENO.test(ruta)) manuales.add(ruta);
    const v = validarDiseno({ ...r.diseno, editadoAMano: [...manuales].slice(0, 100) });
    if (!v.ok) return { ok: false, motivo: "No pudimos aplicar ese cambio. La placa quedó como estaba." };
    contenido = { ...r.contenido, diseno: v.diseno };
    avisos = r.avisos;
  }
  return {
    ok: true,
    borrador: { area: conArea ? (conArea.valor as string).trim() : borrador.area, contenido: contenido as Borrador["contenido"] },
    avisos,
  };
}

// --- La original ---------------------------------------------------------------------------------------

export function capturarOriginal(b: Borrador): OriginalDiseno {
  const { colores, oscurecer, disposicion, elementos, usuarioVisible, logoLibre } = b.contenido.diseno;
  const { titulo, bajada, cierre, puntos } = b.contenido;
  return structuredClone({
    colores,
    oscurecer,
    disposicion,
    elementos,
    ...(usuarioVisible === undefined ? {} : { usuarioVisible }),
    ...(logoLibre === undefined ? {} : { logoLibre }),
    area: b.area,
    titulo,
    bajada,
    cierre,
    puntos: puntos.map((p) => (p.texto ? { titulo: p.titulo, texto: p.texto } : { titulo: p.titulo })),
  });
}

// La original guardada en la pieza o, si todavía no hay, cómo estaba la pieza al abrir el editor.
export const originalDe = (actual: Borrador, inicial: Borrador): OriginalDiseno =>
  actual.contenido.diseno.original ?? inicial.contenido.diseno.original ?? capturarOriginal(inicial);

export function volverALaOriginal(actual: Borrador, inicial: Borrador): Borrador {
  const o = originalDe(actual, inicial);
  const { usuarioVisible: _usuario, logoLibre: _libre, ...sinUsuario } = actual.contenido.diseno;
  void _usuario;
  void _libre;
  const diseno = validarDiseno({
    ...sinUsuario,
    colores: o.colores,
    oscurecer: o.oscurecer,
    disposicion: o.disposicion,
    elementos: o.elementos,
    ...(o.usuarioVisible === undefined ? {} : { usuarioVisible: o.usuarioVisible }),
    ...(o.logoLibre === undefined ? {} : { logoLibre: o.logoLibre }),
    editadoAMano: [],
    original: o,
  });
  if (!diseno.ok) return actual;
  return structuredClone({
    area: o.area,
    contenido: { ...actual.contenido, titulo: o.titulo, bajada: o.bajada, cierre: o.cierre, puntos: o.puntos, diseno: diseno.diseno },
  });
}

// ¿Ya está igual que la original? Sirve para apagar el botón.
const sinOriginal = (b: Borrador): Borrador => {
  const { original: _original, ...diseno } = b.contenido.diseno;
  void _original;
  return { ...b, contenido: { ...b.contenido, diseno } };
};
export const esLaOriginal = (actual: Borrador, inicial: Borrador) => mismoBorrador(sinOriginal(volverALaOriginal(actual, inicial)), sinOriginal(actual));

// Lo que se guarda: el borrador con la original anotada (si todavía no estaba) para poder volver a ella después.
export function paraGuardar(actual: Borrador, inicial: Borrador): Borrador {
  const original = originalDe(actual, inicial);
  return { ...actual, contenido: { ...actual.contenido, diseno: { ...actual.contenido.diseno, original } } };
}
