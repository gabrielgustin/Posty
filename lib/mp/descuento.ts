// Cuentas de un código de descuento (porcentaje sobre el plan, durante unos meses). Puro: sin base ni Mercado Pago.

// Monto con el porcentaje aplicado, en pesos enteros (Mercado Pago acepta decimales, pero el precio queda prolijo).
export const conDescuento = (monto: number, porcentaje: number) => Math.round(monto * (1 - porcentaje / 100));

const DIA = 86_400_000;
// Margen: el monto vuelve al precio completo unos días antes del cobro que ya no lleva descuento, así un
// retraso de la tarea diaria no cobra de menos. Los cobros caen un mes aparte, por eso 3 días no pisan al anterior.
export const MARGEN_RESTAURAR_DIAS = 3;

// Día (AAAA-MM-DD) desde el cual conviene volver al precio completo: `meses` cobros después del primero, menos el margen.
export function restaurarDesde(primerCobro: Date, meses: number): string {
  const d = new Date(primerCobro.getTime());
  d.setUTCMonth(d.getUTCMonth() + meses);
  return new Date(d.getTime() - MARGEN_RESTAURAR_DIAS * DIA).toISOString().slice(0, 10);
}

// El código se guarda en mayúsculas y sin símbolos ("verano-20" → "VERANO20"); igual que en la base.
export const normalizarCodigo = (texto: string) => texto.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);
