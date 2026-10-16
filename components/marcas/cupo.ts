import type { Estudio } from "@/lib/tipos";

// Cuántas marcas de la agencia ya están creadas y cuántas incluye el plan.
// Las marcas de una misma agencia comparten `grupo` (el id de la primera cuenta, que no lo lleva).
export function cupoDeMarcas(estudio: Estudio, estudios: Estudio[]) {
  const incluidas = estudio.marcasContratadas ?? 0;
  const grupo = estudio.grupo ?? estudio.id;
  const usadas = estudios.filter((e) => e.marcasContratadas && (e.id === grupo || e.grupo === grupo)).length;
  return { incluidas, usadas, completo: usadas >= incluidas };
}
