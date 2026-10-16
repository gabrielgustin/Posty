import type { FondoDiseno } from "@/lib/diseno/esquema";
import { variantePorId } from "@/lib/marca";
import type { Estudio, Pieza } from "@/lib/tipos";
import { acotarParams, FONDOS } from "./registro";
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

export function categoriasDe(estudio: Pick<Estudio, "tipografia">): Categoria[] {
  return AFINIDAD[estudio.tipografia] ?? AFINIDAD_BASE;
}

// Valor entre 0 y 1 que depende solo del texto: así la elección se repite igual para la misma pieza.
const azarDe = (texto: string) => hash(texto) / 4294967296;

const PORCATEGORIA = new Map(FONDOS.map((f) => [f.id, f.categoria]));

function puntaje(def: DefinicionFondo, semilla: string, estudio: Pick<Estudio, "tipografia" | "rubro">, usados: string[]) {
  const ultimo = usados.at(-1);
  const afinidad = categoriasDe(estudio).indexOf(def.categoria);
  let p = afinidad === -1 ? 0 : [2, 1.5, 1][afinidad];
  if (def.rubros?.includes(estudio.rubro)) p += 1.5;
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
export function elegirFondo(
  pieza: Pick<Pieza, "id" | "formato">,
  estudio: Pick<Estudio, "id" | "tipografia" | "rubro">,
  usadosDelMes: string[],
): FondoCodigo {
  const semilla = `${estudio.id}:${pieza.id}`;
  const ultimo = usadosDelMes.at(-1);
  const candidatos = FONDOS.filter((f) => f.id !== ultimo);
  const def = candidatos
    .map((f) => ({ f, p: puntaje(f, semilla, estudio, usadosDelMes) }))
    .sort((a, b) => b.p - a.p || a.f.id.localeCompare(b.f.id))[0].f;
  return {
    tipo: "codigo",
    id: def.id,
    variante: def.variante ?? (pieza.formato === "post" ? variantePorId(pieza.id) : "primario"),
    params: variar(def, semilla),
  };
}
