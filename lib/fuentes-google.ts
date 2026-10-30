import type { Estudio } from "@/lib/tipos";

// Tipografías de Google Fonts que elige una marca por nombre. El navegador nunca habla con Google: lo hace nuestro servidor
// (app/api/fuentes) y las sirve desde nuestro dominio. Todo nombre y todo archivo pasa por listas blancas estrictas.

export const MAX_FUENTES_GOOGLE = 4;

const NOMBRE = /^[A-Za-z0-9][A-Za-z0-9 -]{0,39}$/;
const ARCHIVO = /^s\/[a-z0-9]+\/v\d+\/[A-Za-z0-9_-]+\.woff2$/;
const GSTATIC = /^https:\/\/fonts\.gstatic\.com\/(s\/[a-z0-9]+\/v\d+\/[A-Za-z0-9_-]+\.woff2)$/;

export const limpiarNombre = (n: string) => n.trim().replace(/\s+/g, " ");
export const nombreGoogleValido = (n: unknown): n is string => typeof n === "string" && NOMBRE.test(n) && n === limpiarNombre(n);
export const archivoGoogleValido = (a: unknown): a is string => typeof a === "string" && ARCHIVO.test(a);

export const claveDeGoogle = (nombre: string) => `g:${nombre}`;

// Las tipografías de Google de la marca que son válidas (hasta MAX_FUENTES_GOOGLE, sin repetir).
export const googleDe = (estudio: Pick<Estudio, "tipografiasGoogle">): string[] =>
  [...new Set((estudio.tipografiasGoogle ?? []).filter(nombreGoogleValido))].slice(0, MAX_FUENTES_GOOGLE);

// El nombre de la tipografía de una clave «g:Nombre» si está entre las de la marca; si no, undefined.
export function googleDeClave(estudio: Pick<Estudio, "tipografiasGoogle">, clave: string): string | undefined {
  if (!clave.startsWith("g:")) return undefined;
  const nombre = clave.slice(2);
  return googleDe(estudio).includes(nombre) ? nombre : undefined;
}

export const familiaDeGoogle = (nombre: string) => `"${nombre}", system-ui, sans-serif`;

// Dirección del CSS en Google Fonts, con los pesos 400 y 700.
export const urlCssGoogle = (nombre: string, conPesos = true) =>
  `https://fonts.googleapis.com/css2?family=${nombre.replace(/ /g, "+")}${conPesos ? ":wght@400;700" : ""}&display=swap`;

// Del CSS de Google se queda solo con los bloques latinos (lo que usa el español) y reescribe cada archivo para que se pida a
// nuestro servidor. Un bloque con cualquier otra dirección se descarta entero.
export function reescribirCss(css: string): string {
  const bloques = css.match(/\/\*\s*[a-z-]+\s*\*\/\s*@font-face\s*\{[^}]*\}/g) ?? [];
  const salida: string[] = [];
  for (const b of bloques) {
    if (!/^\/\*\s*latin(-ext)?\s*\*\//.test(b)) continue;
    const urls = [...b.matchAll(/url\(([^)]*)\)/g)].map((m) => m[1].replace(/^['"]|['"]$/g, ""));
    if (urls.length !== 1) continue;
    const archivo = GSTATIC.exec(urls[0])?.[1];
    if (!archivo) continue;
    salida.push(b.replace(/^\/\*[^*]*\*\/\s*/, "").replace(urls[0], `/api/fuentes?archivo=${archivo}`));
  }
  return salida.join("\n");
}
