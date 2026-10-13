import { normalizar, palabrasClave } from "@/lib/texto";
import type { Pieza } from "@/lib/tipos";

// Memoria de contenido: todo lo que la marca ya generó o publicó. Se usa para
// no repetir una pieza, aunque sí se pueda volver sobre un tema con otro enfoque.
export interface Recuerdo {
  tema: string;
  titulo: string;
  formato: string;
  fecha: string;
}

export function memoriaDe(piezas: Pieza[], excluir?: string): Recuerdo[] {
  return piezas
    .filter((p) => p.id !== excluir && p.estado !== "descartada")
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .slice(0, 80)
    .map((p) => ({ tema: p.tema, titulo: p.contenido.titulo, formato: p.formato, fecha: p.fecha }));
}

const raices = (texto: string) => new Set(palabrasClave(texto).map((p) => p.slice(0, 5)));

export function parecido(a: string, b: string) {
  const ra = raices(a);
  const rb = raices(b);
  if (ra.size === 0 || rb.size === 0) return 0;
  const comunes = [...ra].filter((r) => rb.has(r)).length;
  return comunes / Math.min(ra.size, rb.size);
}

// Piezas anteriores que tratan el mismo tema.
export function sobreElMismoTema(tema: string, memoria: Recuerdo[]) {
  return memoria.filter((r) => parecido(tema, r.tema) >= 0.75);
}

export function tituloRepetido(titulo: string, memoria: Recuerdo[]) {
  const t = normalizar(titulo).trim();
  return memoria.some((r) => normalizar(r.titulo).trim() === t);
}
