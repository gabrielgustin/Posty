const sinAcentos = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// Búsqueda por lo que se tipea en una lista (como en un <select>): devuelve la posición de la próxima opción cuya
// etiqueta empieza con el texto, buscando desde la que sigue a `desde` y dando la vuelta. Si el texto tiene más de una
// letra, la opción actual también cuenta (para poder seguir escribiendo "odo" → "Odontología"). -1 si no hay ninguna.
export function buscarPorTexto(etiquetas: readonly string[], texto: string, desde: number): number {
  const t = sinAcentos(texto);
  if (!t || etiquetas.length === 0) return -1;
  const repetida = t.length > 1 && [...t].every((c) => c === t[0]); // "ss" recorre las que empiezan con "s"
  const buscado = repetida ? t[0] : t;
  const salto = t.length === 1 || repetida ? 1 : 0;
  for (let i = 0; i < etiquetas.length; i++) {
    const pos = (((desde + salto + i) % etiquetas.length) + etiquetas.length) % etiquetas.length;
    if (sinAcentos(etiquetas[pos]).startsWith(buscado)) return pos;
  }
  return -1;
}
