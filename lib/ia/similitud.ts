import type { Recuerdo } from "@/lib/memoria";
import { coseno, embeber, type Uso } from "./openrouter";

// Parecido por significado (no por palabras) entre lo que se acaba de escribir y lo ya publicado.
// Por encima de este valor, dos piezas cuentan la misma idea.
export const UMBRAL_REPETIDO = 0.86;

export async function masParecida(
  candidato: string,
  memoria: Recuerdo[],
): Promise<{ recuerdo: Recuerdo | null; parecido: number; uso: Uso }> {
  const previas = memoria.slice(0, 60);
  const { vectores, uso } = await embeber([candidato, ...previas.map((r) => `${r.tema}. ${r.titulo}`)]);
  let mejor = 0;
  let cual: Recuerdo | null = null;
  previas.forEach((r, i) => {
    const p = coseno(vectores[0], vectores[i + 1]);
    if (p > mejor) {
      mejor = p;
      cual = r;
    }
  });
  return { recuerdo: cual, parecido: mejor, uso };
}

// Ordena fotos por cercanía de su descripción al tema de la pieza.
export async function ordenarFotos(
  tema: string,
  fotos: { id: string; descripcion: string }[],
): Promise<{ orden: string[]; uso: Uso }> {
  const conTexto = fotos.filter((f) => f.descripcion.trim());
  if (conTexto.length === 0) return { orden: fotos.map((f) => f.id), uso: { costoUsd: 0, tokensEntrada: 0, tokensSalida: 0 } };
  const { vectores, uso } = await embeber([tema, ...conTexto.map((f) => f.descripcion)]);
  const puntaje = new Map(conTexto.map((f, i) => [f.id, coseno(vectores[0], vectores[i + 1])]));
  const orden = [...fotos].sort((a, b) => (puntaje.get(b.id) ?? -1) - (puntaje.get(a.id) ?? -1)).map((f) => f.id);
  return { orden, uso };
}
