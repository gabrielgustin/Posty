import type { EstadoCuenta } from "@/lib/tipos";

// Estado de la suscripción en Posty; Mercado Pago usa pending / authorized / paused / cancelled.
export type EstadoSuscripcion = "pendiente" | "autorizada" | "pausada" | "cancelada";

export const estadoDeMP = (estado: string | undefined): EstadoSuscripcion =>
  estado === "authorized" ? "autorizada" : estado === "paused" ? "pausada" : estado === "cancelled" ? "cancelada" : "pendiente";

// Días de gracia después del fin de la prueba antes de suspender, y cuánto dura un cobro mensual (con margen).
export const GRACIA_DIAS = 3;
export const COBRO_VIGENTE_DIAS = 35;

export interface EntradaEstado {
  actual: EstadoCuenta;
  suscripcion: EstadoSuscripcion | null; // null = nunca se suscribió (cobro manual o sin cobro)
  pruebaVencida: boolean; // pasó pruebaHasta + gracia
  pagoAlDia: boolean; // hay un cobro de Mercado Pago aprobado dentro de COBRO_VIGENTE_DIAS
  suspensionManual?: boolean; // la última suspensión la puso una persona desde /admin: solo otra persona la deshace
}

// Decide el estado que corresponde a la cuenta, o null si no hay que tocarla. Reglas:
// - con un cobro aprobado al día, la cuenta está activa;
// - durante la prueba no se activa por solo autorizar la tarjeta (el primer cobro es el que activa);
// - sin cobro al día: la prueba vencida se suspende, y una cuenta activa con suscripción pausada o cancelada también;
// - una cuenta activa sin ninguna suscripción es de cobro manual: no se toca;
// - una suspensión puesta a mano no se deshace sola, aunque haya un cobro al día.
export function decidirEstado({ actual, suscripcion, pruebaVencida, pagoAlDia, suspensionManual }: EntradaEstado): EstadoCuenta | null {
  if (actual === "suspendida" && suspensionManual) return null;
  if (pagoAlDia) return actual === "activa" ? null : "activa";
  if (actual === "suspendida") return null;
  if (actual === "prueba") return pruebaVencida ? "suspendida" : null;
  const sinCobrar = suscripcion === "pausada" || suscripcion === "cancelada";
  return sinCobrar ? "suspendida" : null;
}
