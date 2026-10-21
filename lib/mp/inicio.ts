const MARGEN_MS = 10 * 60_000; // Mercado Pago exige que start_date esté en el futuro

// Cuándo empieza a cobrarse una suscripción nueva: el último de fin de prueba y fin del período ya pagado de una
// suscripción anterior, así nadie paga dos veces ni pierde el mes gratis. null = cobrar desde ya.
export function inicioDeCobro(pruebaHasta: string | undefined, vigenteHasta: string | null | undefined, ahora = Date.now()): Date | null {
  const fechas = [pruebaHasta, vigenteHasta ?? undefined]
    .filter((d): d is string => Boolean(d))
    .map((d) => new Date(`${d}T12:00:00-03:00`))
    .filter((d) => d.getTime() > ahora + MARGEN_MS);
  return fechas.length ? new Date(Math.max(...fechas.map((d) => d.getTime()))) : null;
}
