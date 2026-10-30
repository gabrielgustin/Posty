import type { FondoDiseno } from "@/lib/diseno/esquema";
import { extrasDe, variantePorId } from "@/lib/marca";
import type { Estudio, Pieza } from "@/lib/tipos";
import { acotarParams, fondoPorId, FONDOS } from "./registro";
import { hash } from "./svg";
import type { Categoria, DefinicionFondo, Params } from "./tipos";

type FondoCodigo = Extract<FondoDiseno, { tipo: "codigo" }>;

// Qué estilos de fondo van con cada tipografía de títulos: es lo que mejor dice la personalidad de la marca.
const AFINIDAD: Record<string, Categoria[]> = {
  lora: ["elegante", "textura", "minimalista"],
  playfair: ["elegante", "minimalista", "textura"],
  sourceserif: ["elegante", "textura", "minimalista"],
  bitter: ["textura", "elegante", "geometrico"],
  raleway: ["elegante", "minimalista", "organico"],
  oswald: ["vibrante", "geometrico", "minimalista"],
  poppins: ["vibrante", "geometrico", "organico"],
  nunito: ["organico", "vibrante", "minimalista"],
  dmsans: ["organico", "minimalista", "vibrante"],
  montserrat: ["minimalista", "geometrico", "elegante"],
  inter: ["minimalista", "geometrico", "textura"],
  geist: ["geometrico", "minimalista", "textura"],
};
const AFINIDAD_BASE: Categoria[] = ["minimalista", "geometrico", "textura"];

// Fondos afines por rubro, además de los que el propio fondo declara en su catálogo: completa a los rubros
// que no tenían ninguno (Automotor, Servicios profesionales, Otro) o tenían uno solo.
const AFINIDAD_POR_RUBRO: Record<string, string[]> = {
  Automotor: ["franja-lateral", "diagonal-dividida", "rayas-anchas", "trama-diagonal", "conico-brillo"],
  "Servicios profesionales": ["marco-fino", "lineas-finas", "esquina-acento", "cuadricula"],
  Otro: ["liso-suave", "punto-focal", "velo-profundo", "degradado-marca"],
  "Consultoría y negocios": ["lineas-finas", "cuadricula", "velo-profundo"],
  "Fotografía y video": ["grano", "luz-lateral", "velo-profundo"],
  "Logística y transporte": ["franja-lateral", "rayas-anchas", "diagonal-dividida"],
  "ONG y fundaciones": ["ondas-suaves", "hojas", "punto-focal"],
};

export function categoriasDe(estudio: Pick<Estudio, "tipografia">): Categoria[] {
  return AFINIDAD[estudio.tipografia] ?? AFINIDAD_BASE;
}

// Valor entre 0 y 1 que depende solo del texto: así la elección se repite igual para la misma pieza.
const azarDe = (texto: string) => hash(texto) / 4294967296;

const PORCATEGORIA = new Map(FONDOS.map((f) => [f.id, f.categoria]));

// Lo que la persona pidió al armar el mes: un estilo concreto o el color liso de la marca.
export interface PreferenciaFondo {
  categoria?: Categoria;
  liso?: boolean;
}

export const ID_LISO = "color-liso";

function puntaje(
  def: DefinicionFondo,
  semilla: string,
  estudio: Pick<Estudio, "tipografia" | "rubro">,
  usados: string[],
  preferida?: Categoria,
) {
  const ultimo = usados.at(-1);
  // Con una categoría preferida todos los candidatos son de ella: manda sobre la afinidad por tipografía.
  const afinidad = preferida ? 0 : categoriasDe(estudio).indexOf(def.categoria);
  let p = afinidad === -1 ? 0 : [2, 1.5, 1][afinidad];
  if (def.rubros?.includes(estudio.rubro) || AFINIDAD_POR_RUBRO[estudio.rubro]?.includes(def.id)) p += 1.5;
  p -= 3 * usados.filter((id) => id === def.id).length;
  if (ultimo && PORCATEGORIA.get(ultimo) === def.categoria) p -= 1;
  return p + azarDe(`${semilla}:${def.id}`) * 1.2;
}

// Parámetros por defecto con una variación chica y repetible, para que dos piezas con el mismo fondo
// no salgan idénticas.
function variar(def: DefinicionFondo, semilla: string): Params {
  const mover = (clave: keyof Params, cuanto: number) => {
    const { defecto } = def.params[clave];
    return defecto + (azarDe(`${semilla}:${clave}`) * 2 - 1) * cuanto;
  };
  return acotarParams(def, {
    intensidad: mover("intensidad", 0.12),
    escala: mover("escala", 0.15),
    angulo: mover("angulo", 25),
    contraste: mover("contraste", 0.08),
  });
}

// Elige el fondo de código de una pieza nueva: coherente con la marca (su tipografía y su rubro), distinto
// del de la pieza anterior y castigando los que ya se usaron en el mes. `usadosDelMes` va en el orden
// del feed (por fecha). Para la misma pieza y los mismos usados, devuelve siempre lo mismo.
// Con `preferencia.categoria` se elige solo dentro de ese estilo (sigue variando y sin repetir el último);
// con `preferencia.liso` va el color liso de la marca, alternando primario y secundario.
// Con colores extra, los posts nuevos se reparten entre los tres fondos de la marca y los extras: devuelve el color extra que
// le toca a la pieza, o nada si le toca uno de los tres de siempre.
export function colorExtraDe(id: string, estudio: Partial<Pick<Estudio, "coloresExtra">>): { color: string } | Record<string, never> {
  const extras = extrasDe(estudio);
  if (extras.length === 0) return {};
  let suma = 0;
  for (const letra of id) suma += letra.charCodeAt(0);
  const lugar = suma % (3 + extras.length);
  return lugar >= 3 ? { color: extras[lugar - 3] } : {};
}

export function elegirFondo(
  pieza: Pick<Pieza, "id" | "formato">,
  estudio: Pick<Estudio, "id" | "tipografia" | "rubro"> & Partial<Pick<Estudio, "coloresExtra">>,
  usadosDelMes: string[],
  preferencia?: PreferenciaFondo,
): FondoCodigo {
  const semilla = `${estudio.id}:${pieza.id}`;
  if (preferencia?.liso) {
    const def = fondoPorId(ID_LISO)!;
    const previos = usadosDelMes.filter((id) => id === ID_LISO).length;
    // Con colores extra, el liso también los recorre: primario, secundario, extra 1, extra 2…
    const colores = ["primario", "secundario", ...extrasDe(estudio)];
    const turno = previos % colores.length;
    return {
      tipo: "codigo",
      id: def.id,
      variante: turno === 1 ? "secundario" : "primario",
      ...(turno >= 2 ? { color: colores[turno] } : {}),
      params: variar(def, semilla),
    };
  }
  const ultimo = usadosDelMes.at(-1);
  const elegibles = FONDOS.filter((f) => !f.manual);
  const deLaCategoria = preferencia?.categoria ? elegibles.filter((f) => f.categoria === preferencia.categoria) : elegibles;
  const base = deLaCategoria.length > 0 ? deLaCategoria : elegibles;
  const preferida = base === deLaCategoria ? preferencia?.categoria : undefined;
  const candidatos = base.filter((f) => f.id !== ultimo);
  const def = (candidatos.length > 0 ? candidatos : base)
    .map((f) => ({ f, p: puntaje(f, semilla, estudio, usadosDelMes, preferida) }))
    .sort((a, b) => b.p - a.p || a.f.id.localeCompare(b.f.id))[0].f;
  return {
    tipo: "codigo",
    id: def.id,
    variante: def.variante ?? (pieza.formato === "post" ? variantePorId(pieza.id) : "primario"),
    // Los posts nuevos también pueden llevar uno de los colores extra de la marca (los demás formatos siguen con el primario).
    ...(def.variante === undefined && pieza.formato === "post" ? colorExtraDe(pieza.id, estudio) : {}),
    params: variar(def, semilla),
  };
}
