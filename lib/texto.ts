const VACIAS = new Set(["sin", "para", "como", "cuando", "tus", "sus", "de", "del", "la", "las", "el", "los", "y", "o", "con", "en", "a", "un", "una", "por", "que", "sobre"]);

export function normalizar(texto: string) {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

export function palabrasClave(texto: string) {
  return normalizar(texto)
    .split(/[^a-z0-9ñ]+/)
    .filter((p) => p.length > 2 && !VACIAS.has(p));
}

// Devuelve el tema prohibido que coincide con el tema propuesto, si hay alguno.
// Coincide cuando todas las palabras clave del prohibido aparecen en el tema.
export function temaProhibido(tema: string, prohibidos: string[]): string | null {
  const palabras = new Set(palabrasClave(tema));
  for (const prohibido of prohibidos) {
    const claves = palabrasClave(prohibido);
    if (claves.length > 0 && claves.every((c) => palabras.has(c))) return prohibido;
  }
  return null;
}

export function nuevoId(prefijo: string) {
  return `${prefijo}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}
