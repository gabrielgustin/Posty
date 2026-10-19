import { RUBROS_POR_TIPO, TIPOS } from "@/lib/rubros";
import type { MetaPieza } from "@/lib/tipos";
import { FORMATO_DE_PIEZA, reglasDe } from "./perfil";
import { MODELO, OFICIO } from "./generarTexto";
import { INSTRUCCIONES_PLANIFICAR } from "./planificar";

// Huella corta de las instrucciones que se le dan al modelo. Se guarda en cada pieza para saber, más
// adelante, con qué versión de las instrucciones se redactó: cambia cuando cambia cualquiera de ellas.

// FNV-1a de 32 bits, en 8 caracteres hexadecimales.
export function huella(texto: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

export function textoDeInstrucciones(): string {
  const rubros = Object.values(TIPOS)
    .map((t) => `${t.id}\n${t.guia}\n${reglasDe(RUBROS_POR_TIPO[t.id]?.[0] ?? "")}`)
    .join("\n---\n");
  return [OFICIO, FORMATO_DE_PIEZA, INSTRUCCIONES_PLANIFICAR, rubros].join("\n=====\n");
}

let guardada: string | null = null;

export function versionInstrucciones(): string {
  guardada ??= huella(textoDeInstrucciones());
  return guardada;
}

// Marca de procedencia de una pieza: "claude" (redactó el modelo) es "ia"; el resto cayó al texto de ejemplo.
export function metaDe(origen: "claude" | "ejemplo" | "generico"): MetaPieza {
  return origen === "claude"
    ? { origen: "ia", instrucciones: versionInstrucciones(), modelo: MODELO }
    : { origen: "respaldo", instrucciones: versionInstrucciones(), modelo: "ejemplo" };
}
