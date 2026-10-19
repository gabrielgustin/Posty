import { normalizar, palabrasClave } from "@/lib/texto";
import type { Pieza } from "@/lib/tipos";

// Memoria de contenido: todo lo que la marca ya generó o publicó. Se usa para
// no repetir una pieza, aunque sí se pueda volver sobre un tema con otro enfoque.
export interface Recuerdo {
  tema: string;
  titulo: string;
  formato: string;
  fecha: string;
  // Solo en piezas aprobadas o publicadas recientes: sirve de ejemplo de estilo ("así le gusta a la marca").
  ejemplo?: { bajada: string; texto: string };
  // Ángulo real de la pieza: la bajada y los títulos de sus puntos (~160 caracteres). En todas las piezas.
  angulo?: string;
}

const MAX_CON_EJEMPLO = 12;
const recortar = (t: string, n: number) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t);

export function memoriaDe(piezas: Pieza[], excluir?: string): Recuerdo[] {
  let conEjemplo = 0;
  return piezas
    .filter((p) => p.id !== excluir && p.estado !== "descartada")
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .slice(0, 80)
    .map((p) => {
      const recuerdo: Recuerdo = { tema: p.tema, titulo: p.contenido.titulo, formato: p.formato, fecha: p.fecha };
      const angulo = [p.contenido.bajada, ...p.contenido.puntos.map((x) => x.titulo)].filter(Boolean).join(" / ");
      if (angulo) recuerdo.angulo = recortar(angulo.replace(/\s+/g, " "), 160);
      if ((p.estado === "aprobada" || p.estado === "publicada") && conEjemplo < MAX_CON_EJEMPLO) {
        conEjemplo++;
        recuerdo.ejemplo = { bajada: recortar(p.contenido.bajada, 120), texto: recortar(p.contenido.texto.replace(/\s+/g, " "), 240) };
      }
      return recuerdo;
    });
}

// Piezas aprobadas o publicadas del mismo formato, para imitar el estilo (no el contenido).
export function ejemplosAprobados(memoria: Recuerdo[] = [], formato: string, cantidad: number): Recuerdo[] {
  return memoria.filter((r) => r.ejemplo && r.formato === formato).slice(0, cantidad);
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
