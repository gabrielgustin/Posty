import type { Estudio } from "@/lib/tipos";

// Tipografías propias de una marca: el cliente sube el archivo de la fuente de su empresa (.woff2, .woff, .ttf u .otf) y
// queda guardado en su perfil como dirección de datos. Todo lo que llega al CSS se valida con listas blancas estrictas.

export const MAX_FUENTES_PROPIAS = 3;
export const MAX_BYTES_FUENTE = 250 * 1024;
export const EXTENSIONES_FUENTE = ["woff2", "woff", "ttf", "otf"] as const;

const ID = /^[a-z0-9]{4,12}$/;
const DATOS = /^data:font\/(woff2|woff|ttf|otf);base64,[A-Za-z0-9+/]+={0,2}$/;
const NOMBRE = /^[\p{L}\p{N} ._-]{1,40}$/u;

export type FuentePropia = NonNullable<Estudio["fuentesPropias"]>[number];

export const claveDePropia = (id: string) => `u:${id}`;
export const familiaDePropia = (id: string) => `posty-u-${id}`;

export const fuenteValida = (f: unknown): f is FuentePropia =>
  !!f && typeof f === "object" && ID.test((f as FuentePropia).id) && NOMBRE.test((f as FuentePropia).nombre) && DATOS.test((f as FuentePropia).datos);

// La fuente propia que corresponde a una clave de tipografía («u:abc123»), o undefined si no existe o no es válida.
export function propiaDe(estudio: Pick<Estudio, "fuentesPropias">, clave: string): FuentePropia | undefined {
  if (!clave.startsWith("u:")) return undefined;
  return (estudio.fuentesPropias ?? []).find((f) => fuenteValida(f) && f.id === clave.slice(2));
}

// Reglas @font-face de las fuentes propias válidas (para un <style>): nada que no haya pasado las listas blancas.
export function cssDePropias(estudio: Pick<Estudio, "fuentesPropias">): string {
  return (estudio.fuentesPropias ?? [])
    .filter(fuenteValida)
    .slice(0, MAX_FUENTES_PROPIAS)
    .map((f) => `@font-face{font-family:"${familiaDePropia(f.id)}";src:url(${f.datos});font-weight:100 900;font-display:swap}`)
    .join("");
}

// «Mi Tipografía Bold.woff2» → «Mi Tipografía Bold»
export const nombreDeArchivo = (archivo: string) =>
  archivo
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/[^\p{L}\p{N} ._-]+/gu, " ")
    .replace(/\s+/g, " ")
    .replace(/^[ ._-]+|[ ._-]+$/g, "")
    .slice(0, 40) || "Tipografía propia";

export const extensionValida = (archivo: string) => {
  const e = archivo.split(".").pop()?.toLowerCase() ?? "";
  return (EXTENSIONES_FUENTE as readonly string[]).includes(e) ? (e as (typeof EXTENSIONES_FUENTE)[number]) : null;
};
