import type { EstadoCuenta } from "@/lib/tipos";

const DIA_MS = 86_400_000;
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

// «2026-11-21» → «21 de noviembre de 2026». Se arma a mano: Date en el navegador puede correr el día por la zona horaria.
export function fechaLarga(dia: string): string {
  const [a, m, d] = dia.split("-").map(Number);
  return `${d} de ${MESES[m - 1]} de ${a}`;
}

export interface AvisoPrueba {
  nivel: "suave" | "urgente" | "vencida";
  dias: number; // días que faltan para que termine la prueba (negativo si ya terminó)
}

// Recordatorio del panel para quien está en prueba y todavía no autorizó el débito. null = no hay nada que avisar.
export function avisoDePrueba(pruebaHasta: string | undefined, estado: EstadoCuenta | undefined, debitoAutorizado: boolean, hoy: string): AvisoPrueba | null {
  if (estado !== "prueba" || debitoAutorizado || !pruebaHasta) return null;
  const dias = Math.round((Date.parse(pruebaHasta) - Date.parse(hoy)) / DIA_MS);
  if (Number.isNaN(dias)) return null;
  return { nivel: dias < 0 ? "vencida" : dias <= 7 ? "urgente" : "suave", dias };
}
